# System Architecture

## Architecture Overview: Three-Tier Modular Monolith

The Warehouse Management System (TiMSuperPF / TiMAD WMS) is structured as a decoupled modular monolith with dual specialized client applications:

```
    ┌───────────────────────────────┐     ┌────────────────────────────────┐
    │     React 18 SPA (Web)        │     │ React Native 0.86 (Android/iOS)│
    │  - Desktop Admin Portal       │     │  - Mobile Terminal Floor Ops   │
    │  - Warehouse Control Room     │     │  - Hardware Barcode / UHF RFID │
    │  - Routing: `/login`, `/admin`│     │  - Screens: putaway, issue, etc│
    └───────────────┬───────────────┘     └───────────────┬────────────────┘
                    │ HTTP / REST (JWT Bearer)            │ HTTP / REST (JWT Bearer)
                    └──────────────────────┬──────────────┘
                                           │
                                           ▼
                    ┌──────────────────────────────────────────────┐
                    │            FastAPI Main Application          │
                    │  - AdminAuditMiddleware, SessionIdleMiddlew  │
                    │  - Execution Model: Synchronous def handlers │
                    │    offloaded to worker threadpool            │
                    │  - Mounts: `/` (App API), `/admin`, `/api`   │
                    └──────────────┬───────────────────────────────┘
                                   │
         ┌─────────────────────────┴─────────────────────────┐
         │                                                   │
         ▼                                                   ▼
┌─────────────────────────────────┐       ┌──────────────────────────────────┐
│  Platform Domain Modules        │       │  Warehouse Domain Modules        │
│  (`backend/modules/platform/`)  │       │  (`backend/modules/warehouse/`)  │
│  - Physical Topology Masters    │       │  - Core `WarehouseOpsService`    │
│    (warehouse, loc, rack, bin)  │       │  - InventoryQuants & MovementType│
│  - Configurable Hierarchy       │       │  - StorageUnits (Pallets/HU)     │
│    (profiles, levels, trees)    │       │  - WarehouseDocuments & Items    │
│  - Purchase Orders              │       │  - WarehouseTasks (Pick/Putaway) │
│  - Identity: Auth, Users, Roles │       │  - Labels, Serials & Scan History│
│  - Permissions & Feature Flags  │       │  - Physical Inventory & Scans    │
│  - OrgUnits, Approvals, Emails  │       │  - Quality Inspections & Drafts  │
│  - Audit, RBAC Versioning, Tasks│       │  - Orders, Reservations, SAP API │
└────────────────┬────────────────┘       └────────────────┬─────────────────┘
                 │                                         │
                 └────────────────────┬────────────────────┘
                                      │
                                      ▼
                    ┌──────────────────────────────────────────────┐
                    │               Core Subsystem                 │
                    │  - `core/security.py` (JWT & Bcrypt)         │
                    │  - `core/auth.py` (CurrentUser dependency)   │
                    │  - `core/permissions.py` (RBAC, Tenancy)     │
                    │  - `db/session.py` (Synchronous SQLAlchemy)  │
                    └─────────────────┬────────────────────────────┘
                                      │
                         ┌────────────┴────────────┐
                         ▼                         ▼
              ┌─────────────────────┐   ┌─────────────────────┐
              │    PostgreSQL 16    │   │       Redis 7       │
              │ (Production Storage)│   │  (Sessions & Cache) │
              └─────────────────────┘   └─────────────────────┘
```

---

## 1. Client Applications Tier

### A. Web Application (`frontend/`)
- **Technology:** React 18, Vite, Tailwind CSS v4, Radix UI / shadcn.
- **Audience:** System administrators, warehouse managers, inventory controllers, and desktop operators.
- **Key Modules:**
  - `admin-portal.jsx`: User management, RBAC configuration, organizational units, warehouse/bin master catalogs, audit logs, and settings.
  - `warehouse-workspace.jsx`: Desktop workspace with dedicated sections for inbound goods receipt, stock overview, inventory counting, transfers, issues, and returns.

