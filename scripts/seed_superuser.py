import sys
from pathlib import Path

# Ensure backend root is importable
BACKEND_ROOT = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select
from db.session import SessionLocal
from modules.platform.users.model import User
from core.security import hash_password

db = SessionLocal()
try:
    email = "shubham@admin.com"
    user = db.scalar(select(User).filter_by(email=email))
    if not user:
        user = User(
            email=email,
            full_name="Shubham Bharambe",
            hashed_password=hash_password("shubham@123"),
            is_active=True,
            is_superuser=True
        )
        db.add(user)
        db.commit()
        print(f"Superuser {email} created successfully.")
    else:
        user.hashed_password = hash_password("shubham@123")
        user.is_superuser = True
        db.commit()
        print(f"Superuser {email} updated successfully.")
except Exception as e:
    print(f"Error creating superuser: {e}")
finally:
    db.close()
