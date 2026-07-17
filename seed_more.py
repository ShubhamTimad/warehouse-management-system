import sys
from pathlib import Path
BACKEND_ROOT = Path(__file__).resolve().parent / "backend"
sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select
from db.session import SessionLocal
import db.models
from modules.platform.org_units.model import OrgUnit

db = SessionLocal()
plants = [
    {"name": "Acme Assembly - TX", "code": "PLANT-02", "type": "PLANT"},
    {"name": "Acme Distribution - CA", "code": "PLANT-03", "type": "PLANT"},
    {"name": "Acme Electronics - WA", "code": "PLANT-04", "type": "PLANT"},
]

for p in plants:
    instance = db.scalar(select(OrgUnit).filter_by(code=p["code"]))
    if not instance:
        db.add(OrgUnit(**p))
db.commit()
print("More plants seeded.")
