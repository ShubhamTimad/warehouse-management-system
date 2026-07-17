export function createWarehouseReservationLine() {
  return {
    material_code: "",
    material_name: "",
    quantity: "",
    uom: "",
    item_text: "",
  };
}

export function createEmptyWarehouseReservationForm() {
  return {
    reservation_number: "",
    reservation_date: new Date().toISOString().slice(0, 10),
    plant_code: "",
    warehouse_code: "",
    external_reference_no: "",
    process_type: "ISSUE",
    remarks: "",
    lines: [createWarehouseReservationLine()],
  };
}
