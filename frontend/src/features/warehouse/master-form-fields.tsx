import { formatUomDisplay, normalizeUomForForm } from "@/pages/workspace/workspace-shared";

export type WarehouseProcessType = "ISSUE" | "RETURN";

export const WAREHOUSE_PROCESS_TYPE_OPTIONS: Array<{ value: WarehouseProcessType; label: string }> = [
  { value: "ISSUE", label: "Issue" },
  { value: "RETURN", label: "Return" },
];

export function formatWarehouseProcessType(value: WarehouseProcessType): string {
  return value === "ISSUE" ? "Issue" : "Return";
}

export interface MasterMaterialOption {
  material_code: string;
  material_name: string;
  base_uom: string;
}

export function buildMaterialMap(materials: MasterMaterialOption[]): Map<string, MasterMaterialOption> {
  return new Map(materials.map((material) => [material.material_code.trim().toUpperCase(), material]));
}

export function findMasterMaterial(
  materialCode: string,
  materials: MasterMaterialOption[],
): MasterMaterialOption | undefined {
  const normalizedCode = materialCode.trim().toUpperCase();
  if (!normalizedCode) {
    return undefined;
  }
  return buildMaterialMap(materials).get(normalizedCode);
}

export function applyMasterMaterialSelection(
  materialCode: string,
  materials: MasterMaterialOption[],
): { material_code: string; material_name: string; uom: string } {
  const material = findMasterMaterial(materialCode, materials);
  if (!material) {
    return { material_code: "", material_name: "", uom: "" };
  }
  return {
    material_code: material.material_code,
    material_name: material.material_name,
    uom: normalizeUomForForm(material.base_uom),
  };
}

export function formatMasterLineUom(uom: string, materialCode: string): string {
  if (!materialCode.trim() || !uom.trim()) {
    return "";
  }
  return formatUomDisplay(uom);
}

const selectClassName = "flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm";

export function MasterMaterialSelect({
  value,
  materials,
  onChange,
  disabled = false,
}: {
  value: string;
  materials: MasterMaterialOption[];
  onChange: (materialCode: string) => void;
  disabled?: boolean;
}) {
  return (
    <select
      className={selectClassName}
      value={value}
      disabled={disabled || materials.length === 0}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{materials.length ? "Select material" : "Loading materials..."}</option>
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
