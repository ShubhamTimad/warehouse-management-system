# Project Structure

## High-Level Repository Layout

```
D:\WMS\wms\
├── backend/                  # FastAPI Application Root (Python 3.11+)
├── frontend/                 # React 18 Web Application (Vite + Tailwind CSS v4)
├── WMS/                      # React Native 0.86 Mobile Application (Android/iOS)
├── docs/                     # System Blueprints, API Specs & Test Manuals
├── scripts/                  # Deployment & Maintenance Scripts
├── tests/                    # Platform Integration & RBAC Test Suite
├── docker-compose.yml        # Docker Multi-Container Configuration (DB, Redis, Backend)
├── requirements.txt          # Python Runtime Dependencies
└── README.md                 # Project Onboarding & Documentation
```

---

## 1. Backend Subsystem (`backend/`)

```
backend/
├── app/
│   └── main.py               # FastAPI entrypoint, middleware, lifespan hooks, route mounting
├── admin_api/
│   └── routes.py             # Management routes aggregation (mounted at /admin and /api/admin)
├── app_api/
│   └── routes.py             # App & operator routes aggregation (mounted at / and /api)
├── alembic/                  # Database migration package
│   ├── env.py                # Alembic runtime configuration & model discovery
│   └── versions/             # Versioned schema migration files
├── core/                     # Cross-cutting platform utilities
│   ├── auth.py               # JWT bearer extraction & CurrentUser dependency
│   ├── config.py             # Environment configuration & immutable Settings
│   ├── password_policy.py    # Database-driven password rules
│   ├── permissions.py        # RBAC verification, permission cache, warehouse scoping
│   └── security.py           # Cryptographic hashing & token encoding/decoding
├── db/
│   ├── base.py               # SQLAlchemy declarative Base
│   └── session.py            # Synchronous engine, SessionLocal, get_db generator
├── modules/
│   ├── platform/             # Platform Master Data & Identity Modules
│   │   ├── approvals/        # Multi-step approval workflows
│   │   ├── audit/            # Administrative request audit middleware & router
│   │   ├── auth/             # Login, refresh tokens, session idle tracking
│   │   ├── auth_policy/      # Lockout & session security policies
│   │   ├── bin/              # Bin master catalog (model, router, schema, service)
│   │   ├── dashboard/        # Operational dashboard summary APIs
│   │   ├── emails/           # SMTP client & template management
│   │   ├── features/         # Functional feature flags
│   │   ├── hierarchy/        # Configurable Hierarchy (model, schema, service)
│   │   ├── imports/          # Excel spreadsheet ingestion utilities
│   │   ├── mfa/              # Time-based One-Time Passwords (TOTP)
│   │   ├── org_units/        # Companies, Plants, Divisions tree
│   │   ├── permissions/      # Permission catalog & definitions
│   │   ├── purchase_orders/  # Purchase order tracking
│   │   ├── rack/             # Physical rack master catalog
│   │   ├── rbac_audit/       # Dedicated RBAC change auditing
│   │   ├── rbac_versioning/  # Dual-key version invalidation service
│   │   ├── roles/            # Role definitions & permission mapping
│   │   ├── settings/         # Database-backed runtime settings
│   │   ├── storage_location/ # Storage location master catalog
│   │   ├── tasks/            # Platform maintenance tasks
│   │   ├── users/            # User account management & credentials
│   │   └── warehouse/        # Physical warehouse master entity
│   ├── reports/              # Aggregated reporting routers & queries
│   ├── warehouse/            # Core Warehouse Operations Subsystem
│   │   ├── orders/           # Order management domain package
│   │   ├── reservations/     # Stock reservation domain package
│   │   ├── routers/          # Individual operational API routers
│   │   │   ├── goods_receipts_router.py
│   │   │   ├── inventory_count_router.py
│   │   │   ├── inventory_router.py
│   │   │   ├── issues_router.py
│   │   │   ├── labels_router.py
│   │   │   ├── materials_router.py
│   │   │   ├── ops_reports_router.py
│   │   │   ├── physical_scan_router.py
│   │   │   ├── putaway_router.py
│   │   │   ├── quality_inspections_router.py
│   │   │   ├── returns_router.py
│   │   │   ├── sap_router.py  # SAP integration & /oauth/token endpoint
│   │   │   ├── storage_units_router.py
│   │   │   ├── supplier_returns_router.py
│   │   │   ├── suppliers_router.py
│   │   │   ├── tasks_router.py
│   │   │   ├── transfers_router.py
│   │   │   └── utils_router.py
│   │   ├── services/         # Focused operational service implementations
│   │   ├── label_settings.py # Label printing format configurations
│   │   ├── model.py          # Warehouse domain models (quants, tasks, docs, labels, QI)
│   │   ├── reference_data.py # Seed data (e.g., standard SAP MovementTypes)
│   │   ├── router.py         # Main /warehouse router aggregator
│   │   ├── schema.py         # Pydantic v2 schemas for warehouse operations
│   │   └── service.py        # WarehouseOpsService (3,700+ lines core logic)
│   ├── errors.py             # Custom domain exception classes
│   ├── rbac_association.py   # SQLAlchemy many-to-many join tables
│   ├── rbac_constants.py     # Hardcoded permission & feature catalogs
│   └── rbac_sync.py          # Startup synchronization of code definitions to DB
├── sqladmin_panel/           # SQLAdmin dashboard views configuration
├── tests/                    # Domain unit tests (orders, inventory, hierarchy)
├── Dockerfile                # Backend container definition
└── alembic.ini               # Alembic database migration settings
```