### B. Mobile Terminal Application (`WMS/`)
- **Technology:** React Native 0.86, React 19, TypeScript, React Navigation.
- **Audience:** Warehouse floor operators working with handheld Android terminals (e.g., SEUIC mobile computers) and smartphones.
- **Floor Workflows (`WMS/src/screens/`):**
  - `putaway`: Receiving and bin assignment.
  - `issue`: Picking and order fulfillment stock issue.
  - `transfer`: Bin-to-bin and location-to-location stock movements.
  - `inventory`: Physical inventory cycle counting and blind audits.
  - `empty-bin`: Bin vacancy verification.
  - `return`: Goods returns and reissue flows.
  - `print` & `reprint`: Barcode/QR label generation on mobile printers.
- **Hardware Integration:**
  - Interfaces with native device scanners via `RfidTextField.tsx` using `NativeModules.UHFModule` (UHF RFID) and `NativeModules.ScanKeyModule` (physical trigger key listener).
  - Fallback camera barcode scanner using `react-native-camera-kit`.
  - Offline preference caching via `@react-native-async-storage/async-storage` (`useRfidMode.ts`).

---

## 2. Backend Routing & Execution Model

- **FastAPI Framework:** All endpoints are written as standard synchronous `def` functions (e.g., `def list_goods_receipts(...)`, `def create_physical_scan_session(...)`).
- **Threadpool Concurrency:** FastAPI automatically dispatches synchronous `def` route handlers to worker threads, preventing synchronous database queries from blocking the ASGI event loop.
- **Database Engine:** `backend/db/session.py` initializes a synchronous SQLAlchemy engine (`create_engine`) with `psycopg2-binary`, managed via `SessionLocal` generator dependencies (`get_db`).

### Route Mount Topology
- `/`: Mounted by `app_api_router` (`backend/app_api/routes.py`) for public, operator, and shared domain routes.
- `/admin`: Mounted by `admin_api_router` (`backend/admin_api/routes.py`) for management and master data routes.
- `/api`: Prefixed sub-application mounting both `app_api` and `admin_api` to support flexible proxy/ingress configurations.
- `/oauth/token`: Dedicated OAuth2 endpoint for SAP / ERP token exchange (`backend/modules/warehouse/routers/sap_router.py`).
- `/sqladmin`: Mounted SQLAdmin dashboard for master database administration.

---

## 3. Domain Modular Architecture

### A. Platform Modules (`backend/modules/platform/`)
The platform package governs system-wide master data, identity, and infrastructure:

1. **Physical Topology Masters:**
   - `warehouse/`: Warehouse entity definition, plant assignment, code normalization.
   - `storage_location/`: Storage location masters within warehouses.
   - `rack/`: Rack identification and location mapping.
   - `bin/`: Bin classification, capacity, pick/drop flags, status.
2. **Configurable Hierarchy (`hierarchy/`) — *Active Branch Implementation*:**
   - Catalog: `HierarchyLevelDefinition` (generic structural classifications: `CAMPUS`, `BUILDING`, `ZONE`, `AISLE`, `RACK`, `SHELF`, `BIN`, `YARD_SLOT`).
   - Structural Profiles: `HierarchyProfile` and `ProfileLevelRule` (rules governing valid level orders, root eligibility, mandatory levels, and transfer boundaries).
   - Trees & Nodes: `HierarchyTree` and `HierarchyNode` (hierarchical spatial representation).
   - Service: `HierarchyService` (validates topology, prevents cycles, and enforces rules).
   - *Status on current branch (`feature/configurable-hierarchy`):* ORM models, schemas, and service methods are implemented and tested; API router (`router.py`) and boundary engine are in progress.
3. **Procurement:**
   - `purchase_orders/`: PO header, lines, vendor references, and delivery tracking.
