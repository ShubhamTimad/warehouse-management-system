export function hasPermission(permissions: string[], permission: string): boolean {
  return permissions.includes(permission);
}

export function hasAnyPermission(permissions: string[], required: string[]): boolean {
  return required.some((permission) => permissions.includes(permission));
}

export function canAccessAdmin(_permissions: string[], isSuperuser: boolean): boolean {
  return isSuperuser;
}

export function canAccessWarehouse(permissions: string[], isSuperuser: boolean): boolean {
  if (isSuperuser) {
    return true;
  }

  return permissions.some((permission) => permission.startsWith("warehouse_ops."));
}

export interface WorkspaceModule {
  key: "overview" | "inbound" | "stock" | "transfer" | "orders" | "reservations" | "issue" | "return" | "physical";
  title: string;
  description: string;
  status: "active" | "read-only";
  permissions: string[];
}

export const WORKSPACE_MODULES: WorkspaceModule[] = [
  {
    key: "inbound",
    title: "Inbound Process",
    description: "PO to GR, label print, optional reprint, and PutAway from receiving area to final storage bin.",
    status: "active",
    permissions: ["warehouse_ops.labels.view", "warehouse_ops.tasks.view"],
  },
  {
    key: "stock",
    title: "Stock Available in Bin",
    description: "View stock after PutAway confirmation when material becomes available in the storage bin.",
    status: "active",
    permissions: ["warehouse_ops.inventory.view"],
  },
  {
    key: "transfer",
    title: "Warehouse Transfer Operations",
    description:
      "Review bin-to-bin and plant-to-plant transfer documents; storage-location transfer remains planned.",
    status: "read-only",
    permissions: ["warehouse_ops.tasks.view"],
  },
  {
    key: "orders",
    title: "Warehouse Orders",
    description: "Create and manage warehouse orders before issuing stock.",
    status: "active",
    permissions: ["warehouse_ops.tasks.view", "warehouse_ops.tasks.confirm"],
  },
  {
    key: "reservations",
    title: "Warehouse Reservations",
    description: "Create and manage warehouse reservations before issuing stock.",
    status: "active",
    permissions: ["warehouse_ops.tasks.view", "warehouse_ops.tasks.confirm"],
  },
  {
    key: "issue",
    title: "Issue Process",
    description: "Create and confirm issue tasks for reservations and order-driven warehouse demand.",
    status: "active",
    permissions: ["warehouse_ops.tasks.view", "warehouse_ops.tasks.confirm"],
  },
  {
    key: "return",
    title: "Return Process",
    description:
      "Review return documents in the workspace while backend APIs support return confirmation and supplier-return dispatch.",
    status: "read-only",
    permissions: ["warehouse_ops.tasks.view"],
  },
  {
    key: "physical",
    title: "Inventory Count",
    description: "Count, verify, and review stock differences during inventory count execution.",
    status: "active",
    permissions: ["warehouse_ops.physical_inventory.view"],
  },
];
