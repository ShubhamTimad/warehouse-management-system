# Code Conventions & Implementation Patterns

## 1. Backend (Python / FastAPI)

### A. Endpoint Execution Model: Synchronous `def`
Because the data access layer relies on synchronous SQLAlchemy (`psycopg2-binary`), FastAPI route handlers must be declared as **standard synchronous functions (`def`)**, not `async def`:

```python
# CORRECT: FastAPI offloads synchronous def endpoints to a worker threadpool
@router.get("/goods-receipts", response_model=list[WarehouseDocumentPublic])
def list_goods_receipts(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    try:
        return svc.list_goods_receipts(...)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
```

> [!IMPORTANT]
> Do NOT declare database-bound routes as `async def` without an asynchronous database driver. Using synchronous ORM calls inside `async def` will block the main asyncio event loop.

### B. Dependency Injection & Service Layering
- **Database Session:** Always injected via `db: Session = Depends(get_db)`. Never manually instantiate `SessionLocal()` inside route handlers.
- **Service Factory:** Operational routes use `get_warehouse_ops_service` from `modules.warehouse.routers.common` which wraps the database session in `WarehouseOpsService`.
- **Actor Identity:** `current: Annotated[CurrentUser, Depends(get_current_user)]` provides the authenticated user subject.
- **Error Translation:** Domain errors from services are passed through `translate_warehouse_error(exc)` to map domain exceptions (`ConflictError`, `NotFoundError`, `InvalidWarehouseOperationError`) into appropriate `HTTPException` responses.

### C. Security & Data Tenancy
- **Functional Permissions:** Enforced via `Depends(require_permission("code"))` or `Depends(require_any_permission("code1", "code2"))`.
  - Permission strings support both dotted and colon notation (e.g., `warehouse_ops.labels.view` and `warehouse_ops:labels.view`).
- **Warehouse Data Tenancy:** Warehouse-scoped operations must validate access using:
  ```python
  from core.permissions import validate_user_warehouse_access
  validate_user_warehouse_access(db, user_id=user_id, warehouse_id=warehouse_id)
  ```
- **Superuser Access:** Administrative endpoints enforce `Depends(require_superuser())`.

### D. Pydantic v2 Models & Schemas
- Schemas strictly use Pydantic v2 conventions.
- Response models configuring ORM entity serialization specify:
  ```python
  model_config = ConfigDict(from_attributes=True)
  ```
- Code normalization: Input codes (e.g. `warehouse_code`, `level_code`) are normalized via `str.strip().upper()` before querying or persistence.

---

## 2. Mobile Client (`WMS/` — React Native & TypeScript)

### A. TypeScript & Navigation
- All components, screens, and services must have strict TypeScript typing (`.tsx` for UI, `.ts` for logic).
- Navigation stacks are typed with route parameter lists using `@react-navigation/native-stack`.

### B. Hardware Scanner Bridge Pattern
Handheld warehouse devices (such as SEUIC terminals) expose native RFID and physical scan key modules. Mobile components interact via `RfidTextField.tsx`:

```typescript
// Pattern for bridging native hardware trigger keys and RFID events
const { UHFModule, ScanKeyModule } = NativeModules as {
  UHFModule?: UHFModuleType;
  ScanKeyModule?: ScanKeyModuleType;
};

const uhfEmitter = UHFModule ? new NativeEventEmitter(UHFModule as any) : null;
const scanKeyEmitter = ScanKeyModule ? new NativeEventEmitter(ScanKeyModule as any) : null;
```

- When running on devices lacking hardware modules (e.g., standard phones or emulators), components safely degrade to the camera scanner modal (`CameraScanButton.tsx` / `BarcodeScannerModal.tsx`).

### C. Local Preferences & RFID Mode
- Hardware mode settings are toggled via `useRfidMode.ts`.
- Values are persisted locally across sessions using `@react-native-async-storage/async-storage` (`RFID_ENABLED_STORAGE_KEY = 'rfid_enabled'`).

---

## 3. Web Frontend (`frontend/` — React & Tailwind)

### A. Styling & Component Standards
- Styling strictly uses **Tailwind CSS v4** utility classes with `@tailwindcss/vite`.
- Conditional classes must be merged using the `cn(...)` utility helper (`clsx` + `tailwind-merge` in `frontend/src/lib/utils.js`).
- Reusable UI elements follow shadcn/ui patterns built on Radix UI primitives.

### B. Workspace Layout Structure
- Operational views are partitioned into dedicated workspace sections under `frontend/src/pages/workspace/`:
  - `workspace-inbound-section.jsx`
  - `workspace-stock-section.jsx`
  - `workspace-transfer-section.jsx`
  - `workspace-issue-section.jsx`
  - `workspace-return-section.jsx`
  - `workspace-physical-section.jsx`
  - `draft-transactions-section.jsx`