4. **Identity & Governance:**
   - `auth/`, `auth_policy/`, `mfa/`: JWT auth, password policies, session idle tracking, TOTP MFA.
   - `users/`, `roles/`, `permissions/`, `features/`: 4-tier RBAC system.
   - `org_units/`: Organizational tree (Companies, Plants, Divisions, Cost Centers).
   - `audit/`, `rbac_audit/`, `rbac_versioning/`: Tamper-evident logging and permission version tracking.
   - `approvals/`, `emails/`, `tasks/`, `settings/`, `imports/`: Platform support services.

### B. Warehouse Modules (`backend/modules/warehouse/`)
The warehouse package houses core supply chain logic, centered around [`WarehouseOpsService`](file:///d:/WMS/wms/backend/modules/warehouse/service.py):

1. **Stock Quants (`InventoryQuant`):**
   - Atomic unit of inventory tracking material, batch (`MaterialBatch`), serial number (`MaterialSerial`), storage location, bin, and storage unit.
   - Multi-state quantity buckets: `quantity` (available), `reserved_quantity`, `blocked_quantity`, and `inspection_quantity`.
2. **Storage Units (`StorageUnit`):**
   - Handling unit (HU), container, and pallet tracking across warehouse moves.
3. **Movement Types (`MovementType`):**
   - Standardized inventory transactions aligned with ERP/SAP (e.g., 101 Goods Receipt, 201 Goods Issue, 311 Bin Transfer). Seeded on startup via `reference_data.py`.
4. **Warehouse Documents & Items (`WarehouseDocument`, `WarehouseDocumentItem`):**
   - Tracking GRN (Goods Receipt Note), Inbound Deliveries, Issues, Returns, and Transfers.
5. **Warehouse Tasks & Execution (`WarehouseTask`, `WarehouseTaskScan`):**
   - Directed putaway and picking tasks with scan confirmations.
6. **Physical Inventory & Scanning:**
   - `PhysicalInventoryDocument` & `PhysicalInventoryItem`: Periodic cycle counts and adjustments.
   - `PhysicalScanSession` & `PhysicalScanLine`: Location-wide barcode/RFID scanning sessions with comparison algorithms and PDF download.
7. **Quality Inspection (`QualityInspection`):**
   - Sample verification, accepted/rejected disposition, and stock release/quarantine routing.
8. **Drafts (`WarehouseDraft`):**
   - Unposted document staging for multi-step operator flows.
9. **Orders & Reservations:**
   - Dedicated packages under `backend/modules/warehouse/orders/` and `reservations/`.
10. **External ERP Integration (`routers/sap_router.py`):**
    - SAP-compatible REST endpoints and OAuth2 token handling.

---

## 4. Permissions, Normalization & Data Tenancy

Security is enforced at two distinct levels in [`backend/core/permissions.py`](file:///d:/WMS/wms/backend/core/permissions.py):

### A. Functional RBAC Enforcement
- **Permission Normalization:** `_permission_code_variants(code)` accepts both dotted and colon notation (e.g., `warehouse_ops.labels.view` and `warehouse_ops:labels.view`), ensuring legacy and modern route annotations match database records.
- **Version-Invalidated Cache:** Permission snapshots are cached in-memory with a 30-second TTL. The cache key includes `(user_id, company_permission_version, user_permission_version)` from `modules.platform.rbac_versioning`. Any RBAC update immediately forces a version bump and cache invalidation.

### B. Warehouse Data Tenancy Scoping
- **Access Scoping:** `get_user_permitted_warehouse_ids(db, user_id)` extracts the set of warehouse UUIDs a user is allowed to access based on their assigned roles and plant organizational units.
- **Route Validation:** `validate_user_warehouse_access(db, user_id, warehouse_id)` ensures warehouse operators cannot view, issue, or receive stock in unauthorized physical facilities. Superusers bypass scoping checks.
