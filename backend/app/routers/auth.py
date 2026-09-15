from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models import User, RoleType
from app.auth import verify_password, create_access_token, hash_password
from app.seed_data import auto_seed_if_empty

router = APIRouter(prefix="/auth", tags=["Authentication"])



@router.post("/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    email_input = form_data.username.strip().lower()
    password_input = form_data.password.strip()

    # Ensure database is seeded if empty (happens on cold starts)
    auto_seed_if_empty()

    # Look up user by email
    user = db.query(User).filter(func.lower(User.email) == email_input).first()

    # Fail-safe: if user not found after seeding, authentication fails
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email or password",
        )

    # Authenticate user
    is_valid = verify_password(password_input, user.password_hash)

    if not user or not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email or password",
        )

    role_val = user.role.value if hasattr(user.role, "value") else str(user.role)
    token = create_access_token(user.id, role_val)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user_id": user.id,
        "name": user.name,
        "role": role_val
    }

