"""Run the tests on a fresh temporary database, not the developer's own one."""
import os
import tempfile

for _name in ("CUSTOMER_PASSWORD", "STAFF_PASSWORD", "VERCEL", "VERCEL_ENV"):
    os.environ[_name] = ""

_tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp.name, 'test.db').replace(os.sep, '/')}"
