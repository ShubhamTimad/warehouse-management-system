import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useMemo } from "react";
import {
  MasterField,
  MasterFieldSelect,
  MasterFormGrid,
  MasterStepCard,
  masterInputClass,
} from "@/features/admin/components/master-setup-ui";
import { adminTextareaClass } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  formatUomDisplay,
  normalizeUomForForm,
} from "@/pages/workspace/workspace-shared";

const UOM_OPTIONS = [
  { value: "UNIT", label: "Unit" },
  { value: "NOS", label: "NOS" },
  { value: "KG", label: "Kilogram" },
  { value: "G", label: "Gram" },
  { value: "L", label: "Liter" },
  { value: "ML", label: "Milliliter" },
  { value: "M", label: "Meter" },
  { value: "BOX", label: "Box" },
  { value: "PAL", label: "Pallet" },
  { value: "ROLL", label: "Roll" },
];

function ToggleRow({ label, description, checked, onCheckedChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-muted/10 px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function GoodsReceiptFormView({
  mode,
  working,
  loadingOptions,
  form,
  plants,
  warehouses,
  suppliers,
  materials,
  getMatchedMaterial,
  onBack,
  onSubmit,
  onUpdateForm,
  onUpdateLine,
  onAddLine,
  onRemoveLine,
}) {
  const isEdit = mode === "edit";
  const title = isEdit ? "Edit goods receipt" : "New goods receipt";
  const description = isEdit
    ? "Update document header and line items. GR number cannot be changed."
    : "Capture plant, supplier, and material lines for movement type 101 goods receipt.";
  const isSaving = working;
  const saveLabel = isSaving
    ? "Saving…"
    : isEdit
      ? "Save changes"
      : "Create GR";

  const plantOptions = (plants || []).map((plant) => ({
    value: plant.code,
    label: `${plant.code} — ${plant.name}`,
  }));
  const warehouseOptions = (warehouses || []).map((warehouse) => ({
    value: warehouse.warehouse_code,
    label: `${warehouse.warehouse_code} — ${warehouse.warehouse_name}`,
  }));
  const supplierOptions = (suppliers || []).map((supplier) => ({
    value: supplier.supplier_code,
    label: `${supplier.supplier_code} — ${supplier.supplier_name}`,
  }));

  const materialOptions = useMemo(
    () =>
      [...(materials || [])]
        .sort((left, right) =>
          left.material_code.localeCompare(right.material_code),
        )
        .map((material) => ({
          value: material.material_code,
          label: material.material_name,
        })),
    [materials],
  );

  const materialNameOptions = useMemo(
    () =>
      [...materials]
        .sort((left, right) =>
          left.material_name.localeCompare(right.material_name),
        )
        .map((material) => ({
          value: material.material_code,
          label: material.material_name,
        })),
    [materials],
  );

  function handleMaterialSelect(rowKey, materialCode) {
    onUpdateLine(rowKey, "material_code", materialCode);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
          onClick={onBack}
          disabled={isSaving}
        >
          <ArrowLeft className="size-4" aria-hidden />
          {isEdit ? "Back to GR" : "Back to list"}
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBack}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void onSubmit()}
            disabled={isSaving || loadingOptions}
          >
            {saveLabel}
          </Button>
        </div>
      </div>

      <div className="app-data-table-card overflow-hidden">
        <div className="border-b border-border/60 px-5 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>

        <div className="space-y-4 p-5">
          <MasterStepCard step="1" title="Document header">
            <MasterFormGrid>
              <MasterField label="GR number" className="md:col-span-1">
                <Input
                  className={masterInputClass}
                  value={form.document_no}
                  placeholder="Auto-generated if blank"
                  disabled={isEdit}
                  onChange={(event) =>
                    onUpdateForm(
                      "document_no",
                      event.target.value.toUpperCase(),
                    )
                  }
                />
              </MasterField>
              <MasterField label="Posting date">
                <Input
                  type="date"
                  className={masterInputClass}
                  value={form.posting_date}
                  onChange={(event) =>
                    onUpdateForm("posting_date", event.target.value)
                  }
                />
              </MasterField>
              <MasterField label="Document date">
                <Input
                  type="date"
                  className={masterInputClass}
                  value={form.document_date}
                  onChange={(event) =>
                    onUpdateForm("document_date", event.target.value)
                  }
                />
              </MasterField>
              <MasterField label="Plant">
                <MasterFieldSelect
                  value={form.plant_code}
                  onValueChange={(plant_code) =>
                    onUpdateForm("plant_code", plant_code)
                  }
                  options={plantOptions}
                  placeholder="Select plant"
                  disabled={loadingOptions}
                />
              </MasterField>
              <MasterField label="Warehouse">
                <MasterFieldSelect
                  value={form.warehouse_code}
                  onValueChange={(warehouse_code) =>
                    onUpdateForm("warehouse_code", warehouse_code)
                  }
                  options={warehouseOptions}
                  placeholder="Select warehouse"
                  disabled={loadingOptions || !form.plant_code}
                />
              </MasterField>
              <MasterField label="Supplier">
                <MasterFieldSelect
                  value={form.supplier_code}
                  onValueChange={(supplier_code) =>
                    onUpdateForm("supplier_code", supplier_code)
                  }
                  options={supplierOptions}
                  placeholder="Select supplier"
                  disabled={loadingOptions}
                />
              </MasterField>
              <MasterField label="Reference No (optional)">
                <Input
                  className={masterInputClass}
                  value={form.po_reference_no}
                  placeholder="Reference number if available"
                  onChange={(event) =>
                    onUpdateForm("po_reference_no", event.target.value)
                  }
                />
              </MasterField>
              <MasterField label="Remarks" className="md:col-span-2">
                <textarea
                  className={cn(adminTextareaClass, "min-h-[88px]")}
                  value={form.remarks}
                  placeholder="Optional GR remarks"
                  onChange={(event) =>
                    onUpdateForm("remarks", event.target.value)
                  }
                />
              </MasterField>
            </MasterFormGrid>
          </MasterStepCard>

          <MasterStepCard step="2" title="GR line items">
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5"
                onClick={onAddLine}
              >
                <Plus className="size-4" aria-hidden />
                Add line
              </Button>
            </div>
            <div className="space-y-4">
              {form.items.map((item, index) => {
                const matchedMaterial = getMatchedMaterial(item.material_code);

                return (
                  <div
                    key={item.rowKey}
                    className="rounded-xl border border-border/60 bg-muted/5 p-4"
                  >
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            Line {index + 1}
                          </p>
                          {item.is_serial_managed ? (
                            <span className="inline-flex items-center rounded-md bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                              Serial Managed
                            </span>
                          ) : item.is_batch_managed ? (
                            <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                              Batch Managed
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-md bg-slate-500/10 px-2 py-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                              Standard
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {matchedMaterial
                            ? `${matchedMaterial.material_group ?? "Material"} · ${formatUomDisplay(matchedMaterial.base_uom)}`
                            : "Select material code or description from master."}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.is_custom_material ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs text-primary border-primary/30 hover:bg-primary/5 font-medium"
                            onClick={() => {
                              onUpdateLine(item.rowKey, "is_custom_material", false);
                              onUpdateLine(item.rowKey, "material_code", "");
                              onUpdateLine(item.rowKey, "material_name", "");
                            }}
                          >
                            Select Existing Material
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs text-primary border-primary/30 hover:bg-primary/5 font-medium"
                            onClick={() => {
                              onUpdateLine(item.rowKey, "is_custom_material", true);
                              onUpdateLine(item.rowKey, "material_code", "");
                              onUpdateLine(item.rowKey, "material_name", "");
                            }}
                          >
                            <Plus className="size-3.5" aria-hidden />
                            Add New Material
                          </Button>
                        )}

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 gap-1.5 text-muted-foreground"
                          onClick={() => onRemoveLine(item.rowKey)}
                          disabled={form.items.length === 1}
                        >
                          <Trash2 className="size-4" aria-hidden />
                          Remove
                        </Button>
                      </div>
                    </div>

                    <MasterFormGrid>
                      <MasterField label="Material code">
                        {item.is_custom_material ? (
                          <Input
                            className={masterInputClass}
                            value={item.material_code}
                            placeholder="Enter new material code (e.g. MAT-NEW-101)"
                            onChange={(event) =>
                              onUpdateLine(
                                item.rowKey,
                                "material_code",
                                event.target.value.toUpperCase(),
                              )
                            }
                          />
                        ) : (
                          <MasterFieldSelect
                            value={item.material_code}
                            onValueChange={(material_code) =>
                              handleMaterialSelect(item.rowKey, material_code)
                            }
                            options={materialOptions}
                            placeholder="Select material code"
                            showValueOnly
                            disabled={materialOptions.length === 0}
                          />
                        )}
                      </MasterField>

                      <MasterField
                        label={
                          <div className="flex items-center justify-between w-full">
                            <span>Material name</span>
                            {matchedMaterial ? (
                              <span className="text-[11px] text-muted-foreground font-normal">
                                (Auto-filled from master)
                              </span>
                            ) : item.is_custom_material ? (
                              <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                                (New material)
                              </span>
                            ) : null}
                          </div>
                        }
                      >
                        {matchedMaterial ? (
                          <Input
                            className={cn(masterInputClass, "bg-muted/50 text-muted-foreground cursor-not-allowed font-medium")}
                            value={item.material_name}
                            disabled
                            readOnly
                          />
                        ) : item.is_custom_material ? (
                          <Input
                            className={masterInputClass}
                            value={item.material_name}
                            placeholder="Enter new material name"
                            onChange={(event) =>
                              onUpdateLine(
                                item.rowKey,
                                "material_name",
                                event.target.value,
                              )
                            }
                          />
                        ) : (
                          <MasterFieldSelect
                            value={item.material_code}
                            onValueChange={(material_code) =>
                              handleMaterialSelect(item.rowKey, material_code)
                            }
                            options={materialNameOptions}
                            placeholder="Select material name"
                            showLabelOnly
                            disabled={materialNameOptions.length === 0}
                          />
                        )}
                      </MasterField>
                      <div className="grid gap-4 md:col-span-2 md:grid-cols-3">
                        <MasterField label="Quantity">
                          <Input
                            type="number"
                            min={0}
                            step="0.001"
                            className={masterInputClass}
                            value={item.quantity}
                            onChange={(event) =>
                              onUpdateLine(
                                item.rowKey,
                                "quantity",
                                event.target.value,
                              )
                            }
                          />
                        </MasterField>
                        <MasterField label="Unit of measure">
                          <MasterFieldSelect
                            value={normalizeUomForForm(
                              item.uom || item.base_uom || "UNIT",
                            )}
                            onValueChange={(uom) =>
                              onUpdateLine(item.rowKey, "uom", uom)
                            }
                            options={UOM_OPTIONS}
                            placeholder="Select UOM"
                          />
                        </MasterField>
                        <MasterField label="Batch code">
                          <Input
                            className={cn(
                              masterInputClass,
                              item.is_serial_managed &&
                                "bg-muted/50 text-muted-foreground cursor-not-allowed",
                            )}
                            value={item.is_serial_managed ? "" : item.batch_code}
                            disabled={item.is_serial_managed}
                            placeholder={
                              item.is_serial_managed
                                ? "Disabled for serial managed"
                                : "Enter batch code"
                            }
                            onChange={(event) =>
                              onUpdateLine(
                                item.rowKey,
                                "batch_code",
                                event.target.value.toUpperCase(),
                              )
                            }
                          />
                        </MasterField>
                      </div>
                      <MasterField label="Description" className="md:col-span-2">
                        <textarea
                          className={cn(adminTextareaClass, "min-h-[72px]")}
                          placeholder="Enter item description..."
                          value={item.item_text}
                          onChange={(event) =>
                            onUpdateLine(
                              item.rowKey,
                              "item_text",
                              event.target.value,
                            )
                          }
                        />
                      </MasterField>
                    </MasterFormGrid>

                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <ToggleRow
                        label="Batch managed"
                        description="Require batch on this line."
                        checked={item.is_batch_managed}
                        onCheckedChange={(checked) =>
                          onUpdateLine(item.rowKey, "is_batch_managed", checked)
                        }
                      />

                      <ToggleRow
                        label="Serial managed"
                        description="Track serial numbers on this line."
                        checked={item.is_serial_managed}
                        onCheckedChange={(checked) =>
                          onUpdateLine(
                            item.rowKey,
                            "is_serial_managed",
                            checked,
                          )
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </MasterStepCard>
        </div>

        <div className="flex justify-end gap-2 border-t border-border/60 bg-muted/10 px-5 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void onSubmit()}
            disabled={isSaving || loadingOptions}
          >
            {saveLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
