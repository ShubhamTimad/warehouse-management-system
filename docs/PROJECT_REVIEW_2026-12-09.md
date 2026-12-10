# WMS project review — 9 December 2026

The project has substantial working warehouse functionality, but confirmed security and stock-integrity defects need attention before treating it as production-ready. The most urgent issue is an unauthenticated file-read vulnerability in the backend SPA fallback. Stock reservation enforcement and session revocation also need correction.

This is a repository-wide architectural review with targeted source inspection, local reproductions, isolated tests, a web production build, and read-only local PostgreSQL checks. It is not an exhaustive audit of every handler, a penetration test of the deployed service, or a dependency vulnerability scan. Application code was not changed. This report is the only repository artifact added by the review.

## 1. Current architecture and functional coverage

| Area | Current implementation | Assessment |
|---|---|---|
| Backend | FastAPI, Pydantic, synchronous SQLAlchemy sessions; root API plus an `/api` mounted alias; 273 OpenAPI paths and 337 documented HTTP operations in the root schema | Broad coverage; duplicated route mounting and middleware behavior need regression coverage |
| Database | PostgreSQL, Alembic head `073_transfer_orders`; hierarchy, masters, documents, quants, movement ledger, tasks, reservations, scan sessions and integration logs | Local schema includes every loaded ORM table/column; this does not establish all constraints, types or data relationships are correct |
| Web | React 18, Vite 5, Tailwind 4, Radix UI; operator workspace and admin portal | Production build passes; large eagerly loaded modules and client-side list caps limit scalability |
| Mobile | React Native/TypeScript; authentication, printing, putaway, inventory, direct transfers, issues, returns and physical counting | Current type-check fails; existing client has no references to the new `/transfer-orders` API |
| Security | JWT access/refresh tokens, MFA, permission catalog, role/plant/warehouse scope, idle-session middleware, login throttling, SQLAdmin | Useful infrastructure exists, but individual enforcement gaps undermine it |
| Warehouse execution | GR, consolidated QI, labels, putaway, stock inquiry, maps, orders/reservations, issues/returns, four transfer types and physical inventory | Functional depth is substantial; stock availability rules differ across services |
| Transfer orders | Web draft/release planning, bin-first stock/material selection, persisted scans, partial execution, retries, Bin/SLoc confirmation and Warehouse/Plant dispatch/receipt | Focused transfer tests pass independently; concurrency and reservation semantics need broader tests |
| External integration | SAP/Oracle-compatible endpoints, OAuth client credentials, inbound/outbound logs, integration settings and secret rotation | Secret rotation is disconnected from authentication; request logging retains credentials |
| Caching | Redis JSON read caching with TTL, cache invalidation and database fallback | Appropriate fail-open pattern; invalidation scans resource prefixes rather than narrowly affected keys |
| Deployment | Compose services for PostgreSQL, Redis, backend, Nginx web, pgAdmin and mock ERP | Existing dist can bypass frontend compilation; public defaults and health checks need deployment-specific controls |
| Tests | Root pytest tests, backend unit tests and DB-backed acceptance scripts; one mobile render test | Test collection and combined execution are not clean; no tracked GitHub Actions workflow was found |

Runtime composition is in [backend/app/main.py](../backend/app/main.py), [app API routes](../backend/app_api/routes.py), [admin API routes](../backend/admin_api/routes.py) and [warehouse routers](../backend/modules/warehouse/router.py). `backend/app_api/deps.py` is empty; warehouse service injection lives in `backend/modules/warehouse/routers/common.py`.

The physical hierarchy is Plant → Warehouse → Storage Location → Bin, with optional Rack grouping. Live physical stock is represented by `inventory_quants`; `allocated_qty` and `blocked_qty` distinguish unavailable portions. Operational documents/tasks and movement transactions provide execution records. Physical scan sessions record observations, while the separate inventory-count document workflow owns adjustment posting.

## 2. Confirmed findings, ordered by urgency

### R1 — Critical: unauthenticated reads outside the frontend directory

**Location:** [backend/app/main.py:274](../backend/app/main.py:274).

