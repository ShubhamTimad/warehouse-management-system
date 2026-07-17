export const ADMIN_TABS = [
  {
    key: "overview",
    title: "Overview",
    subtitle: "Operational Summary and Access Map",
  },
  {
    key: "masters",
    title: "Masters",
    subtitle:
      "Create Plants, Warehouses, Storage Locations, Stations, Racks, Levels, and Bins",
  },
  {
    key: "materials",
    title: "Materials",
    subtitle:
      "Maintain material master data for goods receipt and warehouse operations",
  },
  { key: "users", title: "Users", subtitle: "Create and Maintain Web Users" },
  {
    key: "roles",
    title: "Roles",
    subtitle: "Bundle Permissions and Plant Scope",
  },
  {
    key: "permissions",
    title: "Permissions",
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
  is_active: true,
};

export const EMPTY_ROLE_FORM = {
  id: null,
  name: "",
  description: "",
  permission_ids: [],
  org_unit_ids: [],
};

export const EMPTY_MATERIAL_FORM = {
  material_code: "",
  material_name: "",
  material_description: "",
  base_uom: "UNIT",
  material_group: "",
  is_batch_managed: false,
  is_serial_managed: false,
};

export const EMPTY_PLANT_FORM = {
  name: "",
  code: "",
};

export const EMPTY_WAREHOUSE_FORM = {
  warehouse_code: "",
  warehouse_name: "",
  description: "",
  plant_id: "",
};

export const EMPTY_STORAGE_LOCATION_FORM = {
  storage_location_code: "",
  storage_location_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
};

export const EMPTY_STORAGE_TYPE_FORM = {
  storage_type_code: "",
  storage_type_name: "",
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
  station_id: "",
  aisle_id: "",
  rack_id: "",
  level_id: "",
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

export const EMPTY_STATION_FORM = {
  station_code: "",
  station_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
  storage_location_id: "",
};

export const EMPTY_AISLE_FORM = {
  aisle_code: "",
  aisle_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
  storage_location_id: "",
  station_id: "",
};

export const EMPTY_RACK_FORM = {
  rack_code: "",
  rack_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
  storage_location_id: "",
  station_id: "",
  aisle_id: "",
};

export const EMPTY_LEVEL_FORM = {
  level_code: "",
  level_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
  storage_location_id: "",
  station_id: "",
  aisle_id: "",
  rack_id: "",
};
