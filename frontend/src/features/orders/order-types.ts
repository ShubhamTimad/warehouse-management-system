export interface WarehouseOrderLineDraft {
  material_code: string;
  material_name: string;
  quantity: string;
  uom: string;
  item_text: string;
}

export interface WarehouseOrderFormState {
  order_number: string;
  order_date: string;
  plant_code: string;
  warehouse_code: string;
  external_reference_no: string;
  process_type: "ISSUE" | "RETURN";
  remarks: string;
  lines: WarehouseOrderLineDraft[];
}

export function createWarehouseOrderLine(): WarehouseOrderLineDraft {
  return {
    material_code: "",
    material_name: "",
    quantity: "",
    uom: "EA",
    item_text: "",
  };
}

export function createEmptyWarehouseOrderForm(): WarehouseOrderFormState {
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