The SPA fallback appends a request-controlled path to `FRONTEND_DIST_DIR` and returns the resulting file without resolving and verifying containment. Encoded parent-directory segments can escape `frontend/dist`.

**Reproduction:** An unauthenticated in-process ASGI request to `/..%2f..%2fREADME.md` returned HTTP 200. Its bytes exactly matched the repository-root README outside the permitted frontend directory. No secret files were requested. The same filesystem escape can expose other readable application files, including configuration, when this handler is reachable and `frontend/dist` exists. Reverse-proxy normalization was not tested; the backend application itself is vulnerable.

**Action:** Resolve paths and require them to remain within the intended static root, or remove arbitrary file serving from the fallback and serve only `index.html` for approved SPA routes. Add encoded traversal regression tests. Review exposure of the backend port before deploying the current handler.

### R2 — High: transfer execution can consume reserved stock

**Locations:** [transfers.py:161](../backend/modules/warehouse/services/transfers.py:161), [transfers.py:177](../backend/modules/warehouse/services/transfers.py:177), [stock_reservation_service.py:344](../backend/modules/warehouse/orders/stock_reservation_service.py:344).

Reservation creation calculates free stock as physical quantity minus allocations and blocks. Transfer execution checks only `available_qty`, which represents physical stock in this accounting model, and subtracts from it without protecting existing allocations.

**Isolated reproduction:** Starting with physical quantity 10 and allocated quantity 8, a transfer of 3 succeeded. Source stock ended at physical 7 with allocation still 8. No live stock was moved for this reproduction.

Issue confirmation has an additional inconsistency: [tasks.py:655](../backend/modules/warehouse/services/tasks.py:655) clears allocation/block balances and treats the entire physical quantity as issueable. This needs reconciliation with reservation ownership and blocked-stock rules.

**Action:** Define one stock-availability policy, enforce it under row locks across transfer/pick/reservation services, and release only the reservation actually consumed. Test transfers against reserved and blocked stock, including parallel requests.

### R3 — High: revoked server sessions are not rejected for access-token use

**Location:** [backend/core/session_idle.py:39](../backend/core/session_idle.py:39).

The session checker queries only active, unrevoked session rows. If no row matches a token's `jti`, it returns successfully. Revoked, expired and unknown session IDs therefore bypass this session check while a signed access token is still valid. An idle timeout revokes the row and rejects the first request, but a subsequent request can take the missing-row return path.

**Reproduction:** The access-session checker accepted a deliberately revoked session in an isolated SQLite database without raising a rejection.

**Action:** Reject nonempty session IDs that do not resolve to an active session, while explicitly separating intentionally sessionless M2M credentials and any legacy-token transition. Test logout, idle expiry, token reuse and disabled users across both root and `/api` routes.

### R4 — High: physical inventory scan APIs lack warehouse authorization

**Locations:** [physical_scan_router.py:43](../backend/modules/warehouse/routers/physical_scan_router.py:43), [physical_scan.py:181](../backend/modules/warehouse/services/physical_scan.py:181).

Physical scan routes check module permission, but session list/detail/count/delete/report service calls do not consistently receive or enforce the current user's permitted warehouses. The list's warehouse filter is optional and caller-controlled. UUID lookup is also not an authorization boundary.

**Evidence:** Source inspection: `list_sessions` selects scan sessions without user scope, and detail/mutation services load sessions by ID. There is no warehouse-permission helper in this service. A live cross-user operation was not attempted.

**Action:** Check the session warehouse for every operation and intersect list/report filters with allowed warehouses. Cover cross-warehouse read, create, count, completion, deletion and export in isolated authorization tests.

### R5 — High: integration secret rotation does not rotate accepted credentials

**Locations:** [integration/service.py:68](../backend/modules/warehouse/integration/service.py:68), [oauth2_m2m.py:92](../backend/core/oauth2_m2m.py:92).

The admin rotation action saves a new secret to database settings. The OAuth authenticator reads a separate process-level `CLIENT_STORE`, initialized from environment values or built-in defaults, and never reads that rotated setting.

