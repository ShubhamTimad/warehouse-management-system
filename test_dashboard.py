import os
os.environ["DATABASE_URL"] = "postgresql+psycopg2://postgres:admin@localhost:5432/warehouse_management"
from db.session import SessionLocal
from modules.platform.dashboard.app_router import build_workspace_dashboard_summary
from app.main import app

db = SessionLocal()
try:
    res = build_workspace_dashboard_summary(db)
    print("Dashboard summary:", res)
except Exception as e:
    import traceback
    traceback.print_exc()
finally:
    db.close()

