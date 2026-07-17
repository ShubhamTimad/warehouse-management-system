function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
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
    su_no: "",
    from_bin_code: "",
    quantity: "",
    uom: "UNIT",
    movement_code: "WMSD-101",
    item_text: "",
  };
}

export function createGoodsReceiptFormState() {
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
