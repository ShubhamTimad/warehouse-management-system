export function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createGoodsReceiptLine(rowKey) {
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
    manufacturing_date: "",
    su_no: "",
    from_bin_code: "",
    quantity: "",
    uom: "UNIT",
    pack_type: "CASE",
    unit_per_pack: "",
    movement_code: "WMSD-101",
    item_text: "",
  };
}

export function createGoodsReceiptFormState() {
  const today = getTodayDateString();
  return {
    document_no: "",
    posting_date: today,
    document_date: "",
    plant_code: "",
    warehouse_code: "",
    supplier_code: "",
    po_no: "",
    reference_no: "",
    po_reference_no: "",
    remarks: "",
    items: [createGoodsReceiptLine(`line-${Date.now()}`)],
  };
}

