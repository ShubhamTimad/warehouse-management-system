export function hasPermission(permissions, permission) {
  return permissions.includes(permission);
}

export function hasAnyPermission(permissions, required) {
  return required.some((permission) => permissions.includes(permission));
}

export function canAccessAdmin(permissions = [], isSuperuser = false) {
  if (isSuperuser) return true;
  const safePermissions = Array.isArray(permissions) ? permissions : [];
  return safePermissions.length > 0;
}

export function canAccessWarehouse(permissions, isSuperuser) {
  if (isSuperuser) {
    return false;
  }

  return permissions.some((permission) =>
    permission.startsWith("warehouse_ops."),
  );
}

export const WORKSPACE_MODULES = [
  {
    key: "inbound",
    title: "Inbound Process",
    description:
      "Goods Receipt, label print, optional reprint, and PutAway from receiving area to final storage bin.",
    status: "active",
    permissions: ["warehouse_ops.labels.view", "warehouse_ops.tasks.view"],
  },
  {
    key: "stock",
    title: "Stock Available in Bin",
    description:
      "View stock after PutAway confirmation when material becomes available in the storage bin.",
    status: "active",
    permissions: ["warehouse_ops.inventory.view"],
  },
  {
    key: "transfer",
    title: "Warehouse Transfer Operations",
    description:
      "Review bin-to-bin, storage-location, and plant-to-plant transfer documents in the workspace.",
    status: "read-only",
    permissions: ["warehouse_ops.tasks.view"],
  },
  {
    key: "orders",
    title: "Warehouse Orders",
    description: "Create and manage warehouse orders before issuing stock.",
    status: "active",
    permissions: [
      "warehouse_ops.orders.view",
      "warehouse_ops.orders.create",
      "warehouse_ops.orders.issue",
      "warehouse_ops.tasks.view",
      "warehouse_ops.tasks.confirm",
    ],
  },
  {
    key: "reservations",
    title: "Warehouse Reservations",
    description:
      "Create and manage warehouse reservations before issuing stock.",
    status: "active",
    permissions: [
      "warehouse_ops.reservations.view",
      "warehouse_ops.reservations.create",
      "warehouse_ops.reservations.issue",
      "warehouse_ops.tasks.view",
      "warehouse_ops.tasks.confirm",
    ],
  },
  {
    key: "issue",
    title: "Issue Process",
    description:
      "Create and confirm issue tasks for reservations and order-driven warehouse demand.",
    status: "active",
    permissions: [
      "warehouse_ops.orders.issue",
      "warehouse_ops.reservations.issue",
      "warehouse_ops.tasks.view",
      "warehouse_ops.tasks.confirm",
    ],
  },
  {
    key: "return",
    title: "Return Process",
    description:
      "Review return documents in the workspace while backend APIs support return confirmation and supplier-return dispatch.",
    status: "read-only",
    permissions: [
      "warehouse_ops.orders.return",
      "warehouse_ops.reservations.return",
      "warehouse_ops.tasks.view",
    ],
  },
  {
    key: "physical",
    title: "Inventory Count",
    description:
      "Count, verify, and review stock differences during inventory count execution.",
    status: "active",
    permissions: ["warehouse_ops.physical_inventory.view"],
  },
];
