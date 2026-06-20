export type AdminTab = "overview" | "masters" | "users" | "roles" | "permissions" | "settings";

export interface AdminTabMeta {
  key: AdminTab;
  title: string;
  subtitle: string;
}

export type FlashState = { type: "success" | "error"; text: string } | null;

export interface UserFormState {
  id: number | null;
  full_name: string;
  username: string;
  phone: string;
  email: string;
  role_id: string;
  org_unit_id: string;
  is_active: boolean;
}

export interface RoleFormState {
  id: number | null;
  name: string;
  description: string;
  permission_ids: number[];
  org_unit_ids: number[];
}

export interface PlantFormState {
  name: string;
  code: string;
}

export interface WarehouseFormState {
  warehouse_code: string;
  warehouse_name: string;
  description: string;
  plant_id: string;
}

export interface StorageLocationFormState {
  storage_location_code: string;
  storage_location_name: string;
  description: string;
  plant_id: string;
  warehouse_id: string;
}

export interface StorageTypeFormState {
  storage_type_code: string;
  storage_type_name: string;
  description: string;
  plant_id: string;
  warehouse_id: string;
  storage_location_id: string;
}

export interface BinFormState {
  bin_code: string;
  bin_name: string;
  description: string;
  plant_id: string;
  warehouse_id: string;
  storage_location_id: string;
  storage_type_id: string;
}

export const ADMIN_TABS: AdminTabMeta[] = [
  { key: "overview", title: "Overview", subtitle: "Operational summary and access map" },
  {
    key: "masters",
    title: "Master Setup",
    subtitle: "Create plants, warehouses, storage locations, storage types and bins",
  },
  { key: "users", title: "Users", subtitle: "Create and maintain web users" },
  { key: "roles", title: "Roles", subtitle: "Bundle permissions and plant scope" },
  { key: "permissions", title: "Permissions", subtitle: "Review the RBAC catalog" },
  { key: "settings", title: "Settings", subtitle: "Authentication and security controls" },
];

export const EMPTY_USER_FORM: UserFormState = {
  id: null,
  full_name: "",
  username: "",
  phone: "",
  email: "",
  role_id: "",
  org_unit_id: "",
  is_active: true,
};

export const EMPTY_ROLE_FORM: RoleFormState = {
  id: null,
  name: "",
  description: "",
  permission_ids: [],
  org_unit_ids: [],
};

export const EMPTY_PLANT_FORM: PlantFormState = {
  name: "",
  code: "",
};

export const EMPTY_WAREHOUSE_FORM: WarehouseFormState = {
  warehouse_code: "",
  warehouse_name: "",
  description: "",
  plant_id: "",
};

export const EMPTY_STORAGE_LOCATION_FORM: StorageLocationFormState = {
  storage_location_code: "",
  storage_location_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
};

export const EMPTY_STORAGE_TYPE_FORM: StorageTypeFormState = {
  storage_type_code: "",
  storage_type_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
  storage_location_id: "",
};

export const EMPTY_BIN_FORM: BinFormState = {
  bin_code: "",
  bin_name: "",
  description: "",
  plant_id: "",
  warehouse_id: "",
  storage_location_id: "",
  storage_type_id: "",
};
