# DB Diagram

Full grouped ER diagram generated from the SQLAlchemy model metadata.

Files:

- `docs/warehouse_db_diagram.png`
- `docs/warehouse_db_diagram.jpg`

Coverage:

- All `51` SQLAlchemy tables currently registered on `Base.metadata`
- Platform / RBAC / authentication
- Approval workflow
- Location hierarchy, warehouse master, and purchase orders
- Warehouse execution
- Inventory and physical count
- Communications / notifications

Plant note:

- `Plant` is not a separate table in this schema.
- Plant records are stored in `org_units` using `type = 'PLANT'`.
- Tables like `warehouses.plant_id`, `warehouse_documents.plant_id`, `inventory_quants.plant_id`, and `physical_inventory_documents.plant_id` point to `org_units`.

Regenerate:

```bash
python3 scripts/generate_db_diagram.py
```
