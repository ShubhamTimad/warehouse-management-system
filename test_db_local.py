import os
os.environ["DATABASE_URL"] = "postgresql+psycopg2://postgres:admin@localhost:5432/warehouse_management"
from db.session import SessionLocal
from modules.platform.bin.service import BinService
from admin_api.routes import router


db = SessionLocal()
try:
    svc = BinService(db)
    items, total = svc.list_bins()
    print("Bins:", items)
    print("Total:", total)
    for bin in items:
        print(bin.id, bin.level_id)
except Exception as e:
    import traceback
    traceback.print_exc()
finally:
    db.close()
