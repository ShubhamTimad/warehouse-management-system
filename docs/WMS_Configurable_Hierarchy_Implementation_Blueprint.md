# WMS Configurable Hierarchy — Phase 1 Architecture and Implementation Blueprint

**Document Version:** 1.0.0  
**Status:** Engineering Architecture Blueprint (Pre-Implementation)  
**Target Project:** `D:\WMS\wms`  
**Git Branch:** `feature/configurable-hierarchy`  
**Database Target:** PostgreSQL (`warehouse_management`)  
**Current Baseline Revision:** `068_physical_scan_assigned_bins`  
**Date:** October 28, 2026  
**Audience:** Core Engineering Team, Architects, and Technical Stakeholders  

---

## 1. Executive Recommendation & Architecture Summary

### 1.1 Context and Vision
The Warehouse Management System (WMS) is currently in active development. Its current physical storage hierarchy is hardcoded to a legacy 5-tier relational structure: `OrgUnit (PLANT) -> Warehouse -> StorageLocation -> Rack -> Bin`. 

This rigid structure severely limits commercial applicability. In real-world enterprise deployments:
* A high-density automated distribution center requires: `Site -> Building -> Floor -> Temperature Zone -> Aisle -> High-Bay Rack -> Shelf -> Bin`.
* A cold storage depot requires: `Facility -> Refrigeration Room -> Staging Lane -> Bin`.
* An outdoor bulk logistics yard requires: `Yard -> Open Staging Area -> Slot (Direct Stockable Location)`.
* A hospital or maintenance parts depot requires: `Campus -> Building -> Supply Room`.

None of these facilities naturally conform to the hardcoded `Plant -> Warehouse -> Storage Location -> Rack -> Bin` chain. Furthermore, forcing an organizational accounting entity (`Plant`) and a physical facility (`Warehouse`) to serve as the mandatory physical root of all storage equipment creates severe architectural debt.

### 1.2 Core Architectural Recommendations

1. **Clean Domain Separation:** Decouple **Business/Inventory Ownership** (`OrgUnit`), **Facility Security & Operations Boundary** (`Facility`), and **Physical Storage Topology** (`HierarchyNode`) into independent architectural domains.
2. **Generic Directed Location Tree:** Implement an extensible physical hierarchy driven by two core entities:
   * **`HierarchyLevelDefinition`:** An extensible catalog of location types (e.g., `FACILITY`, `BUILDING`, `ZONE`, `AISLE`, `RACK`, `SHELF`, `BIN`, `ROOM`, `STAGING_LANE`).
   * **`HierarchyNode`:** A recursive, materialized-path tree representing physical spaces and equipment. Any node where `parent_node_id IS NULL` is a root.
3. **Stockable Location Model (Recommended: Option B — Generic Stockable Nodes with Strict Leaf Enforcement):** Because the application is in active development, inventory ledgers (`inventory_quants`, `inventory_transactions`, `warehouse_tasks`, `storage_units`) will be generalized to reference a stable `location_node_id` in `hierarchy_nodes`. Any node of a level marked `is_stockable = true` can hold inventory, provided it is a strict leaf (has no child sub-nodes). This eliminates the redundant `bins` table and unifies physical spatial management.
4. **Clean Cutover Migration (Optimized for Development Phase):** Rather than saddling the codebase with permanent dual-read/write compatibility bridges, execute a clean, automated database migration (Revision 069) that transforms existing `warehouses`, `storage_locations`, `racks`, and `bins` into `hierarchy_nodes`, updates operational foreign keys, and retires legacy intermediate models.

---

## 2. Verified Codebase Audit: Fixed Hierarchy Dependencies & Constraints

Every finding below has been verified against active source code files, model definitions, schemas, routers, and database inspection records in `D:\WMS\wms`.

### 2.1 Entity Master & Foreign Key Dependency Inventory

