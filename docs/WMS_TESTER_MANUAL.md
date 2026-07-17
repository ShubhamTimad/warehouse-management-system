# WMS Tester Manual

## Purpose

This manual is for local UAT and demo testing of the React warehouse frontend and the `/warehouse/*` backend APIs.

It covers the live warehouse flow available in the current build:

1. User login
2. Goods Received List
3. Label print
4. Label reprint
5. PutAway
6. Stock available in bin
7. Bin to bin transfer
8. Plant to plant transfer
9. Storage location to storage location transfer
10. Issue against order
11. Issue against reservation
12. Return document visibility
13. Physical inventory count and verify

## Current Scope

The following actions are live and can be executed end to end:

- GR list view
- GR Excel template download
- GR Excel import
- Label print
- Label reprint
- PutAway confirmation
- Stock inquiry
- Bin to bin transfer create and confirm
- Storage location to storage location transfer create and confirm
- Plant to plant transfer create and confirm
- Issue task creation
- Issue pick confirmation
- Physical inventory count
- Physical inventory verify

The following pages are currently visibility or inquiry only:

- Return against reservation
- Return against order
- Supplier return

## Seed Command

Run this from the project root:

```bash
./engin/bin/python scripts/seed_frontend_demo_data.py
```

For Docker/UAT server deploy, the same tester dataset can be loaded automatically on backend startup by keeping this in `.env.docker`:

```env
AUTO_SEED_WMS_TEST_DATA=true
WMS_DEMO_PASSWORD=ChangeMe@123
```

Reset only the warehouse demo rows:

```bash
./engin/bin/python scripts/seed_warehouse_demo_data.py --reset-only
```

## Demo Logins

All seeded demo users use the same password:

```text
ChangeMe@123
```

Open login chooser:

```text
/login
```

Open admin login directly:

```text
/admin/login
```

Open workspace login directly:

```text
/workspace/login
```

Seeded accounts:

| Purpose | Email | Username |
|---|---|---|
| Admin panel | `wms.admin@demo.com` | `wmsadmin` |
| Warehouse operator | `operator@demo.com` | `wmsoperator` |
| Warehouse supervisor | `supervisor@demo.com` | `wmssupervisor` |
| Warehouse viewer | `viewer@demo.com` | `wmsviewer` |
| Inventory auditor | `auditor@demo.com` | `wmsauditor` |
| Plant manager | `plantmgr@demo.com` | `wmsplantmgr` |

## Seeded Master Data

| Type | Value |
|---|---|
| Main plant | `TAKEDA` |
| Main warehouse | `WMSD-WH1` |
| Remote plant | `WMSD-PLANT2` |
| Remote warehouse | `WMSD-WH2` |
| Supplier | `WMSD-SUP-001` |
| Materials | `WMSD-MAT-001`, `WMSD-MAT-002`, `WMSD-MAT-003` |
| Main GR bin | `WMSD-GR-01` |
| Main rack bins | `WMSD-RACK-01`, `WMSD-RACK-02`, `WMSD-RACK-03` |
| Main pick bins | `WMSD-PICK-01`, `WMSD-PICK-02` |
| Returns bin | `WMSD-RET-01` |
| Remote bins | `WMSD-RCV2-01`, `WMSD-STG2-01`, `WMSD-STG2-02` |

Recommended same-warehouse empty bins for live testing:

- `WMSD-RACK-03`
- `WMSD-PICK-02`
- `WMSD-RET-01`

Recommended cross-plant destination bins for live plant transfer testing:

- `WMSD-RCV2-01`
- `WMSD-STG2-01`
- `WMSD-STG2-02`

## Seeded Operational Documents

| Flow | Reference |
|---|---|
| Goods receipt | `WMSD-GR-0001`, `WMSD-GR-0002` |
| Printed labels | `WMSD-LBL-0001`, `WMSD-LBL-0002` |
| PutAway tasks | `WMSD-TASK-PUT-0001`, `WMSD-TASK-PUT-0002` |
| Issue docs | `WMSD-ISS-0001`, `WMSD-ISR-0001` |
| Return docs | `WMSD-RET-0001`, `WMSD-RSR-0001`, `WMSD-SRET-0001` |
| Transfer docs | `WMSD-BTR-0001`, `WMSD-SLT-0001`, `WMSD-PTR-0001` |
| Physical inventory | `WMSD-PI-0001` |

## Test Cases

### 1. Admin Login

- Login with `wms.admin@demo.com` or `wmsadmin`.
- Open the admin panel.
- Verify users, roles, permissions, and settings are visible.

Expected result:

- Admin shell opens successfully.
- Demo users and WMS roles are present.

### 2. Workspace Login

- Login with `operator@demo.com` or `wmsoperator`.
- Open the warehouse workspace.
- Verify the left menu is visible according to operator permissions.

Expected result:

- Operator can see inbound, stock, transfer, issue, returns, and physical inventory pages.

### 3. Goods Received List

- Open `Goods Received List`.
- Verify `WMSD-GR-0001` and `WMSD-GR-0002` are shown.
- Open `WMSD-GR-0001`.

Expected result:

- GR records are visible with PO references.
- GR item detail loads correctly.

### 4. GR Import Template and Import