**Isolated reproduction:** After rotation, authentication still accepted the old registry secret and rejected the new secret returned by rotation. No real credential values or tokens were emitted by the check.

**Action:** Use one authoritative client registry, store secret hashes, remove usable fallback production secrets, and make rotation update/revoke the actual accepted credential. Test this through the token endpoint.

### R6 — High: mobile credentials and tokens are sent to a fixed HTTP endpoint

**Location:** [WMS/src/api/config.ts:4](../WMS/src/api/config.ts:4).

The mobile API base URL is a hard-coded remote `http://` address. Its Axios interceptor attaches bearer tokens to requests. Login and authenticated API traffic are therefore configured without transport encryption. Tokens are also persisted in AsyncStorage.

**Evidence:** Source configuration only; the remote server was not contacted.

**Action:** Use environment-specific HTTPS configuration and platform-protected token storage. Validate release-build networking and certificate behavior on a device.

### R7 — High: application startup falsifies password-age timestamps

**Location:** [backend/app/main.py:72](../backend/app/main.py:72).

Every startup updates `users.password_changed_at` to the current time for null values and passwords older than 80 days. No password change occurs. The normal password-age policy defaults to 90 days in [password_policy.py:68](../backend/core/password_policy.py:68).

**Impact:** Restarts can reset the password-age clock for passwords that should expire, and the recorded security history becomes inaccurate.

**Action:** Remove this update from application startup. Handle genuinely missing historical timestamps with an explicit migration and force-reset policy. Keep startup schema mutations in Alembic rather than ad hoc DDL.

### R8 — High: bin-code uniqueness and operational lookup disagree

**Locations:** [bin/service.py:88](../backend/modules/platform/bin/service.py:88), [warehouse/service.py:609](../backend/modules/warehouse/service.py:609).

Master validation scopes bin-code uniqueness to a storage location. Operational `_get_bin_by_code` filters only by code and takes one matching row, without warehouse/SLoc scope. The local database already contains one code with multiple bin records.

**Impact:** A valid bin in a different location can resolve to the wrong row. Subsequent validation may reject a legitimate operation or use an unintended location, depending on the caller.

**Action:** Use bin UUIDs or warehouse/SLoc-qualified lookups throughout execution and QR contracts. Alternatively enforce global code uniqueness only if that matches the business rules, after migrating duplicates. Test repeated bin codes across warehouses.

### R9 — Medium: integration logs retain bearer headers unredacted

**Location:** [integration/service.py:110](../backend/modules/warehouse/integration/service.py:110).

`safe_headers` makes headers JSON-serializable but does not redact sensitive values. The API passes request headers to the logger and log records can be returned from the integration log APIs.

**Isolated reproduction:** A dummy `Authorization: Bearer dummy-review-token` value remained unchanged in the persisted log row. No real credential was used.

**Action:** Redact authorization, cookies and secret-bearing fields before persistence, restrict log access, and review retention and existing records. Serialization safety is distinct from credential redaction.

### R10 — Medium: physical scan missing-entity paths raise 500

**Locations:** [physical_scan.py:222](../backend/modules/warehouse/services/physical_scan.py:222), [modules/errors.py:1](../backend/modules/errors.py:1).

Several physical scan service branches construct `NotFoundError` with one argument, but its constructor requires entity and identifier.

**Isolated reproduction:** Looking up an absent scan session raised `TypeError: NotFoundError.__init__() missing 1 required positional argument: 'id_'`. The router's generic translation produces an internal error instead of the expected 404.

**Action:** Correct all affected call sites and add missing session/line/report tests. The transfer-order service already uses the correct two-argument form.

### R11 — Medium: Docker can deploy stale frontend artifacts

**Locations:** [frontend/Dockerfile:15](../frontend/Dockerfile:15), [docker-compose.yml](../docker-compose.yml).

The frontend Dockerfile skips dependency installation and compilation whenever `dist/index.html` exists. Compose additionally mounts host `frontend/dist` over the image's frontend output. Rebuilding containers can therefore continue serving stale JS even after source changes.