| Entity | DB Table | Model Source File | PK & Type | Parent Foreign Keys & Rules | Verified Architectural Role |
|---|---|---|---|---|---|
| **OrgUnit** | `org_units` | [`backend/modules/platform/org_units/model.py:12`](file:///d:/WMS/wms/backend/modules/platform/org_units/model.py#L12) | `id` (Integer) | `parent_id` -> `org_units.id` (`SET NULL`) | SAP Plant (`WERKS`) / Legal business valuation unit. Currently forced as parent of Warehouse. |
| **Warehouse** | `warehouses` | [`backend/modules/platform/warehouse/model.py:12`](file:///d:/WMS/wms/backend/modules/platform/warehouse/model.py#L12) | `id` (UUID) | `plant_id` -> `org_units.id` (`RESTRICT`, NOT NULL) | Physical facility and RBAC security boundary. Currently forced as mandatory root of storage locations. |
| **StorageLocation** | `storage_locations` | [`backend/modules/platform/storage_location/model.py:22`](file:///d:/WMS/wms/backend/modules/platform/storage_location/model.py#L22) | `id` (UUID) | `warehouse_id` -> `warehouses.id` (`RESTRICT`, NOT NULL) | Intermediate zone / SAP Storage Location (`LGORT`). Fixed table. |
| **Rack** | `racks` | [`backend/modules/platform/rack/model.py:22`](file:///d:/WMS/wms/backend/modules/platform/rack/model.py#L22) | `id` (UUID) | `storage_location_id` -> `storage_locations.id` (`RESTRICT`) | Physical storage rack structure. Fixed table. |
| **Bin** | `bins` | [`backend/modules/platform/bin/model.py:12`](file:///d:/WMS/wms/backend/modules/platform/bin/model.py#L12) | `id` (UUID) | 1. `storage_location_id` -> `storage_locations.id` (`RESTRICT`)<br>2. `rack_id` -> `racks.id` (`SET NULL`, NULLABLE) | Physical storage slot. Dual-parent design (mandatory SLoc, optional Rack). |
| **Station / Aisle / Level** | `stations`, `aisles`, `levels` | *Orphaned DB Tables* | `id` (UUID) | `station` -> SLoc, `aisle` -> station, `level` -> rack | Created in migration `fdf435dd6a73`. Models deleted in commit `883064486f`. Completely unused in active app code. |

### 2.2 Operational Tables Bound to Fixed Hierarchy IDs

| Operational Table | Model Source | Referenced Hierarchy Columns | Constraint Name & Delete Action | Verified Operational Impact |
|---|---|---|---|---|
| `inventory_quants` | [`backend/modules/warehouse/model.py:145`](file:///d:/WMS/wms/backend/modules/warehouse/model.py#L145) | `plant_id`<br>`warehouse_id`<br>`storage_location_id`<br>`bin_id` | `uq_inventory_quants_grain`<br>`(bin_id, material_id, batch_id, storage_unit_id, stock_category, special_stock_indicator)` | Core inventory ledger. Uniquely indexed by `bin_id`. Denormalizes `plant_id`, `warehouse_id`, `storage_location_id`. |
| `inventory_transactions` | [`backend/modules/warehouse/model.py:221`](file:///d:/WMS/wms/backend/modules/warehouse/model.py#L221) | `plant_id`<br>`warehouse_id`<br>`from_bin_id`<br>`to_bin_id` | `fk_inventory_transactions_plant_id` (`RESTRICT`)<br>`from_bin_id`, `to_bin_id` (`SET NULL`) | Immutable stock movement journal. Every goods movement records source and target bin IDs. |
| `storage_units` | [`backend/modules/warehouse/model.py:96`](file:///d:/WMS/wms/backend/modules/warehouse/model.py#L96) | `warehouse_id`<br>`current_bin_id` | `SET NULL` on `current_bin_id` | Handling unit / LPN tracking. Links pallet to its current bin location. |
| `warehouse_tasks` | [`backend/modules/warehouse/model.py:391`](file:///d:/WMS/wms/backend/modules/warehouse/model.py#L391) | `warehouse_id`<br>`from_bin_id`<br>`to_bin_id` | `SET NULL` on all bin references | Operator execution directives (Putaway, Picking, Replenishment). References source/target bins. |
| `physical_inventory_items` | [`backend/modules/warehouse/model.py:706`](file:///d:/WMS/wms/backend/modules/warehouse/model.py#L706) | `bin_id` | `RESTRICT` on `bin_id` | Cycle counting and physical inventory audit lines record book vs. counted quantity per bin. |
| `physical_scan_sessions` | [`backend/modules/warehouse/model.py:879`](file:///d:/WMS/wms/backend/modules/warehouse/model.py#L879) | `warehouse_code`<br>`plant_code`<br>`storage_location_code`<br>`assigned_bins` (JSON) | Denormalized String Codes | Physical barcode/RFID count sessions filter by storage location and assigned bin codes. |
| `quality_inspections` | [`backend/modules/warehouse/model.py:801`](file:///d:/WMS/wms/backend/modules/warehouse/model.py#L801) | `plant_id`<br>`warehouse_id`<br>`rejection_bin_id` | `SET NULL` on `rejection_bin_id` | Material QC inspection directs rejected materials to a specific bin. |
| `role_warehouses` | [`backend/modules/rbac_association.py:46`](file:///d:/WMS/wms/backend/modules/rbac_association.py#L46) | `warehouse_id` | `CASCADE` on delete | User role authorization scoping is enforced strictly at the `warehouse_id` level. |

### 2.3 Verified Hardcoded Application Functions & Assumptions

1. **Universal 4-Table Inner Join (`_get_bin_context`):**
   * **Location:** [`backend/modules/warehouse/service.py:358-362`](file:///d:/WMS/wms/backend/modules/warehouse/service.py#L358-L362)
   * **Hardcoded Logic:** `select(Bin, StorageLocation, Warehouse, OrgUnit).join(...).join(...).join(...)`
   * **Failure Mode:** Every warehouse operation (Goods Receipt, Putaway, Issue, Transfer, Scan) calls `_get_bin_context`. If a bin does not link to a `StorageLocation`, the query returns `None`, raising `NotFoundError("Bin", bin_id)`.
2. **Mandatory Plant Binding in Warehouse Service:**
   * **Location:** [`backend/modules/platform/warehouse/service.py:43`](file:///d:/WMS/wms/backend/modules/platform/warehouse/service.py#L43)
   * **Hardcoded Logic:** `if plant.type.strip().upper() != "PLANT": raise InvalidWarehousePlantError(...)`
   * **Failure Mode:** Rejects creating any warehouse facility that is not child to an `OrgUnit` of type `"PLANT"`.
3. **Hardcoded Transfer Boundary Rules:**
   * **Location:** [`backend/modules/warehouse/services/transfers.py:122`](file:///d:/WMS/wms/backend/modules/warehouse/services/transfers.py#L122) and [`845`](file:///d:/WMS/wms/backend/modules/warehouse/services/transfers.py#L845)
   * **Hardcoded Logic:** Bin Transfer requires `source.storage_location.id == destination.storage_location.id`. Storage Location Transfer requires `source.storage_location.id != destination.storage_location.id`.
   * **Failure Mode:** Prevents bin-to-bin movements across areas if a facility uses Zones or Halls instead of Storage Locations.
4. **Barcode and QR Regex Extraction:**
   * **Location:** [`backend/modules/warehouse/services/code_generation.py:487-546`](file:///d:/WMS/wms/backend/modules/warehouse/services/code_generation.py#L487-L546) and [`WMS/src/utils/qr-scan-parser.ts:84-112`](file:///d:/WMS/wms/WMS/src/utils/qr-scan-parser.ts#L84-L112)
   * **Hardcoded Logic:** Regex parses `BIN:`, `STORAGE LOCATION:`, `SLOC:`, `RACK:`, `SU:`.
   * **Failure Mode:** Fails to parse arbitrary configurable prefixes (e.g., `ZONE:`, `SHELF:`, `ROOM:`).
5. **Admin UI Form Selectors:**
   * **Location:** [`frontend/src/features/admin/components/master-setup-create-dialog.jsx:503-565`](file:///d:/WMS/wms/frontend/src/features/admin/components/master-setup-create-dialog.jsx#L503-L565)
   * **Hardcoded Logic:** Enforces static 4-tier cascading dropdowns: `Plant -> Warehouse -> Storage Location -> Rack -> Bin`.
6. **Mobile Transfer Screen Dropdowns:**
   * **Location:** [`WMS/src/screens/transfer/BinTransferScreen.tsx:145-147`](file:///d:/WMS/wms/WMS/src/screens/transfer/BinTransferScreen.tsx#L145-L147) and [`StorageTransferScreen.tsx:704`](file:///d:/WMS/wms/WMS/src/screens/transfer/StorageTransferScreen.tsx#L704)
   * **Hardcoded Logic:** Filters empty bins strictly by `storage_location_code` and demands separate `source_storage_location_code` in transfer payloads.

---

## 3. Target Architecture & Generic Physical Hierarchy Engine

### 3.1 Core Conceptual Model
The target architecture removes all hardcoded level assumptions. The physical hierarchy is modeled as a **Directed Acyclic Tree of Location Nodes** governed by **Hierarchy Profiles**:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   CONFIGURABLE HIERARCHY BLUEPRINT                     │
│                                                                        │
│   ┌────────────────────────┐              ┌────────────────────────┐   │
│   │ HierarchyLevelCatalog  │              │    HierarchyProfile    │   │
│   │  (Catalog of Types)    │              │  (Topology Blueprint)  │   │
│   │  - level_type: ZONE... │              │  - profile_code: "DC"  │   │
│   │  - is_stockable        │              │  - allowed root types  │   │
│   └───────────┬────────────┘              └───────────┬────────────┘   │
│               │ 1                                     │ 1              │
│               │                                       │                │
│               │ *                                     │ *              │
│   ┌───────────▼───────────────────────────────────────▼────────────┐   │
│   │                    ProfileLevelRule                            │   │
│   │  - profile_id, level_type_id                                   │   │
│   │  - depth_order (1, 2, 3...)                                    │   │
│   │  - is_mandatory (Boolean)                                      │   │
│   │  - is_transfer_boundary (Boolean)                              │   │
│   │  - allowed_parent_level_id (Self-FK)                           │   │
│   └───────────────────────────────────┬────────────────────────────┘   │
│                                       │ 1                              │
│                                       │                                │
│                                       │ *                              │
│   ┌───────────────────────────────────▼────────────────────────────┐   │
│   │                             HierarchyNode                      │   │
│   │  - id: UUID PK                                                 │   │
│   │  - tree_id: UUID (Groups a physical location tree)             │   │
│   │  - level_type_id: UUID FK                                      │   │
│   │  - parent_node_id: UUID FK (NULL for Root Nodes)               │   │
│   │  - node_code: VarChar(64)                                      │   │
│   │  - node_name: VarChar(255)                                     │   │
│   │  - path: Materialized Path ("SITE-01.ZN-A.RK-02")              │   │
│   │  - is_stockable: Boolean (Inherited / Overridden)              │   │
│   │  - mode_of_scanning: "BARCODE" | "QR" | "RFID"                 │   │
│   │  - environmental_type: "INDOOR" | "OUTDOOR" | "COLD"           │   │
│   │  - custom_fields: JSONB                                        │   │
│   │  - is_active: Boolean                                          │   │
│   └───────────────────────────────────┬────────────────────────────┘   │
│                                       │ 1                              │
│                                       │                                │
│                                       │ * (Direct Attachment)          │
│   ┌───────────────────────────────────▼────────────────────────────┐   │
│   │                        InventoryQuant                          │   │
│   │  - location_id: UUID FK -> hierarchy_nodes.id                  │   │
│   │  - material_id, batch_id, storage_unit_id, available_qty       │   │
│   └────────────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Real-World Topology Examples Supported

The data model natively supports diverse enterprise physical layouts without code modifications:

#### Example 1: Standard Distribution Center (6 Tiers)
* **Hierarchy Rule:** `Facility -> Area -> Aisle -> Rack -> Shelf -> Bin`
* **Root Node:** `DC-NORTH` (Level: `FACILITY`, `parent_node_id = NULL`, `is_stockable = false`)
* **Intermediate Nodes:** `AREA-INBOUND` -> `AISLE-01` -> `RACK-12` -> `SHELF-03`
* **Leaf Node:** `BIN-12-03-A` (Level: `BIN`, `is_stockable = true`)

#### Example 2: Cold Storage Logistics (3 Tiers)
* **Hierarchy Rule:** `Site -> Temperature Zone -> Bin`
* **Root Node:** `COLD-HUB-01` (Level: `SITE`, `parent_node_id = NULL`, `is_stockable = false`)
* **Intermediate Node:** `DEEP-FREEZE-ZN` (Level: `ZONE`, `environmental_type = "COLD"`)
* **Leaf Node:** `SLOT-DF-101` (Level: `BIN`, `is_stockable = true`)

#### Example 3: Bulk Outdoor Yard (2 Tiers - Root Directly Contains Stockable Slots)
* **Hierarchy Rule:** `Yard -> Staging Slot`
* **Root Node:** `YARD-SOUTH` (Level: `YARD`, `parent_node_id = NULL`, `is_stockable = false`)
* **Leaf Node:** `LANE-01` (Level: `SLOT`, `parent_node_id = YARD-SOUTH.id`, `is_stockable = true`, `environmental_type = "OUTDOOR"`)

#### Example 4: Hospital Supply Depot (4 Tiers - No "Warehouse" Concept)
* **Hierarchy Rule:** `Campus -> Building -> Floor -> Supply Room`
* **Root Node:** `MAIN-CAMPUS` (Level: `CAMPUS`, `parent_node_id = NULL`)
* **Intermediate Nodes:** `WING-B` -> `FLOOR-03`
* **Leaf Node:** `ROOM-302` (Level: `ROOM`, `is_stockable = true`, holds medical supply inventory directly)

---

## 4. Stockable-Location Model Evaluation & Decision

### 4.1 Comparison: Dedicated `Bin` Entity (Option A) vs. Generic Stockable Nodes (Option B)

| Evaluation Dimension | Option A: Dedicated `Bin` Entity Mapped to Generic Node Tree | Option B: Generic Stockable Nodes (`hierarchy_nodes.is_stockable = true`) |
|---|---|---|
| **Conceptual Model** | Dual-entity: `HierarchyNode` represents intermediate non-leaf space; `Bin` represents physical leaf slot. | Unified: Every location coordinate is a `HierarchyNode`. Any node can be designated stockable. |
| **Relational Integrity** | **Very High:** Relational foreign keys prevent non-bin nodes from holding stock. | **High (with Leaf Rules):** Check constraints and service rules ensure only leaf nodes hold stock. |
| **Schema Complexity** | Higher (2 distinct tables to query, maintain, and synchronize). | **Minimal:** 1 unified location table (`hierarchy_nodes`). |
| **Spatial Flexibility** | Lower: Locations that do not conceptually look like "Bins" (e.g., Rooms, Lanes, Bays) are still forced into the `bins` table. | **Maximum:** Any physical space (Room, Bay, Tank, Lane, Bin) can natively hold stock. |
| **Query Performance** | Joins required between `bins` and `hierarchy_nodes` for breadcrumbs and spatial queries. | **Optimal:** Single-table lookups. Fast $O(1)$ indexed scans on `node_code` and `path`. |
| **API Cleanliness** | Fractured: `/admin/hierarchy/nodes` for tree + `/admin/bins` for slots. | **Unified:** Single REST API `/admin/hierarchy/nodes` with filter `?is_stockable=true`. |
| **Migration Risk** | Lower for mature production systems. | **Manageable during Active Development:** Clean cutover migration script transforms bins into nodes. |

### 4.2 Architectural Decision: Option B (Generic Stockable Nodes) is Approved

Because the WMS application is currently in active development, **Option B is formally approved**. 

Maintaining a separate `bins` table creates ongoing technical debt:
1. It duplicates spatial attributes (`inside_or_outside`, `mode_of_scanning`, `custom_fields`).
2. It forces non-traditional warehousing spaces (such as bulk outdoor yards or hospital rooms) to pretend to be "Bins".
3. It requires an extra relational join across millions of ledger queries.

### 4.3 Preventing Stock Ambiguity (The Strict Leaf Constraint)

A critical hazard in generic location trees is **stock ambiguity**: If an operator can deposit inventory onto an `Aisle` node while other inventory sits in `Aisle -> Rack -> Bin`, inventory reports become ambiguous (is stock in the aisle itself, or in the rack within the aisle?).

To guarantee 100% mathematical precision and zero stock ambiguity, the target architecture enforces **The Strict Leaf Invariant**:

```
THE STRICT LEAF INVARIANT:
"A node may hold inventory IF AND ONLY IF it has no child nodes."
```

#### Enforcement Mechanisms:
1. **Catalog Definition Rule:**
   * In `hierarchy_level_definitions`, each level declares `can_hold_stock: bool`.
   * Intermediate levels (`BUILDING`, `ZONE`, `AISLE`, `RACK`) declare `can_hold_stock = false`.
   * Only designated leaf levels (`BIN`, `SHELF`, `ROOM`, `SLOT`) declare `can_hold_stock = true`.
2. **Database Trigger & Service Validation on Task Creation:**
   * When an inventory quant or putaway task is created:
     ```python
     def assert_location_is_stockable(db: Session, location_id: uuid.UUID):
         node = db.get(HierarchyNode, location_id)
         if not node.is_stockable:
             raise ConflictError("Location is not designated as stockable.")
         # Assert strict leaf: node must have no children
         has_children = db.scalar(select(HierarchyNode.id).where(HierarchyNode.parent_node_id == node.id).limit(1))
         if has_children:
             raise ConflictError("Cannot store inventory on a parent location that contains sub-locations.")
     ```
3. **Sub-Node Insertion Protection:**
   * When adding a child node (`POST /admin/hierarchy/nodes`), if `parent_node.is_stockable == true`:
     * The service verifies that `parent_node` contains **zero inventory quants** (`available_qty = 0`, `allocated_qty = 0`).
     * Automatically toggles `parent_node.is_stockable = false` upon child node creation.

---

## 5. Separation of Concerns: Business, Physical, Security & ERP Boundaries

The target architecture establishes five strictly decoupled domains:

```
┌────────────────────────────────────────────────────────────────────────┐
│ 1. BUSINESS & INVENTORY OWNERSHIP DOMAIN                               │
│    - OrgUnit (Company, Division, Plant)                                │
│    - Inventory Quant ownership: inventory_quants.owner_org_unit_id    │
│    - Responsibility: Legal ownership, valuation, tax reporting.        │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ 2. PHYSICAL LOCATION TOPOLOGY DOMAIN                                   │
│    - HierarchyTree, HierarchyLevelDefinition, HierarchyNode            │
│    - Responsibility: Spatial navigation, coordinates, dimensions,      │
│      environmental attributes, scanning modes, breadcrumbs.            │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ 3. SECURITY & AUTHORIZATION SCOPE DOMAIN                               │
│    - User, Role, Permission                                            │
│    - RoleScope: binds role to a physical subtree (path prefix)         │
│    - Responsibility: Restricts operator access to facilities or zones. │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ 4. OPERATIONAL EXECUTION & LEDGER DOMAIN                               │
│    - InventoryQuant, InventoryTransaction, StorageUnit (LPN)           │
│    - WarehouseTask, WarehouseDocument, PhysicalInventoryItem           │
│    - Responsibility: Stock balances, movement directives, audit trails.│
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ 5. ERP & EXTERNAL INTEGRATION ADAPTER DOMAIN                           │
│    - ExternalSystemMapping (SAP S/4HANA, NetSuite, Oracle)             │
│    - Explicit mapping table: (System, ExtCode) -> HierarchyNode.id     │
│    - Responsibility: Maps external WERKS, LGNUM, LGORT, LGPLA.         │
└────────────────────────────────────────────────────────────────────────┘
```

### 5.1 Entity Fate & Responsibility Realignment

| Existing Entity | Future Architectural Fate | New Primary Responsibility |
|---|---|---|
| **`OrgUnit`** | **Retained as Business Entity** | Represents legal enterprise units (Company, Plant). Serves as `owner_org_unit_id` on stock ledgers. Decoupled from physical equipment. |
| **`Warehouse`** | **Adapted to Facility Master** | Represents an operational site/facility property. Binds to a physical `HierarchyTree` root. Acts as the primary facility security perimeter. |
| **`StorageLocation`** | **Retired as Hardcoded Table** | Replaced by generic `HierarchyNode` (level type: `ZONE` or `STORAGE_LOCATION`). External ERP `LGORT` codes are handled via external integration mappings. |
| **`Rack`** | **Retired as Hardcoded Table** | Replaced by generic `HierarchyNode` (level type: `RACK`). |
| **`Bin`** | **Replaced by Stockable `HierarchyNode`** | Unified into `HierarchyNode` where `is_stockable = true`. |
| **`StorageUnit` (LPN)** | **Retained as Handling Unit** | Movable handling container (pallet/cart) sitting inside a stockable `location_id`. |
| **`InventoryQuant`** | **Adapted to Unified Location** | Replaces `bin_id` with `location_id -> hierarchy_nodes.id`. Replaces `plant_id` with `owner_org_unit_id`. |

### 5.2 SAP S/4HANA Integration Decoupling

In the current codebase, SAP ERP mappings are hardcoded across several entities. Under the target architecture, SAP integration maps cleanly through explicit integration adapters:
* **SAP `WERKS` (Plant):** Maps to `OrgUnit.code` (business owner of inventory).
* **SAP `LGNUM` (Warehouse Number):** Maps to the root `HierarchyNode.node_code` (or `Facility.code`).
* **SAP `LGPLA` (Storage Bin):** Maps directly to leaf `HierarchyNode.node_code` (stockable location).
* **SAP `LGORT` (Storage Location):** Handled via an ancestor node attribute or explicit `external_system_mappings` record.

---

## 6. Backend Module Architecture, Models, Schemas & API Contracts

### 6.1 Backend Module Structure
A new, cohesive module will be created in `backend/modules/platform/hierarchy/`:

```
backend/modules/platform/hierarchy/
  ├── __init__.py
  ├── model.py              # HierarchyTree, LevelDefinition, Profile, Node models
  ├── schema.py             # Pydantic v2 request/response contracts
  ├── service.py            # Node traversal, cycle prevention, path re-indexing
  ├── router.py             # Management REST endpoints (/admin/hierarchy/*)
  ├── resolver.py           # Shared operational resolver (universal context & breadcrumbs)
  ├── custom_fields.py      # Schema validation engine for JSONB custom fields
  └── boundary_engine.py    # Configurable transfer boundary evaluation logic
```

### 6.2 SQLAlchemy Models & Schema Definition

```python
# backend/modules/platform/hierarchy/model.py
from __future__ import annotations
import uuid
from datetime import datetime
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, Uuid, UniqueConstraint, func, true
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from db.base import Base

class HierarchyLevelDefinition(Base):
    __tablename__ = "hierarchy_level_definitions"
    __table_args__ = (UniqueConstraint("level_code", name="uq_hierarchy_level_code"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    level_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True) # e.g., "ZONE", "RACK", "BIN"
    level_name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    can_hold_stock: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    default_mode_of_scanning: Mapped[str] = mapped_column(String(32), default="BARCODE", nullable=False) # BARCODE, QR, RFID, ALL
    default_environmental_type: Mapped[str] = mapped_column(String(32), default="INDOOR", nullable=False) # INDOOR, OUTDOOR, COLD, HAZMAT
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true(), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class HierarchyProfile(Base):
    """Defines a structural blueprint (e.g. 'Standard 4-Tier DC', 'Cold Storage Hub')."""
    __tablename__ = "hierarchy_profiles"
    __table_args__ = (UniqueConstraint("profile_code", name="uq_hierarchy_profile_code"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    profile_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    profile_name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true(), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    rules = relationship("ProfileLevelRule", back_populates="profile", cascade="all, delete-orphan", order_by="ProfileLevelRule.depth_order")


class ProfileLevelRule(Base):
    """Specifies allowed level sequencing, parent rules, and transfer boundaries for a profile."""
    __tablename__ = "profile_level_rules"
    __table_args__ = (
        UniqueConstraint("profile_id", "level_definition_id", name="uq_profile_level"),
        UniqueConstraint("profile_id", "depth_order", name="uq_profile_depth"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("hierarchy_profiles.id", ondelete="CASCADE"), nullable=False)
    level_definition_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("hierarchy_level_definitions.id", ondelete="RESTRICT"), nullable=False)
    depth_order: Mapped[int] = mapped_column(Integer, nullable=False)
    is_mandatory: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_transfer_boundary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    allowed_parent_level_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("hierarchy_level_definitions.id", ondelete="RESTRICT"), nullable=True)

    profile = relationship("HierarchyProfile", back_populates="rules")
    level_definition = relationship("HierarchyLevelDefinition", foreign_keys=[level_definition_id])
    allowed_parent_level = relationship("HierarchyLevelDefinition", foreign_keys=[allowed_parent_level_id])


class HierarchyNode(Base):
    """Generic physical location entity representing physical facilities, zones, racks, or bins."""
    __tablename__ = "hierarchy_nodes"
    __table_args__ = (
        UniqueConstraint("tree_root_id", "level_definition_id", "node_code", name="uq_node_code_per_tree_level"),
        UniqueConstraint("parent_node_id", "node_code", name="uq_node_code_per_parent"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tree_root_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False, index=True) # References root node ID of this tree
    level_definition_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("hierarchy_level_definitions.id", ondelete="RESTRICT"), nullable=False, index=True)
    parent_node_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("hierarchy_nodes.id", ondelete="RESTRICT"), nullable=True, index=True)
    node_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    node_name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    path: Mapped[str] = mapped_column(String(500), nullable=False, index=True) # E.g. "DC-NORTH.COLD-ZN.AISLE-01.BIN-05"
    depth: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_stockable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    mode_of_scanning: Mapped[str] = mapped_column(String(32), nullable=False, default="BARCODE")
    environmental_type: Mapped[str] = mapped_column(String(32), nullable=False, default="INDOOR")
    custom_fields: Mapped[dict] = mapped_column(JSONB, nullable=False, server_default="{}")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=true(), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    level_definition = relationship("HierarchyLevelDefinition")
    parent = relationship("HierarchyNode", remote_side=[id], backref="children")
```

### 6.3 Representative REST API Contracts

#### Endpoint 1: Create Hierarchy Level Definition
`POST /admin/hierarchy/levels`
```json
// Request
{
  "level_code": "TEMPERATURE_ZONE",
  "level_name": "Climate Controlled Zone",
  "can_hold_stock": false,
  "default_mode_of_scanning": "BARCODE",
  "default_environmental_type": "COLD"
}

// Response (201 Created)
{
  "id": "e4a2d3c1-7b89-4f32-9a10-8c5e6f7a8b9c",
  "level_code": "TEMPERATURE_ZONE",
  "level_name": "Climate Controlled Zone",
  "can_hold_stock": false,
  "default_mode_of_scanning": "BARCODE",
  "default_environmental_type": "COLD",
  "is_active": true,
  "created_at": "2026-10-28T10:00:00Z"
}
```

#### Endpoint 2: Create Stockable Physical Location Node
`POST /admin/hierarchy/nodes`
```json
// Request
{
  "tree_root_id": "8f3b2a1c-9d4e-4f5a-b6c7-1e2d3f4a5b6c",
  "level_definition_id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
  "parent_node_id": "7b1c2d3e-4f5a-6b7c-8d9e-0f1a2b3c4d5e",
  "node_code": "BIN-A01-01",
  "node_name": "Storage Bin A01 Tier 1",
  "is_stockable": true,
  "mode_of_scanning": "QR_CODE",
  "environmental_type": "INDOOR",
  "custom_fields": {
    "max_weight_kg": 500,
    "hazardous_materials_permitted": false
  }
}

// Response (201 Created)
{
  "id": "0a1b2c3d-4e5f-6a7b-8c9d-0e1f2a3b4c5d",
  "tree_root_id": "8f3b2a1c-9d4e-4f5a-b6c7-1e2d3f4a5b6c",
  "level_code": "BIN",
  "level_name": "Storage Bin",
  "parent_node_id": "7b1c2d3e-4f5a-6b7c-8d9e-0f1a2b3c4d5e",
  "node_code": "BIN-A01-01",
  "node_name": "Storage Bin A01 Tier 1",
  "path": "DC-NORTH.COLD-ZN.RACK-01.BIN-A01-01",
  "depth": 4,
  "is_stockable": true,
  "is_active": true,
  "custom_fields": {
    "max_weight_kg": 500,
    "hazardous_materials_permitted": false
  },
  "created_at": "2026-10-28T10:05:00Z"
}
```

#### Endpoint 3: Operational Universal Resolver Endpoint
`GET /warehouse/locations/{location_id}/context`
```json
// Response (200 OK)
{
  "location_id": "0a1b2c3d-4e5f-6a7b-8c9d-0e1f2a3b4c5d",
  "location_code": "BIN-A01-01",
  "location_name": "Storage Bin A01 Tier 1",
  "is_stockable": true,
  "mode_of_scanning": "QR_CODE",
  "environmental_type": "INDOOR",
  "tree_root": {
    "id": "8f3b2a1c-9d4e-4f5a-b6c7-1e2d3f4a5b6c",
    "code": "DC-NORTH",
    "name": "North Distribution Campus"
  },
  "breadcrumb_path": [
    { "depth": 1, "level": "CAMPUS", "code": "DC-NORTH", "name": "North Distribution Campus" },
    { "depth": 2, "level": "ZONE", "code": "COLD-ZN", "name": "Refrigerated Staging" },
    { "depth": 3, "level": "RACK", "code": "RACK-01", "name": "High-Bay Rack 01" },
    { "depth": 4, "level": "BIN", "code": "BIN-A01-01", "name": "Storage Bin A01 Tier 1" }
  ]
}
```

---

## 7. Admin UI Wireframes & User Interaction Workflows

### 7.1 Web Admin Navigation Integration
The web administration dashboard ([`frontend/src/features/admin/`](file:///d:/WMS/wms/frontend/src/features/admin/)) will receive a unified **Hierarchy Management Portal**:

```
Admin Portal (/admin)
  ├── Master Setup
  │     ├── Business Entities (OrgUnits / Plants)
  │     ├── Facility Master (Sites / Operational Campuses)
  │     ├── [NEW] Hierarchy Profiles (Structure Blueprints & Rules)
  │     └── [NEW] Location Tree Explorer (Interactive Node Management)
```

### 7.2 Screen Blueprint 1: Hierarchy Profile & Blueprint Builder

* **URL Path:** `/admin/hierarchy/profiles`
* **Workflow:**
  1. Administrator creates a Profile (e.g. "Cold Storage Facility").
  2. Drag-and-drop ordered visual pipeline:
     ```
     [Site] ──► [Temperature Zone] ──► [Aisle] ──► [Rack] ──► [Bin]
     ```
  3. Per level configuration drawer:
     * Toggle `is_mandatory` (optional levels can be bypassed during physical node creation).
     * Toggle `is_transfer_boundary` (flags whether moving crossing this tier mandates a formal 2-step Transfer Order).
     * Set `can_hold_stock` (enables stock allocation on this tier).

### 7.3 Screen Blueprint 2: Interactive Location Tree Explorer

* **URL Path:** `/admin/hierarchy/explorer`
* **Layout:** Modern Dual-Pane Explorer:
  * **Left Pane (Recursive Tree):**
    * Tree Root selector dropdown (e.g. `DC-NORTH`).
    * Search filter with instant keyword highlighting.
    * Expandable tree nodes displaying icon badges corresponding to level definitions (`Zone`, `Rack`, `Bin`).
    * Right-click context actions: `Add Child Location`, `Re-parent / Move`, `Print Barcode/QR`, `Deactivate`, `Delete`.
  * **Right Pane (Location Detail & Inspector):**
    * Dynamic Breadcrumbs: `DC-NORTH > COLD-ZN > RACK-01 > BIN-A01-01`.
    * General Properties: Location Code, Name, Description.
    * Physical Properties: Environmental Type (`INDOOR`, `OUTDOOR`, `COLD`), Scanning Mode override.
    * Custom Fields Form: Dynamically rendered inputs based on JSON schema.
    * Stock Card (for stockable nodes): Real-time stock summary (Quants on hand, allocated quantity, active storage units).

---

## 8. Operational Shared Services, Scanner Resolution & Boundary Engine

### 8.1 The Shared Location Resolver (`HierarchyResolverService`)

To eliminate code duplication across operational modules, all location traversal and breadcrumb construction is consolidated into a single singleton service:

```python
# backend/modules/platform/hierarchy/resolver.py
class HierarchyResolverService:
    def __init__(self, db: Session):
        self._db = db

    def resolve_location_context(self, location_id: uuid.UUID | str) -> LocationContext:
        """Resolves any location UUID or alphanumeric code to a fully hydrated LocationContext."""
        node = self._resolve_node(location_id)
        breadcrumbs = self.get_ancestor_breadcrumbs(node)
        tree_root = self._db.get(HierarchyNode, node.tree_root_id)
        
        return LocationContext(
            node=node,
            tree_root=tree_root,
            breadcrumbs=breadcrumbs,
            is_stockable=node.is_stockable,
        )

    def get_ancestor_breadcrumbs(self, node: HierarchyNode) -> list[BreadcrumbItem]:
        """Returns sorted list of ancestors from root to node using materialized path."""
        codes = node.path.split(".")
        nodes = self._db.scalars(
            select(HierarchyNode)
            .where(HierarchyNode.tree_root_id == node.tree_root_id, HierarchyNode.node_code.in_(codes))
        ).all()
        # Sort by depth order
        sorted_nodes = sorted(nodes, key=lambda n: n.depth)
        return [BreadcrumbItem(depth=n.depth, level_code=n.level_definition.level_code, node_code=n.node_code, node_name=n.node_name) for n in sorted_nodes]
```

### 8.2 Dynamic Scanner & Barcode Token Parsing

In `backend/modules/warehouse/services/code_generation.py`:
1. Replaces hardcoded regexes with dynamic token matching against `HierarchyLevelDefinition.level_code`.
2. Scanned payload format: `<LEVEL_CODE>:<NODE_CODE>` (e.g. `ZONE:COLD-01`, `BIN:B-101`) or pipe format `<LEVEL_CODE>|<NODE_CODE>`.
3. If scanned without a prefix, resolves against `hierarchy_nodes.node_code` indexed search.
4. **Enforces Scanning Technology:** Asserts incoming scan hardware (`RFID` vs `CAMERA_BARCODE` vs `MANUAL`) matches `node.mode_of_scanning`.

### 8.3 The Configurable Transfer Boundary Engine

Replaces hardcoded `storage_location_id` checks in `backend/modules/warehouse/services/transfers.py`:

```python
def evaluate_transfer_workflow(source_location: LocationContext, dest_location: LocationContext) -> str:
    # 1. Different Root Facilities -> Formal Facility Transfer Order
    if source_location.tree_root.id != dest_location.tree_root.id:
        return "FACILITY_TRANSFER_DOCUMENT"

    # 2. Lookup configured boundary level for this tree profile
    boundary_level = get_profile_boundary_level(source_location.tree_root.id)
    if boundary_level is None:
        # No intermediate boundary: all moves within facility are instant Bin Transfers
        return "IMMEDIATE_BIN_TRANSFER"

    # 3. Check if source and destination share the same ancestor at boundary level
    src_boundary = get_ancestor_at_level(source_location, boundary_level.level_code)
    dest_boundary = get_ancestor_at_level(dest_location, boundary_level.level_code)

    if src_boundary == dest_boundary:
        return "IMMEDIATE_BIN_TRANSFER"
    else:
        return "INTERNAL_TRANSFER_DOCUMENT"
```

---

## 9. Dependency Inventory, Clean vs. Incremental Migration & Rollback Strategy

### 9.1 Strategy Comparison: Clean Cutover vs. Incremental Migration

| Dimension | Strategy 1: Clean Cutover Migration (Recommended) | Strategy 2: Incremental Dual-Read/Write Bridge |
|---|---|---|
| **Context Fit** | **Ideal:** The project is in active pre-production development. Zero live warehouse operations to disrupt. | Unnecessary: Designed for live 24/7 production facilities with zero scheduled downtime windows. |
| **Codebase Health** | **Pristine:** Immediately retires legacy models (`StorageLocation`, `Rack`), eliminating redundant columns and legacy joins. | **High Debt:** Introduces complex synchronization code, dual-writing logic, and permanent fallback branches. |
| **Implementation Effort**| **Low/Moderate:** Single unified Alembic revision + refactored operational services. | **Very High:** Double implementation effort (build new engine + build and maintain bridge adapters). |
| **Rollback Mechanism** | Standard Git branch revert & database backup restore. | Feature-flag toggle to legacy endpoints. |

### 9.2 Ordered Clean Migration Pipeline (Alembic Revision `069_configurable_hierarchy.py`)

```
                          MIGRATION PIPELINE REVISION 069
┌─────────────────────────┐     ┌─────────────────────────┐     ┌─────────────────────────┐
│         STEP 1          │     │         STEP 2          │     │         STEP 3          │
│   Create New Tables     │────►│    Data Transformation  │────►│ Relink Operational FKs  │
│ - hierarchy_levels      │     │ - Warehouses -> Root Nodes│   │ - inventory_quants      │
│ - hierarchy_profiles    │     │ - SLocs -> Zone Nodes   │     │ - inventory_transactions│
│ - hierarchy_nodes       │     │ - Racks -> Rack Nodes   │     │ - warehouse_tasks       │
│                         │     │ - Bins -> Leaf Nodes    │     │ - storage_units         │
└─────────────────────────┘     └─────────────────────────┘     └─────────────────────────┘
                                                                             │
                                                                             ▼
                                                                ┌─────────────────────────┐
                                                                │         STEP 4          │
                                                                │ Retire Legacy Tables    │
                                                                │ - DROP racks, s_locs    │
                                                                │ - DROP stations, aisles │
                                                                │ - DROP levels           │
                                                                └─────────────────────────┘
```

#### Step-by-Step SQL Migration Transformation:
```sql
-- 1. Create hierarchy catalog and profiles
CREATE TABLE hierarchy_level_definitions (...);
CREATE TABLE hierarchy_profiles (...);
CREATE TABLE profile_level_rules (...);
CREATE TABLE hierarchy_nodes (...);

-- 2. Seed Standard Level Catalog
INSERT INTO hierarchy_level_definitions (id, level_code, level_name, can_hold_stock) VALUES
('11111111-1111-1111-1111-111111111111', 'FACILITY', 'Warehouse Facility', false),
('22222222-2222-2222-2222-222222222222', 'STORAGE_LOCATION', 'Storage Location Zone', false),
('33333333-3333-3333-3333-333333333333', 'RACK', 'Storage Rack', false),
('44444444-4444-4444-4444-444444444444', 'BIN', 'Storage Bin Slot', true);

-- 3. Transform Existing Warehouses into Root Hierarchy Nodes
INSERT INTO hierarchy_nodes (id, tree_root_id, level_definition_id, parent_node_id, node_code, node_name, path, depth, is_stockable)
SELECT id, id, '11111111-1111-1111-1111-111111111111', NULL, warehouse_code, warehouse_name, warehouse_code, 1, false
FROM warehouses;

-- 4. Transform Existing Storage Locations into Intermediate Nodes
INSERT INTO hierarchy_nodes (id, tree_root_id, level_definition_id, parent_node_id, node_code, node_name, path, depth, is_stockable)
SELECT sl.id, sl.warehouse_id, '22222222-2222-2222-2222-222222222222', sl.warehouse_id, sl.storage_location_code, sl.storage_location_name,
       wh.warehouse_code || '.' || sl.storage_location_code, 2, false
FROM storage_locations sl
JOIN warehouses wh ON wh.id = sl.warehouse_id;

-- 5. Transform Existing Racks into Intermediate Nodes
INSERT INTO hierarchy_nodes (id, tree_root_id, level_definition_id, parent_node_id, node_code, node_name, path, depth, is_stockable)
SELECT r.id, sl.warehouse_id, '33333333-3333-3333-3333-333333333333', r.storage_location_id, r.rack_code, r.rack_name,
       wh.warehouse_code || '.' || sl.storage_location_code || '.' || r.rack_code, 3, false
FROM racks r
JOIN storage_locations sl ON sl.id = r.storage_location_id
JOIN warehouses wh ON wh.id = sl.warehouse_id;

-- 6. Transform Existing Bins into Stockable Leaf Nodes
-- Preserves exact Bin UUIDs as Node UUIDs!
INSERT INTO hierarchy_nodes (id, tree_root_id, level_definition_id, parent_node_id, node_code, node_name, path, depth, is_stockable)
SELECT b.id, sl.warehouse_id, '44444444-4444-4444-4444-444444444444',
       COALESCE(b.rack_id, b.storage_location_id), b.bin_code, b.bin_name,
       wh.warehouse_code || '.' || sl.storage_location_code || CASE WHEN r.rack_code IS NOT NULL THEN '.' || r.rack_code ELSE '' END || '.' || b.bin_code,
       CASE WHEN b.rack_id IS NOT NULL THEN 4 ELSE 3 END, true
FROM bins b
JOIN storage_locations sl ON sl.id = b.storage_location_id
JOIN warehouses wh ON wh.id = sl.warehouse_id
LEFT JOIN racks r ON r.id = b.rack_id;

-- 7. Repoint Operational Table Foreign Keys to hierarchy_nodes
-- Because bin UUIDs were preserved identically into hierarchy_nodes, 
-- existing foreign keys on inventory_quants, warehouse_tasks, and storage_units remain 100% valid!
ALTER TABLE inventory_quants DROP CONSTRAINT IF EXISTS fk_inventory_quants_bin_id;
ALTER TABLE inventory_quants ADD CONSTRAINT fk_inventory_quants_location_id FOREIGN KEY (bin_id) REFERENCES hierarchy_nodes(id) ON DELETE RESTRICT;

-- 8. Formal Drop of Obsolete Fixed Tables
DROP TABLE IF EXISTS bins CASCADE;
DROP TABLE IF EXISTS racks CASCADE;
DROP TABLE IF EXISTS storage_locations CASCADE;
DROP TABLE IF EXISTS levels CASCADE;
DROP TABLE IF EXISTS aisles CASCADE;
DROP TABLE IF EXISTS stations CASCADE;
```

---

## 10. Implementation Sequence, File Change Inventory & Acceptance Criteria

### 10.1 Detailed Implementation Milestones

```
Phase 1: Test Repair & Foundation (Days 1–2)
  ├── Remove obsolete Station imports in tests/test_warehouse_ops.py & test_workspace_dashboard.py
  ├── Author Alembic Revision 069 (models, schemas, automated data transform)
  └── Verify PostgreSQL integrity constraints and indexes

Phase 2: Core Hierarchy Backend Service (Days 3–5)
  ├── Build backend/modules/platform/hierarchy/ (model, schema, service, router)
  ├── Build HierarchyResolverService (universal breadcrumbs & context)
  ├── Mount /admin/hierarchy/* in backend/admin_api/routes.py
  └── Author full unit test suite for tree manipulation and cycle prevention

Phase 3: Operational Service Refactoring (Days 6–8)
  ├── Refactor WarehouseOpsService._get_bin_context() to use HierarchyResolverService
  ├── Update code_generation.py for dynamic scanning token extraction
  ├── Update transfers.py for dynamic boundary evaluation
  └── Verify Goods Receipts, Putaways, and Bin Transfers execute cleanly

Phase 4: Web Admin UI Implementation (Days 9–12)
  ├── Build Hierarchy Blueprint Builder in frontend/src/features/admin/
  ├── Build Interactive Location Tree Explorer with node inspector
  └── Refactor master-setup-create-dialog.jsx to render dynamic recursive selectors

Phase 5: Mobile Application Synchronization (Days 13–14)
  ├── Update WMS/src/utils/qr-scan-parser.ts for configurable level prefixes
  └── Update WMS/src/screens/transfer/BinTransferScreen.tsx for dynamic boundary checks

Phase 6: End-to-End Regression & Documentation (Day 15)
  ├── Execute all 10 active test suites in backend/tests/
  ├── Verify SAP integration endpoints (/oauth/token, /warehouse/sap/*)
  └── Update API documentation and user guide
```

### 10.2 Exact File Change Inventory

#### Files to be CREATED:
1. `backend/modules/platform/hierarchy/__init__.py`
2. `backend/modules/platform/hierarchy/model.py`
3. `backend/modules/platform/hierarchy/schema.py`
4. `backend/modules/platform/hierarchy/service.py`
5. `backend/modules/platform/hierarchy/router.py`
6. `backend/modules/platform/hierarchy/resolver.py`
7. `backend/modules/platform/hierarchy/boundary_engine.py`
8. `backend/alembic/versions/069_configurable_hierarchy.py`
9. `backend/tests/test_configurable_hierarchy.py`
10. `frontend/src/features/admin/api/hierarchy-api.js`
11. `frontend/src/features/admin/components/hierarchy-tree-explorer.jsx`
12. `frontend/src/features/admin/components/hierarchy-blueprint-builder.jsx`

#### Files to be MODIFIED:
1. `backend/admin_api/routes.py` — Mount new `/admin/hierarchy` router.
2. `backend/modules/warehouse/service.py` — Update `_get_bin_context` and location queries.
3. `backend/modules/warehouse/services/transfers.py` — Refactor transfer boundary evaluation.
4. `backend/modules/warehouse/services/code_generation.py` — Dynamic scan token parsing.
5. `backend/modules/warehouse/model.py` — Rename/repoint `bin_id` foreign keys to `hierarchy_nodes`.
6. `tests/test_warehouse_ops.py` — Remove obsolete `Station` imports.
7. `tests/test_workspace_dashboard.py` — Remove obsolete `Station` imports.
8. `frontend/src/features/admin/sections/master-setup-section.jsx` — Add Hierarchy tabs.
9. `frontend/src/features/admin/components/master-setup-create-dialog.jsx` — Dynamic recursive selectors.
10. `WMS/src/utils/qr-scan-parser.ts` — Configurable prefix parsing.
11. `WMS/src/screens/transfer/BinTransferScreen.tsx` — Dynamic boundary validation.

#### Files / Modules to be RETIRED (Post-Migration):
1. `backend/modules/platform/storage_location/` (Entire module folder).
2. `backend/modules/platform/rack/` (Entire module folder).
3. `backend/modules/platform/bin/` (Entire module folder).

### 10.3 Acceptance Criteria

1. **Topological Arbitrariness:** Administrator can define and deploy a 2-tier (`Site -> Slot`), 4-tier (`Warehouse -> Zone -> Rack -> Bin`), or 6-tier hierarchy without modifying Python code.
2. **Strict Leaf Integrity:** Attempting to store inventory on any node with children or on a non-stockable level is rejected with `ConflictError(409)`.
3. **Operational Transparency:** Goods Receipts, Putaways, Bin Transfers, and Scans execute seamlessly against custom-depth locations.
4. **Scanner Compatibility:** Scanning barcode/QR payloads with custom prefixes (`ZONE:`, `BIN:`, `SHELF:`) correctly resolves location context in mobile apps.
5. **Zero Test Regressions:** All 10 existing backend test suites in `backend/tests/` execute with 100% green status.

---
*End of Architectural Blueprint. All code changes remain strictly on hold until this blueprint has been formally reviewed and approved.*