---

## 2. Mobile Terminal Subsystem (`WMS/`)

```
WMS/
├── android/                  # Native Android Host Project
│   └── app/src/main/
│       ├── java/com/wms/     # MainActivity.kt & MainApplication.kt
│       └── AndroidManifest.xml
├── src/
│   ├── api/                  # Mobile API client services
│   │   ├── authService.ts    # Token authentication & refresh
│   │   ├── binTransferService.ts
│   │   ├── emptyBinService.ts
│   │   ├── endpoints.ts      # REST API route constants
│   │   ├── issueService.ts
│   │   ├── labelService.ts
│   │   ├── physicalInventoryService.ts
│   │   ├── physicalScanService.ts
│   │   ├── putawayService.ts
│   │   ├── reservationService.ts
│   │   ├── returnService.ts
│   │   └── storageTransferService.ts
│   ├── components/           # Mobile UI components
│   │   ├── common/           # Buttons, inputs, headers
│   │   ├── dashboard/        # Operator tile widgets
│   │   ├── label/            # Barcode label display cards
│   │   ├── scanner/          # Scanning & hardware bridge components
│   │   │   ├── BarcodeScannerModal.tsx
│   │   │   ├── CameraScanButton.tsx
│   │   │   └── RfidTextField.tsx # SEUIC UHF RFID & trigger key bridge
│   │   └── session/          # User session guards
│   ├── hooks/                # Custom React hooks
│   │   ├── useRfidMode.ts    # RFID scanning toggle & AsyncStorage persistence
│   │   └── useUserProfile.ts # Current operator profile
│   ├── navigation/           # React Navigation stack navigators
│   ├── screens/              # Warehouse floor workflow screens
│   │   ├── auth/             # Login & warehouse selection
│   │   ├── dashboard/        # Floor operator main launchpad
│   │   ├── empty-bin/        # Bin clearance & vacancy check
│   │   ├── inventory/        # Physical inventory cycle counting
│   │   ├── issue/            # Picking & stock issuance
│   │   ├── print/            # Mobile label printing
│   │   ├── putaway/          # Directed putaway & bin placement
│   │   ├── reprint/          # Label reprint workflows
│   │   ├── return/           # Return processing & stock re-entry
│   │   └── transfer/         # Bin-to-bin & location stock transfers
│   ├── session/              # Mobile session persistence
│   ├── theme/                # Mobile design tokens & color palette
│   ├── types/                # TypeScript interfaces for navigation & domain
│   └── utils/                # Barcode formatting & date utilities
├── __tests__/                # Mobile test suite
│   └── App.test.tsx          # React Native smoke/render tests
├── jest.config.js            # Jest configuration with @react-native/jest-preset
├── package.json              # React Native dependencies & scripts
└── tsconfig.json             # Mobile TypeScript compiler configuration
```

