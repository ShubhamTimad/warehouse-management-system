# Dashboard and putaway loading changes — 9 December 2026

## Behavior

The dashboard uses a compact read-only projection instead of the previous 11 foreground plus 9 background operational requests. The summary provides KPI/badge counts, daily reservation/GR/movement buckets, and stock-classification counts. Existing chart date selectors, navigation links and material filters remain in use. Counts cover the selected authorized warehouse set rather than a truncated operational list.

Material alerts are fetched a page at a time from the backend. The shared header gets a small warehouse/plant catalog. Workspace drafts retain their existing separate request. Thus “one summary request” describes the replacement for the 20-request prefetch; it does not mean the entire application loads in one HTTP request.

Putaway reads a document-paginated queue. Search, date, status and warehouse filters are applied before paging. One page contains whole documents and their material lines, so page boundaries cannot split a GR's tasks. The list retains document-level tab counts. An open document's sibling lines are retained if partial confirmation moves that document out of the Open tab; these retained rows are excluded from the visible paginated list.

Destination suggestions load only when a task opens. They contain compact existing-material stock and empty-bin options for that task's warehouse. The two unconditional 2,000-row inventory/bin requests have been removed. Confirmation reloads the current queue and updates summary counts, rather than refreshing all inventory and unrelated modules.

Exports fetch all matching queue pages only when Export is requested. Draft-linked requests restrict the queue to the current user's saved document, and saved drafts contribute to In Progress status. Failed reads surface errors rather than silently turning failures into an empty response.

## New additive read APIs

| API | Purpose |
|---|---|
| `GET /dashboard/overview?warehouse_code=...` | Counts and grouped chart buckets, permission/warehouse scoped |
| `GET /dashboard/material-attention?warehouse_code=...&status=all&show_all=false&page=1&page_size=5` | Stock alerts with SQL filtering, totals and paging |
| `GET /dashboard/catalog` | Permitted warehouse/plant choices for the shared header |
| `GET /warehouse/putaway/queue?warehouse_code=...&search=...&status=all&page=1&page_size=10` | Read-only document-paged tasks and receipt metadata |
| `GET /warehouse/putaway/tasks/{task_id}/bin-options` | Task-specific destination suggestions |

Queue optional filters: `from_date`, `to_date`, `document_id`, and current-user-owned `draft_id`. Status values: `all`, `open`, `in_progress`, `closed`. Page size is bounded to 100. Existing list, scan, draft, confirmation, legacy summary and task-sync APIs remain available. No database migration is required.

Task creation already takes place during the receipt/label workflows. Opening the dashboard or queue no longer calls the legacy task-sync write endpoint. That endpoint remains available for legacy clients or recovery of historical data missing its expected tasks. Existing task-scan and stock-confirmation validation rules were not changed.

Overview caches expire after 15 seconds when Redis is configured. Keys include resolved warehouse scope and permission set. Successful warehouse/integration/admin writes invalidate the overview cache; cache operations use the existing fail-open behavior. Redis is optional. The old cache and business APIs remain available.

Operational lists previously supplied by dashboard prefetch now load when their own screens open. Stock lookups needed by order/reservation creation or details are requested at that point. Warehouse switching discards obsolete dashboard and queue responses.

## Verification

- 54 targeted backend tests pass, including loading regressions, transfer execution, permissions, existing pagination contracts, Plant transfers, SAP integration and admin-login restrictions.
- Two Node tests cover partial-putaway sibling retention, page isolation and server update replacement.
- Vite production build passes.
- PostgreSQL compatibility checks used a read-only transaction; no stock, tasks or orders were created or modified.
- On the local snapshot, the uncached summary executed 13 SQL queries and returned about 4.7 KB; the alerts page returned five rows/about 0.94 KB; the queue returned 24 task lines belonging to the requested document page/about 38 KB. Observed service timings were roughly 126 ms, 7 ms and 168 ms respectively. These are small-dataset local measurements, not production load-test results or promised latency.
- Browser/device interaction was not exercised. Existing unrelated review findings and test-collection problems are not fixed by this performance change.

Commands:

```bash
python3 -m pytest tests/test_workspace_loading.py tests/test_transfer_orders.py tests/test_permissions.py backend/tests/test_api_pagination.py backend/tests/test_transfer_orders_plant.py backend/tests/test_sap_integration.py backend/tests/test_admin_login_restriction.py -q
node --test frontend/tests/putaway-queue-state.test.mjs
cd frontend && npm run build
```

Deploy the updated backend and frontend together. In development, reload/restart the backend if automatic reload is not enabled, then refresh the web app. Building the frontend updates `frontend/dist`, which the existing deployment configuration serves.
