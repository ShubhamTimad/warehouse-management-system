# Technology Stack

## 1. Core Technologies & Runtimes

- **Backend Runtime:** Python 3.11+
- **Backend Framework:** FastAPI (`>=0.115.0`) with Uvicorn ASGI server (`>=0.30.0`)
  - *Execution Model:* Synchronous endpoint handlers (`def`) executed via FastAPI's background threadpool.
- **Frontend Web Application:** Node.js (Vite `^5.4.11`, ESM `type: module`)
  - Framework: React 18 (`^18.3.1`) with `react-router-dom` (`^6.30.1`)
  - Styling: Tailwind CSS v4 (`^4.3.2`) with `@tailwindcss/vite`
- **Mobile Application (`WMS/`):** React Native 0.86.0 (Node.js `>=22.11.0`)
  - Framework: React 19.2.3 with React Native 0.86.0
  - Language: TypeScript (`^5.8.3`)
  - Platforms: Android (native Kotlin/Java host: `MainActivity.kt`, `MainApplication.kt`) and iOS
- **Primary Database:** PostgreSQL 16 (production and containerized development)
  - Connection Driver: `psycopg2-binary >=2.9.9` (synchronous execution)
- **Cache & Message Broker:** Redis 7 (`redis >=5.0.0` python client, `redis:7-alpine` container)
- **In-Memory Test Database:** SQLite in-memory (`sqlite+pysqlite:///:memory:`)
  - *Scope:* Exclusively used as an ephemeral fixture in isolated Pytest integration tests.
  - *Note:* The residual `wms.db` file in `backend/` is an inactive, unconfigured local artifact.

## 2. Backend Dependencies & Libraries

- **ORM & Data Layer:**
  - `SQLAlchemy >=2.0.30` (synchronous engine & sessions via `SessionLocal`)
  - `alembic >=1.13.1` (database schema migrations)
  - `psycopg2-binary >=2.9.9` (PostgreSQL dialect driver)
  - *Note:* `greenlet` and `sqlalchemy[asyncio]` are listed in `requirements.txt`, but all active application routes and services use synchronous SQLAlchemy sessions.
- **Data Validation & Settings:**
  - `pydantic >=2.7.1` (Pydantic v2 schemas)
  - `pydantic-settings >=2.2.1`
  - `python-dotenv >=1.0.1` (environment variable management)
- **Security & Authentication:**
  - `python-jose[cryptography] >=3.3.0` (JWT token creation/verification)
  - `passlib[bcrypt] >=1.7.4` & `bcrypt >=4.1.3` (password hashing)
  - `pyotp >=2.9.0` (Time-based One-Time Password / TOTP 2FA)
- **Admin Panel & Templating:**
  - `sqladmin >=0.20.0` (master administrative CRUD dashboard)
  - `jinja2 >=3.1.4` (HTML templating)
- **Document & Media Utilities:**
  - `reportlab >=4.2.0` (server-side PDF document generation)
  - `qrcode >=7.4.2` & `Pillow >=10.3.0` (barcode and QR code label generation)
  - `openpyxl >=3.1.2` (Excel spreadsheet import/export)
- **HTTP & Networking:**
  - `httpx >=0.27.0` & `requests >=2.32.0`
- **Testing:**
  - `pytest >=8.2.0`

## 3. Web Frontend Dependencies (`frontend/package.json`)

- **UI & Design System:**
  - `tailwindcss ^4.3.2` & `@tailwindcss/vite ^4.3.2`
  - `shadcn ^4.13.0` & `radix-ui ^1.6.2` primitives
  - `class-variance-authority ^0.7.1`, `clsx ^2.1.1`, `tailwind-merge ^3.6.0`
  - `@fontsource-variable/geist ^5.2.9` font
  - `lucide-react ^0.511.0` icons
  - `sonner ^2.0.7` toast notifications
- **Scanning & Barcode Utilities:**
  - `html5-qrcode ^2.3.8` (in-browser camera barcode/QR scanning for web workstations)
  - `jsbarcode ^3.12.3` (barcode rendering)
  - `qrcode.react ^4.2.0` (client-side QR code rendering)
  - `pdfjs-dist ^6.3.289` (PDF preview rendering)

## 4. Mobile Application Dependencies (`WMS/package.json`)

- **Core Mobile Framework:**
  - `react 19.2.3` & `react-native 0.86.0`
  - `typescript ^5.8.3`
  - `@react-navigation/native ^7.3.3`, `@react-navigation/native-stack ^7.17.5`, `@react-navigation/stack ^7.10.5`
- **Hardware & Scanner Integrations:**
  - `react-native-camera-kit ^18.0.0` (device camera barcode scanning)
  - Native Android hardware event bridge (`NativeModules.UHFModule` for UHF RFID scanning and `NativeModules.ScanKeyModule` for physical trigger keys)
- **Storage & Networking:**
  - `@react-native-async-storage/async-storage ^3.1.1` (session storage and RFID mode persistence)
  - `axios ^1.18.1` (REST API client)
- **UI & Graphics:**
  - `react-native-safe-area-context ^5.8.0` & `react-native-screens ^4.25.2`
  - `react-native-svg ^15.15.5` & `react-native-qrcode-svg ^6.3.21`
- **Testing:**
  - `jest ^29.6.3` with `@react-native/jest-preset`
  - `react-test-renderer 19.2.3`

## 5. Infrastructure & Tooling

- **Containerization:** Docker & Docker Compose (`docker-compose.yml`) defining:
  - `db`: PostgreSQL 16 container (`postgres_data` volume)
  - `redis`: Redis 7 container (`redis:7-alpine`, `redis_data` volume)
  - `backend`: FastAPI Python container (`backend/Dockerfile`)
- **Environment Management:** Root `.env`, `.env.example`, and `.env.docker.example`
