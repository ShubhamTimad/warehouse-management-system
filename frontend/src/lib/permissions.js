export function hasPermission(permissions, permission) {
  return permissions.includes(permission);
}

export function hasAnyPermission(permissions, required) {
  return required.some((permission) => permissions.includes(permission));
}

export function canAccessAdmin(permissions = [], isSuperuser = false, user = null) {
  if (isSuperuser || user?.is_superuser || user?.is_superadmin) return true;

  const roleType = getUserRoleType(user || { permissions, is_superuser: isSuperuser });
  if (roleType === "SUPERADMIN" || roleType === "ADMIN") {
    return true;
  }

  const safePermissions = Array.isArray(permissions) ? permissions : (user?.permissions || []);
  const ADMIN_PERMISSION_PREFIXES = [
    "users.",
    "roles.",
    "permissions.",
    "settings.",
    "audit.",
    "org_units.",
    "approval_workflows.",
    "features.",
    "dashboard.",
  ];

  return safePermissions.some((p) =>
    ADMIN_PERMISSION_PREFIXES.some((prefix) => p.startsWith(prefix))
  );
}

export function getUserRoleType(user) {
  if (!user) return "ANONYMOUS";

  const rawRole = String(
    user.role ||
    user.role_name ||
    user.role_code ||
    user.user_type ||
    ""
  ).trim().toUpperCase();

  const roleList = Array.isArray(user.roles)
    ? user.roles.map((r) => String(r?.name || r?.code || r?.role || r || "").trim().toUpperCase())
    : [];

  const allRoleStrings = [rawRole, ...roleList].filter(Boolean);

  // 1. Superadmin (superuser flag or explicit superadmin role)
  if (
    user.is_superuser ||
    user.is_superadmin ||
    allRoleStrings.some((r) =>
      r === "SUPERADMIN" ||
      r === "SUPER_ADMIN" ||
      r === "SUPER ADMIN" ||
      r.includes("SUPERADMIN") ||
      r.includes("SUPER ADMIN")
    )
  ) {
    return "SUPERADMIN";
  }

  // 2. Warehouse Operator / Manager / Staff (Always Warehouse Operations, never Admin)
  const isWarehouseRole = allRoleStrings.some((r) =>
    r.includes("WAREHOUSE") ||
    r.includes("OPERATOR") ||
    r.includes("MANAGER") ||
    r.includes("STORE") ||
    r.includes("SUPERVISOR") ||
    r.includes("STAFF") ||
    r.includes("WH") ||
    (r.includes("USER") && !r.includes("ADMIN"))
  );

  if (isWarehouseRole) {
    return "WAREHOUSE_MANAGER";
  }

  // 3. Admin (Administration only)
  const isExplicitAdmin = allRoleStrings.some((r) =>
    r === "ADMIN" ||
    r === "ADMINISTRATOR" ||
    (r.includes("ADMIN") && !r.includes("WAREHOUSE"))
  );

  if (isExplicitAdmin) {
    return "ADMIN";
  }

  // 4. Admin permissions check
  const permissions = Array.isArray(user.permissions) ? user.permissions : [];
  const hasAdminPerm = permissions.some((p) =>
    [
      "users.",
      "roles.",
      "permissions.",
      "settings.",
      "audit.",
      "org_units.",
      "approval_workflows.",
      "features.",
    ].some((prefix) => p.startsWith(prefix))
  );
  if (hasAdminPerm) {
    return "ADMIN";
  }

  return "WAREHOUSE_MANAGER";
}

export function canAccessWarehouse(permissions, isSuperuser, user) {
  const roleType = getUserRoleType(user);
  if (roleType === "ADMIN" || roleType === "SUPERADMIN" || roleType === "WAREHOUSE_MANAGER" || isSuperuser) {
    return true;
  }

  return Array.isArray(permissions) && permissions.some((permission) =>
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
