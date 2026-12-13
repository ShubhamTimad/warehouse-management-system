 # API review — 10 December 2026

Reviewed revision: `bb243b88` on `develop`, including UI commit `5130a7ea`.

The current API has confirmed authentication, warehouse-authorization, stock-accounting and runtime defects. Two critical findings expose configuration/credentials or files without authentication. The newly merged packaging response fields also break label APIs at runtime, including a print operation that commits a label before its response fails.

This is a review, not an implementation of fixes. No application source, permissions, operational records, deployment configuration or database migrations were changed.

## Coverage and evidence

| Review item | Coverage/result |
|---|---|
| Generated root OpenAPI | 286 paths, 351 documented method/path operations; generation succeeded without warnings |
| Registered application routes | 412 root operations, including aliases; another 412 under `/api` |
| Source handlers | 349 handlers across 45 handler files |
| Python source inspection | 324 backend files parsed without syntax errors; untracked ` 2.py` copies excluded |
| Checked-in mobile contract | 81 operations; all method/path pairs exist in the runtime contract |
| Existing isolated test suite | 90 passed, 4 failed, 9 warnings |
| Test collection | 94 tests collected with 2 additional collection errors |
| Transfer tests in a fresh process | 20 passed |
| Additional review probes | Isolated SQLite HTTP/service checks, dummy secrets, simulated outbound failures and one harmless README traversal check |

The [complete route inventory](API_INVENTORY_2026-12-10.csv) records method, path, schema visibility, source location, permission dependencies, OAuth scopes, response model and declared success status. Both mount paths are listed explicitly; these are alternate URLs for the same APIs, not 824 independent business operations. [Review probe results](test-data/api-review-2026-12-10.results.json) contain dummy-data outcomes, not real credentials.

Every registered API was included in the dependency/contract inventory. Detailed source inspection and runtime checks concentrated on authentication, admin authorization, stock mutations, physical inventory, labels and integrations. This does **not** mean every business operation was executed end to end. SQLAdmin HTML views, native-device behavior, reverse-proxy normalization and production deployment controls were not exercised.

All write probes used disposable in-memory databases. Existing tests that import the configured operational `SessionLocal` were excluded; the test process's fallback database URL was also redirected to a temporary SQLite file. Application startup/lifespan was not run, no live warehouse data was mutated, and outbound HTTP was replaced by a failing fake client. The filesystem probe read only the repository README. No real tokens or configuration secrets were requested or recorded.

## Findings, ordered by urgency

### F01 — Critical: integration settings, credentials and logs are public

