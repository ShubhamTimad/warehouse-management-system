export const ADMIN_TABS = [
  {
    key: "overview",
    title: "Overview",
    subtitle: "Operational Summary and Access Map",
  },
  {
    key: "masters",
    title: "Master",
    subtitle:
      "Create Plants, Warehouses, Storage Locations, and Bins",
  },
  {
    key: "materials",
    title: "Materials",
    subtitle:
      "Maintain material master data for goods receipt and warehouse operations",
  },
  {
    key: "material-serials",
    title: "Material Serials",
    subtitle:
      "Track unit serial numbers, material codes, and current bin locations",
  },
  { key: "users", title: "User", subtitle: "Create and Maintain Web User" },
  {
    key: "roles",
    title: "Role",
    subtitle: "Bundle Permission and Plant Scope",
  },
  {
    key: "permissions",
    title: "Permission",
    subtitle: "Review the RBAC Catalog",
  },
  {
    key: "settings",
    title: "Settings",
    subtitle: "Authentication and Security Controls",
  },
];

export const EMPTY_USER_FORM = {
  id: null,
  full_name: "",
  username: "",
  phone: "",
  email: "",
  role_id: "",
  org_unit_id: "",
  warehouse_id: "",
  warehouse_code: "",
  is_active: true,
};

export const EMPTY_ROLE_FORM = {
  id: null,
  name: "",
  description: "",
  permission_ids: [],
  org_unit_ids: [],
  warehouse_ids: [],
};

export const EMPTY_MATERIAL_FORM = {
  material_code: "",
  material_name: "",
  material_description: "",
  base_uom: "",
  material_group: "",
  is_batch_managed: false,
  is_serial_managed: false,
  shelf_life_days: "",
  reorder_level: "",
  image_url: "",
  attachments: [],
  attachment_url: "",
  attachment_name: "",
};

export const EMPTY_PLANT_FORM = {
  name: "",
  code: "",
};

export const EMPTY_SUPPLIER_FORM = {
  id: null,
  supplier_code: "",
  supplier_name: "",
  supplier_display: "",
  is_active: true,
};

export const EMPTY_WAREHOUSE_FORM = {
  warehouse_code: "",
  warehouse_name: "",
  description: "",
  plant_id: "",
  is_quality_inspection_enabled: false,
  material_scan_mode: "SCANNER_CODE",
  bin_scan_mode: "SCANNER_CODE",
};

export const EMPTY_STORAGE_LOCATION_FORM = {
  storage_location_code: "",
  storage_location_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
};

export const EMPTY_RACK_FORM = {
  rack_code: "",
  rack_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
  storage_location_id: "",
};

export const EMPTY_BIN_FORM = {
  bin_code: "",
  bin_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
  storage_location_id: "",
  rack_id: "",
};

export function createPurchaseOrderItemFormState(rowKey) {
  return {
    rowKey,
    material_code: "",
    material_name: "",
    material_description: "",
    base_uom: "",
    material_group: "",
    is_batch_managed: false,
    is_serial_managed: false,
    quantity: "",
    uom: "EA",
    item_text: "",
  };
}

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

export function createPurchaseOrderFormState() {
  return {
    po_number: "",
    po_date: todayInputValue(),
    plant_id: "",
    warehouse_id: "",
    supplier_code: "",
    supplier_name: "",
    remarks: "",
    items: [createPurchaseOrderItemFormState(`po-line-${Date.now()}`)],
  };
}