**Action:** Build a versioned artifact from the intended source revision in CI, copy it into the image, and remove the production bind mount. If resource constraints require prebuilt assets, verify their source revision explicitly. Backend health currently checks `/docs`, which does not establish database readiness.

### R12 — Medium: transfer order lists silently stop at 500 records

**Locations:** [transfer-orders-view.jsx:119](../frontend/src/features/transfer/transfer-orders-view.jsx:119), [plant-transfer-orders-view.jsx:70](../frontend/src/features/transfer/plant-transfer-orders-view.jsx:70).

Both screens fetch `limit=500` once and paginate/filter the returned array. Totals and searches describe only that subset. Older orders become invisible after the dataset grows past the cap, although the API supports offset-based listing.

**Action:** Use server pagination/filtering with authoritative totals, or explicitly retrieve all pages for a bounded lookup use case. Add a test with more than 500 orders.

### R13 — Medium: mobile TypeScript validation fails

**Location:** [WMS/src/components/common/ListPanel.tsx:19](../WMS/src/components/common/ListPanel.tsx:19).

`refreshControl` is declared as a generic `React.ReactElement`; passing it to `FlatList` at line 45 fails TS2769 because the installed types require a refresh-control element with compatible props.

**Action:** Type the prop using the corresponding FlatList/RefreshControl prop type and require mobile type-checking in CI. This is a type-check failure, not evidence of a tested runtime crash.

## 3. Database snapshot

Checks used a read-only PostgreSQL transaction and were rolled back. No order, stock, account, permission or migration was changed.

| Check | Result |
|---|---|
| Alembic repository head | `073_transfer_orders` |
| Local database revision | `073_transfer_orders` |
| Database tables | 85 |
| ORM tables after importing the full application | 68 |
| Missing mapped tables | 0 |
| Missing mapped columns | 0 |
| Quants with negative physical quantity | 0 |
| Bin codes appearing more than once | 1 |
| Materials / warehouses | 21 / 6 |
| Transfer order statuses | 1 COMPLETED, 3 RELEASED, 1 DRAFT |

The 17 tables outside the fully loaded ORM registry are not automatically obsolete. They need classification before any cleanup. This review did not perform ledger-to-quant reconciliation, reservation-to-quant reconciliation across all records, schema type/index equivalence, backup restoration, or data deletion.

## 4. Verification results

| Verification | Result |
|---|---|
| Root application OpenAPI generation | Pass: 273 paths, 337 operations; schema generation only, not an endpoint-by-endpoint smoke test |
| Web production build | Pass: 2,074 modules; output directed to `/tmp/wms-review-20261209-dist` |
| Root/backend pytest collection | Fails: 88 tests collected with 2 collection errors |
| Collectable tests excluding live-DB modules | 77 passed, 4 failed, 9 warnings across 20 files |
| Focused transfer tests in a separate process | 20 passed |
| Mobile TypeScript check | TS2769 in `ListPanel.tsx` |
| Mobile Jest | Attempted; did not finish and was interrupted after producing no output. Not counted as pass or fail |
| Native Android/iOS builds | Not run |
| Read-only local PostgreSQL check | Pass for the limited schema/snapshot checks above |
| Security/stock reproductions | README directory escape, reserved-stock transfer, revoked-session acceptance, ineffective rotation, unredacted dummy header and missing-session TypeError reproduced locally |

The two collection errors are imports of removed `modules.platform.level` from `tests/test_warehouse_ops.py` and `tests/test_workspace_dashboard.py`.

The four combined-run failures are:

1. `test_workspace_html_request_redirects_to_frontend_when_dist_serving_disabled`: expects redirect; receives 200.
2. `test_workspace_api_request_still_returns_not_found_without_frontend_dist`: expects 404; receives 200.
3. `test_mobile_http_contract`: receives 403 in the combined run, but passes when the transfer file runs alone. The global permission cache and reused user/version IDs across SQLite fixtures are the likely source; root-cause isolation beyond the standalone comparison was not completed.
4. `test_warehouse_permissions_are_registered_by_rbac_sync`: expected permission set does not include the now-registered `warehouse.delete`.

