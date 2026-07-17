"""Declarative RBAC modules: each module has tabs; each tab lists action-level permissions.

Permission codes are dotted: ``module.tab.action``, collapsing to ``module.action`` when
``tab.key == module.key`` (primary tab).
"""

from __future__ import annotations

from typing import TypedDict


class TabConfigDict(TypedDict):
    key: str
    title: str
    actions: list[str]


class ModuleConfigDict(TypedDict):
    key: str
    title: str
    tabs: list[TabConfigDict]


# Standard CRUD-style actions stored in ``permissions.action`` (``edit`` maps to ``update``).
DEFAULT_TAB_ACTIONS: tuple[str, ...] = ("view", "create", "update", "delete")

MODULE_CONFIG: list[ModuleConfigDict] = [
    {
        "key": "users",
        "title": "User management",
        "tabs": [
            {
                "key": "users",
                "title": "Users",
                "actions": list(DEFAULT_TAB_ACTIONS),
            },
        ],
    },
    {
        "key": "org_units",
        "title": "Plants (org units)",
        "tabs": [
            {
                "key": "org_units",
                "title": "Plants",
                "actions": list(DEFAULT_TAB_ACTIONS),
            },
        ],
    },
    {
        "key": "warehouse",
        "title": "Warehouse Master",
        "tabs": [
            {
                "key": "warehouse",
                "title": "Warehouses",
                "actions": ["view", "create", "update", "activate", "deactivate"],
            },
        ],
    },
    {
        "key": "storage_location",
        "title": "Storage Location Master",
        "tabs": [
            {
                "key": "storage_location",
                "title": "Storage Locations",
                "actions": [
                    "view",
                    "create",
                    "update",
                    "activate",
                    "deactivate",
                ],
            },
        ],
    },
    {
        "key": "station",
        "title": "Station Master",
        "tabs": [
            {
                "key": "station",
                "title": "Stations",
                "actions": [
                    "view",
                    "create",
                    "update",
                    "activate",
                    "deactivate",
                ],
            },
        ],
    },
    {
        "key": "aisle",
        "title": "Aisle Master",
        "tabs": [
            {
                "key": "aisle",
                "title": "Aisles",
                "actions": [
                    "view",
                    "create",
                    "update",
                    "activate",
                    "deactivate",
                ],
            },
        ],
    },
    {
        "key": "rack",
        "title": "Rack Master",
        "tabs": [
            {
                "key": "rack",
                "title": "Racks",
                "actions": [
                    "view",
                    "create",
                    "update",
                    "activate",
                    "deactivate",
                ],
            },
        ],
    },
    {
        "key": "level",
        "title": "Level Master",
        "tabs": [
            {
                "key": "level",
                "title": "Levels",
                "actions": [
                    "view",
                    "create",
                    "update",
                    "activate",
                    "deactivate",
                ],
            },
        ],
    },

    {
        "key": "storage_type",
        "title": "Storage Type Master",
        "tabs": [
            {
                "key": "storage_type",
                "title": "Storage Types",
                "actions": [
                    "view",
                    "create",
                    "update",
                    "activate",
                    "deactivate",
                ],
            },
        ],
    },

    {
        "key": "bin",
        "title": "Bin Master",
        "tabs": [
            {
                "key": "bin",
                "title": "Bins",
                "actions": [
                    "view",
                    "create",
                    "update",
                    "activate",
                    "deactivate",
                ],
            },
        ],
    },
    {
        "key": "purchase_order",
        "title": "Purchase Order Master",
        "tabs": [
            {
                "key": "purchase_order",
                "title": "Purchase Orders",
                "actions": ["view", "create"],
            },
        ],
    },
    {
        "key": "warehouse_ops",
        "title": "Warehouse Operations",
        "tabs": [
            {
                "key": "inventory",
                "title": "Inventory",
                "actions": ["view", "export"],
            },
            {
                "key": "materials",
                "title": "Materials",
                "actions": ["view", "create", "update"],
            },
            {
                "key": "storage_units",
                "title": "Storage Units",
                "actions": ["view"],
            },
            {
                "key": "labels",
                "title": "Labels",
                "actions": ["view", "print", "reprint"],
            },
            {
                "key": "tasks",
                "title": "Warehouse Tasks",
                "actions": ["view", "scan", "confirm"],
            },
            {
                "key": "physical_inventory",
                "title": "Inventory Count",
                "actions": ["view", "count", "verify"],
            },
        ],
    },

    {
        "key": "roles",
        "title": "Roles",
        "tabs": [
            {
                "key": "roles",
                "title": "Roles",
                "actions": list(DEFAULT_TAB_ACTIONS),
            },
        ],
    },
    {
        "key": "permissions",
        "title": "Permissions",
        "tabs": [
            {
                "key": "permissions",
                "title": "Permissions",
                "actions": list(DEFAULT_TAB_ACTIONS),
            },
        ],
    },
    {
        "key": "settings",
        "title": "Settings",
        "tabs": [
            {
                "key": "settings",
                "title": "Settings",
                "actions": list(DEFAULT_TAB_ACTIONS),
            },
        ],
    },
    {
        "key": "features",
        "title": "Features",
        "tabs": [
            {
                "key": "features",
                "title": "Features",
                "actions": list(DEFAULT_TAB_ACTIONS),
            },
        ],
    },
    {
        "key": "approval",
        "title": "Approvals",
        "tabs": [
            {
                "key": "approval",
                "title": "Approvals",
                "actions": ["view", "act", "manage"],
            },
        ],
    },
    {
        "key": "task",
        "title": "Tasks",
        "tabs": [
            {
                "key": "task",
                "title": "Tasks",
                "actions": ["view", "create", "assign", "act", "close"],
            },
        ],
    },
    {
        "key": "report",
        "title": "Reports",
        "tabs": [
            {
                "key": "report",
                "title": "Reports",
                "actions": ["view", "export"],
            },
        ],
    },
]
def flatten_config_actions() -> frozenset[str]:
    """All action strings referenced by MODULE_CONFIG (normalized storage names)."""
    out: set[str] = set()
    for mod in MODULE_CONFIG:
        for tab in mod["tabs"]:
            for a in tab["actions"]:
                out.add(_normalize_action_token(a))
    return frozenset(out)


def _normalize_action_token(raw: str) -> str:
    s = raw.strip().lower()
    if s == "edit":
        return "update"
    return s
 
