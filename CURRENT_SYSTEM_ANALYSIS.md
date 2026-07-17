# Current System Analysis and Warehouse Management Blueprint

## Document Purpose

This document is the master blueprint for adding Warehouse Management to the existing enterprise platform. It separates:

- **Active**: mounted by the current FastAPI application and/or reachable in the current React application.
- **Partial**: mounted or visible, but disabled, empty, mismatched, or not production-ready.
- **Legacy**: retained in migrations, source files, generated API documentation, or the mobile prototype but not part of the current active runtime.
- **Reference**: the SAPUI5 project under `www/`, used as the source of Warehouse Management business requirements.

### Explicit Scope Exclusion

The following domains were intentionally removed and are **not part of the future roadmap**:

- Asset Management
- Asset Masters
- Asset Orders / Physical Orders
- Asset Verification

Their old frontend pages, mobile screens, report definitions, permissions, migrations `030`-`047`, and historical references are documented only as **legacy remnants**. They are not recommended as future Warehouse modules.

## Repository Scope and Runtime Findings

| Folder | Finding |
|---|---|
| `backend/` | Active FastAPI, SQLAlchemy, Alembic, authentication, RBAC, users, org units, settings, approvals, tasks, audit, dashboard, email, and report infrastructure. |
| `frontend/` | Active React/Vite web shell and platform administration. It also contains unmounted-backend legacy asset/order pages. |
| `MobilityApp/` | React Native prototype. Its current screens and APIs are asset/order-oriented legacy code and are not aligned with the active backend contract. |
| `docs/` | Useful API and RBAC references, but several sections still describe removed asset/order functionality and are stale for current runtime composition. |
| `engin/` | The repository has `engin/`, not `engine/`. It is a Python virtual environment (`bin/`, `lib/`, `pyvenv.cfg`), not application architecture. |
| `www/` | Untracked SAPUI5 Warehouse reference project. Application JSON, controllers, routes, views, and OData entity names define warehouse requirements. `www/resources/` is vendored SAPUI5 framework code and not business-domain source. |

---

# 1. Current Active Platform

## Runtime Composition

The backend mounts:

- App API at `/`: authentication, MFA, approvals, audit timelines, dashboard, tasks, reports, and warehouse operations under `/warehouse/*`.
- Admin API at `/admin`: dashboard, users, org units/plants, features, approval workflows, workflow mappings, email templates, permissions, roles, settings, and warehouse hierarchy masters under `/admin/warehouses`, `/admin/storage-locations`, `/admin/storage-types`, and `/admin/bins`.
- `AdminAuditMiddleware`, `SessionIdleMiddleware`, and CORS middleware.
- Startup RBAC synchronization from `backend/modules/module_config.py`.

Asset, asset-master, and physical-order routers are not included in either active router aggregate.

## Active Module Matrix

| Module | Purpose | Backend implementation | Frontend implementation | Mobile implementation | Main tables |
|---|---|---|---|---|---|
| Users | User identity, profile, status, role and org-unit assignment | `platform/users`, `/admin/users` | Users list/create/view/edit | No active user-management UI | `users`, `user_roles`, `user_org_units` |
| Roles | Bundle permissions and org-unit scope | `platform/roles`, `/admin/roles` | Roles page and permission assignment | None | `roles`, `role_permissions`, `role_org_units`, `user_roles` |
| Permissions | Server-enforced action catalog | `platform/permissions`, `core/permissions.py` | Permission catalog and sync page; route/button guards | Not implemented in UI | `permissions`, `features`, `role_permissions` |
| Features | Group permissions into stable capabilities | `platform/features`; startup sync | Indirectly shown in permission/role UIs | None | `features`, `permissions` |
| Org Units | Hierarchical organization scope; current UI specializes type `PLANT` | `platform/org_units`, `/admin/org-units` | Plants page and assignment pickers | No active implementation | `org_units`, `user_org_units`, `role_org_units` |
| Warehouse Master Hierarchy | Plant-linked warehouse structure with import/export support | `platform/warehouse`, `platform/storage_location`, `platform/storage_type`, `platform/bin`; `/admin/warehouses`, `/admin/storage-locations`, `/admin/storage-types`, `/admin/bins` | No active React/Vite warehouse admin pages detected; APIs and Excel import/export are active | None | `warehouses`, `storage_locations`, `storage_types`, `bins` |
| Warehouse Operations | Normalized warehouse execution foundation for inquiry, labels, putaway, issue picking, returns/transfers inquiry, and physical inventory | `modules/warehouse`; `/warehouse/*` app API | No active React/Vite warehouse operations pages yet; `www/` SAPUI5 project remains the reference client | Existing React Native prototype is still legacy/reference only | `materials`, `material_batches`, `suppliers`, `storage_units`, `movement_types`, `inventory_quants`, `inventory_transactions`, `warehouse_documents`, `warehouse_document_items`, `warehouse_tasks`, `warehouse_task_scans`, `warehouse_labels`, `physical_inventory_documents`, `physical_inventory_items` |
| Authentication | Login, refresh, profile, password reset, server-side sessions | `platform/auth`, JWT helpers, password/rate-limit/session middleware | App/admin login, forgot/reset password, protected shells | Prototype stores tokens but uses a mismatched endpoint | `users`, `user_sessions`, `password_reset_tokens`, `settings` |
| MFA | TOTP setup and challenge verification | `platform/mfa`, `/auth/mfa/*`, auth policy hooks | MFA setup page; login flow supports challenges | Not implemented | `user_mfa`, `mfa_challenges`, `mfa_setup_tokens`, `auth_policies` |
| Settings | Password, auth, session, SMTP, email delivery, financial-year configuration | `platform/settings`, `platform/auth_policy` | Settings/auth-settings pages | None | `settings`, `auth_policies` |
| Dashboard | Permission-aware platform counts and workspace summary | Admin summary is implemented; app summary currently returns `{"modules": {}}` | Admin overview is usable; workspace dashboard still expects removed asset/order modules and is therefore partial | Prototype has static home cards | Reads `users`, `org_units`, `approval_tasks` |
| Audit | HTTP mutation log, RBAC changes, task history, entity timelines | Audit middleware, RBAC audit service, task audit, timeline service | User timeline and task timeline components | None | `audit_logs`, `rbac_audit_logs`, `task_audit_logs`, approval tables |
| Approvals | Configurable multi-step role-based approvals | `platform/approvals` services and routers | Workflow assignment and task detail timeline | None | `approval_workflows`, `approval_steps`, `approval_workflow_mappings`, `approval_requests`, `approval_tasks`, `approval_actions` |
| Tasks | Unified manual, approval, and rework inbox | `platform/tasks` and shared `approval_tasks` model | My Tasks, detail, comments, workflow timeline | None | `approval_tasks`, `task_comments`, `task_audit_logs` |
| Reports | Catalog, filters, XLSX/PDF rendering framework | `/reports`; exporter active, report builder explicitly disabled | Reports page exists but is coupled to legacy asset reports | None | No report-definition table; definitions are Python constants |
| Mobile App | Intended field-client shell | Backend supports `client_type=mobile` and `mobile.access` gate | N/A | Existing React Native prototype is legacy and contract-incompatible | Uses auth/RBAC tables when rebuilt |

## Supporting Active Services

- Email templates and delivery: `email_templates`, `email_template_mappings`, `email_logs`.
- Password policy and financial-year settings are key/value settings, not dedicated domain tables.
- Permission snapshots are cached for 30 seconds and version-invalidated through RBAC version tables.

## Important Current-System Defects or Incompleteness

1. The workspace dashboard endpoint returns an empty module map, while the React page expects asset/order/financial-year data.
2. Report catalog routes are mounted, but report generation calls `ReportService.build()`, which raises `Reports module disabled`.
3. `TaskService.build_task_detail_public()` still contains lazy imports for removed asset models when old asset entity types are encountered.
4. `backend/db/models/__init__.py` still imports removed asset-master symbols and lists removed model names. Runtime model registration primarily occurs through `backend/db/base.py`, but this file is a legacy cleanup risk.
5. The mobile prototype calls `/api/login`, omits `client_type: "mobile"`, does not handle MFA, and does not fetch `/me` permissions.
6. No active React/Vite warehouse UI currently consumes the `/warehouse/*` APIs; the SAPUI5 `www/` project remains the functional reference client.
7. Warehouse execution now includes goods receipt, label print/reprint, putaway confirmation, issue picking, return confirmation, supplier-return dispatch, bin transfer confirmation, plant transfer confirmation, and physical inventory. The remaining gap is the React/Vite warehouse return UI, which still exposes these flows as inquiry panels instead of execution screens.
8. Warehouse master CRUD is active only for the hierarchy (`warehouses`, `storage_locations`, `storage_types`, `bins`); material, batch, supplier, and movement-type administration remain pending.

---

# 2. Database Architecture

## Architecture

