export function createWarehouseOrderLine() {
  return {
    material_code: "",
    material_name: "",
    quantity: "",
    uom: "",
    item_text: "",
  };
}

export function createEmptyWarehouseOrderForm() {
  return {
    order_number: "",
    order_date: new Date().toISOString().slice(0, 10),
    plant_code: "",
    warehouse_code: "",
    external_reference_no: "",
    process_type: "ISSUE",
    remarks: "",
    lines: [createWarehouseOrderLine()],
  };
}
