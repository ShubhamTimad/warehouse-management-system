# Dashboard and putaway loading changes — 9 December 2026

## Behavior

The dashboard uses a compact read-only projection instead of the previous 11 foreground plus 9 background operational requests. The summary provides KPI/badge counts, daily reservation/GR/movement buckets, and stock-classification counts. Existing chart date selectors, navigation links and material filters remain in use. Counts cover the selected authorized warehouse set rather than a truncated operational list.

Material alerts are fetched a page at a time from the backend. The shared header gets a small warehouse/plant catalog. Workspace drafts retain their existing separate request. Thus “one summary request” describes the replacement for the 20-request prefetch; it does not mean the entire application loads in one HTTP request.

Putaway reads a document-paginated queue. Search, date, status and warehouse filters are applied before paging. One page contains whole documents and their material lines, so page boundaries cannot split a GR's tasks. The list retains document-level tab counts. An open document's sibling lines are retained if partial confirmation moves that document out of the Open tab; these retained rows are excluded from the visible paginated list.

Destination suggestions load only when a task opens. They contain compact existing-material stock and empty-bin options for that task's warehouse. The two unconditional 2,000-row inventory/bin requests have been removed. Confirmation reloads the current queue and updates summary counts, rather than refreshing all inventory and unrelated modules.

### Further reductions after the initial implementation

The first implementation still queried scan history separately for every returned task, despite loading the scan relationship too. The queue now reads the page's valid scans in one ordered query and supplies them to the existing serializer. The normal scan/confirmation path continues to query fresh scan data directly. Bin suggestions no longer load task scan history.

Dashboard aggregation now combines bin counts, combines transfer movement groups, and derives totals from the chart buckets already read. Pending-putaway counts skip scan/draft progress checks because those checks do not affect whether a document is closed. Material alerts reuse classification counts for their pagination total.

Screens other than Dashboard request `include_charts=false` for sidebar counts. Chart calculations run when Dashboard opens. Full and count-only responses have separate permission/warehouse-scoped cache keys and include an `includes_charts` marker; full charts remain the API default.

Concurrent identical workspace reads share one pending HTTP request, including duplicate effect runs in development's React Strict Mode. Sharing is scoped to the access token and URL, applies only to the selected loading APIs and drafts, and ends when the request completes. Successful writes clear pending-read sharing so post-confirmation refreshes can fetch fresh data immediately. Existing callers without the opt-in retain their behavior.

On a first visit without a saved warehouse, dashboard and inbound loading wait for the header's default warehouse selection, avoiding an all-warehouse fetch followed immediately by a warehouse-specific fetch. Navigating between operational screens reuses existing sidebar counts rather than repeatedly requesting full chart data.

Exports fetch all matching queue pages only when Export is requested. Draft-linked requests restrict the queue to the current user's saved document, and saved drafts contribute to In Progress status. Failed reads surface errors rather than silently turning failures into an empty response.

## New additive read APIs

| API | Purpose |
|---|---|
| `GET /dashboard/overview?warehouse_code=...` | Counts and grouped chart buckets, permission/warehouse scoped |
| `GET /dashboard/overview?warehouse_code=...&include_charts=false` | Sidebar counts without chart/classification work |
| `GET /dashboard/material-attention?warehouse_code=...&status=all&show_all=false&page=1&page_size=5` | Stock alerts with SQL filtering, totals and paging |
| `GET /dashboard/catalog` | Permitted warehouse/plant choices for the shared header |
| `GET /warehouse/putaway/queue?warehouse_code=...&search=...&status=all&page=1&page_size=10` | Read-only document-paged tasks and receipt metadata |
| `GET /warehouse/putaway/tasks/{task_id}/bin-options` | Task-specific destination suggestions |

Queue optional filters: `from_date`, `to_date`, `document_id`, and current-user-owned `draft_id`. Status values: `all`, `open`, `in_progress`, `closed`. Page size is bounded to 100. Existing list, scan, draft, confirmation, legacy summary and task-sync APIs remain available. No database migration is required.

Task creation already takes place during the receipt/label workflows. Opening the dashboard or queue no longer calls the legacy task-sync write endpoint. That endpoint remains available for legacy clients or recovery of historical data missing its expected tasks. Existing task-scan and stock-confirmation validation rules were not changed.

Overview caches expire after 15 seconds when Redis is configured. Keys include resolved warehouse scope and permission set. Successful warehouse/integration/admin writes invalidate the overview cache; cache operations use the existing fail-open behavior. Redis is optional. The old cache and business APIs remain available.

Operational lists previously supplied by dashboard prefetch now load when their own screens open. Stock lookups needed by order/reservation creation or details are requested at that point. Warehouse switching discards obsolete dashboard and queue responses.

## Verification

- 57 targeted backend tests pass, including query-count bounds for 30 task lines, matching full/count-only results, fresh valid scan results, distinct cache entries, loading regressions, transfer execution, permissions, existing pagination contracts, Plant transfers, SAP integration and admin-login restrictions.
- Nine Node tests cover the real API client's concurrent fetch sharing, independent login authorization, fresh reads after writes, opt-in/cancellation compatibility, request failure/retry, and partial-putaway sibling retention/page isolation.
- Vite production build passes.
- PostgreSQL compatibility checks used a read-only transaction; no stock, tasks or orders were created or modified.
- Returned overview, queue and alert business data were compared against the previous committed implementation on the local PostgreSQL snapshot and matched. The comparison excluded generation timestamps, the new `includes_charts` marker and ordering of daily movement buckets. The queue retained all 24 task lines/about 38.6 KB; payload reduction was not achieved by dropping fields or lines.
- The following measurements exclude authentication, HTTP transport, Redis and browser rendering. Each warm timing is the median of three reads after an initial read, on the same small local snapshot. They are not production load-test results or promised latency.
- Browser/device interaction was not exercised. Existing unrelated review findings and test-collection problems are not fixed by this performance change.

| Projection | Previous SQL queries | Current SQL queries | Previous warm service time | Current warm service time |
|---|---:|---:|---:|---:|
| Full dashboard | 13 | 8 | 12.6 ms | 9.0 ms |
| Sidebar counts | Full dashboard work | 6 | — | 7.1 ms |
| Putaway page, 24 task lines | 30 | 6 | 31.2 ms | 19.6 ms |
| Material alerts page | 3 | 2 | 3.7 ms | 2.6 ms |

Commands:

```bash
python3 -m pytest tests/test_workspace_loading.py tests/test_transfer_orders.py tests/test_permissions.py backend/tests/test_api_pagination.py backend/tests/test_transfer_orders_plant.py backend/tests/test_sap_integration.py backend/tests/test_admin_login_restriction.py -q
node --test frontend/tests/*.test.mjs
cd frontend && npm run build
```

To measure the current projections on your own database without modifying operational data:

```bash
python3 scripts/profile_workspace_loading.py
python3 scripts/profile_workspace_loading.py --warehouse-code P01-WH01
```

The script uses the existing database configuration, enforces a PostgreSQL read-only transaction, and prints query counts, service timings and payload sizes. Without a warehouse argument, it selects the warehouse with the most putaway tasks. It does not exercise HTTP authorization or user-specific saved-draft status. Its single-read timings can include SQL/ORM compilation overhead and should not be compared directly to the warm medians above.

Deploy the updated backend and frontend together. In development, reload/restart the backend if automatic reload is not enabled, then refresh the web app. Building the frontend updates `frontend/dist`, which the existing deployment configuration serves.
