export type WarehouseProcessType = "ISSUE" | "RETURN";

export const WAREHOUSE_PROCESS_TYPE_OPTIONS: Array<{ value: WarehouseProcessType; label: string }> = [
  { value: "ISSUE", label: "Issue" },
  { value: "RETURN", label: "Return" },
];

export function formatWarehouseProcessType(value: WarehouseProcessType): string {
  return value === "ISSUE" ? "Issue" : "Return";
}

interface MasterMaterialOption {
  material_code: string;
  material_name: string;
  base_uom: string;
}

export function applyMasterMaterialSelection(
  materialCode: string,
  materials: MasterMaterialOption[],
): { material_code: string; material_name: string; uom: string } {
  const material = materials.find((row) => row.material_code === materialCode);
  if (!material) {
    return { material_code: "", material_name: "", uom: "EA" };
  }
  return {
    material_code: material.material_code,
    material_name: material.material_name,
    uom: material.base_uom || "EA",
  };
}

const selectClassName = "flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm";

export function MasterMaterialSelect({
  value,
  materials,
  onChange,
}: {
  value: string;
  materials: MasterMaterialOption[];
  onChange: (materialCode: string) => void;
}) {
  return (
    <select className={selectClassName} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Select material</option>
      {materials.map((material) => (
        <option key={material.material_code} value={material.material_code}>
          {material.material_code} — {material.material_name}
        </option>
      ))}
    </select>
  );
}

export function MasterProcessTypeSelect({
  value,
  onChange,
}: {
  value: WarehouseProcessType;
  onChange: (value: WarehouseProcessType) => void;
}) {
  return (
    <select
      className={selectClassName}
      value={value}
      onChange={(event) => onChange(event.target.value as WarehouseProcessType)}
    >
      {WAREHOUSE_PROCESS_TYPE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
