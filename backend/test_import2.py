import sys
import importlib

modules = [
    "modules.platform.users.model",
    "modules.platform.roles.model",
    "modules.platform.permissions.model",
    "modules.platform.org_units.model",
    "modules.platform.warehouse.model",
    "modules.platform.storage_location.model",
    "modules.platform.station.model",
    "modules.platform.aisle.model",
    "modules.platform.rack.model",
    "modules.platform.level.model",
    "modules.platform.bin.model",
    "modules.platform.purchase_orders.model",
]

for m in modules:
    print(f"Importing {m}")
    importlib.import_module(m)
    print(f"Imported {m}")
