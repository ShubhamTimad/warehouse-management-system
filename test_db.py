import sys
from pathlib import Path
BACKEND_ROOT = Path(__file__).resolve().parent / "backend"
sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select
from db.session import SessionLocal
from modules.platform.users.model import User
from modules.platform.roles.model import Role # Needed for Mapper

db = SessionLocal()
users = db.execute(select(User)).scalars().all()
print("USERS:")
for u in users:
    print(f"{u.id}: {u.email} (superuser: {u.is_superuser}) - Created At: {u.created_at}")