- SQLAlchemy 2 declarative models use a shared `Base`.
- Alembic migrations `001`-`029`, `041`, and `048`-`052` contain the active platform and warehouse schema evolution.
- Migrations `030`-`047` are primarily removed asset/order history, except `041` (session activity) and `044` (mobile permission seeds).
- Polymorphic links in approvals/tasks use `entity_type` plus `entity_id`; they are not database foreign keys to domain tables.

## Active Tables

Columns marked `FK` include their target. Composite association tables use all listed PK columns.

### Identity, Authentication, and Settings

| Table | Purpose | Columns | PK | FK | Constraints / indexes |
|---|---|---|---|---|---|
| `users` | User accounts | `id`, `full_name`, `username`, `email`, `phone`, `hashed_password`, `password_changed_at`, `is_superuser`, `is_active`, `created_at`, `updated_at` | `id` | None | Unique/indexed `username`; unique nullable `email`; unique/indexed nullable `phone` |
| `user_sessions` | Refresh-token sessions | `id`, `user_id`, `refresh_jti`, `expires_at`, `revoked_at`, `last_activity_at`, `created_at` | `id` | `user_id -> users.id` CASCADE | Unique `refresh_jti`; index `user_id` |
| `password_reset_tokens` | One-time password reset links | `id`, `user_id`, `token_hash`, `expires_at`, `used_at`, `created_at` | `id` | `user_id -> users.id` CASCADE | Unique `token_hash`; indexes on user and expiry |
| `auth_policies` | Company/org authentication switches | `id`, `company_id`, `password_enabled`, `mfa_enabled`, `captcha_enabled`, `mfa_enforced`, `created_at`, `updated_at` | `id` | `company_id -> org_units.id` CASCADE | Unique/indexed `company_id` |
| `user_mfa` | Per-user encrypted TOTP enrollment | `id`, `user_id`, `is_enabled`, `secret_encrypted`, `setup_completed`, `created_at` | `id` | `user_id -> users.id` CASCADE | Unique/indexed `user_id` |
| `mfa_challenges` | Short-lived login challenges | `id`, `user_id`, `token_hash`, `expires_at`, `used_at`, `created_at` | `id` | `user_id -> users.id` CASCADE | Unique token; indexes on user and expiry |
| `mfa_setup_tokens` | Short-lived enrollment links | `id`, `user_id`, `token_hash`, `expires_at`, `used_at`, `created_at` | `id` | `user_id -> users.id` CASCADE | Unique token; user index |
| `settings` | Key/value system configuration | `id`, `key`, `value`, `created_at` | `id` | None | Unique `key` |

### RBAC and Organization

| Table | Purpose | Columns | PK | FK | Constraints / indexes |
|---|---|---|---|---|---|
| `features` | Permission grouping | `id`, `key`, `name`, `description`, `created_at` | `id` | None | Unique `key` |
| `permissions` | Atomic action grants | `id`, `feature_id`, `action`, `code`, `description`, `created_at` | `id` | `feature_id -> features.id` CASCADE | Unique `code`; unique (`feature_id`, `action`) |
| `roles` | Named permission bundles | `id`, `name`, `description`, `created_at` | `id` | None | Unique `name` |
| `role_permissions` | Role-to-permission M:N | `role_id`, `permission_id` | Both | Roles/permissions CASCADE | Composite PK |
| `user_roles` | User-to-role M:N | `user_id`, `role_id` | Both | Users/roles CASCADE | Composite PK |
| `org_units` | Self-referencing organization hierarchy | `id`, `name`, `code`, `type`, `parent_id`, `created_at`, `updated_at` | `id` | `parent_id -> org_units.id` SET NULL | Migration enforces unique (`type`, `code`) |
| `user_org_units` | User scope assignments | `id`, `user_id`, `org_unit_id` | `id` | Users/org units CASCADE | Model permits multiple rows; migration history originally had a unique-user constraint, so deployed DBs should be checked for drift |
| `role_org_units` | Role scope assignments | `role_id`, `org_unit_id` | Both | Roles/org units CASCADE | Composite PK |
| `rbac_company_permission_versions` | Global permission-cache version | `company_id`, `version` | `company_id` | None | Singleton convention uses company `1` |
| `rbac_user_permission_versions` | Per-user permission-cache version | `user_id`, `version` | `user_id` | `user_id -> users.id` CASCADE | One row per user |

### Approvals and Tasks

| Table | Purpose | Columns | PK | FK | Constraints / indexes |
|---|---|---|---|---|---|
| `approval_workflows` | Workflow definitions by entity type | `id`, `name`, `entity_type`, `is_active`, `created_by`, `created_at` | `id` | `created_by -> users.id` SET NULL | Unique (`entity_type`, `name`); active-per-entity rule enforced in service |
| `approval_steps` | Ordered role approval stages | `id`, `workflow_id`, `step_order`, `approver_role_id`, `required_approvals` | `id` | Workflow CASCADE; role RESTRICT | Unique (`workflow_id`, `step_order`) |
| `approval_workflow_mappings` | Permission/action to workflow mapping | `id`, `action_code`, `workflow_id`, `is_active`, `created_at` | `id` | Workflow CASCADE | Indexed action/workflow; service deactivates prior active mapping |
| `approval_requests` | Workflow instance for a business entity | `id`, `workflow_id`, `entity_type`, `entity_id`, `status`, `current_step`, `payload`, `created_by`, `created_at`, `last_resubmitted_at` | `id` | Workflow RESTRICT; creator SET NULL | Unique (`entity_type`, `entity_id`, `status`); indexes on workflow/entity |
| `approval_tasks` | Unified approval/manual/rework work item | `id`, `task_type`, `title`, `description`, `entity_type`, `entity_id`, `form_schema`, `form_data`, `priority`, `due_date`, `created_by`, `assigned_to_user_id`, `closed_at`, `request_id`, `step_id`, `assigned_user_id`, `assigned_role_id`, `status`, `acted_at` | `id` | Users, roles, requests, steps with CASCADE/SET NULL/RESTRICT policies | Inbox indexes on assignee/status, type, priority, due date |
| `approval_actions` | Approval/rejection/comment actions | `id`, `task_id`, `user_id`, `action`, `comment`, `created_at` | `id` | Task/user CASCADE | Task and user indexes |
| `task_comments` | Unified task comments | `id`, `task_id`, `user_id`, `comment`, `created_at` | `id` | Task/user CASCADE | Task and user indexes |
| `task_audit_logs` | Task state/change history | `id`, `task_id`, `action`, `actor_user_id`, `old_value`, `new_value`, `created_at` | `id` | Task CASCADE; actor SET NULL | Task and actor indexes |

### Audit and Email

| Table | Purpose | Columns | PK | FK | Constraints / indexes |
|---|---|---|---|---|---|
| `audit_logs` | Mutating admin HTTP request log | `id`, `actor_user_id`, `action`, `path`, `status_code`, `client_ip`, `user_agent`, `created_at` | `id` | Actor SET NULL | Actor/time indexes |
| `rbac_audit_logs` | Before/after changes to RBAC-managed entities | `id`, `actor_user_id`, `target_type`, `target_id`, `action`, `old_value`, `new_value`, `created_at` | `id` | Actor SET NULL | Logical target is polymorphic |
| `email_templates` | Reusable notification templates | `id`, `name`, `event_code`, `subject`, `body_html`, `body_text`, `is_active`, timestamps | `id` | None | Unique name; event index |
| `email_template_mappings` | Event-to-template selection | `id`, `event_code`, `template_id`, `is_enabled`, timestamps | `id` | Template CASCADE | Unique/indexed event |
| `email_logs` | Delivery outcome history | `id`, `event_code`, `to_email`, `subject`, `body`, `status`, `error_message`, `created_at` | `id` | None | Event, recipient, and time indexes |

### Warehouse Master and Operations

| Table | Purpose | Key relationships / constraints |
|---|---|---|
| `warehouses` | Plant-linked warehouse identity | `plant_id -> org_units.id`; unique/indexed `warehouse_code` |
| `storage_locations` | Logical stock locations within a warehouse | `warehouse_id -> warehouses.id`; unique (`warehouse_id`, `storage_location_code`) |
| `storage_types` | Storage categories within a storage location | `storage_location_id -> storage_locations.id`; unique (`storage_location_id`, `storage_type_code`) |
| `bins` | Lowest-level addressable storage bins | `storage_type_id -> storage_types.id`; indexed `bin_code` |
| `materials` | Canonical material master for warehouse flows | unique/indexed `material_code` |
| `material_batches` | Batch identity per material | `material_id -> materials.id`; unique (`material_id`, `batch_code`) |
| `suppliers` | Supplier reference for inbound/return flows | unique/indexed `supplier_code` |
| `storage_units` | Handling/storage units (`SUNo`) | `warehouse_id -> warehouses.id`; `current_bin_id -> bins.id`; unique/indexed `su_no` |
| `movement_types` | Warehouse/IM movement catalog | unique/indexed `movement_code` |
| `inventory_quants` | Current on-hand stock by plant/location/type/bin/material/batch/SU | FKs to hierarchy, material, batch, SU, supplier; unique grain on bin/material/batch/SU/stock qualifiers |
| `inventory_transactions` | Immutable warehouse stock movement ledger | References movement type, hierarchy, source/destination bin/SU, material, batch, and acting user |
| `warehouse_documents` | Normalized warehouse business document headers | FKs to plant, warehouse, supplier, requested/approved user; unique/indexed `document_no` |
| `warehouse_document_items` | Normalized document line items | `document_id -> warehouse_documents.id`; material/batch/SU/bin/plant movement context; unique (`document_id`, `line_no`) |
| `warehouse_tasks` | Executable warehouse work items | Optional links to document/document line, warehouse, bins, material, batch, SU, assignee, confirmer |
| `warehouse_task_scans` | Scan audit for warehouse task execution | `task_id -> warehouse_tasks.id`; scanned-by user |
| `warehouse_labels` | Label and reprint state for warehouse lines/SUs | Optional links to document/document line/SU; unique/indexed `label_no` |
| `physical_inventory_documents` | Physical inventory count document headers | `plant_id -> org_units.id`; `warehouse_id -> warehouses.id`; created/verified users |
| `physical_inventory_items` | Physical inventory count lines | `document_id -> physical_inventory_documents.id`; links to bin/material/batch/SU with count/verify state |

