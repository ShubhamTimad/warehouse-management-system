import {
  formatUomDisplay,
  normalizeUomForForm,
} from "@/pages/workspace/workspace-shared";

export const WAREHOUSE_PROCESS_TYPE_OPTIONS = [
  { value: "ISSUE", label: "Issue" },
  { value: "RETURN", label: "Return" },
];

export function formatWarehouseProcessType(value) {
  return value === "ISSUE" ? "Issue" : "Return";
}

export function buildMaterialMap(materials) {
  return new Map(
    materials.map((material) => [
      material.material_code.trim().toUpperCase(),
      material,
    ]),
  );
}

export function findMasterMaterial(materialCode, materials) {
  const normalizedCode = materialCode.trim().toUpperCase();
  if (!normalizedCode) {
    return undefined;
  }
  return buildMaterialMap(materials).get(normalizedCode);
}

export function applyMasterMaterialSelection(materialCode, materials) {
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

export function formatMasterLineUom(uom, materialCode) {
  if (!materialCode.trim() || !uom.trim()) {
    return "";
  }
  return formatUomDisplay(uom);
}

const selectClassName =
  "flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm";

export function MasterMaterialSelect({
  value,
  materials,
  onChange,
  disabled = false,
}) {
  return (
    <select
      className={selectClassName}
      value={value}
      disabled={disabled || materials.length === 0}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">
        {materials.length ? "Select material" : "Loading materials..."}
      </option>
      {materials.map((material) => (
        <option key={material.material_code} value={material.material_code}>
          {material.material_code} — {material.material_name}
        </option>
      ))}
    </select>
  );
}

export function MasterProcessTypeSelect({ value, onChange }) {
  return (
    <select
      className={selectClassName}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {WAREHOUSE_PROCESS_TYPE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
