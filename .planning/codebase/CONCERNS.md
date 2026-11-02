# Technical Concerns & Architecture Watchlist

## 1. Active Branch State & Incomplete Configurable Hierarchy

- **Context:** The repository is currently on branch `feature/configurable-hierarchy`.
- **Implementation Status:**
  - *Completed:* ORM models (`HierarchyLevelDefinition`, `HierarchyNode`, `HierarchyProfile`, `HierarchyTree`, `ProfileLevelRule` in [`backend/modules/platform/hierarchy/model.py`](file:///d:/WMS/wms/backend/modules/platform/hierarchy/model.py)) and business logic (`HierarchyService` in [`service.py`](file:///d:/WMS/wms/backend/modules/platform/hierarchy/service.py)).
  - *Incomplete / Stubs:* [`router.py`](file:///d:/WMS/wms/backend/modules/platform/hierarchy/router.py), [`boundary_engine.py`](file:///d:/WMS/wms/backend/modules/platform/hierarchy/boundary_engine.py), and [`resolver.py`](file:///d:/WMS/wms/backend/modules/platform/hierarchy/resolver.py) are currently empty files. Hierarchy endpoints are not yet registered in `admin_api` or `app_api`.
  - *Untracked Files:* Several core hierarchy files and blueprint documents are untracked in the working tree.
- **Risk:** Agents or developers planning feature work might assume configurable hierarchy is fully exposed over REST or already governing warehouse operations, whereas physical topology currently still executes against the legacy platform models (`warehouse`, `storage_location`, `rack`, `bin`).
- **Recommendation:** Complete the router endpoints, wire `boundary_engine.py`, and register the router under `/admin/hierarchy` before deprecating legacy fixed topology tables.

---

## 2. Dual Frontend Client Parity (Web SPA vs. React Native Mobile)

- **Context:** The system maintains two completely independent frontend codebases:
  1. `frontend/`: React 18 SPA for desktop management.
  2. `WMS/`: React Native 0.86 Android/iOS application for warehouse floor operators.
- **Risk of Client Drift:**
  - Neither client shares code or typed contracts directly with the other.
  - When backend warehouse APIs (such as putaway, bin transfer, stock reservation, or goods receipts) are modified, there is a significant risk of breaking the mobile client if schema changes are only tested against the web SPA.
- **Recommendation:** Any task modifying `/warehouse` endpoints must cross-verify endpoints against both `frontend/src/features/` and `WMS/src/api/` (e.g., `binTransferService.ts`, `putawayService.ts`, `physicalScanService.ts`).

---

## 3. Industrial Hardware Module Abstraction in Mobile App

- **Context:** Mobile barcode and RFID scanning uses native Android modules (`NativeModules.UHFModule` and `NativeModules.ScanKeyModule`) specific to SEUIC industrial handheld devices.
- **Risk:**
  - Running the mobile app in generic Android emulators, standard smartphones, or automated CI pipelines will fail if components assume native modules are always present.
- **Mitigation:**
  - Ensure the fallback pattern inside `RfidTextField.tsx` (falling back to `react-native-camera-kit` or manual input) remains intact whenever scanner components are refactored.

---

## 4. Working Tree Hygiene & Unstaged Deletions

- **Current State:**
  - Six database dumps and inspection text files were deleted from disk but remain unstaged:
    - `WMS_Current_Hierarchy_Analysis_Report.txt`
    - `WMS_Hierarchy_DB_Inspection.txt`
    - `requirements.txt.backup`
    - `warehouse_management_dump.sql`
    - `warehouse_management_local_dump.sql`
    - `warehouse_management_schema.sql`
  - Inactive SQLite file `backend/wms.db` sits in the backend folder.
- **Risk:** Risk of accidentally committing large SQL dumps or staging unintended reverts during branch switches.
- **Recommendation:** User should stage the deletions or add `*.sql` and `*.db` to `.gitignore`.

---

## 5. Startup Lifespan Seeding & Database Migrations

- **Context:** [`backend/app/main.py`](file:///d:/WMS/wms/backend/app/main.py#L32-L65) executes database synchronization inside its `lifespan` handler:
  1. `sync_rbac(db)` (synchronizes hardcoded permission constants to DB).
  2. `ensure_default_movement_types(db)` (seeds standard SAP movement types).
  3. Ad-hoc column checks on `physical_scan_sessions`.
- **Risk:** If database migrations (`alembic upgrade head`) are not run prior to application startup, startup synchronization can trigger transaction rollbacks and log warnings.
- **Recommendation:** Always ensure Alembic migrations are executed before launching the Uvicorn application server.