## Active Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included
    FEATURES ||--o{ PERMISSIONS : groups
    USERS ||--o{ USER_ORG_UNITS : scoped
    ORG_UNITS ||--o{ USER_ORG_UNITS : contains
    ROLES ||--o{ ROLE_ORG_UNITS : scoped
    ORG_UNITS ||--o{ ROLE_ORG_UNITS : contains
    ORG_UNITS ||--o{ ORG_UNITS : parent
    USERS ||--o{ USER_SESSIONS : owns
    USERS ||--o| USER_MFA : enrolls
    ORG_UNITS ||--o| AUTH_POLICIES : configures

    APPROVAL_WORKFLOWS ||--|{ APPROVAL_STEPS : defines
    APPROVAL_WORKFLOWS ||--o{ APPROVAL_WORKFLOW_MAPPINGS : selected_by
    APPROVAL_WORKFLOWS ||--o{ APPROVAL_REQUESTS : instantiates
    ROLES ||--o{ APPROVAL_STEPS : approves
    APPROVAL_REQUESTS ||--o{ APPROVAL_TASKS : generates
    APPROVAL_STEPS ||--o{ APPROVAL_TASKS : realizes
    APPROVAL_TASKS ||--o{ APPROVAL_ACTIONS : records
    APPROVAL_TASKS ||--o{ TASK_COMMENTS : discusses
    APPROVAL_TASKS ||--o{ TASK_AUDIT_LOGS : tracks
```

## Legacy Database Components

Asset, asset-master, physical-order, and verification tables created by migrations `030`-`047` may remain in deployed databases. They are historical schema only and must not become dependencies of Warehouse Management. A future cleanup migration should be planned separately after production data-retention requirements are confirmed.

---

# 3. Permission and RBAC Architecture

## Authorization Flow

1. A user authenticates and receives JWT access and refresh tokens.
2. API authorization resolves the current user from the JWT subject.
3. Effective permission codes are loaded through `user_roles -> roles -> role_permissions -> permissions`.
4. Superusers bypass permission checks.
5. Permission snapshots are cached for 30 seconds and keyed by global and per-user version rows.
6. The frontend stores `/me.permissions` in `localStorage` for navigation/button visibility only. Backend checks remain authoritative.
7. Roles and users may also be scoped to org units.

## Active Permission Inventory

| Feature | Permission codes |
|---|---|
| Users | `users.view`, `users.create`, `users.update`, `users.delete` |
| Org units / plants | `org_units.view`, `org_units.create`, `org_units.update`, `org_units.delete` |
| Roles | `roles.view`, `roles.create`, `roles.update`, `roles.delete` |
| Permissions | `permissions.view`, `permissions.create`, `permissions.update`, `permissions.delete` |
| Settings | `settings.view`, `settings.create`, `settings.update`, `settings.delete` |
| Features | `features.view`, `features.create`, `features.update`, `features.delete` |
| Warehouses | `warehouse.view`, `warehouse.create`, `warehouse.update`, `warehouse.activate`, `warehouse.deactivate` |
| Storage locations | `storage_location.view`, `storage_location.create`, `storage_location.update`, `storage_location.activate`, `storage_location.deactivate` |
| Storage types | `storage_type.view`, `storage_type.create`, `storage_type.update`, `storage_type.activate`, `storage_type.deactivate` |
| Bins | `bin.view`, `bin.create`, `bin.update`, `bin.activate`, `bin.deactivate` |
| Warehouse inventory ops | `warehouse_ops.inventory.view`, `warehouse_ops.inventory.export` |
| Storage unit ops | `warehouse_ops.storage_units.view` |
| Label ops | `warehouse_ops.labels.view`, `warehouse_ops.labels.print`, `warehouse_ops.labels.reprint` |
| Warehouse task ops | `warehouse_ops.tasks.view`, `warehouse_ops.tasks.scan`, `warehouse_ops.tasks.confirm` |
| Physical inventory ops | `warehouse_ops.physical_inventory.view`, `warehouse_ops.physical_inventory.count`, `warehouse_ops.physical_inventory.verify` |
| Approvals | `approval.view`, `approval.act`, `approval.manage` |
| Tasks | `task.view`, `task.create`, `task.assign`, `task.act`, `task.close` |
| Reports | `report.view`, `report.export` |
| Authentication policy | `auth_policy.view`, `auth_policy.update` |
| MFA administration | `mfa.manage` |
| Email templates | `email_templates.view`, `email_templates.create`, `email_templates.update`, `email_templates.delete` |
| Mobile entry | `mobile.access` |

The seeded `mobile.asset.*` and `mobile.order.*` permissions are legacy because their domains were removed. Replace them with Warehouse-specific mobile permissions instead of reusing their names.

## Naming Convention

- Canonical form: `module.action` for a module's primary tab.
- Multi-tab form: `module.tab.action`.
- Normalize names to lowercase snake case.
- Platform admin modules mostly use `view`, `create`, `update`, `delete`; warehouse masters use `activate`/`deactivate`, and warehouse operations use task verbs such as `print`, `scan`, `confirm`, `count`, `verify`, and `export`.
- Workflow actions should describe authority: `approve`, `act`, `assign`, `execute`, `close`, `export`, `manage`.
- Legacy `module:action` is accepted only for backward compatibility at the first separator.
- A permission belongs to one `features` row and is unique by both code and (`feature_id`, `action`).

Current warehouse examples:

- `warehouse.view`
- `storage_location.activate`
- `storage_type.deactivate`
- `bin.update`
- `warehouse_ops.inventory.view`
- `warehouse_ops.labels.print`
- `warehouse_ops.tasks.confirm`
- `warehouse_ops.physical_inventory.verify`

Future mobile or finer-grained execution examples, if later introduced:

- `mobile.warehouse.access`
- `mobile.inventory.scan`

Do not create a generic `warehouse.manage` unless its implied operations are explicitly documented and consistently checked.

## RBAC Diagram

```mermaid
flowchart LR
    U[User] --> UR[User Roles]
    UR --> R[Role]
    R --> RP[Role Permissions]
    RP --> P[Permission code]
    P --> F[Feature]
    U --> UO[User Org Units]
    R --> RO[Role Org Units]
    UO --> O[Org Unit hierarchy]
    RO --> O
    API[FastAPI route] --> CHECK[require_permission]
    CHECK --> CACHE[Versioned permission snapshot]
    CACHE --> P
    U -->|is_superuser| BYPASS[Bypass]
```

---

# 4. Approval and Task Architecture

## Approval Workflows

- A workflow is identified by `entity_type`, name, active state, and ordered steps.
- Each step targets an approver role and a required number of distinct approvals.
- Service logic allows one active workflow per entity type.
- `approval_workflow_mappings.action_code` associates a permission/business action with an active workflow.
- New requests store a JSON payload snapshot and polymorphic `entity_type/entity_id`.
- Approval tasks may be assigned directly to a user or to a role pool.
- Actions progress, reject, or complete requests; rejection/rework/resubmission history is retained.

## Assignments and Inbox

- Unified inbox table: `approval_tasks`.
- Task types: `approval`, `manual`, `rework`.
- Visibility includes direct assignee, role assignee, creator where appropriate, and superuser.
- Active inbox deduplicates approval tasks and shows the current step.
- Done inbox includes approved, rejected, completed, and closed work.
- Manual tasks support priority, due date, arbitrary `form_schema`, and `form_data`.

## Timeline and Task Generation

- `approval_actions` records actor, action, comment, and timestamp.
- `task_audit_logs` records assignment/status/form changes as old/new JSON.
- `task_comments` provides discussion history.
- Timeline services merge request creation, approval actions, rework events, and RBAC change events.
- Email notification hooks can be triggered by approval/task lifecycle events.

## Warehouse Reuse Pattern

1. Define a Warehouse permission such as `stock_transfer.create` or `inventory.adjust`.
2. Create a workflow with an entity type such as `stock_transfer` or `inventory_adjustment`.
3. Map the permission action to the workflow.
4. Save the Warehouse transaction in its own normalized tables.
5. Create an approval request containing only a review snapshot and references.
6. Generate role-based tasks through the existing engine.
7. On final approval, execute the domain state transition in a transaction-safe service.
8. Use task and entity timelines in web and mobile clients.

Approval payload JSON must not become the Warehouse system of record. Inventory balances, movement lines, batches, bins, and document statuses belong in dedicated tables.

## Approval Flow

```mermaid
flowchart TD
    A[Warehouse action submitted] --> M{Workflow mapping exists?}
    M -- No --> D[Execute allowed direct transition]
    M -- Yes --> R[Create approval request]
    R --> T[Generate task for current step role]
    T --> I[Approver inbox]
    I --> X{Action}
    X -- Approve, threshold not met --> I
    X -- Approve, more steps --> N[Advance step and generate task]
    N --> I
    X -- Final approval --> C[Complete request]
    C --> E[Execute Warehouse domain transition]
    X -- Reject --> W[Rejected or rework task]
    W --> S[Submitter updates and resubmits]
    S --> T
```

---

# 5. Audit Architecture

## Audit Layers

| Layer | Table / service | Captures |
|---|---|---|
| HTTP mutation audit | `AdminAuditMiddleware`, `audit_logs` | Actor from bearer token, HTTP method, path, response status, IP, user agent, timestamp |
| RBAC/domain administration audit | `rbac_audit_logs` | Target type/id, action, before JSON, after JSON, actor |
| Task audit | `task_audit_logs` | Assignment, status, lifecycle, comments, form or rework changes |
| Approval action history | `approval_actions` | Approve/reject/comment actor and timestamp |
| Entity timeline | `ApprovalTimelineService` | Merged human-readable event stream |
| Application logs | Python `logging` | Operational failures such as audit insert failures and email delivery errors |

## Middleware Limitation

The HTTP middleware logs only mutating routes tagged `admin`. Warehouse app routes will not automatically be captured unless they:

- use the `admin` tag, or
- receive a generalized domain audit middleware/service.

## Warehouse Audit Recommendation

- Add a domain-level `warehouse_audit_events` table or a generic reusable entity audit table.
- Record immutable business events: receipt posted, stock moved, putaway confirmed, reservation allocated/released, adjustment approved, barcode scanned, and document reversed.
- Include `entity_type`, `entity_id`, `action`, actor, plant/warehouse scope, before/after or event payload, correlation/request ID, and timestamp.
- Keep stock ledger rows immutable; reverse with compensating movements rather than editing history.
- Reuse `task_audit_logs` for work-item history and `approval_actions` for authorization history, but do not treat either as an inventory ledger.

---

# 6. Reporting Architecture

## Existing Framework

- `ReportDefinition` and `ReportFilterDef` dataclasses form a code-based catalog.
- `/reports/catalog` returns definitions, filter options, formats, and plant options.
- `/reports/generate` validates report key and output format.
- `ReportDocument` is a renderer-neutral structure: title, subtitle, headers, rows, summary.
- `build_xlsx()` uses OpenPyXL.
- `build_pdf()` uses ReportLab with reusable branding, table sizing, headers, summaries, and pagination.
- Frontend components provide report tiles, filters, loading state, and file download.

## Current Status

The report execution service is disabled. Current definitions and frontend tiles refer to removed asset verification and physical orders, so they are legacy report content. The exporter and catalog patterns remain reusable.

## Warehouse Integration

- Replace legacy definitions with Warehouse definitions such as stock on hand, bin occupancy, material movement, putaway aging, reservation status, and stock transfer status.
- Implement one query builder/service per report rather than a single conditional monolith.
- Enforce `report.view` for catalog access and `report.export` for downloads; these permissions currently exist but report routes only require authentication.
- Apply org-unit/warehouse scope in every query.
- Use stable filter contracts: `warehouse_id`, `plant_id`, `storage_location_id`, `storage_type_id`, `bin_id`, `material_id`, date range, status, batch.
- Consider persisted report definitions only when business users need configurable columns. Code definitions are simpler and safer for the initial roadmap.

## Reporting Diagram

```mermaid
flowchart LR
    UI[React report tile/filter] --> CAT[GET reports/catalog]
    UI --> GEN[GET reports/generate]
    GEN --> AUTH[report.export + scope check]
    AUTH --> DEF[Warehouse report definition]
    DEF --> QUERY[Domain query service]
    QUERY --> DOC[ReportDocument]
    DOC --> XLSX[OpenPyXL]
    DOC --> PDF[ReportLab]
    XLSX --> DL[Download]
    PDF --> DL
```

---

# 7. Mobile App Analysis

## Existing Screens

- Login
- Static home/quick-access menu
- Asset list/detail/information
- Physical order list/detail

All domain screens are legacy because asset and physical-order functionality was intentionally removed.

## Existing APIs and Authentication

- Axios client with bearer-token request interceptor.
- Tokens stored in React Native `AsyncStorage`.
- Login currently posts to `/api/login`.
- Backend's actual application login route is `/login` (a reverse proxy may add `/api`, but this is not documented in the app).
- The request sends `email` and `password` only; active backend mobile authorization requires `client_type: "mobile"`.
- The app does not support MFA setup/challenge responses, refresh-token rotation, session expiry, logout token clearing, or `/me`.

## Existing Permission Model

- Backend correctly gates mobile login through `mobile.access`.
- The mobile UI does not read or enforce permissions.
- Legacy mobile asset/order permissions are seeded but should not be reused.

## Warehouse Mobile Reuse

Reuse:

- React Native project/toolchain.
- Axios client and bearer interceptor.
- Secure token-storage abstraction, after replacing raw AsyncStorage with platform secure storage for refresh tokens.
- Screen navigation concept, after adopting a real navigator.

Required changes:

- Implement `/login` with `client_type: "mobile"`.
- Support MFA setup and OTP challenge routes.
- Call `/me` and build menus from Warehouse mobile permissions.
- Add refresh handling and forced logout on unrecoverable `401`.
- Add barcode/QR scanning and optional RFID integration behind device adapters.
- Add offline task queues only for carefully bounded operations; inventory posting must use server idempotency keys and conflict checks.
- Replace all asset/order screens with Warehouse tasks such as putaway, bin transfer, reservation issue/return, receipt, and cycle count.

---

# 8. WWW Reference Warehouse Analysis

## Reference Application Character

`www/` is a SAPUI5 application originally integrated with SAP OData service `ZGW_WM_UCT_SRV`. The checked-in project runs largely against JSON mock data. Its manifest and controllers reveal these business workflows:

- Goods receipt against purchase order, inbound delivery, and reservation
- Putaway and transfer-order confirmation
- Issue and return against reservation/order
- Supplier return
- Bin-to-bin and plant-to-plant transfer
- Physical inventory/cycle count
- Empty-bin inquiry
- Label print/reprint and QR/barcode generation

The vendored `www/resources/` SAPUI5 runtime is framework code and does not define Warehouse business objects.

## JSON Object Inventory

The following inventory covers every application JSON file and every distinct named root/nested business object shape under `www/model/`.

### `data.json`

| Object name | Business purpose | Future module | Suggested table |
|---|---|---|---|
| `VendorArr` | Vendor lookup | Vendor Master | `vendors` |
| `oStorageLocationG`, `storageLocation` | Storage-location lookup | Storage Location Master | `storage_locations` |
| `PONumber` | PO header/search result | Purchase Orders / Inbound | `purchase_orders` |
| `PONumber.items` | PO item, quantity, stock, batch and valuation detail | Purchase Orders / Inbound | `purchase_order_items` |
| `SpecialStock` | Special-stock indicator options | Inventory Reference | `special_stock_types` |
| `ValuationType` | Material valuation choices | Material/Inventory | `material_valuation_types` |
| `tableDataMaterial` | Material lookup | Material Master | `materials` |
| `TfirstList` | Inbound delivery headers | Inbound Delivery | `inbound_deliveries` |
| `TfirstList.items` | Inbound delivery items | Inbound Delivery | `inbound_delivery_items` |
| `Reservation1` | Reservation/order receipt headers | Reservations / Goods Receipt | `reservations` |
| `Reservation1.items` | Reserved material lines | Reservations | `reservation_items` |
| `tableMaterial` | Material with batch and permitted storage locations | Material Storage | `material_storage_rules` plus `material_batches` |
| `putAwayData` | Goods-receipt headers awaiting putaway | Putaway | `warehouse_documents` filtered to `GOODS_RECEIPT`, plus `warehouse_document_items` and `warehouse_tasks` for execution |
| `GetPutawayHrdItem` | Putaway source items | Putaway | `warehouse_document_items` plus related `warehouse_tasks` |
| `ListSourceBinSet`, `ListOfSourceBinSet` | Source storage type/bin lookup | Bin Master / Stock Transfer | `bins` |
| `createInventoryMaterial` | Material selection for inventory document | Inventory Count | `physical_inventory_documents`, `physical_inventory_items` |
| `ListOfWarehouseSet` | Warehouse lookup | Warehouse Master | `warehouses` |
| `ListPlantSet` | Plant lookup | Org Unit / Plant | existing `org_units` with type `PLANT` |
| `ListMoveTypeSet` | Movement type catalog | Inventory Movements | `movement_types` |
| `ListSpecialStockSet` | Special-stock catalog | Inventory Reference | `special_stock_types` |
| `ListMaterial` | Stock by plant/location/type/bin/material | Inventory | `inventory_quants` |
| `Bin_ValidateSet` | Validate material availability in bin | Inventory / Bin Validation | query/view over `inventory_quants` |
| `storageType` | Storage-type and optional bin/stock lookup | Storage Type Master | `storage_types` |
| `MaterialStorDest` | Source/destination material-bin quantities | Stock Transfer | `inventory_quants` plus `warehouse_documents` / `warehouse_document_items` for transfer intent |
| `barcodeData` | Gate entry, transport, material and quantity label payload | Barcode / Inbound Logistics | `warehouse_labels` |
| `barcodeData.EntTime` | OData time representation | Integration DTO | No table; normalize to a time/timestamp |
| `GETRSRVHeaderSet` | Goods issue/receipt reservation header with cost object | Reservations | `warehouse_documents` when normalized as reservation-based warehouse documents |
| `GETRSRVItemsSet` | Reservation material items and issue quantity | Reservations | `warehouse_document_items` |
| `GETRSRVItemsSet.StorageLoc` | Allowed storage locations per reservation item | Allocation | Derived from `inventory_quants` and active hierarchy; no dedicated base table currently |
| `GETRSRVItemsSet.typeBin` | Allowed storage type/material combinations | Material Storage | Derived from `inventory_quants`; optional future rule table if explicit restrictions are needed |
| `MatBinDltSet` | Detailed material stock by bin | Inventory | `inventory_quants` |
| `MaterialStogareLocSet` | Material stock by storage location | Inventory | aggregate query over `inventory_quants` |

### Transaction-Specific JSON

| File / object | Business purpose | Future module | Suggested table |
|---|---|---|---|
| `dataBin.json: Item` | Bin transfer source/destination, available quantity, dock/carrier context | Stock Transfer | `warehouse_documents` / `warehouse_document_items` with `BIN_TRANSFER`, plus `warehouse_tasks` for execution |
| `EmptyBins.json` | Empty object placeholder for empty-bin inquiry | Bin Availability | Query/view; no base table |
| `IAR.json: ReservationItemsSet` | Issue against reservation | Reservation Issue | `warehouse_documents` with `ISSUE_RESERVATION` |
| `IAR.json: ReservationItemsSet.items` | Storage-unit/bin allocations for issue | Reservation Issue | `warehouse_document_items` and related `warehouse_tasks` |
| `IssueOrder.json: ReservationItemsSet` | Issue against production/order demand | Order Issue | `warehouse_documents` with `ISSUE_ORDER` |
| `IssueOrder.json: items` | Candidate stock/storage units | Allocation | `inventory_quants` |
| `IssueOrder.json: bins` | Candidate bins | Bin Master | `bins` |
| `ReturnOrder.json: ReservationItemsSet` | Return against order | Material Return | `warehouse_documents` with `RETURN_ORDER` |
| `ReturnOrder.json: items` | Returned storage-unit/material lines | Material Return | `warehouse_document_items` and related `warehouse_tasks` |
| `ReturnOrder.json: bins` | Destination-bin options | Bin Master | `bins` |
| `RAR.json: ReservationItemsSet` | Return against reservation | Reservation Return | `warehouse_documents` with `RETURN_RESERVATION` |
| `RAR.json: items` | Returned stock/storage-unit lines | Reservation Return | `warehouse_document_items` and related `warehouse_tasks` |
| `supplierReturn.json: supReturn` | Return material to supplier against receipt/PO | Supplier Return | `warehouse_documents` with `SUPPLIER_RETURN` |
| `supplierReturn.json: items` | Source storage-unit/bin stock | Supplier Return | `warehouse_document_items` and related `warehouse_tasks` |
| `plantToPlant.json: plantToPlant` | Inter-plant stock transfer | Stock Transfer | `warehouse_documents` with `PLANT_TRANSFER` |
| `plantToPlant.json: items` | Source stock/storage units | Stock Transfer | `warehouse_document_items` |
| `PutAway.json: PutAway` | Putaway document from GR/source storage | Putaway | `warehouse_documents` with `GOODS_RECEIPT`, executed through `warehouse_tasks` |
| `PutAway.json: items` | Storage-unit and destination details | Putaway | `warehouse_document_items` and `warehouse_tasks` |
| `physicalInvData.json: allItems` | Physical/cycle inventory document lines and count status | Inventory Count | `physical_inventory_documents`, `physical_inventory_items` |
| `physicalInvData.json: items` | Present but empty sample list | Inventory Count | `physical_inventory_items` |
| `physicalInvData.json: selectedListItem` | UI selection state | UI only | No table |

### Printing, Labels, Navigation, and Mock Objects

| File / object | Business purpose | Future module | Suggested table |
|---|---|---|---|
| `Print.json: GRItemsSet` | Goods-receipt material labels | Barcode / Label Printing | `warehouse_labels` |
| `Print.json: SUTOSet` | Storage-unit transfer-order labels/status | Putaway / Transfer | `warehouse_labels`, `storage_units`, and related `warehouse_tasks` |
| `Reprint.json: GRItemsSet` | Reprint candidate and reason | Label Reprint | `warehouse_labels` |
| `Reprint.json: SUTOSet` | Transfer-order reprint context | Label Reprint | `warehouse_labels` |
| `Mock.json` | Single goods-receipt label/reprint mock | Barcode / Label Printing | `warehouse_labels` |
| `mainMenus.json: menus` | SAPUI5 menu metadata | Navigation configuration | Prefer code/permission configuration; optional `navigation_items` |
| `manifest.json` | SAPUI5 routes, targets, models, and app metadata | Reference application shell | No business table |
| `Fragment/manifest.json` | Fragment-level metadata | UI reference | No business table |

## Derived Future Warehouse Modules

### Masters

- Warehouse
- Plant (reuse org units)
- Storage Location
- Storage Type
- Storage Section, inferred from `SectionBin`/`DestStorageSection`
- Bin
- Vendor
- Material
- Unit of Measure
- Movement Type
- Special Stock Type
- Material Batch
- Material Storage Rules
- Storage Unit / Handling Unit

### Transactions

- Purchase Order intake/reference
- Inbound Delivery
- Goods Receipt
- Putaway
- Reservation
- Material Issue
- Material Return
- Supplier Return
- Bin-to-bin Transfer
- Plant-to-plant Transfer
- Inventory Count / Cycle Count
- Transfer Order confirmation
- Label Print/Reprint

### Warehouse Structures and Data

- Warehouse hierarchy
- Bin structures and occupancy
- Material-to-storage constraints
- Stock balance by material/batch/bin
- Immutable stock movement ledger
- Barcode/QR label payloads and print history

## Data-Model Cautions from the Reference

- JSON fields mix strings, booleans, dates, OData `/Date(...)` values, and numeric quantities represented as strings. New APIs need typed decimal/date models.
- Several files duplicate SAP-shaped fields. Normalize common document headers, lines, stock dimensions, and movement references.
- `SUNo` indicates storage/handling units and should not be collapsed into a bin balance.
- Inventory must distinguish available, reserved, quality/special stock, batch, valuation type, and unit of measure.
- UI-only flags such as `isSelected`, `Flag`, and selected-list state do not belong in domain tables.

---

# 9. Gap Analysis

## Reusable Components

| Component | Warehouse use |
|---|---|
| Authentication, refresh sessions, password reset, MFA | Secure web/mobile access |
| Users, roles, permissions, features | Warehouse operator and supervisor authorization |
| Org-unit hierarchy and scope | Plant/company assignment and row-level filtering |
| Approval workflows and mappings | Stock adjustment, transfer, return, count variance approval |
| Unified task inbox | Putaway, counting, transfer, exception, and approval work |
| Audit and timelines | Administrative and workflow history |
| Email templates/notifications | Assignment, approval, overdue, and exception alerts |
| Settings | Number ranges, tolerances, default strategies, report settings |
| XLSX/PDF exporters and report UI pattern | Warehouse operational reports |
| React layouts, tables, forms, permission guards | Warehouse web modules |
| React Native shell and Axios pattern | Starting point for rebuilt Warehouse mobile app |

## Extendable Components

| Component | Required extension |
|---|---|
| Org units | Confirm whether Warehouse is an org unit or a domain entity; preserve Plant as org scope |
| Permission catalog | Add Warehouse modules and mobile actions to `MODULE_CONFIG` |
| Approval finalization | Add domain callbacks/outbox so final approval safely posts Warehouse state |
| Tasks | Add warehouse entity presentation and deep links; remove asset-specific imports |
| Audit | Add domain event auditing beyond admin-tagged HTTP calls |
| Reports | Replace legacy definitions, implement query builders, enforce permissions |
| Dashboard | Replace removed-domain contract with Warehouse KPIs |
| Mobile auth | Align endpoint, mobile client type, MFA, refresh, `/me`, and secure storage |
| Email events | Add Warehouse event codes and templates |

## Missing Components

- Warehouse, storage location, storage type, storage section, and bin domain models
- Vendor and material masters
- Batch, storage/handling unit, UOM, movement type, and special-stock models
- Inventory balance and immutable movement ledger
- Goods receipt and inbound delivery
- Putaway strategy and execution
- Reservations, allocations, issues, and returns
- Bin and plant stock transfers
- Inventory counting and variance posting
- Barcode/QR generation and scan validation
- Idempotency, concurrency control, and stock locking
- Warehouse-specific reports and dashboard metrics
- Warehouse mobile screens and device integrations
- ERP/SAP integration boundary, retries, reconciliation, and external identifiers

---

# 10. Warehouse Implementation Roadmap

## Foundation Phase

Before module delivery:

- Remove runtime dependencies on legacy asset models.
- Fix workspace dashboard and disable/remove legacy routes in the frontend.
- Replace legacy report definitions.
- Decide ERP ownership: authoritative masters, PO/inbound documents, and posting acknowledgements.
- Establish stock dimensions, decimal precision, document numbering, idempotency, and reversal rules.

## Recommended Sequence

The delivery order below is restated against the live backend: rows 1-4 are complete, the warehouse operations foundation is partially active, and the remaining items are the most important gaps.

| # | Module | Purpose | Dependencies | Suggested permissions | Current state |
|---|---|---|---|---|---|
| 1 | Warehouse Master | Define warehouse identity, code, plant relationship, status | Org units/Plant | `warehouse.view`, `warehouse.create`, `warehouse.update`, `warehouse.activate`, `warehouse.deactivate` | Active |
| 2 | Storage Location Master | Define plant/warehouse inventory locations | Warehouse, Plant | `storage_location.view`, `storage_location.create`, `storage_location.update`, `storage_location.activate`, `storage_location.deactivate` | Active |
| 3 | Storage Type Master | Define logical/physical storage categories | Warehouse | `storage_type.view`, `storage_type.create`, `storage_type.update`, `storage_type.activate`, `storage_type.deactivate` | Active |
| 4 | Bin Master | Define addressable bins, section, capacity, status, barcode | Storage type/location | `bin.view`, `bin.create`, `bin.update`, `bin.activate`, `bin.deactivate` | Active |
| 5 | Warehouse Operations Foundation | Inventory inquiry, labels, document views, task execution, and physical inventory workflows | Hierarchy plus operational reference data | `warehouse_ops.inventory.view/export`, `warehouse_ops.storage_units.view`, `warehouse_ops.labels.view/print/reprint`, `warehouse_ops.tasks.view/scan/confirm`, `warehouse_ops.physical_inventory.view/count/verify` | Partially active |
| 6 | Material / Batch / Supplier / Movement Type Admin | Maintain operational reference masters already present in the schema | Plant and warehouse context | Future `material.*`, `supplier.*`, `movement_type.*` families | Pending admin APIs/UI |
| 7 | Inventory Posting and Adjustments | Controlled balance corrections and formal movement posting against the ledger | All masters, movement types | Future `inventory.adjust`, `inventory.post`, `inventory.approve` or equivalent | Pending |
| 8 | Returns and Transfers Execution | Full create/post flows for bin transfer, plant transfer, supplier return, and order/reservation returns | Inventory, tasks, approvals | Extend current `warehouse_ops.tasks.*` or introduce dedicated `transfer.*` / `return.*` permissions | Partial read/query APIs only |
| 9 | ERP Integration / Import Pipelines | Synchronize goods receipts, issues, returns, and count documents from source systems | Stable operational schema | Integration-specific controls | Pending |
| 10 | Warehouse Web / Mobile Clients | Replace legacy SAPUI5/mobile surfaces with supported clients using current APIs | Stable APIs and RBAC | Reuse current warehouse and `warehouse_ops.*` permissions | Pending |

## Approved Manual End-to-End Warehouse Flow

The approved manual flow for the supported Warehouse client is:

1. User Login
   - User logs in to the WMS application using valid credentials.
2. Main Menu
   - User selects the required warehouse operation from the main menu.
3. Print / GR List
   - Goods Receipt items are displayed after GR is posted against PO.
   - Movement type `101` is used for Goods Receipt.
   - User selects the GR item and prints the label.
4. Reprint
   - Reprint is optional.
   - It is used only when the original label is lost, damaged, or not printed properly.
5. PutAway
   - User scans the Storage Unit label.
   - User selects or scans the destination bin.
   - User confirms PutAway.
   - Material is moved from the GR area to the actual warehouse bin.
6. Stock Available in Bin
   - After PutAway, stock becomes available in the warehouse bin.
7. Warehouse Transfer Operations
   - Bin to Bin Transfer: stock moves from one bin to another bin.
   - Plant to Plant Transfer: stock moves from one plant to another plant.
   - Storage Location to Storage Location Transfer: stock moves from one storage location to another.
8. Issue Process
   - Issue Against Reservation: stock is issued against reservation.
   - Issue Against Order: stock is issued against order or production requirement.
9. Return Process
   - Return Against Reservation: previously issued reservation stock is returned.
   - Return Against Order: previously issued order stock is returned.
   - Supplier Return: received stock is returned back to vendor.
10. Physical Inventory
   - User counts actual physical stock.
   - System compares counted quantity with system quantity.
   - Difference can be reviewed or posted as per business process.

Short flow:

`Login -> Main Menu -> GR List / Print -> Label Print -> PutAway -> Stock Available in Bin -> Transfer Operations -> Issue Operations -> Return Operations -> Physical Inventory`

Current execution note:

- The business flow includes Storage Location to Storage Location Transfer, and the live backend plus both frontends now expose create and confirm flows.
- Web workspace route: `/workspace?page=storage-location-transfer`
- Mobile WMS route: `Dashboard -> Transfer -> Storage Transfer`

## Follow-On Modules from `www/`

After the ten expected modules:

- Vendor Master
- Purchase Order and Inbound Delivery integration
- Goods Receipt
- Supplier Return
- Inventory Count/Cycle Count
- Material Issue/Return against orders
- Storage/Handling Units
- Barcode/QR and label print/reprint
- Empty-bin and capacity planning

---

# 11. Recommended Warehouse Hierarchy

## Proposed Hierarchy

```text
Company / Enterprise Org Unit
└── Plant (existing org_units row)
    └── Warehouse
        └── Storage Location
            └── Storage Type
                └── Storage Section (optional)
                    └── Bin
```

## Why This Fits the Platform

- Plant already exists as an active org-unit type and is used for user/role scope.
- Warehouse operational entities need richer attributes and lifecycle rules than generic org units, so they should use dedicated domain tables linked to Plant.
- Storage locations represent inventory/accounting segmentation below Plant/Warehouse.
- Storage types and optional sections support putaway and picking strategies.
- Bins are the physical stock-address level and barcode target.
- The hierarchy mirrors the `www/` fields `Plant`, `StLoc`, `WhsNo/Warehouse`, `StType/SourceType/DestType`, `SectionBin`, and `StBin/SourceBin/DestinationBin`.

Do not model every Warehouse node as `org_units`. Use org units for authorization scope and dedicated foreign-key tables for inventory integrity.

## Proposed Core Relationships

```mermaid
erDiagram
    ORG_UNITS ||--o{ WAREHOUSES : plant_owns
    WAREHOUSES ||--o{ STORAGE_LOCATIONS : contains
    WAREHOUSES ||--o{ STORAGE_TYPES : defines
    STORAGE_TYPES ||--o{ STORAGE_SECTIONS : groups
    STORAGE_TYPES ||--o{ STORAGE_BINS : contains
    STORAGE_SECTIONS ||--o{ STORAGE_BINS : optionally_groups
    MATERIALS ||--o{ MATERIAL_STORAGE_RULES : constrained_by
    STORAGE_TYPES ||--o{ MATERIAL_STORAGE_RULES : permits
    STORAGE_BINS ||--o{ INVENTORY_BALANCES : holds
    MATERIALS ||--o{ INVENTORY_BALANCES : stocked_as
    MATERIAL_BATCHES ||--o{ INVENTORY_BALANCES : batches
```

---

# 12. Architecture Diagrams

## Current Platform

```mermaid
flowchart TB
    WEB[React Web App] --> API[FastAPI]
    MOBILE[React Native Prototype] -. contract incomplete .-> API
    API --> AUTH[Auth and MFA]
    API --> ADMIN[Admin Modules]
    API --> WORK[Approvals and Tasks]
    API --> REPORTS[Report Catalog and Exporters]
    API --> AUDIT[Audit and Timelines]
    AUTH --> DB[(SQLAlchemy Database)]
    ADMIN --> DB
    WORK --> DB
    AUDIT --> DB
    REPORTS --> DB
    WWW[SAPUI5 www Reference] -. requirements only .-> FUTURE[Future Warehouse Domain]
    FUTURE --> API
```

## Proposed Warehouse Platform

```mermaid
flowchart LR
    WEB[Warehouse Web] --> WAPI[Warehouse APIs]
    MOB[Warehouse Mobile] --> WAPI
    ERP[ERP/SAP Integration] <--> WAPI
    WAPI --> MASTER[Warehouse Masters]
    WAPI --> INV[Inventory and Movement Ledger]
    WAPI --> TX[Putaway, Transfer, Reservation]
    TX --> TASK[Existing Task Engine]
    TX --> APP[Existing Approval Engine]
    MASTER --> DB[(Platform Database)]
    INV --> DB
    TX --> DB
    TASK --> DB
    APP --> DB
    INV --> REP[Existing Report Exporters]
    TX --> AUD[Extended Audit Events]
```

---

# Final Architectural Recommendations

1. Treat `www/` as behavior and data-shape evidence, not as a schema to copy directly.
2. Build a dedicated normalized Warehouse domain beside the platform modules.
3. Reuse identity, RBAC, org scope, approvals, tasks, audit, email, settings, UI shell, and export infrastructure.
4. Make inventory movements immutable and transactional, with idempotency and reversal support.
5. Keep approval/task JSON as workflow context, not inventory truth.
6. Link Warehouse to the existing Plant org unit and enforce scope at every API query.
7. Replace all asset/order mobile, dashboard, report, permission, and task remnants with Warehouse-specific equivalents.
8. Keep intentionally removed asset functionality out of all future Warehouse recommendations and delivery phases.


# Warehouse Master Implementation (Completed)

## Status

Completed and validated.

Migration applied successfully and database upgraded to:

```text
048_warehouse_master
```

Current database version:

```text
048 (head)
```

---

## New Module Added

```text
backend/modules/platform/warehouse/
├── __init__.py
├── model.py
├── schema.py
├── service.py
└── router.py
```

---

## New Database Table

### warehouses

| Column         | Type         | Notes                   |
| -------------- | ------------ | ----------------------- |
| id             | UUID         | Primary Key             |
| warehouse_code | VARCHAR(64)  | Unique                  |
| warehouse_name | VARCHAR(255) | Required                |
| description    | TEXT         | Nullable                |
| plant_id       | FK           | References org_units.id |
| is_active      | BOOLEAN      | Default true            |
| created_at     | TIMESTAMP    | Auto generated          |
| updated_at     | TIMESTAMP    | Auto generated          |

---

## Current Hierarchy

Current hierarchy implemented:

```text
Plant (org_units)
    └── Warehouse
```

Relationship:

```text
One Plant
    └── Many Warehouses

One Warehouse
    └── One Plant
```

Plant remains managed through the existing Org Units module.

Warehouse is implemented as a dedicated domain entity.

---

## Warehouse API

Implemented administrative CRUD APIs.

Supported operations:

* Create Warehouse
* Get Warehouse
* List Warehouses
* Update Warehouse
* Activate Warehouse
* Deactivate Warehouse

---

## Validation Rules

Implemented:

* Warehouse Code required
* Warehouse Code unique
* Warehouse Name required
* Plant required
* Plant must exist
* Plant must be of type PLANT
* Code normalization and validation

---

## RBAC

New permissions added:

```text
warehouse.view
warehouse.create
warehouse.update
warehouse.activate
warehouse.deactivate
```

Integrated into existing RBAC synchronization process.

---

## Audit

Warehouse administrative actions use the existing audit framework through admin-tagged routes.

Warehouse mutations are captured using the platform audit middleware.

---

## Testing Completed

Verified:

* Warehouse creation
* Warehouse listing
* Plant linkage
* Migration execution
* API functionality
* Database persistence

Sample plants used for validation:

```text
PUNE    (id=1)
MUMBAI  (id=2)
```

Warehouse creation tested successfully against existing Plant records.

---

## Design Decision

The current implementation uses:

```text
Warehouse -> Plant
```

via:

```text
warehouses.plant_id
```

Future enhancement may introduce:

```text
warehouse_plant_mappings
```

to support many-to-many Warehouse/Plant relationships if business requirements demand it.

No change required at this stage.

Current design approved for Version 1.

---

## Next Planned Module

```text
Storage Location Master
```

Proposed hierarchy:

```text
Plant
    └── Warehouse
            └── Storage Location
                    └── Storage Type
                            └── Bin
```

Storage Location will be linked directly to Warehouse using:

```text
storage_locations.warehouse_id
```

# Warehouse Management Implementation Progress

## Current Status

### Completed Modules

#### 1. Plant Master (Existing)

Implemented through:

```text
modules/platform/org_units
```

Current usage:

```text
Org Unit Type = PLANT
```

Examples:

```text
PUNE
MUMBAI
```

Plants remain the top-level organizational entity.

---

## Warehouse Management Progress Update

### Status

The warehouse master hierarchy is complete and the warehouse operations foundation is partially active.

Current backend coverage includes:

* Administrative APIs for `warehouses`, `storage_locations`, `storage_types`, and `bins`
* Read and execution APIs for inventory inquiry, empty-bin inquiry, and storage-unit lookup
* Warehouse document APIs for goods receipts, issue orders, issue reservations, return orders, return reservations, supplier returns, bin transfers, and plant transfers
* Label APIs for pending print, list/detail, print, and reprint
* Task APIs for putaway and picking workflows, including scan and confirm operations
* Physical inventory APIs for document creation, item generation, counting, and verification

No rebuilt React/Vite warehouse UI or supported mobile warehouse client is active yet; the current analysis reflects backend capability.

---

## Implemented Warehouse Modules

### 1. Warehouse Master

**Database Table:** `warehouses`

**Hierarchy Level**

```text
Plant
 └── Warehouse
```

**Key Fields**

* id (UUID)
* warehouse_code
* warehouse_name
* description
* plant_id (FK → org_units.id)
* is_active
* created_at
* updated_at

**Business Rules**

* A warehouse must belong to a Plant.
* Only Org Units of type `PLANT` can be linked.
* Warehouse codes are normalized to uppercase.
* Warehouse codes are globally unique.
* Soft activation/deactivation supported.

**Implemented APIs**

```text
POST   /admin/warehouses
GET    /admin/warehouses
GET    /admin/warehouses/{id}
PATCH  /admin/warehouses/{id}
PATCH  /admin/warehouses/{id}/activate
PATCH  /admin/warehouses/{id}/deactivate
GET    /admin/warehouses/by-plant/{plant_id}
```

**RBAC Permissions**

```text
warehouse.view
warehouse.create
warehouse.update
warehouse.activate
warehouse.deactivate
```

---

### 2. Storage Location Master

**Database Table:** `storage_locations`

**Hierarchy Level**

```text
Plant
 └── Warehouse
      └── Storage Location
```

**Key Fields**

* id (UUID)
* storage_location_code
* storage_location_name
* description
* warehouse_id (FK → warehouses.id)
* is_active
* created_at
* updated_at

**Business Rules**

* A Storage Location belongs to a Warehouse.
* Storage Location codes are unique within a Warehouse.
* Soft activation/deactivation supported.

**Implemented APIs**

```text
POST   /admin/storage-locations
GET    /admin/storage-locations
GET    /admin/storage-locations/{id}
PATCH  /admin/storage-locations/{id}
PATCH  /admin/storage-locations/{id}/activate
PATCH  /admin/storage-locations/{id}/deactivate
GET    /admin/storage-locations/by-warehouse/{warehouse_id}
```

**RBAC Permissions**

```text
storage_location.view
storage_location.create
storage_location.update
storage_location.activate
storage_location.deactivate
```

---

### 3. Storage Type Master

**Database Table:** `storage_types`

**Hierarchy Level**

```text
Plant
 └── Warehouse
      └── Storage Location
           └── Storage Type
```

**Key Fields**

* id (UUID)
* storage_type_code
* storage_type_name
* description
* storage_location_id (FK → storage_locations.id)
* is_active
* created_at
* updated_at

**Business Rules**

* A Storage Type belongs to a Storage Location.
* Storage Type codes are unique within a Storage Location.
* Soft activation/deactivation supported.

**Implemented APIs**

```text
POST   /admin/storage-types
GET    /admin/storage-types
GET    /admin/storage-types/{id}
PATCH  /admin/storage-types/{id}
PATCH  /admin/storage-types/{id}/activate
PATCH  /admin/storage-types/{id}/deactivate
GET    /admin/storage-types/by-storage-location/{storage_location_id}
```

**RBAC Permissions**

```text
storage_type.view
storage_type.create
storage_type.update
storage_type.activate
storage_type.deactivate
```

---

## Current Warehouse Hierarchy

```text
Plant
 └── Warehouse
      └── Storage Location
           └── Storage Type
```

Example:

```text
PUNE
 └── WH001
      └── RM01
           ├── RACK
           ├── FLOOR
           ├── QA
           └── BULK

MUMBAI
 └── WH002
      └── RM01
           └── RACK
```

---

## Cascading Lookup APIs

The warehouse hierarchy supports frontend dropdown chaining.

```text
Plant
 ↓
GET /admin/warehouses/by-plant/{plant_id}

Warehouse
 ↓
GET /admin/storage-locations/by-warehouse/{warehouse_id}

Storage Location
 ↓
GET /admin/storage-types/by-storage-location/{storage_location_id}
```

This structure exposes the hierarchy for backend consumers and future web/mobile clients; no rebuilt warehouse client currently consumes it.

---

## Alembic Migration Status

Applied migrations:

```text
048_warehouse_master.py
049_storage_location_master.py
050_storage_type_master.py
051_bin_master.py
052_warehouse_operations_foundation.py
```

Current migration head:

```text
052 (head)
```

## 4. Bin Master

### Status

Completed

### Database Table

```text
bins
```

### Hierarchy Level

```text
Plant
 └── Warehouse
      └── Storage Location
           └── Storage Type
                └── Bin
```

### Purpose

Represents the physical storage position where inventory is ultimately stored.

Examples:

```text
A01
A02
A03
F01
QA01
```

Bins are created under a Storage Type and represent the lowest level of the warehouse hierarchy.

### Key Fields

* id (UUID)
* bin_code
* bin_name
* description
* storage_type_id (FK → storage_types.id)
* is_active
* created_at
* updated_at

### Business Rules

* A Bin must belong to a Storage Type.
* Bin codes are normalized to uppercase.
* Bin codes are unique within a Storage Type.
* Same Bin code may exist in different Storage Types.
* Soft activation/deactivation supported.

Example:

Valid:

```text
RACK  -> A01
FLOOR -> A01
```

Invalid:

```text
RACK -> A01
RACK -> A01
```

### Implemented APIs

```text
POST   /admin/bins

GET    /admin/bins

GET    /admin/bins/{id}

PATCH  /admin/bins/{id}

PATCH  /admin/bins/{id}/activate

PATCH  /admin/bins/{id}/deactivate

GET    /admin/bins/by-storage-type/{storage_type_id}
```

### RBAC Permissions

```text
bin.view
bin.create
bin.update
bin.activate
bin.deactivate
```

### Validation Status

Verified:

* Create
* List
* Update
* Activate
* Deactivate
* Lookup by Storage Type
* Duplicate prevention
* Cross-storage-type code reuse

---

## Current Warehouse Hierarchy

```text
Plant
 └── Warehouse
      └── Storage Location
           └── Storage Type
                └── Bin
```

### Example Structure

```text
PUNE
 └── WH001
      └── RM01
           ├── RACK
           │    ├── A01
           │    ├── A02
           │    └── A03
           │
           ├── FLOOR
           │    └── A01
           │
           ├── QA
           │
           └── BULK

MUMBAI
 └── WH002
      └── RM01
           └── RACK
```

---

## Cascading Lookup APIs

```text
Plant
 ↓
GET /admin/warehouses/by-plant/{plant_id}

Warehouse
 ↓
GET /admin/storage-locations/by-warehouse/{warehouse_id}

Storage Location
 ↓
GET /admin/storage-types/by-storage-location/{storage_location_id}

Storage Type
 ↓
GET /admin/bins/by-storage-type/{storage_type_id}
```

These APIs expose dependent-dropdown data for backend consumers and future web/mobile clients; no rebuilt warehouse client is active yet.

---

## Warehouse Database Tables

```text
warehouses
storage_locations
storage_types
bins
materials
material_batches
suppliers
storage_units
movement_types
inventory_quants
inventory_transactions
warehouse_documents
warehouse_document_items
warehouse_tasks
warehouse_task_scans
warehouse_labels
physical_inventory_documents
physical_inventory_items
```

---

## Warehouse Relationships

```text
org_units (PLANT)
        │
        ▼
warehouses
        │
        ▼
storage_locations
        │
        ▼
storage_types
        │
        ▼
bins

materials ──► material_batches
suppliers
storage_units ── current_bin_id ──► bins
movement_types

inventory_quants
  ├─► org_units (PLANT)
  ├─► warehouses / storage_locations / storage_types / bins
  ├─► materials / material_batches
  ├─► storage_units
  └─► suppliers

warehouse_documents
  └─► warehouse_document_items
         ├─► materials / material_batches
         ├─► storage_units
         ├─► bins
         └─► movement_types

warehouse_tasks
  ├─► warehouse_documents / warehouse_document_items
  └─► warehouse_task_scans

warehouse_labels
  └─► warehouse_documents / warehouse_document_items / storage_units

physical_inventory_documents
  └─► physical_inventory_items
```

---

## Warehouse Modules Implemented

| Module                  | Status    |
| ----------------------- | --------- |
| Warehouse Master        | Completed |
| Storage Location Master | Completed |
| Storage Type Master     | Completed |
| Bin Master              | Completed |
| Warehouse Operations Foundation | Partial |
| Operational reference tables (`materials`, `material_batches`, `suppliers`, `storage_units`, `movement_types`) | Schema only / internal use |

---

## Warehouse Migration Status

Applied Warehouse migrations:

```text
048_warehouse_master.py
049_storage_location_master.py
050_storage_type_master.py
051_bin_master.py
052_warehouse_operations_foundation.py
```

Current migration head:

```text
052 (head)
```

---

## Warehouse Foundation Status

The warehouse master hierarchy is implemented and validated, and the warehouse operations foundation is partially implemented on top of it.

Implemented structure:

```text
Plant
 └── Warehouse
      └── Storage Location
           └── Storage Type
                └── Bin
```

This hierarchy now supports the active warehouse operations schema for inventory inquiry, labels, tasks, warehouse documents, and physical inventory. The largest remaining gaps are admin APIs for operational reference masters, posting/integration logic, and supported warehouse clients.

# Excel Import / Export Framework (Completed)

## Status

Completed and validated.

A reusable Excel Import / Export framework has been implemented for Warehouse Management master data.

The framework is generic and can be reused by both current warehouse masters and future warehouse modules.

---

## New Shared Module

Implemented under:

backend/modules/platform/imports/

Structure:

imports/
├── excel_reader.py
├── excel_writer.py
├── template_generator.py
├── validation.py
├── error_report.py
└── schemas.py

---

## Framework Capabilities

### Import Template Generation

Supports automatic generation of Excel templates.

Example:

GET /admin/warehouses/import-template

Returns:

warehouse_import_template.xlsx

---

### Excel Import

Supports:

* Excel file upload
* Row-by-row validation
* Required field validation
* Code normalization
* Name normalization
* Parent record validation
* Duplicate prevention
* Error collection
* Partial success handling

Response format:

{
"summary": {
"total_rows": 10,
"success_count": 8,
"failed_count": 2
},
"errors": []
}

---

### Excel Export

Supports direct export of master data into Excel format.

Example:

GET /admin/warehouses/export

Returns:

warehouses.xlsx

---

### Error Reporting

Import failures are returned with row-level details.

Example:

{
"row": 5,
"field": "warehouse_code",
"message": "Warehouse already exists."
}

---

## Warehouse Master Import / Export

Implemented APIs:

GET  /admin/warehouses/import-template
POST /admin/warehouses/import
GET  /admin/warehouses/export

Import uses:

plant_code

instead of database IDs.

Validated successfully.

---

## Storage Location Import / Export

Implemented APIs:

GET  /admin/storage-locations/import-template
POST /admin/storage-locations/import
GET  /admin/storage-locations/export

Import uses:

warehouse_code

instead of database IDs.

Validated successfully.

---

## Storage Type Import / Export

Implemented APIs:

GET  /admin/storage-types/import-template
POST /admin/storage-types/import
GET  /admin/storage-types/export

Import uses:

storage_location_code

instead of database IDs.

Validated successfully.

---

## Bin Import / Export

Implemented APIs:

GET  /admin/bins/import-template
POST /admin/bins/import
GET  /admin/bins/export

Import uses:

storage_type_code

instead of database IDs.

Validated successfully.

---

## Import / Export Permissions

Import operations use existing create permissions.

Export operations use existing view permissions.

No new RBAC permissions were required.

Examples:

warehouse.create
warehouse.view

storage_location.create
storage_location.view

storage_type.create
storage_type.view

bin.create
bin.view

---

## Testing Status

Successfully validated:

* Template download
* Excel import
* Excel export
* Parent lookup validation
* Duplicate validation
* Row-level error reporting
* Hierarchy validation
* Data persistence

Modules validated:

* Warehouse Master
* Storage Location Master
* Storage Type Master
* Bin Master

---

## Warehouse Foundation Phase Status

Completed:

Plant
└── Warehouse
└── Storage Location
└── Storage Type
└── Bin

Partially active on top of that foundation:

Warehouse operations schema and APIs
├── Materials / batches / suppliers / storage units / movement types
├── Inventory quants and transaction ledger
├── Warehouse documents and document items
├── Warehouse tasks and task scans
├── Warehouse labels
└── Physical inventory documents and items

Import / Export framework established and reusable for warehouse master data.

Highest-priority next targets:

Material / batch / supplier / movement-type administration
Warehouse posting and ERP integration flows
Supported web and mobile warehouse clients
