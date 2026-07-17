import os
os.environ["DATABASE_URL"] = "postgresql+psycopg2://postgres:admin@localhost:5432/warehouse_management"
from db.session import SessionLocal
from modules.platform.bin.service import BinService
from modules.platform.bin.schema import BinListResponse
from admin_api.routes import router

db = SessionLocal()
try:
    svc = BinService(db)
    items, total = svc.list_bins()
    print("Database fetched items:", len(items))
    response = BinListResponse(items=items, total=total, skip=0, limit=200)
    print("Pydantic validation passed!")
except Exception as e:
    import traceback
    traceback.print_exc()
finally:
    db.close()