- From the GR page, download the import template.
- Use a new document number such as `WMSD-GR-0201`.
- Use new batch and SU numbers to avoid duplicates.
- Import the updated file.

Expected result:

- The new GR document is created.
- New materials, batches, and storage units can be auto-created from the file when valid values are supplied.

### 5. Label Print

- Open GR `WMSD-GR-0002`.
- Select line `10`.
- Print one label.

Expected result:

- A new label is created for the selected GR item.
- The print preview popup shows the receipt-style label layout.

### 6. Label Reprint

- Open `Label Reprint`.
- Select `WMSD-LBL-0001`.
- Enter a reason such as `Damaged demo label`.
- Submit reprint.

Expected result:

- Reprint request succeeds.
- Label print count increases.

### 7. PutAway

- Open `PutAway`.
- Select task `WMSD-TASK-PUT-0001`.
- Source is `WMSD-GR-01`.
- Move the pallet to `WMSD-RACK-03`.
- Confirm quantity `40`.

Expected result:

- PutAway confirmation succeeds.
- The task status moves forward.
- Stock becomes available in the destination bin.

### 8. Stock Available in Bin

- Open `Stock in Bin`.
- Search for `WMSD-MAT-001`.
- Verify stock exists after PutAway in the selected destination bin.

Expected result:

- Inventory view shows the material in the updated warehouse position.

### 9. Bin to Bin Transfer

- Open `Bin to Bin Transfer`.
- Search `WMSD-MAT-003`.
- The source stock should load from `WMSD-RACK-02`.
- Use destination bin `WMSD-PICK-02`.
- Enter transfer quantity `6`.
- Submit transfer.

Expected result:

- Transfer document is created and confirmed.
- Stock moves inside the same plant and same warehouse.

Important rule:

- Bin to bin transfer must stay inside the same plant and the same warehouse.
- Do not use remote plant bins such as `WMSD-RCV2-01` or `WMSD-STG2-01` for bin-to-bin transfer.

### 10. Plant to Plant Transfer

- Open `Plant to Plant Transfer`.
- Search `WMSD-MAT-002`.
- The source stock should load from `WMSD-PICK-01` in plant `TAKEDA`.
- Use destination bin `WMSD-STG2-01`.
- Enter transfer quantity `12`.
- Submit transfer.

Expected result:

- Transfer document is created and confirmed.
- Stock moves from plant `TAKEDA` to plant `WMSD-PLANT2`.
- The created document appears in the plant transfer document board.

Important rule:

- Plant to plant transfer must move stock to a different plant.
- Same-plant destination bins should not be used for movement type `351`.

### 11. Storage Location to Storage Location Transfer

- Web: open `Transfer` -> `Storage Location Transfer` or open `/workspace?page=storage-location-transfer`.
- Mobile: open `Dashboard` -> `Transfer` -> `Storage Transfer`.
- Set source storage location `WMSD-SL1`.
- Use source bin `WMSD-PICK-01`.
- Select material `WMSD-MAT-002`.
- Use destination storage location `WMSD-SL-STG`.
- Use destination bin `WMSD-STG-01`.
- Enter transfer quantity `5`.
- Submit transfer.

Expected result:

- Transfer document is created and confirmed.
- Stock moves inside plant `TAKEDA` and warehouse `WMSD-WH1` to a different storage location.
- The resulting document can be retrieved from `/warehouse/transfers/storage-location-to-storage-location`.

Important rule:

- Storage location transfer must remain within the same plant.
- Destination storage location must be different from the source storage location.

### 12. Issue Against Order

- Open `Issue Against Order`.
- Open document `WMSD-ISS-0001`.
- Confirm the remaining pick quantity from `WMSD-PICK-01`.

Expected result:

- Pick confirmation succeeds.
- Issue task progresses toward completion.

### 13. Issue Against Reservation

- Open `Issue Against Reservation`.
- Open document `WMSD-ISR-0001`.
- Confirm pick from `WMSD-RACK-01`.

Expected result:

- Reservation issue task can be completed from available stock.

### 14. Return Pages

- Open `Return Against Order`.
- Open `Return Against Reservation`.
- Open `Supplier Return`.
- Verify documents `WMSD-RET-0001`, `WMSD-RSR-0001`, and `WMSD-SRET-0001` are visible.

Expected result:

- Return documents are visible.
- Current build is inquiry only for these flows.

### 15. Physical Inventory

- Open `Physical Inventory Documents`.
- Open `WMSD-PI-0001`.
- Review items in `OPEN`, `COUNTED`, and `VERIFIED` states.
- Count one open item.
- Verify one counted item using the auditor or supervisor role.

Expected result:

- Count and verify actions succeed.
- PI item statuses update correctly.

## Recommended Role-Based Testing

Use these users to test menu visibility and permission behavior:

- `wmsoperator`: normal warehouse execution
- `wmssupervisor`: all warehouse execution permissions
- `wmsviewer`: view-only workspace behavior
- `wmsauditor`: physical inventory focus
- `wmsplantmgr`: broad operational review

## Known Limits

- Bin to bin transfer is same plant and same warehouse only.
- Storage location transfer must remain in the same plant and must target a different storage location.
- Return pages are visibility only.
- Scanner APIs exist, but the current web UI mainly uses manual input flows.