---

## 3. Web Frontend Subsystem (`frontend/`)

```
frontend/
├── src/
│   ├── components/           # Reusable UI widgets & Radix / shadcn primitives
│   ├── config/               # API baseUrl & application settings
│   ├── context/              # React Contexts (Auth, Theme, Warehouse)
│   ├── features/             # Feature-specific business components
│   │   ├── admin/            # Master data management tables & forms
│   │   ├── goods-receipts/   # GRN inspection & receipt forms
│   │   ├── inbound/          # Inbound purchase order receipts
│   │   ├── inventory/        # Stock list & inventory quant views
│   │   ├── issue/            # Stock picking & issuing panels
│   │   ├── materials/        # Material & batch catalog views
│   │   ├── orders/           # Customer / internal order tables
│   │   ├── quality/          # Quality inspection lot disposition
│   │   ├── reports/          # Warehouse operational analytics
│   │   ├── reservations/     # Stock reservation tables
│   │   ├── returns/          # Goods returns handling
│   │   ├── transfer/         # Stock transfer execution forms
│   │   └── warehouse/        # Physical warehouse topology views
│   ├── lib/                  # Helper utilities (utils.js with cn())
│   ├── pages/                # Page route views
│   │   ├── workspace/        # Workspace operational sub-views
│   │   ├── admin-portal.jsx  # Admin portal main layout
│   │   ├── login.jsx         # User login form
│   │   ├── mfa.jsx           # TOTP 2FA prompt
│   │   └── warehouse-workspace.jsx # Warehouse desktop workspace
│   ├── services/             # Axios API service instances
│   ├── styles/               # Global styles & Tailwind CSS v4 directives
│   ├── types/                # Frontend prop and type declarations
│   ├── App.jsx               # Root router definition
│   └── main.jsx              # React DOM entrypoint
├── package.json              # Web dependencies & Vite build scripts
└── vite.config.js            # Vite configuration with @tailwindcss/vite
```

---

## 4. Key File Reference Table

| Functional Component | File Path |
|---|---|
| **FastAPI Entrypoint** | [`backend/app/main.py`](file:///d:/WMS/wms/backend/app/main.py) |
| **Database Connection & Sessions** | [`backend/db/session.py`](file:///d:/WMS/wms/backend/db/session.py) |
| **Permissions & Access Scoping** | [`backend/core/permissions.py`](file:///d:/WMS/wms/backend/core/permissions.py) |
| **Core Warehouse Operations Service** | [`backend/modules/warehouse/service.py`](file:///d:/WMS/wms/backend/modules/warehouse/service.py) |
| **Warehouse Domain Models** | [`backend/modules/warehouse/model.py`](file:///d:/WMS/wms/backend/modules/warehouse/model.py) |
| **Configurable Hierarchy Service** | [`backend/modules/platform/hierarchy/service.py`](file:///d:/WMS/wms/backend/modules/platform/hierarchy/service.py) |
| **Configurable Hierarchy Models** | [`backend/modules/platform/hierarchy/model.py`](file:///d:/WMS/wms/backend/modules/platform/hierarchy/model.py) |
| **SAP / ERP Router** | [`backend/modules/warehouse/routers/sap_router.py`](file:///d:/WMS/wms/backend/modules/warehouse/routers/sap_router.py) |
| **Mobile Hardware Scanner Bridge** | [`WMS/src/components/scanner/RfidTextField.tsx`](file:///d:/WMS/wms/WMS/src/components/scanner/RfidTextField.tsx) |
| **Mobile RFID Mode Hook** | [`WMS/src/hooks/useRfidMode.ts`](file:///d:/WMS/wms/WMS/src/hooks/useRfidMode.ts) |
| **Web App Entrypoint** | [`frontend/src/main.jsx`](file:///d:/WMS/wms/frontend/src/main.jsx) |
| **Web App Workspace Layout** | [`frontend/src/pages/warehouse-workspace.jsx`](file:///d:/WMS/wms/frontend/src/pages/warehouse-workspace.jsx) |
