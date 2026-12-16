import { PageLoader } from "@/components/ui/page-loader";
import { AlertCircle, Info, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo } from "react";
import {
  MasterField,
  MasterFieldSelect,
  MasterFormGrid,
  MasterStepCard,
  masterInputClass,
} from "@/features/admin/components/master-setup-ui";
import { AdminPanel, adminTextareaClass } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  formatUomDisplay,
  normalizeUomForForm,
} from "@/pages/workspace/workspace-shared";
import { getTodayDateString } from "./goods-receipt-types";
import {
  PACKAGING_OPTIONS,
  calculatePackagingBreakdown,
} from "./packaging-utils";

const dateInputClass = cn(
  masterInputClass,
  "w-[10rem] max-w-[10rem] min-w-[10rem] px-2",
);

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

export function GoodsReceiptFormView({
  mode,
  working,
  loadingOptions,
  form,
  plants,
  warehouses,
  suppliers,
  materials,
  activeWarehouseCode = "",
  getMatchedMaterial,
  onBack,
  onSubmit,
  onUpdateForm,
  onUpdateLine,
  onAddLine,
  onRemoveLine,
}) {
  const isEdit = mode === "edit";
  const title = isEdit ? "Edit Goods Receipt" : "Create Goods Receipt";
  const description = isEdit
    ? ""
    : "";
  const isSaving = working;
  const today = getTodayDateString();

  const isPoDateLaterThanGrDate = Boolean(
    form.document_date &&
    form.posting_date &&
    form.document_date > form.posting_date,
  );

  const dateError = useMemo(() => {
    if (isPoDateLaterThanGrDate) {
      return "Posting Date must always be on or after PO Date (PO Date cannot be later than Posting Date).";
    }
    if (form.posting_date && form.posting_date > today) {
      return "Posting Date cannot be later than today.";
    }
    if (form.document_date && form.document_date > today) {
      return "PO Date cannot be later than today.";
    }
    return "";
  }, [isPoDateLaterThanGrDate, form.document_date, form.posting_date, today]);
  const saveLabel = isSaving
    ? "Saving…"
    : isEdit
      ? "Save Change"
      : "Create GR";

  const plantOptions = useMemo(
    () =>
      (plants || []).map((plant) => ({
        value: plant.code,
        label: plant.name && plant.name !== plant.code ? plant.name : plant.code,
      })),
    [plants],
  );

  const availableWarehouses = useMemo(() => {
    if (!form.plant_code) return [];
    const normalizedPlant = String(form.plant_code).trim().toUpperCase();
    const matchedPlant = (plants || []).find(
      (p) => String(p.code || "").trim().toUpperCase() === normalizedPlant,
    );
    const plantId = matchedPlant?.id;

    return (warehouses || []).filter((warehouse) => {
      const wPlantCode = String(warehouse.plant_code || "").trim().toUpperCase();
      if (wPlantCode && wPlantCode === normalizedPlant) return true;
      if (plantId != null && warehouse.plant_id === plantId) return true;
      return false;
    });
  }, [warehouses, plants, form.plant_code]);

  const warehouseOptions = useMemo(
    () =>
      availableWarehouses.map((warehouse) => {
        const code = warehouse.warehouse_code || warehouse.code || "";
        const name = warehouse.warehouse_name || warehouse.name || "";
        return {
          value: code,
          label: name && name !== code ? name : code,
        };
      }),
    [availableWarehouses],
  );

  const supplierOptions = (suppliers || []).map((supplier) => {
    const code = supplier.supplier_code || "";
    const name = supplier.supplier_name || "";
    return {
      value: code,
      label: name && name !== code ? name : code,
    };
  });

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

  // Auto-select Plant from active warehouse context or when only 1 plant is available
  useEffect(() => {
    if (isEdit || form.plant_code) return;

    const normalizedActiveWh = String(activeWarehouseCode || "").trim().toUpperCase();
    if (normalizedActiveWh) {
      const activeWh = (warehouses || []).find(
        (w) =>
          String(w.warehouse_code || w.code || "").trim().toUpperCase() ===
          normalizedActiveWh,
      );
      if (activeWh) {
        const matchedPlant = (plants || []).find(
          (p) =>
            (activeWh.plant_code &&
              String(p.code || "").trim().toUpperCase() ===
                String(activeWh.plant_code).trim().toUpperCase()) ||
            (activeWh.plant_id != null && p.id === activeWh.plant_id),
        );
        const targetPlantCode = matchedPlant?.code || activeWh.plant_code || "";
        if (targetPlantCode) {
          onUpdateForm("plant_code", targetPlantCode);
          return;
        }
      }
    }

    if (plantOptions.length === 1 && plantOptions[0].value) {
      onUpdateForm("plant_code", plantOptions[0].value);
    }
  }, [isEdit, form.plant_code, activeWarehouseCode, warehouses, plants, plantOptions, onUpdateForm]);

  // Auto-select Warehouse from active warehouse context or when only 1 warehouse is available for selected plant
  useEffect(() => {
    if (isEdit || !form.plant_code) return;
    const normalizedCurrentWh = String(form.warehouse_code || "").trim().toUpperCase();
    const currentIsValid =
      normalizedCurrentWh &&
      warehouseOptions.some(
        (opt) => String(opt.value || "").trim().toUpperCase() === normalizedCurrentWh,
      );
    if (currentIsValid) return;

    const normalizedActiveWh = String(activeWarehouseCode || "").trim().toUpperCase();
    if (normalizedActiveWh) {
      const matchedActive = warehouseOptions.find(
        (opt) => String(opt.value || "").trim().toUpperCase() === normalizedActiveWh,
      );
      if (matchedActive) {
        onUpdateForm("warehouse_code", matchedActive.value);
        return;
      }
    }

    if (warehouseOptions.length === 1 && warehouseOptions[0].value) {
      onUpdateForm("warehouse_code", warehouseOptions[0].value);
    }
  }, [isEdit, form.plant_code, form.warehouse_code, activeWarehouseCode, warehouseOptions, onUpdateForm]);

  // Auto-select Supplier when only 1 supplier option is available
  useEffect(() => {
    if (isEdit || form.supplier_code) return;
    if (supplierOptions.length === 1 && supplierOptions[0].value) {
      onUpdateForm("supplier_code", supplierOptions[0].value);
    }
  }, [isEdit, form.supplier_code, supplierOptions, onUpdateForm]);

  // Auto-select Material when only 1 material option is available
  useEffect(() => {
    if (isEdit || materialOptions.length !== 1 || !materialOptions[0].value) return;
    (form.items || []).forEach((item) => {
      if (!item.material_code) {
        onUpdateLine(item.rowKey, "material_code", materialOptions[0].value);
      }
    });
  }, [isEdit, materialOptions, form.items, onUpdateLine]);

  function handleMaterialSelect(rowKey, materialCode) {
    onUpdateLine(rowKey, "material_code", materialCode);
  }

  if (loadingOptions) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <AdminPanel title={title} onBack={onBack}>
          <PageLoader />
        </AdminPanel>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <AdminPanel
        onBack={onBack}
        title={title}
        description={description}
        headerActions={
          isSaving ? (
            <span className="text-xs text-muted-foreground">Saving…</span>
          ) : null
        }
      >
        <div className="flex flex-col gap-6 p-4">
          <div className="space-y-6">
            <MasterStepCard step={1} title="GR Detail">
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_10rem_minmax(0,1.2fr)_10rem]">
                  <MasterField label="GR No.">
                    <Input
                      className={cn(
                        masterInputClass,
                        "bg-muted/50 cursor-not-allowed text-muted-foreground font-medium",
                      )}
                      value={form.document_no || (isEdit ? "" : "Auto-generated")}
                      placeholder="Auto-Generated"
                      disabled
                      readOnly
                    />
                  </MasterField>

                  <MasterField
                    label={
                      <span className="flex items-center gap-1">
                        Posting Date <span className="text-rose-500 font-bold">*</span>
                      </span>
                    }
                    className="w-fit"
                  >
                    <Input
                      type="date"
                      min={form.document_date || undefined}
                      max={today}
                      className={cn(
                        dateInputClass,
                        isPoDateLaterThanGrDate && "border-rose-500 text-rose-600 focus-visible:ring-rose-500 bg-rose-50/40",
                      )}
                      value={form.posting_date}
                      onChange={(event) =>
                        onUpdateForm("posting_date", event.target.value)
                      }
                    />
                  </MasterField>

                  <MasterField label="PO NO.">
                    <Input
                      className={masterInputClass}
                      value={form.po_no}
                      placeholder="Enter PO No."
                      onChange={(event) =>
                        onUpdateForm("po_no", event.target.value.toUpperCase())
                      }
                    />
                  </MasterField>

                  <MasterField
                    label={
                      <span className="flex items-center gap-1">
                        PO DATE <span className="text-rose-500 font-bold">*</span>
                      </span>
                    }
                    className="w-fit"
                  >
                    <Input
                      type="date"
                      max={form.posting_date || today}
                      className={cn(
                        dateInputClass,
                        isPoDateLaterThanGrDate && "border-rose-500 text-rose-600 focus-visible:ring-rose-500 bg-rose-50/40",
                      )}
                      value={form.document_date}
                      onChange={(event) =>
                        onUpdateForm("document_date", event.target.value)
                      }
                    />
                  </MasterField>
                </div>

                {dateError ? (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 animate-in fade-in slide-in-from-top-1 duration-150">
                    <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{dateError}</span>
                  </div>
                ) : null}

                <MasterFormGrid>
                  <MasterField label={<span className="flex items-center gap-1">Plant <span className="text-rose-500 font-bold">*</span></span>}>
                    <MasterFieldSelect
                      value={form.plant_code}
                      onValueChange={(value) => {
                        onUpdateForm("plant_code", value);
                        if (value !== form.plant_code) {
                          onUpdateForm("warehouse_code", "");
                        }
                      }}
                      options={plantOptions}
                      placeholder="Select Plant"
                    />
                  </MasterField>

                  <MasterField label={<span className="flex items-center gap-1">Warehouse <span className="text-rose-500 font-bold">*</span></span>}>
                    <MasterFieldSelect
                      value={form.warehouse_code}
                      onValueChange={(value) =>
                        onUpdateForm("warehouse_code", value)
                      }
                      options={warehouseOptions}
                      placeholder={
                        warehouseOptions.length === 0 && form.plant_code
                          ? "No warehouse for this plant"
                          : "Select warehouse"
                      }
                      disabled={!form.plant_code || warehouseOptions.length === 0}
                    />
                  </MasterField>

                  <MasterField label={<span className="flex items-center gap-1">Supplier <span className="text-rose-500 font-bold">*</span></span>}>
                    <MasterFieldSelect
                      value={form.supplier_code}
                      onValueChange={(value) =>
                        onUpdateForm("supplier_code", value)
                      }
                      options={supplierOptions}
                      placeholder="Select Supplier"
                    />
                  </MasterField>

                  <MasterField
                    label={
                      <span className="flex items-center gap-1.5">
                        <span>Reference No.</span>
                        <span
                          className="group relative inline-flex items-center justify-center cursor-pointer"
                          tabIndex={0}
                          aria-label="Reference Number Info"
                        >
                          <span className="inline-flex size-3.5 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-blue-100 hover:text-blue-600 transition-colors border border-slate-200">
                            <Info className="size-2.5" />
                          </span>
                          <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden w-max max-w-xs rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg group-hover:block group-focus:block z-50">
                            Delivery Challan No., Invoice No.
                            <span className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
                          </span>
                        </span>
                      </span>
                    }
                  >
                    <Input
                      className={masterInputClass}
                      value={form.reference_no}
                      placeholder="Delivery / Challan / Invoice No."
                      onChange={(event) =>
                        onUpdateForm("reference_no", event.target.value)
                      }
                    />
                  </MasterField>

                  <MasterField label="Remark" className="md:col-span-2">
                    <div className="space-y-1">
                      <textarea
                        maxLength={500}
                        className={cn(adminTextareaClass, "min-h-[88px]")}
                        placeholder="Optional GR Remarks (Max 500 Characters)"
                        value={form.remarks}
                        onChange={(event) =>
                          onUpdateForm("remarks", event.target.value.slice(0, 500))
                        }
                      />
                      <div className="flex justify-end text-[11px] text-muted-foreground">
                        {(form.remarks || "").length} / 500 characters
                      </div>
                    </div>
                  </MasterField>
                </MasterFormGrid>
              </div>
            </MasterStepCard>

            <MasterStepCard step={2} title="Line Item">
              <div className="space-y-4">
                {form.items.map((item, index) => {
                  const matchedMaterial =
                    getMatchedMaterial?.(item.material_code) ??
                    materials.find(
                      (material) => material.material_code === item.material_code,
                    );
                  const materialMasterUom = String(
                    matchedMaterial?.base_uom || matchedMaterial?.uom || "",
                  ).trim();
                  const hasMaterialUom = Boolean(materialMasterUom);
                  const lockedUomValue = hasMaterialUom
                    ? normalizeUomForForm(materialMasterUom)
                    : "";
                  const lockedUomDisplay = lockedUomValue
                    ? UOM_OPTIONS.find((opt) => opt.value === lockedUomValue)?.label ||
                      lockedUomValue
                    : "";
                  const isBatchManaged = Boolean(
                    item.is_batch_managed ||
                    matchedMaterial?.is_batch_managed ||
                    matchedMaterial?.tracking_type === "BATCH" ||
                    matchedMaterial?.tracking_type === "BATCH_MANAGED"
                  );
                  const isSerialManaged = Boolean(
                    item.is_serial_managed ||
                    matchedMaterial?.is_serial_managed ||
                    matchedMaterial?.tracking_type === "SERIAL" ||
                    matchedMaterial?.tracking_type === "SERIAL_MANAGED"
                  );

                  return (
                    <div
                      key={item.rowKey}
                      className="rounded-2xl border border-border/70 bg-card p-5 shadow-2xs space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-foreground text-sm">
                            Line {index + 1}
                          </span>
                          {isSerialManaged ? (
                            <span className="inline-flex items-center rounded-md bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                              Serial Managed
                            </span>
                          ) : isBatchManaged ? (
                            <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                              Batch Managed
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-md bg-slate-500/10 px-2 py-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                              Standard
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                            onClick={() => onRemoveLine(item.rowKey)}
                            disabled={form.items.length === 1}
                            title="Remove Line"
                            aria-label="Remove Line"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div
                          className={cn(
                            "grid gap-4",
                            isBatchManaged || isSerialManaged
                              ? "md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,0.65fr)_minmax(0,0.65fr)_10rem]"
                              : "md:grid-cols-[minmax(0,1.15fr)_minmax(0,1.45fr)_minmax(0,0.7fr)_minmax(0,0.7fr)]",
                          )}
                        >
                          <MasterField
                            label={
                              <span className="flex items-center gap-1">
                                Material Code{" "}
                                <span className="text-rose-500 font-bold">*</span>
                              </span>
                            }
                          >
                            <MasterFieldSelect
                              value={item.material_code}
                              onValueChange={(material_code) =>
                                handleMaterialSelect(item.rowKey, material_code)
                              }
                              options={materialOptions}
                              placeholder="Select Material Code"
                              showValueOnly
                              disabled={materialOptions.length === 0}
                            />
                          </MasterField>

                          <MasterField
                            label={
                              <div className="flex w-full items-center justify-between">
                                <span>Material Description</span>
                                {/* {matchedMaterial ? (
                                  <span className="text-[11px] font-normal text-muted-foreground">
                                    
                                  </span>
                                ) : null} */}
                              </div>
                            }
                          >
                            {matchedMaterial ? (
                              <Input
                                className={cn(
                                  masterInputClass,
                                  "cursor-not-allowed bg-muted/50 font-medium text-muted-foreground",
                                )}
                                value={item.material_name}
                                disabled
                                readOnly
                              />
                            ) : (
                              <MasterFieldSelect
                                value={item.material_code}
                                onValueChange={(material_code) =>
                                  handleMaterialSelect(item.rowKey, material_code)
                                }
                                options={materialNameOptions}
                                placeholder="Select Material Description"
                                showLabelOnly
                                disabled={materialNameOptions.length === 0}
                              />
                            )}
                          </MasterField>

                          <MasterField
                            label={
                              <span className="flex items-center gap-1">
                                Quantity{" "}
                                <span className="text-rose-500 font-bold">*</span>
                              </span>
                            }
                          >
                            <Input
                              type="number"
                              min={0}
                              step="1"
                              className={masterInputClass}
                              value={item.quantity}
                              placeholder="Enter Quantity"
                              onChange={(event) =>
                                onUpdateLine(
                                  item.rowKey,
                                  "quantity",
                                  event.target.value,
                                )
                              }
                            />
                          </MasterField>

                          <MasterField label="Unit of Measure">
                            {hasMaterialUom ? (
                              <Input
                                className={cn(
                                  masterInputClass,
                                  "cursor-not-allowed bg-muted/50 font-medium text-muted-foreground",
                                )}
                                value={lockedUomDisplay}
                                disabled
                                readOnly
                              />
                            ) : (
                              <MasterFieldSelect
                                value={
                                  item.uom || item.base_uom
                                    ? normalizeUomForForm(item.uom || item.base_uom)
                                    : ""
                                }
                                onValueChange={(uom) =>
                                  onUpdateLine(item.rowKey, "uom", uom)
                                }
                                options={UOM_OPTIONS}
                                placeholder="Select UOM"
                              />
                            )}
                          </MasterField>

                          {isBatchManaged || isSerialManaged ? (
                            <MasterField
                              label="Manufacture Date"
                              className="w-fit"
                            >
                              <Input
                                type="date"
                                max={today}
                                className={dateInputClass}
                                value={item.manufacturing_date || ""}
                                onChange={(event) =>
                                  onUpdateLine(
                                    item.rowKey,
                                    "manufacturing_date",
                                    event.target.value,
                                  )
                                }
                              />
                            </MasterField>
                          ) : null}
                        </div>

                        {isBatchManaged ? (
                          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                            <MasterField
                              label="Batch Code"
                              required
                            >
                              <Input
                                className={masterInputClass}
                                value={item.batch_code}
                                placeholder="Enter Batch Code"
                                required
                                aria-required="true"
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
                        ) : null}

                        {/* Packaging & Label Print Breakdown */}
                        {(() => {
                          const breakdown = calculatePackagingBreakdown(
                            item.quantity,
                            item.unit_per_pack,
                          );
                          return (
                            <div className="rounded-lg border border-border/70 bg-muted/20 p-3.5 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                  Packaging & Label Copies
                                </span>
                                {item.quantity && item.unit_per_pack ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                                    <span>Labels to Print:</span>
                                    <strong>{breakdown.totalCopies} copies</strong>
                                    {breakdown.partialQty > 0 ? (
                                      <span className="text-[11px] text-muted-foreground">
                                        ({breakdown.fullPacks} full + 1 partial of {breakdown.partialQty})
                                      </span>
                                    ) : null}
                                  </span>
                                ) : null}
                              </div>

                              <div className="grid gap-3 sm:grid-cols-2">
                                <MasterField label="Packaging Type">
                                  <MasterFieldSelect
                                    value={item.pack_type || ""}
                                    onValueChange={(val) =>
                                      onUpdateLine(item.rowKey, "pack_type", val)
                                    }
                                    options={PACKAGING_OPTIONS}
                                    placeholder="Select Packaging"
                                  />
                                </MasterField>

                                <MasterField
                                  label={
                                    <span className="flex items-center gap-1">
                                      Units per Pack
                                    </span>
                                  }
                                >
                                  <Input
                                    type="number"
                                    min={1}
                                    step="1"
                                    className={masterInputClass}
                                    value={item.unit_per_pack || ""}
                                    placeholder="e.g. 100"
                                    onChange={(event) =>
                                      onUpdateLine(
                                        item.rowKey,
                                        "unit_per_pack",
                                        event.target.value,
                                      )
                                    }
                                  />
                                </MasterField>
                              </div>
                            </div>
                          );
                        })()}

                        <MasterField label="Detailed Description">
                          <div className="space-y-1">
                            <textarea
                              maxLength={500}
                              className={cn(adminTextareaClass, "min-h-[72px]")}
                              placeholder="Enter Detailed Description..."
                              value={item.item_text}
                              onChange={(event) =>
                                onUpdateLine(
                                  item.rowKey,
                                  "item_text",
                                  event.target.value.slice(0, 500),
                                )
                              }
                            />
                            <div className="flex justify-end text-[11px] text-muted-foreground">
                              {(item.item_text || "").length} / 500 characters
                            </div>
                          </div>
                        </MasterField>
                      </div>
                    </div>
                  );
                })}

                <div className="pt-2 flex justify-start">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5 border-dashed hover:border-primary/50 text-foreground font-medium"
                    onClick={onAddLine}
                  >
                    <Plus className="size-4 text-primary" aria-hidden />
                    Add Line Item
                  </Button>
                </div>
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
      </AdminPanel>
    </div>
  );
}
