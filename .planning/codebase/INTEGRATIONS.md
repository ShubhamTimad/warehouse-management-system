# External & System Integrations

## 1. Database & Persistence

- **PostgreSQL 16:**
  - *Engine:* Production and containerized development relational database.
  - *Driver:* `psycopg2-binary >=2.9.9` with synchronous SQLAlchemy `create_engine`.
  - *Configuration:* `DATABASE_URL` in `.env` / `docker-compose.yml`.
  - *Migrations:* Managed by Alembic in `backend/alembic/`.
- **In-Memory SQLite (Testing Only):**
  - *Role:* Ephemeral in-memory database (`sqlite+pysqlite:///:memory:`) used exclusively within isolated Pytest test fixtures (`tests/test_warehouse.py`).
  - *Clarification:* SQLite is **not** an active backend runtime database. The file `wms.db` present in `backend/` is an inactive local artifact and is not referenced by application settings or startup code.

---

## 2. In-Memory Cache & Session Store

- **Redis 7:**
  - *Engine:* `redis:7-alpine` container running with `--appendonly yes`.
  - *Driver:* `redis >=5.0.0` Python client.
  - *Role:* Used for active session tracking, token revocation, query caching, and task state caching.
  - *Resilience:* Platform features include fallback handling for local development environments where Redis is not started.

---

## 3. ERP & External Systems (SAP)

- **SAP Integration Router (`backend/modules/warehouse/routers/sap_router.py`):**
  - *OAuth2 Endpoint:* Exposes `POST /oauth/token` for external ERP token exchange and authentication.
  - *Workflows:* Synchronizes Purchase Orders (PO), Goods Receipts (GRN), Stock Reservations, and outbound material movements with enterprise SAP instances.
  - *Verification:* Verified and covered in unit test suite via `backend/tests/test_sap_integration.py`.

---

## 4. Hardware, Barcode & RFID Integration

The system supports a hybrid scanning architecture across web workstations and industrial mobile computers:

### A. Mobile Industrial Terminals & RFID Scanning (`WMS/`)
- **Target Hardware:** Android industrial mobile computers (e.g., SEUIC handheld terminals) equipped with physical scan triggers and Ultra High Frequency (UHF) RFID reader modules.
- **Native Android Hardware Bridge:**
  - [`RfidTextField.tsx`](file:///d:/WMS/wms/WMS/src/components/scanner/RfidTextField.tsx) binds directly to Android `NativeModules`:
    - `NativeModules.UHFModule`: Emits continuous tag scan events via `NativeEventEmitter`.
    - `NativeModules.ScanKeyModule`: Captures physical gun trigger keypresses.
- **Mobile RFID Hook:**
  - [`useRfidMode.ts`](file:///d:/WMS/wms/WMS/src/hooks/useRfidMode.ts): Allows operators to toggle RFID mode on/off, persisting state in `@react-native-async-storage/async-storage` (`rfid_enabled`).
- **Camera Fallback:**
  - Standard smartphones and non-RFID devices use `react-native-camera-kit` for camera barcode/QR scanning.
- **Backend RFID APIs & Permissions:**
  - Endpoints: `POST /admin/assets/rfid/attach-by-code`, `POST /admin/assets/{id}/rfid/attach`, `PATCH /admin/assets/{id}/rfid`.
  - Permissions: `mobile.asset.scan` (Scan RFID/barcodes for assets), `mobile.order.scan` (RFID scan step on order line items), `asset.update` (attach/update RFID tag).
  - Physical Scans: `PhysicalScanSession` supports RFID/barcode session reconciliation.

### B. Web Workstations & Label Printing
- **Browser-Based Scanning:**
  - `html5-qrcode` integration in the React SPA enables camera-based scanning on desktop and tablet workstations.
- **Label Generation:**
  - *Server-Side:* `reportlab` generates multi-up printable PDF label sheets with embedded QR codes (`qrcode` + `Pillow`) for storage locations, bins, and pallets.
  - *Client-Side:* `jsbarcode` renders Code128 barcodes dynamically; `qrcode.react` (web) and `react-native-qrcode-svg` (mobile) render SVG QR codes.

---

## 5. Communications & Document Ingestion

- **SMTP Email Notifications:**
  - Service in `backend/modules/platform/emails/` sends transactional alerts for approval requests, user onboarding, and warehouse exceptions.
  - Tested via `tests/test_email_notifications.py` and `tests/test_smtp_config.py`.
- **Excel Spreadsheet Processing (`openpyxl`):**
  - Ingestion engine in `backend/modules/platform/imports/` parses bulk uploads for Goods Receipts, Material catalogs, Bin definitions, and Suppliers.
