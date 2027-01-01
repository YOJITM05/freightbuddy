"""Run the tests on a fresh temporary database, not the developer's own one."""
import os
import tempfile

_tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp.name, 'test.db').replace(os.sep, '/')}"
