export type MasterSourceType = 'order' | 'reservation';

export type MasterLineItem = {
  id: string;
  line_no: number;
  material_code: string;
  material_name: string;
  quantity: string | number;
  issued_quantity: string | number;
  returned_quantity: string | number;
  open_quantity: string | number;
  net_issued_quantity?: string | number;
  uom: string;
  is_serial_managed?: boolean;
  tracking_type?: string;
};

export type WarehouseOrder = {
  id: string;
  order_number: string;
  order_date: string;
  plant_code: string | null;
  warehouse_code: string | null;
  process_type: 'ISSUE' | 'RETURN';
  status: string;
  open_item_count: number;
  items: MasterLineItem[];
};

export type WarehouseReservation = {
  id: string;
  reservation_number: string;
  reservation_date: string;
  plant_code: string | null;
  warehouse_code: string | null;
  process_type: 'ISSUE' | 'RETURN';
  status: string;
  open_item_count: number;
  items: MasterLineItem[];
};

export type WarehouseDocument = {
  id: string;
  document_no: string;
  status: string;
  external_reference_no: string | null;
  meta_json: Record<string, unknown> | null;
};

export type WarehouseDocumentItem = {
  id: string;
  line_no: number;
  material_code: string;
  status?: string;
};

export type WarehouseTask = {
  id: string;
  task_type: string;
  status: string;
  document_id: string | null;
  line_no: number | null;
  material_code: string | null;
  planned_qty: string;
  confirmed_qty: string;
  uom: string;
  is_serial_managed?: boolean;
};

export type IssueStockCandidate = {
  document_item_id: string;
  bin_id: string | null;
  bin_code: string | null;
  storage_unit_id: string | null;
  su_no: string | null;
  available_qty: string;
  remaining_qty: string;
  material_code: string;
  fifo_rank?: number | null;
  is_fifo_suggested?: boolean;
};
