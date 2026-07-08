export interface WarehouseReservationLineDraft {
  material_code: string;
  material_name: string;
  quantity: string;
  uom: string;
  item_text: string;
}

export interface WarehouseReservationFormState {
  reservation_number: string;
  reservation_date: string;
  plant_code: string;
  warehouse_code: string;
  external_reference_no: string;
  process_type: "ISSUE" | "RETURN";
  remarks: string;
  lines: WarehouseReservationLineDraft[];
}

export function createWarehouseReservationLine(): WarehouseReservationLineDraft {
  return {
    material_code: "",
    material_name: "",
    quantity: "",
    uom: "EA",
    item_text: "",
  };
}

export function createEmptyWarehouseReservationForm(): WarehouseReservationFormState {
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
