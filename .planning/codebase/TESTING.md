# Testing Guidelines & Test Suites

## 1. Multi-Tier Test Architecture

The repository maintains automated test suites across the Python backend and React Native mobile application:

```
D:\WMS\wms\
├── backend/tests/     # Backend Domain & Service Unit Tests (Pytest)
├── tests/             # Platform Integration & RBAC Tests (Pytest)
└── WMS/__tests__/     # React Native Mobile Unit Tests (Jest)
```

---

## 2. Test Execution Commands

### A. Python Backend & Platform Tests
Run commands from the repository root inside the active Python virtual environment:

- **Run all domain unit tests:**
  ```bash
  pytest backend/tests/
  ```
- **Run all platform integration tests:**
  ```bash
  pytest tests/
  ```
- **Run a specific test file:**
  ```bash
  pytest backend/tests/test_hierarchy_level_definition_service.py -v
  ```
- **Run warehouse operational workflow tests:**
  ```bash
  pytest backend/tests/test_order_reservation_return_reissue_flow.py -v
  ```

### B. Mobile Terminal Unit Tests
Run commands from the `WMS/` mobile directory:

- **Run React Native Jest test suite:**
  ```bash
  cd WMS
  npm test
  ```

### C. Web Frontend Verification
- *Status:* The web frontend (`frontend/package.json`) does not currently configure an automated unit test framework (such as Vitest or Jest). Frontend verification is performed via build-time type and asset compilation:
  ```bash
  cd frontend
  npm run build
  ```

---

## 3. Test Suites & Coverage Breakdown

### A. Backend Domain Tests (`backend/tests/`)
Focuses on warehouse business logic, operational transactions, and domain state machines:
- **Order & Reservation Lifecycle:**
  - `test_order_reservation_return_reissue_flow.py`: Full lifecycle of reserving stock, decrementing quantities, processing returns, and re-issuing stock.
  - `test_stock_reservation_against_order.py`: Stock allocation against specific bin inventory quants.
  - `test_warehouse_access_control_orders_issues.py`: Enforcing warehouse scoping during stock issuance.
- **Physical Inventory & Inspections:**
  - `test_physical_inventory_flow.py`: Blind cycle counting, system quantity comparison, and variance adjustments.
  - `test_quality_inspection_flow.py`: Inspection lot generation and pass/fail routing to available or blocked inventory quants.
- **Inbound & Goods Receipts:**
  - `test_goods_receipt_date_validation.py` & `test_goods_receipt_long_text.py`: Edge cases in goods receipt ingestion.
- **ERP Integration:**
  - `test_sap_integration.py`: Validates SAP purchase order sync and OAuth token exchange.
- **Configurable Hierarchy:**
  - `test_hierarchy_level_definition_service.py`: Uses `unittest.mock.MagicMock` to thoroughly validate `HierarchyService.create_level_definition`, level code uppercase normalization, conflict detection, and uniqueness constraints.

### B. Platform Integration Tests (`tests/`)
Focuses on authentication, permission synchronization, and multi-tenant scoping:
- **Authentication & Security:**
  - `test_auth_login.py`: JWT login flow, invalid password lockout, token structure.
  - `test_auth_forgot_password.py`: Password reset token lifecycle.
  - `test_admin_login_restriction.py`: Enforcing superuser / admin guard policies on `/admin` routes.
- **RBAC & Permissions:**
  - `test_permissions.py` & `test_rbac_sync.py`: Verifies that database permissions match declared constants in `backend/modules/rbac_constants.py` and tests permission snapshot cache invalidation.
- **Platform Infrastructure:**
  - `test_email_notifications.py` & `test_smtp_config.py`: SMTP client alerts.
  - `test_warehouse.py`: Warehouse entity creation, normalization, and UUID generation.

### C. Mobile App Tests (`WMS/__tests__/`)
- Configured using `@react-native/jest-preset` in [`WMS/jest.config.js`](file:///d:/WMS/wms/WMS/jest.config.js).
- `App.test.tsx`: Component render verification using `react-test-renderer` ensuring navigation and context providers initialize cleanly.

---

## 4. Test Isolation Patterns

- **In-Memory SQLite Fixtures (`tests/`):**
  Platform integration tests instantiate an ephemeral SQLite database per session:
  ```python
  @pytest.fixture()
  def db() -> Session:
      engine = create_engine("sqlite+pysqlite:///:memory:", future=True)
      Base.metadata.create_all(engine)
      SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
      with SessionLocal() as session:
          yield session
  ```
- **Service Mocking (`backend/tests/`):**
  Unit tests targeting new services (such as `HierarchyService`) mock the database session to test domain rules without requiring live database connections.
- **Permission Cache Clearing:**
  Tests exercising RBAC mutations invoke `invalidate_permission_cache()` from `backend/core/permissions.py` to prevent snapshot pollution across test cases.