Tests importing `SessionLocal` were deliberately excluded from execution because some acceptance tests seed and commit against the configured database. They must be moved to a dedicated test database before routine CI execution. No dependency installation or external package advisory scan was performed.

## 5. Maintainability, performance and product gaps

- **Large modules:** `warehouse/service.py` has 3,787 lines, `warehouse-workspace.jsx` 2,344, the main transfer-order view 1,312, and shared transfer UI 905. Services have been extracted, but façade/helper coupling and feature orchestration remain large. Split by bounded workflow without changing contracts first.
- **Transaction ownership:** The transfer-order layer wraps legacy services in `FlushSession` so nested `commit()` calls flush instead. This preserves atomic order posting in focused tests, but it is fragile if service side effects assume a committed transaction. Prefer explicit outer transaction ownership and commit-free domain services.
- **Broad locks:** Transfer posting locks source/destination warehouse rows and every quant in the source warehouse. This serializes unrelated work within a warehouse. Narrow locks to affected source/destination grains with deterministic ordering, then test concurrency on PostgreSQL.
- **JSON execution state:** Transfer lines, scans and retry history share one JSON object. Row locks protect the update, but SQL-level constraints, line-level reporting, growing payload size and fine-grained audit queries are limited. Normalize if order volume or audit requirements justify it.
- **Stock semantics:** Standardize physical/free/allocated/blocked quantities and document ownership of reservations. UI wording alone cannot fix different service calculations.
- **Web loading:** The build reports a main chunk around 1.23 MB and a vendor chunk around 729 KB before compression. Admin is imported both statically and dynamically, defeating that lazy boundary. Split major workflow routes and keep PDF/scanner loading on demand.
- **Web token storage:** Browser tokens are stored in localStorage. This makes XSS prevention and a clear CSP important; review whether the deployment should use a more restrictive session design.
- **Deployment defaults:** Compose contains development-oriented database/pgAdmin defaults, exposes backend/pgAdmin/mock ERP ports, and has no TLS termination in the checked-in Nginx template. Whether an external gateway supplies TLS is unknown. Remove demo services and apply production credentials/network restrictions explicitly.
- **Build reproducibility:** Python requirements use broad lower bounds without a lock. Frontend and mobile have lockfiles, but the Docker shortcut bypasses their normal build verification. Pin and test the release dependency set.
- **Mobile transfer scope:** Existing mobile services use direct bin/SL transfer endpoints. No `/transfer-orders` references were found in `WMS/src`. This matches the earlier API-only scope, but the new web order workflow is not yet wired into the checked-in mobile UI.
- **Testing/CI:** The web package exposes dev/build/preview scripts but no test/lint script. The mobile repository has one render test. Add CI with backend isolation, PostgreSQL stock/concurrency tests, web checks and mobile type-checks. Preserve examples/Postman tests as integration aids, not a substitute for automated assertions.
- **Documentation:** Existing implementation notes remain useful architecture references, but passing targeted tests and having migration head applied do not establish production readiness. Reconcile any older architecture claims with current code and the findings above.

## 6. Recommended implementation order

1. Close the SPA filesystem escape and add unauthenticated traversal tests.
2. Enforce reservation/block rules, reject revoked sessions, add physical-inventory warehouse scope, and correct OAuth credential rotation. Remove the startup password-age rewrite.
3. Resolve ambiguous bin identity and redact integration credentials. Configure mobile HTTPS and secure token storage.
4. Repair test collection and expectations, isolate permission-cache fixtures, fix mobile types, and move DB-backed tests to a dedicated database.
5. Make frontend builds reproducible; add database-aware readiness and CI gates. Replace list caps with real pagination and narrow stock locks.
6. Complete mobile order execution when requested, then run device-level and PostgreSQL concurrency acceptance tests before release.

The functional foundation is useful, and the web build and focused transfer tests are healthy. The confirmed file-access, authorization/session, credential and stock-reservation defects take precedence over further UI expansion.
