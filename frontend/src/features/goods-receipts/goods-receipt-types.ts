export interface GoodsReceiptLineDraft {
  rowKey: string;
  po_item_id: string;
  material_code: string;
  material_name: string;
  material_description: string;
  base_uom: string;
  material_group: string;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
  batch_code: string;
  su_no: string;
  from_bin_code: string;
  quantity: string;
  uom: string;
  movement_code: string;
  item_text: string;
}

export interface GoodsReceiptFormState {
  document_no: string;
  posting_date: string;
  document_date: string;
  plant_code: string;
  warehouse_code: string;
  supplier_code: string;
  po_reference_no: string;
  remarks: string;
  items: GoodsReceiptLineDraft[];
}

export type GoodsReceiptFormMode = "create" | "edit";
export type GoodsReceiptView = "list" | "detail" | "create" | "edit";

function todayInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createGoodsReceiptLine(rowKey: string): GoodsReceiptLineDraft {
  return {
    rowKey,
    po_item_id: "",
    material_code: "",
    material_name: "",
    material_description: "",
    base_uom: "",
    material_group: "",
    is_batch_managed: false,
    is_serial_managed: false,
    batch_code: "",
    su_no: "",
    from_bin_code: "",
    quantity: "",
    uom: "UNIT",
    movement_code: "WMSD-101",
    item_text: "",
  };
}

export function createGoodsReceiptFormState(): GoodsReceiptFormState {
  const today = todayInputValue();
  return {
    document_no: "",
    posting_date: today,
    document_date: today,
    plant_code: "",
    warehouse_code: "",
    supplier_code: "",
    po_reference_no: "",
    remarks: "",
    items: [createGoodsReceiptLine(`line-${Date.now()}`)],
  };
}
