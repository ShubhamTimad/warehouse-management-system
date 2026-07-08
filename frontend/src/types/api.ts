export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
}

export interface LoginMfaChallenge {
  mfa_required: true;
  setup_required: false;
  challenge_token: string;
  expires_in: number;
}

export interface LoginMfaSetup {
  mfa_required: true;
  setup_required: true;
  setup_token: string;
  expires_in: number;
}

export type LoginResponse = TokenPair | LoginMfaChallenge | LoginMfaSetup;

export interface UserMe {
  id: number;
  full_name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
  is_superuser: boolean;
  is_active: boolean;
  role: string | null;
  org_unit: string | null;
  permissions: string[];
}

export interface RoleSummary {
  id: number;
  name: string;
}

export interface OrgUnitSummary {
  id: number;
  name: string;
  type: string;
}

export interface UserPublic {
  id: number;
  full_name: string;
  username: string;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  is_superuser: boolean;
  created_at: string;
  updated_at: string;
  mfa_setup_completed: boolean;
  role: RoleSummary | null;
  org_unit: OrgUnitSummary | null;
}

export interface OrgUnitPublic {
  id: number;
  name: string;
  code: string;
  type: string;
  parent_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface WarehouseResponse {
  id: string;
  warehouse_code: string;
  warehouse_name: string;
  description: string | null;
  plant_id: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WarehouseListResponse {
  items: WarehouseResponse[];
  total: number;
  skip: number;
  limit: number;
}

export interface WarehouseCreateRequest {
  warehouse_code: string;
  warehouse_name: string;
  description?: string | null;
  plant_id: number;
}

export interface StorageLocationResponse {
  id: string;
  storage_location_code: string;
  storage_location_name: string;
  description: string | null;
  warehouse_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StorageLocationListResponse {
  items: StorageLocationResponse[];
  total: number;
  skip: number;
  limit: number;
}

export interface StorageLocationCreateRequest {
  storage_location_code: string;
  storage_location_name: string;
  description?: string | null;
  warehouse_id: string;
}

export interface StorageTypeResponse {
  id: string;
  storage_type_code: string;
  storage_type_name: string;
  description: string | null;
  storage_location_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StorageTypeListResponse {
  items: StorageTypeResponse[];
  total: number;
  skip: number;
  limit: number;
}

export interface StorageTypeCreateRequest {
  storage_type_code: string;
  storage_type_name: string;
  description?: string | null;
  storage_location_id: string;
}

export interface BinResponse {
  id: string;
  bin_code: string;
  bin_name: string;
  description: string | null;
  storage_type_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BinListResponse {
  items: BinResponse[];
  total: number;
  skip: number;
  limit: number;
}

export interface BinCreateRequest {
  bin_code: string;
  bin_name: string;
  description?: string | null;
  storage_type_id: string;
}

export interface PurchaseOrderItemPublic {
  id: string;
  line_no: number;
  material_id: string;
  material_code: string;
  material_name: string;
  material_description: string | null;
  base_uom: string;
  material_group: string | null;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
  quantity: string;
  received_quantity: string;
  open_quantity: string;
  uom: string;
  item_text: string | null;
}

export interface PurchaseOrderPublic {
  id: string;
  po_number: string;
  po_date: string;
  plant_id: number;
  plant_code: string | null;
  plant_name: string | null;
  warehouse_id: string | null;
  warehouse_code: string | null;
  warehouse_name: string | null;
  supplier_id: string;
  supplier_code: string;
  supplier_name: string;
  status: string;
  remarks: string | null;
  is_active: boolean;
  item_count: number;
  open_item_count: number;
  created_at: string;
  updated_at: string;
  items: PurchaseOrderItemPublic[];
}

export interface PurchaseOrderListResponse {
  items: PurchaseOrderPublic[];
  total: number;
  skip: number;
  limit: number;
}

export interface PurchaseOrderFormPlantPublic {
  id: number;
  code: string;
  name: string;
}

export interface PurchaseOrderFormWarehousePublic {
  id: string;
  warehouse_code: string;
  warehouse_name: string;
  plant_id: number;
  plant_code: string | null;
}

export interface PurchaseOrderFormSupplierPublic {
  id: string;
  supplier_code: string;
  supplier_name: string;
}

export interface PurchaseOrderFormMaterialPublic {
  id: string;
  material_code: string;
  material_name: string;
  material_description: string | null;
  base_uom: string;
  material_group: string | null;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
}

export interface PurchaseOrderFormOptionsPublic {
  plants: PurchaseOrderFormPlantPublic[];
  warehouses: PurchaseOrderFormWarehousePublic[];
  suppliers: PurchaseOrderFormSupplierPublic[];
  materials: PurchaseOrderFormMaterialPublic[];
}

export interface WarehouseOrderItemPublic {
  id: string;
  line_no: number;
  material_id: string;
  material_code: string;
  material_name: string;
  material_description: string | null;
  base_uom: string;
  material_group: string | null;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
  quantity: string;
  issued_quantity: string;
  returned_quantity: string;
  open_quantity: string;
  uom: string;
  item_text: string | null;
}

export interface WarehouseOrderPublic {
  id: string;
  order_number: string;
  order_date: string;
  plant_id: number;
  plant_code: string | null;
  plant_name: string | null;
  warehouse_id: string | null;
  warehouse_code: string | null;
  warehouse_name: string | null;
  external_reference_no: string | null;
  process_type: "ISSUE" | "RETURN";
  status: string;
  source_system: string;
  remarks: string | null;
  is_active: boolean;
  item_count: number;
  open_item_count: number;
  created_at: string;
  updated_at: string;
  items: WarehouseOrderItemPublic[];
}

export interface WarehouseOrderListResponse {
  items: WarehouseOrderPublic[];
  total: number;
  skip: number;
  limit: number;
}

export interface WarehouseOrderFormOptionsPublic {
  plants: PurchaseOrderFormPlantPublic[];
  warehouses: PurchaseOrderFormWarehousePublic[];
  materials: PurchaseOrderFormMaterialPublic[];
}

export interface WarehouseReservationItemPublic {
  id: string;
  line_no: number;
  material_id: string;
  material_code: string;
  material_name: string;
  material_description: string | null;
  base_uom: string;
  material_group: string | null;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
  quantity: string;
  issued_quantity: string;
  returned_quantity: string;
  open_quantity: string;
  uom: string;
  item_text: string | null;
}

export interface WarehouseReservationPublic {
  id: string;
  reservation_number: string;
  reservation_date: string;
  plant_id: number;
  plant_code: string | null;
  plant_name: string | null;
  warehouse_id: string | null;
  warehouse_code: string | null;
  warehouse_name: string | null;
  external_reference_no: string | null;
  process_type: "ISSUE" | "RETURN";
  status: string;
  source_system: string;
  remarks: string | null;
  is_active: boolean;
  item_count: number;
  open_item_count: number;
  created_at: string;
  updated_at: string;
  items: WarehouseReservationItemPublic[];
}

export interface WarehouseReservationListResponse {
  items: WarehouseReservationPublic[];
  total: number;
  skip: number;
  limit: number;
}

export interface WarehouseReservationFormOptionsPublic {
  plants: PurchaseOrderFormPlantPublic[];
  warehouses: PurchaseOrderFormWarehousePublic[];
  materials: PurchaseOrderFormMaterialPublic[];
}

export interface PermissionPublic {
  id: number;
  feature_id: number;
  action: string;
  code: string;
  description: string | null;
  created_at: string;
}

export interface CatalogPermissionItem {
  id: number | null;
  action: string;
  code: string;
  description: string | null;
}

export interface CatalogTabItem {
  key: string;
  title: string;
  actions: string[];
  permissions: CatalogPermissionItem[];
}

export interface CatalogModuleItem {
  key: string;
  title: string;
  tabs: CatalogTabItem[];
}

export interface PermissionCatalogPublic {
  modules: CatalogModuleItem[];
}

export interface RoleListItem {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  org_unit_ids: number[];
}

export interface RoleDetail {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  permissions: PermissionPublic[];
  org_units: OrgUnitPublic[];
}

export interface PasswordPolicyPublic {
  min_length: number;
  require_uppercase: boolean;
  require_lowercase: boolean;
  require_digit: boolean;
  require_special: boolean;
  max_age_days: number;
}

export interface AuthPolicyPublic {
  password_enabled: boolean;
  mfa_enabled: boolean;
  captcha_enabled: boolean;
  mfa_enforced: boolean;
}

export interface SessionIdleSettingsPublic {
  idle_timeout_minutes: number;
}

export interface FinancialYearSettingsPublic {
  start_month: number;
  start_day: number;
  period_label: string;
  period_start: string;
  period_end: string;
}

export interface WarehouseCodeSettingsPublic {
  default_label_technology: string;
  barcode_symbology: string;
  barcode_bar_width: number;
  barcode_bar_height: number;
  barcode_include_human_readable: boolean;
  qr_box_size: number;
  qr_border: number;
  qr_error_correction: "L" | "M" | "Q" | "H";
  label_width_mm: number;
  label_height_mm: number;
  print_format: "BARCODE_ONLY" | "QR_ONLY" | "BOTH";
  scanner_reprint_policy: string;
  rfid_reprint_policy: string;
}

export interface ImportRowError {
  row: number;
  field: string;
  message: string;
}

export interface ImportSummary {
  total_rows: number;
  success_count: number;
  failed_count: number;
}

export interface ImportResult {
  summary: ImportSummary;
  errors: ImportRowError[];
}

export interface PendingLabelItemPublic {
  document_id: string;
  document_no: string;
  document_type: string;
  item_id: string;
  line_no: number;
  material_id: string;
  material_code: string;
  material_name: string;
  batch_id: string | null;
  batch_code: string | null;
  storage_unit_id: string | null;
  su_no: string | null;
  quantity: string;
  open_quantity: string | null;
  uom: string;
  printed_labels: number;
  status: string;
}

export interface WarehouseLabelPublic {
  id: string;
  label_no: string;
  document_id: string | null;
  document_no: string | null;
  document_item_id: string | null;
  line_no: number | null;
  storage_unit_id: string | null;
  su_no: string | null;
  material_id: string;
  material_code: string;
  material_name: string;
  batch_id: string | null;
  batch_code: string | null;
  quantity: string;
  uom: string;
  print_count: number;
  last_printed_at: string | null;
  last_reprint_reason: string | null;
  label_technology?: string | null;
  print_format?: string | null;
  barcode_value?: string | null;
  qrcode_value?: string | null;
  barcode_image_url?: string | null;
  qrcode_image_url?: string | null;
  status: string;
}

export interface BarcodeGenerateRequest {
  value: string;
  bar_width?: number;
  bar_height?: number;
  include_human_readable?: boolean;
}

export interface QrCodeGenerateRequest {
  value: string;
  box_size?: number;
  border?: number;
  error_correction?: "L" | "M" | "Q" | "H";
}

export interface GeneratedCodePublic {
  kind: string;
  value: string;
  mime_type: string;
  svg: string;
  data_uri: string;
  width: number | null;
  height: number | null;
}

export interface WarehouseDocumentPublic {
  id: string;
  document_no: string;
  document_type: string;
  status: string;
  plant_id: number;
  plant_code: string | null;
  plant_name: string | null;
  warehouse_id: string | null;
  warehouse_code: string | null;
  warehouse_name: string | null;
  source_system: string;
  external_reference_no: string | null;
  posting_date: string | null;
  document_date: string | null;
  supplier_id: string | null;
  supplier_code: string | null;
  supplier_name: string | null;
  requested_by_user_id: number | null;
  approved_by_user_id: number | null;
  remarks: string | null;
  meta_json: Record<string, unknown> | null;
  item_count: number;
  open_item_count: number;
  total_quantity: string;
  quantity_uom: string | null;
  material_codes: string[];
  movement_codes: string[];
  created_at: string;
  updated_at: string;
}

export interface WarehouseDocumentItemPublic {
  id: string;
  document_id: string;
  document_no: string | null;
  document_type: string | null;
  line_no: number;
  material_id: string;
  material_code: string;
  material_name: string;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
  batch_id: string | null;
  batch_code: string | null;
  storage_unit_id: string | null;
  su_no: string | null;
  from_bin_id: string | null;
  from_bin_code: string | null;
  to_bin_id: string | null;
  to_bin_code: string | null;
  from_plant_id: number | null;
  from_plant_code: string | null;
  from_plant_name: string | null;
  to_plant_id: number | null;
  to_plant_code: string | null;
  to_plant_name: string | null;
  quantity: string;
  open_quantity: string | null;
  processed_quantity: string;
  uom: string;
  movement_type_id: string | null;
  movement_code: string | null;
  movement_name: string | null;
  external_item_ref: string | null;
  item_text: string | null;
  status: string;
  meta_json: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface MaterialPublic {
  id: string;
  material_code: string;
  material_name: string;
  material_description: string | null;
  base_uom: string;
  material_group: string | null;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
}

export interface MaterialGoodsReceiptHistoryPublic {
  id: string;
  document_id: string;
  document_no: string;
  document_status: string;
  posting_date: string | null;
  external_reference_no: string | null;
  line_no: number;
  quantity: string;
  open_quantity: string | null;
  processed_quantity: string | null;
  uom: string;
  status: string;
  from_bin_code: string | null;
  to_bin_code: string | null;
  batch_code: string | null;
  movement_code: string | null;
  item_text: string | null;
}

export interface MaterialMovementLinePublic {
  id: string;
  transaction_no: string;
  transaction_type: string;
  reference_document_type: string | null;
  reference_document_no: string | null;
  reference_item_no: string | null;
  master_type: string | null;
  master_number: string | null;
  from_bin_code: string | null;
  to_bin_code: string | null;
  from_storage_location_code: string | null;
  to_storage_location_code: string | null;
  quantity: string;
  uom: string;
  batch_code: string | null;
  su_no: string | null;
  movement_code: string | null;
  status: string;
  posted_at: string;
  performed_by_username: string | null;
  remarks: string | null;
}

export interface MaterialMovementHistoryPublic {
  bin_transfers: MaterialMovementLinePublic[];
  storage_location_transfers: MaterialMovementLinePublic[];
  issue_orders: MaterialMovementLinePublic[];
  issue_reservations: MaterialMovementLinePublic[];
  return_orders: MaterialMovementLinePublic[];
  return_reservations: MaterialMovementLinePublic[];
}

export interface MaterialUpdateRequest {
  material_name: string;
  material_description?: string | null;
  base_uom: string;
  material_group?: string | null;
  is_batch_managed?: boolean;
  is_serial_managed?: boolean;
}

export interface MaterialCreateRequest {
  material_code: string;
  material_name: string;
  material_description?: string | null;
  base_uom: string;
  material_group?: string | null;
  is_batch_managed?: boolean;
  is_serial_managed?: boolean;
}

export interface GoodsReceiptItemCreateRequest {
  po_item_id?: string | null;
  material_code: string;
  material_name?: string | null;
  material_description?: string | null;
  base_uom?: string | null;
  material_group?: string | null;
  is_batch_managed?: boolean | null;
  is_serial_managed?: boolean | null;
  batch_code?: string | null;
  su_no?: string | null;
  from_bin_code?: string | null;
  quantity: string;
  uom: string;
  movement_code?: string | null;
  item_text?: string | null;
}

export interface GoodsReceiptCreateRequest {
  document_no?: string | null;
  posting_date: string;
  document_date?: string | null;
  plant_code: string;
  warehouse_code: string;
  supplier_code: string;
  po_reference_no?: string | null;
  remarks?: string | null;
  items: GoodsReceiptItemCreateRequest[];
}

export interface GoodsReceiptFormPlantPublic {
  id: number;
  code: string;
  name: string;
}

export interface GoodsReceiptFormWarehousePublic {
  id: string;
  warehouse_code: string;
  warehouse_name: string;
  plant_id: number;
  plant_code: string | null;
}

export interface GoodsReceiptFormSupplierPublic {
  id: string;
  supplier_code: string;
  supplier_name: string;
}

export interface GoodsReceiptFormMaterialPublic extends MaterialPublic {}

export interface GoodsReceiptFormBinPublic {
  id: string;
  bin_code: string;
  bin_name: string;
  warehouse_id: string;
  warehouse_code: string | null;
  plant_id: number | null;
  plant_code: string | null;
}

export interface GoodsReceiptFormOptionsPublic {
  plants: GoodsReceiptFormPlantPublic[];
  warehouses: GoodsReceiptFormWarehousePublic[];
  suppliers: GoodsReceiptFormSupplierPublic[];
  materials: GoodsReceiptFormMaterialPublic[];
  bins: GoodsReceiptFormBinPublic[];
}

export interface BinTransferItemCreateRequest {
  material_code: string;
  quantity: string;
  uom: string;
  from_bin_code: string;
  to_bin_code: string;
  batch_code?: string;
  su_no?: string;
  item_text?: string;
}

export interface BinTransferCreateRequest {
  document_no?: string;
  warehouse_code?: string;
  posting_date?: string;
  document_date?: string;
  movement_code?: string;
  external_reference_no?: string;
  remarks?: string;
  items: BinTransferItemCreateRequest[];
}

export interface BinTransferConfirmRequest {
  item_ids?: string[];
  remarks?: string;
}

export interface BinTransferExecuteRequest {
  from_bin_code: string;
  to_bin_code: string;
  material_code: string;
  quantity: string;
  uom?: string;
  batch_code?: string;
  su_no?: string;
  movement_code?: string;
  remarks?: string;
}

export interface BinTransferExecuteResult {
  transaction_no: string;
  from_bin_code: string;
  to_bin_code: string;
  material_code: string;
  material_name: string;
  quantity: string;
  uom: string;
  batch_code: string | null;
  su_no: string | null;
  warehouse_code: string | null;
  plant_code: string | null;
  posted_at: string;
}

export interface PlantTransferItemCreateRequest {
  material_code: string;
  quantity: string;
  uom: string;
  from_bin_code: string;
  to_bin_code: string;
  batch_code?: string;
  su_no?: string;
  item_text?: string;
}

export interface PlantTransferCreateRequest {
  document_no?: string;
  source_warehouse_code?: string;
  destination_warehouse_code?: string;
  posting_date?: string;
  document_date?: string;
  movement_code?: string;
  external_reference_no?: string;
  remarks?: string;
  items: PlantTransferItemCreateRequest[];
}

export interface PlantTransferConfirmRequest {
  item_ids?: string[];
  remarks?: string;
}

export interface StorageLocationTransferItemCreateRequest {
  material_code: string;
  quantity: string;
  uom: string;
  from_bin_code: string;
  to_bin_code: string;
  batch_code?: string;
  su_no?: string;
  item_text?: string;
}

export interface StorageLocationTransferCreateRequest {
  document_no?: string;
  source_warehouse_code?: string;
  source_storage_location_code?: string;
  destination_warehouse_code?: string;
  destination_storage_location_code?: string;
  posting_date?: string;
  document_date?: string;
  movement_code?: string;
  external_reference_no?: string;
  remarks?: string;
  items: StorageLocationTransferItemCreateRequest[];
}

export interface StorageLocationTransferConfirmRequest {
  item_ids?: string[];
  remarks?: string;
}

export interface WarehouseTaskPublic {
  id: string;
  task_no: string;
  task_type: string;
  status: string;
  document_id: string | null;
  document_no: string | null;
  document_item_id: string | null;
  line_no: number | null;
  warehouse_id: string | null;
  warehouse_code: string | null;
  from_bin_id: string | null;
  from_bin_code: string | null;
  to_bin_id: string | null;
  to_bin_code: string | null;
  material_id: string | null;
  material_code: string | null;
  material_name: string | null;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
  batch_id: string | null;
  batch_code: string | null;
  storage_unit_id: string | null;
  su_no: string | null;
  material_qr_payload: string | null;
  required_scan_count: number | null;
  valid_material_scan_count: number;
  valid_serial_scan_count: number;
  valid_bin_scan_count: number;
  last_valid_bin_code: string | null;
  planned_qty: string;
  confirmed_qty: string;
  uom: string;
  assigned_to_user_id: number | null;
  priority: string;
  due_at: string | null;
  confirmed_at: string | null;
  confirmed_by_user_id: number | null;
  exception_code: string | null;
  exception_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface MatchedEntityPublic {
  type: string;
  id: string;
  code: string | null;
  description: string | null;
}

export interface WarehouseTaskScanResponse {
  valid: boolean;
  matched_entity: MatchedEntityPublic | null;
  message: string;
  task: WarehouseTaskPublic;
}

export interface InventoryQuantPublic {
  id: string;
  plant_code: string | null;
  plant_name: string | null;
  warehouse_code: string | null;
  warehouse_name: string | null;
  storage_location_code: string | null;
  storage_location_name: string | null;
  storage_type_code: string | null;
  storage_type_name: string | null;
  bin_code: string | null;
  bin_id: string | null;
  material_code: string;
  material_name: string;
  batch_code: string | null;
  su_no: string | null;
  supplier_code: string | null;
  supplier_name: string | null;
  available_qty: string;
  allocated_qty: string;
  blocked_qty: string;
  uom: string;
  updated_at: string;
}

export interface EmptyBinPublic {
  bin_id: string;
  bin_code: string;
  bin_name: string;
  storage_type_code: string;
  storage_type_name: string;
  storage_location_code: string;
  storage_location_name: string;
  warehouse_code: string;
  warehouse_name: string;
  plant_code: string;
  plant_name: string;
}

export interface WarehouseBinLookupPublic {
  id: string;
  bin_code: string;
  bin_name: string;
  plant_id: number;
  plant_code: string | null;
  plant_name: string | null;
  warehouse_id: string;
  warehouse_code: string | null;
  warehouse_name: string | null;
  storage_location_id: string;
  storage_location_code: string | null;
  storage_location_name: string | null;
  storage_type_id: string;
  storage_type_code: string | null;
  storage_type_name: string | null;
}

export interface PhysicalInventoryDocumentPublic {
  id: string;
  pi_no: string;
  plant_id: number;
  plant_code: string | null;
  plant_name: string | null;
  warehouse_id: string;
  warehouse_code: string | null;
  warehouse_name: string | null;
  status: string;
  freeze_book_qty: boolean;
  count_due_date: string | null;
  created_by_user_id: number | null;
  verified_by_user_id: number | null;
  item_count: number;
  counted_item_count: number;
  verified_item_count: number;
  created_at: string;
  updated_at: string;
}

export interface PhysicalInventoryItemPublic {
  id: string;
  document_id: string;
  pi_no: string;
  bin_id: string;
  bin_code: string;
  material_id: string;
  material_code: string;
  material_name: string;
  batch_id: string | null;
  batch_code: string | null;
  storage_unit_id: string | null;
  su_no: string | null;
  book_qty: string;
  counted_qty: string | null;
  variance_qty: string | null;
  uom: string;
  count_status: string;
  counted_by_user_id: number | null;
  counted_at: string | null;
  verified_by_user_id: number | null;
  verified_at: string | null;
  remarks: string | null;
}

export interface WorkspaceDashboardHierarchySummary {
  warehouses_total: number;
  warehouses_active: number;
  storage_locations_total: number;
  storage_locations_active: number;
  storage_types_total: number;
  storage_types_active: number;
  bins_total: number;
  bins_active: number;
  occupied_bins_total: number;
  empty_bins_total: number;
}

export interface WorkspaceDashboardMasterDataSummary {
  users_total: number;
  users_active: number;
  materials_total: number;
  materials_active: number;
  suppliers_total: number;
  suppliers_active: number;
  storage_units_total: number;
  storage_units_locked: number;
}

export interface WorkspaceDashboardStockSummary {
  stock_positions_total: number;
  materials_in_stock_total: number;
  batches_in_stock_total: number;
  storage_units_in_stock_total: number;
  available_qty_total: string;
  allocated_qty_total: string;
  blocked_qty_total: string;
}

export interface WorkspaceDashboardOperationsSummary {
  pending_labels_total: number;
  goods_receipts_total: number;
  open_goods_receipts_total: number;
  putaway_tasks_open: number;
  issue_tasks_open: number;
  transfer_documents_open: number;
  return_documents_open: number;
  inventory_counts_open: number;
}

export interface WorkspaceDashboardSummary {
  generated_at: string;
  hierarchy: WorkspaceDashboardHierarchySummary;
  master_data: WorkspaceDashboardMasterDataSummary;
  stock: WorkspaceDashboardStockSummary;
  operations: WorkspaceDashboardOperationsSummary;
}
