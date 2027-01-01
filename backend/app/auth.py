import os
import secrets
import bcrypt
from datetime import datetime, timedelta
from typing import Callable

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, RoleType

# Anyone who knows this key can sign a token for any user, so it must never be
# written in the code. Without JWT_SECRET a random key is used: that is safe, but
# everyone has to log in again after a restart.
SECRET_KEY = os.getenv("JWT_SECRET")
if not SECRET_KEY:
    SECRET_KEY = secrets.token_hex(32)
    print("[AUTH WARNING]: JWT_SECRET is not set. Using a temporary key for this run.")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_HOURS = 12

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def hash_password(password: str) -> str:
    """Robust native bcrypt hashing compatible with Python 3.10 to 3.13."""
    password_bytes = password.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode('utf-8')


def test_account_password(is_staff_account: bool) -> str:
    """
    Password for the built-in test accounts, from CUSTOMER_PASSWORD or STAFF_PASSWORD.
    Without the setting, a local run uses "password123". An online deployment gets a
    random password instead, so nobody can log in until a private one is set.
    """
    name = "STAFF_PASSWORD" if is_staff_account else "CUSTOMER_PASSWORD"
    password = (os.getenv(name) or "").strip()
    if password:
        return password
    if os.getenv("VERCEL") or os.getenv("VERCEL_ENV"):
        print(f"[AUTH WARNING]: {name} is not set. Its test accounts cannot log in.")
        return secrets.token_hex(32)
    return "password123"


def verify_password(plain: str, hashed: str) -> bool:
    """Verifies plain text password against stored bcrypt hash."""
    try:
        plain_bytes = plain.encode('utf-8')
        hashed_bytes = hashed.encode('utf-8')
        return bcrypt.checkpw(plain_bytes, hashed_bytes)
    except Exception as e:
        print(f"[AUTH VERIFY ERROR]: {e}")
        return False


def create_access_token(user_id: int, role: str) -> str:
    expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    payload = {"sub": str(user_id), "role": role, "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise credentials_exception
    return user


def is_staff(user: User) -> bool:
    """Control room and admin users may see and change every train."""
    return user.role in (RoleType.control_room, RoleType.admin)


def require_role(*allowed_roles: str) -> Callable:
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        role_str = current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role)
        if role_str not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Operation not permitted for role '{role_str}'"
            )
        return current_user
    return role_checker


require_staff = require_role("control_room", "admin")