**Locations:** [integration router](../backend/modules/warehouse/integration/router.py#L89), [log serialization](../backend/modules/warehouse/integration/service.py#L113).

`/warehouse/integration` has no authentication or permission dependency. This exposes settings read/update, secret rotation, inbound/outbound logs and retry actions. The settings response includes `client_secret`; logged request headers are returned without redaction. Enabling the optional `/admin` superuser guard does not protect these warehouse routes.

**Reproduced:** Unauthenticated settings GET and PUT returned 200 and changed dummy settings through both root and `/api` URLs. Unauthenticated log GET returned a persisted dummy bearer header. No real secret was read.

**Fix:** Require authenticated integration-management permissions on every route, restrict settings mutations and retries, mask secrets in responses, and redact authorization/cookies before logging. Review existing log retention and credential rotation after addressing access.

### F02 — Critical: the SPA fallback permits unauthenticated file traversal

**Location:** [main.py, line 283](../backend/app/main.py#L283).

The fallback joins a request-controlled path to `frontend/dist` and serves a matching file without checking resolved-path containment.

**Reproduced:** An unauthenticated in-process request to `/..%2f..%2fREADME.md` returned 200 with bytes matching the repository-root README, outside `frontend/dist`. Exposure depends on this fallback being mounted and reachable. Reverse-proxy filtering was not tested.

**Fix:** Resolve and enforce containment under the static root, or make the fallback serve only `index.html` for approved frontend paths. Add encoded traversal tests without accessing sensitive files.

### F03 — High: newly merged label response fields cause 500 errors

**Locations:** [label serializer, line 1489](../backend/modules/warehouse/service.py#L1489), [pending-label serializer, line 3780](../backend/modules/warehouse/service.py#L3780), [document-item model](../backend/modules/warehouse/model.py#L331).

Commit `5130a7ea` reads `document_item.pack_type`, `document_item.unit_per_pack`, `item.pack_type` and `item.unit_per_pack`. Those attributes do not exist on `WarehouseDocumentItem`. Packaging is stored in `meta_json`; the existing document-item serializer already reads it there at [line 1903](../backend/modules/warehouse/service.py#L1903).

**Reproduced:** Printed-label GET and a pending-print document GET returned 500; the service raised `AttributeError: 'WarehouseDocumentItem' object has no attribute 'pack_type'`. This occurs with ordinary persisted receipt items, including items whose packaging metadata exists.

Label printing/reprinting commits before calling the failing response serializer: see [labels.py, line 349](../backend/modules/warehouse/services/labels.py#L349). The isolated print probe created one label and then raised the same `AttributeError`; default label-setting lookup was stubbed to keep that probe independent of the configured database. A failed response can therefore follow an already committed operation; blindly retrying can repeat work. The result is recorded in the accompanying JSON.

**Fix:** Read packaging from the established metadata representation and cover printed labels, pending labels, print/reprint and retry behavior with runtime tests. Python syntax checks cannot detect missing ORM attributes.

### F04 — High: admin feature updates and deletes can run without login

**Locations:** [features router, line 53](../backend/modules/platform/features/router.py#L53), [admin router, line 24](../backend/admin_api/routes.py#L24), [configuration](../backend/core/config.py#L38).

Feature PATCH/DELETE lack route-level authentication/permission dependencies. They depend on an optional global superuser guard, disabled in the reviewed configuration and by default. Several admin read endpoints similarly lack their own guard.

**Reproduced:** An unauthenticated feature PATCH returned 200 and changed the isolated record; DELETE returned 204 and removed it.

**Fix:** Add explicit feature view/update/delete permissions and an appropriate authenticated admin boundary. Configuration switches should not be the only protection for state-changing administration routes.

### F05 — High: warehouse scope is missing from several operational APIs

**Locations:** [physical scan router](../backend/modules/warehouse/routers/physical_scan_router.py#L27), [inventory-count router](../backend/modules/warehouse/routers/inventory_count_router.py#L88), [QI router](../backend/modules/warehouse/routers/quality_inspections_router.py#L28).

Module permission checks do not establish access to a particular warehouse. Physical scan and inventory-count operations do not consistently intersect lists with user scope or validate the warehouse of an object loaded by UUID. QI, label, standalone return/supplier-return and operational-report routes also have gaps by source inspection. A caller-controlled warehouse filter is not authorization.

**Reproduced:** A non-superuser whose resolved warehouse set was exactly `{W0}` created a physical-scan session in `W1` (201), read it (200), created a `W1` inventory-count document (201), read it (200), and read `W1` QI rows (200). The label data-read probe was blocked by F03's serializer failure, so cross-warehouse label exposure is source evidence, not a successful runtime read.

**Fix:** Pass actor scope into services, validate parent warehouse on every detail/mutation/export, and test foreign-warehouse denial. Existing orders, issues, inventory, task and transfer routes demonstrate the scope helpers that should be applied consistently.

### F06 — High: session revocation and account deactivation do not reliably stop API use

**Locations:** [session_idle.py, line 46](../backend/core/session_idle.py#L46), [permission loader](../backend/core/permissions.py#L63), [refresh](../backend/modules/platform/auth/service.py#L213).

The access-session checker searches only active, unexpired session rows and returns successfully when none matches. A revoked, expired or unknown nonempty `jti` therefore passes this check while the signed access token remains valid. The permission loader and superuser guard also do not reject inactive accounts, and refresh does not validate the current user's active status.

**Reproduced:** A revoked-session check returned without rejection. An inactive user's permission check remained allowed after clearing the permission cache. A controlled refresh probe also accepted an inactive account; the idle-only helper was stubbed in that probe to avoid SQLite timezone-conversion behavior. The absence of an active-user check is confirmed in the refresh source.

**Fix:** Reject unknown/revoked session IDs, reject inactive users centrally, and revoke sessions on deactivation. Cover root, `/api` and query-token image routes. Keep intentionally sessionless M2M credentials separate from user-session rules.

### F07 — High: stock quantity meanings disagree across reservations, transfers and ERP sync

**Locations:** [reservation availability](../backend/modules/warehouse/orders/stock_reservation_service.py#L345), [transfer balance update](../backend/modules/warehouse/services/transfers.py#L177), [ERP total](../backend/modules/warehouse/routers/sap_router.py#L1591), [pick balances](../backend/modules/warehouse/services/tasks.py#L855).

Reservations treat `available_qty` as physical stock and subtract allocations/blocks to calculate free quantity. Transfers check/decrement the physical field without protecting allocations. Pick confirmation clears allocation/block balances. ERP bin stock adds allocations and blocks to that same field to report `total_qty`.

**Reproduced:** With quantity 10 and allocation 8, a transfer of 3 succeeded, leaving quantity 7 and allocation 8. On the initial state, the ERP snapshot reported total 18 for the same quant whose reservation calculation treats physical quantity as 10.

**Fix:** Agree one physical/free/allocated/blocked contract, map ERP fields accordingly, and enforce reservation ownership under locks in all posting paths. Preserve unrelated reservations and blocks. Test partial operations and PostgreSQL concurrency before changing stock rules.

### F08 — High: MFA-enabled password login raises an undefined-name error

**Location:** [auth/service.py, line 203](../backend/modules/platform/auth/service.py#L203).

`login_outcome` uses `MfaService` in both the enrollment-required and challenge branches, but the class is not imported in this module. Its import in `mfa_routes.py` does not define it in the auth service.

**Reproduced:** A valid-user login path with an MFA-enforced policy raised `NameError: name 'MfaService' is not defined`. Password verification was stubbed solely to reach this branch with dummy credentials. The superuser/MFA-disabled paths do not exercise it.

**Fix:** Import the MFA service and exercise MFA enrollment and challenge login through `/login`, in addition to direct OTP endpoint tests.

### F09 — High: rotating the integration secret does not change accepted credentials

**Locations:** [rotation](../backend/modules/warehouse/integration/service.py#L68), [authentication registry](../backend/core/oauth2_m2m.py#L92).

Rotation writes a database setting, while OAuth authentication reads the independent process `CLIENT_STORE`. The token service also has usable source-defined fallback credentials when environment overrides are absent.

**Reproduced:** With a dummy registered client, the old secret remained accepted and the newly returned rotated secret was rejected.

**Fix:** Use an authoritative client registry with hashed secrets and coordinated rotation/revocation. Remove usable deployment defaults and test rotation through the token endpoint across workers.

### F10 — High: outbound delivery and retry APIs report success without delivery

**Locations:** [inbound reprocess](../backend/modules/warehouse/integration/service.py#L319), [outbound retry](../backend/modules/warehouse/integration/service.py#L332), [dispatch](../backend/modules/warehouse/integration/service.py#L345).

Reprocess and retry actions change status fields without replaying the operation. Dispatch marks `SENT_OK` even when all receivers fail. It does not honor `outbound_enabled` and tries fixed fallback receivers, including an external HTTP endpoint, beyond the configured receiver.

**Reproduced with network fully replaced:** Disabled outbound settings still resulted in four destination attempts. All attempts failed, but status became `SENT_OK`. Retry made zero network attempts and retained a successful status. Inbound reprocess marked a failed log `PROCESSED` without creating a business document.

**Fix:** Persist a truthful pending/failed state, perform durable replay with idempotency, honor the enable flag, and restrict destinations to explicit configuration. A real queue/worker should distinguish queued, delivered and exhausted retries.

### F11 — High: bin-code lookup cannot distinguish valid duplicate codes

**Locations:** [lookup](../backend/modules/warehouse/service.py#L726), [bin master validation](../backend/modules/platform/bin/service.py#L88).

Master data allows the same bin code in different storage locations, while `_get_bin_by_code` selects by code alone. It has no warehouse or storage-location argument.

**Reproduced:** The isolated hierarchy accepted two `B0` bins in different warehouses. The lookup selected the first existing bin; it could not express the intended warehouse. Consequences depend on the caller: legitimate operations may be rejected or an unintended stock location may be resolved.

**Fix:** Use bin UUIDs or warehouse/SLoc-qualified identity throughout scan and execution contracts. Do not impose global uniqueness without assessing existing business data.

### F12 — High: startup resets password-age history without a password change

**Location:** [main.py, line 74](../backend/app/main.py#L74).

Startup updates `password_changed_at` to now for missing timestamps and passwords older than 80 days. This defeats the normal age-based expiry policy and falsifies security history.

**Evidence:** Source inspection. Startup was deliberately not executed during this review.

**Fix:** Remove the timestamp rewrite from startup and use an explicit historical-data migration/reset policy. Keep schema changes in migrations.

### F13 — Medium: physical-inventory history and serial recount are broken by missing imports

**Locations:** [PI serializer](../backend/modules/warehouse/service.py#L1724), [recount lookup](../backend/modules/warehouse/services/physical_inventory.py#L469).

The serializer calls `json.loads` without importing `json`; its broad exception handler silently replaces valid history with `[]`. Serial recount references `MaterialSerial` without importing it when material/barcode matching fails.

**Reproduced:** One stored history event with counted serials returned zero history events and no counted serials. Serial recount raised `NameError: name 'MaterialSerial' is not defined`.

**Fix:** Correct the imports, avoid swallowing programming errors as empty history, and test history round trips plus serial-based recounts.

### F14 — Medium: several missing-entity cases return 500 rather than 404

**Locations:** [physical scan](../backend/modules/warehouse/services/physical_scan.py#L222), [supplier-return PDF](../backend/modules/warehouse/routers/supplier_returns_router.py#L105), [QI lookup](../backend/modules/warehouse/services/quality_inspections.py#L348), [exception constructor](../backend/modules/errors.py#L1).

Sixteen call sites construct `NotFoundError` with one argument; the constructor requires entity and identifier. The resulting `TypeError` escapes intended translation.

**Reproduced:** A missing physical-scan session and a missing supplier-return PDF returned 500. The ordinary missing supplier-return detail returned 404, demonstrating inconsistent error paths rather than a blanket routing failure.

**Fix:** Correct all affected call sites and test absent UUIDs, missing document numbers, missing lines and missing PDF/report targets.

### F15 — Medium: the enabled CAPTCHA check accepts arbitrary strings

**Location:** [captcha.py, line 22](../backend/core/captcha.py#L22).

The validator accepts any string of eight or more characters, plus explicit mock values, without provider verification. This remains true when the development skip flag is not enabled.

**Reproduced:** An arbitrary dummy string was accepted with `captcha_enabled=True`.

**Fix:** Configure real provider verification with fail-closed behavior for enabled CAPTCHA. Gate development mocks explicitly. Existing login rate limiting is not equivalent to CAPTCHA validation.

### F16 — Medium: a QI list GET writes records outside its requested warehouse

**Location:** [quality_inspections.py, line 260](../backend/modules/warehouse/services/quality_inspections.py#L260).

Every list request first scans for missing inspections across all QI-enabled warehouses and commits newly created rows. Warehouse/date/page filters apply afterward.

**Reproduced:** `GET /warehouse/quality-inspections?warehouse_code=W0` created a missing QI record for `W1` in the isolated database.

**Fix:** Create inspections in receipt processing or a controlled reconciliation job. Keep list GETs read-only and apply authorized scope before expensive scans. Add a read-only-request regression test.

### F17 — Medium: the mobile approval URL is not mounted

**Locations:** [mobile endpoint](../WMS/src/api/endpoints.ts#L95), [server route](../backend/modules/warehouse/routers/inventory_count_router.py#L404).

The APK calls `/inventory-count/documents/{id}/submit-for-approval`; the backend mounts `/submit-approval`.

**Reproduced:** The mobile path returned 404 for an existing isolated PI document. The checked-in mobile OpenAPI spec already documents the mismatch, so this gap is known but unresolved.

**Fix:** Align the client and server, retaining an explicit compatibility alias if required, then exercise mobile submission end to end. The saved post-adjustment contract also describes a required remarks body while the current route has no request body; reconcile that documentation during regeneration.

### F18 — Medium: authenticated reads still perform synchronous session writes on the event loop

**Locations:** [middleware](../backend/modules/platform/auth/session_idle_middleware.py#L53), [session touch](../backend/core/session_idle.py#L53).

The async middleware directly runs synchronous SQLAlchemy reads and commits `last_activity_at` for every active authenticated request. This blocks the event loop during database work and converts ordinary GET traffic into repeated session writes.

**Evidence:** Source inspection, not an endpoint load test. Earlier dashboard profiling measures projection services and excludes this middleware/authentication cost.

**Fix:** Move blocking database work off the event loop or use an async database path, and bound activity-write frequency while preserving the intended idle-timeout behavior. Measure complete authenticated HTTP latency under concurrency.

### F19 — Medium: some pagination still permits unbounded or preloaded work

**Locations:** [integration pagination](../backend/modules/warehouse/integration/router.py#L46), [operational reports](../backend/modules/warehouse/routers/ops_reports_router.py#L37).

Integration `limit` is bounded, but unbounded `page_size` overrides it. Operational reports materialize all matching records, calculate `len(rows)`, and slice in Python; requesting a small page therefore does not bound the database or serialization work.

**Reproduced:** An unauthenticated integration-log request with `page_size=1000000` was accepted with 200. No large dataset was created for the check. Report materialization is source evidence.

**Fix:** Use one bounded pagination resolver and apply SQL filtering/counting/offset/limit before hydration. Keep full exports as explicit on-demand operations with appropriate limits.

## API-family coverage

| Family | Review outcome |
|---|---|
| Login, refresh, MFA, password/session policies | Confirmed F06, F08, F12 and F15; existing admin/mobile portal restrictions have focused tests |
| Admin users, roles, permissions, features and hierarchy masters | Dependency inventory completed; feature mutation gap confirmed; global guard configuration matters |
| Approvals, approval tasks and entity timelines | Permission/ownership checks inspected; no additional confirmed defect in the exercised review scope |
| Dashboard and putaway | New read APIs and loading regressions remain covered by passing focused tests; middleware cost remains outside projection measurements |
| GR, materials, suppliers, storage units, imports and lookups | Routes/models inspected; existing isolated import/text/pagination tests executed; full receipt lifecycle against PostgreSQL not run |
| Labels and serials | Newly merged packaging regression confirmed; warehouse-scope gaps found by source inspection |
| Orders, reservations, issues and returns | Scoped order/issue entry points inspected; stock-accounting inconsistency confirmed; standalone legacy return scope needs correction |
| Bin, SLoc, Warehouse and Plant transfers | All four isolated order flows pass; reservation protection and ambiguous bin identity remain issues |
| Physical inventory and physical scans | Foreign-warehouse access, missing-record errors, history loss, serial recount failure and mobile submit mismatch confirmed |
| QI and supplier returns | Cross-warehouse QI reads and GET-driven writes confirmed; missing PDF failure confirmed |
| SAP/Oracle/OAuth, integration logs/settings/retries | Scope dependencies inventoried; public management APIs, ineffective rotation, misleading delivery status and quantity inconsistency confirmed |
| Operational and legacy generic reports | Warehouse authorization/materialization gaps inspected; generic `/reports/generate` is intentionally disabled in `ReportService.build`, so no successful legacy report export is claimed |

## Test and contract limitations

The existing 94 collectable tests produced **90 passed / 4 failed**:

1. Frontend-route redirect expected 307, got 200.
2. API-style workspace request expected 404, got 200.
3. Transfer mobile HTTP contract expected 200, got 403 in the combined run. All 20 transfer tests passed in a fresh process. This is order/cache-sensitive; it is not evidence that the normal endpoint always returns 403.
4. Warehouse permission-registration expectation omits the registered `warehouse.delete` permission.

Two other files, `tests/test_warehouse_ops.py` and `tests/test_workspace_dashboard.py`, failed collection because they import removed `modules.platform.level` code. Five untracked duplicate-copy test files were excluded. Six test files that use the operational `SessionLocal` were excluded from execution: goods-receipt dates, order/reservation/return/reissue, physical inventory, QI, stock reservation and warehouse-access acceptance flows.

The API Builder skill was read. `postman skills status` could not run: `command not found: postman`. Therefore no Postman CLI lint, skill update, collection run or cloud publishing occurred. Generated OpenAPI validation here means successful FastAPI schema generation and route/reference comparisons, not a passed external OpenAPI linter. The saved mobile spec intentionally covers only APK operations, not every admin/web endpoint.

No PostgreSQL race/concurrency test, load test, migration/schema-drift check, device test, dependency advisory scan or production penetration test was performed. Several posting paths, including PI adjustment, lack explicit row-lock/idempotency protection by source inspection; parallel confirmation remains an additional risk requiring dedicated PostgreSQL verification. The previous review's live-database counts were not reused as current measurements.

## Recommended sequence

1. Close public integration-management access and the filesystem escape. Protect admin feature writes.
2. Correct the just-merged label serializer regression, including committed-operation/retry behavior.
3. Enforce warehouse scope and session/account status consistently; repair MFA login and credential rotation.
4. Reconcile stock semantics, ERP totals, bin identity and posting locks with reservation ownership.
5. Make integration delivery/retries truthful and durable; repair PI history, recount, 404 paths and the mobile approval URL.
6. Remove startup password-age rewrites, replace mock CAPTCHA, finish bounded SQL pagination and authenticated-request performance testing.
7. Repair test collection/order dependence and run the excluded acceptance flows against a dedicated test database before release.
