import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Download,
  PackageMinus,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  AdminPillBadge,
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  normalizeStatus,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";
import {
  applyMasterMaterialSelection,
  formatMasterLineUom,
  formatWarehouseProcessType,
  MasterMaterialSelect,
  MasterProcessTypeSelect,
} from "@/features/warehouse/master-form-fields";

import {
  createEmptyWarehouseReservationForm,
  createWarehouseReservationLine,
} from "./reservation-types";

const compactCellClass = "py-2.5";

function returnableQuantity(item) {
  return Math.max(
    0,
    Number(item.issued_quantity) - Number(item.returned_quantity),
  );
}

function matchesReservationSearch(reservation, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  const itemCodes = Array.isArray(reservation?.items)
    ? reservation.items.map((item) => item.material_code ?? "")
    : [];
  return [
    reservation.reservation_number,
    reservation.external_reference_no ?? "",
    reservation.process_type,
    reservation.plant_code ?? "",
    reservation.warehouse_code ?? "",
    reservation.status,
    reservation.remarks ?? "",
    ...itemCodes,
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

function ListToolbar({
  search,
  onSearchChange,
  filteredCount,
  totalCount,
  canCreate,
  onExport,
  onCreate,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
      <div className="relative min-w-[14rem] flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
          aria-hidden
        />
        <Input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search reservation no., reference, plant, or material"
          className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
        />
      </div>
      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        {filteredCount === totalCount
          ? `${totalCount} records`
          : `${filteredCount} / ${totalCount}`}
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9"
          onClick={onExport}
        >
          <Download className="size-4" aria-hidden />
          Export
        </Button>
        {canCreate ? (
          <Button type="button" size="sm" className="h-9" onClick={onCreate}>
            <Plus className="size-4" aria-hidden />
            Create
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function downloadCsv(filename, headers, rows) {
  const escape = (value) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = [headers, ...rows]
    .map((row) => row.map(escape).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function plantCodeOf(plant) {
  return String(plant?.code || "").trim();
}

function warehouseCodeOf(warehouse) {
  return String(warehouse?.warehouse_code || warehouse?.code || "").trim();
}

export function WarehouseReservationSection({
  reservations,
  formOptions,
  form,
  selectedReservation,
  detailLoading,
  working,
  canCreate = false,
  canIssue = false,
  canReturn = false,
  linkedReturnDocuments = [],
  embedded = true,
  assignedPlants,
  assignedWarehouses,
  inventoryByMaterialCode,
  setForm,
  onOpenReservation,
  onCloseReservation,
  onStartCreate,
  onSaveCreate,
  onIssueFromReservation,
  onCreateReturnFromReservation,
  onConfirmReturnFromReservation,
  onViewChange,
  navResetKey,
}) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");
  const [returnBinCode, setReturnBinCode] = useState("WMSD-RET-01");
  const [stockConfirmOpen, setStockConfirmOpen] = useState(false);

  useEffect(() => {
    setView("list");
    onCloseReservation?.();
  }, [navResetKey]);

  const safeReservations = useMemo(
    () => (Array.isArray(reservations) ? reservations : (reservations?.items ?? [])),
    [reservations],
  );

  const filteredReservations = useMemo(
    () => {
      return [...safeReservations]
        .filter((reservation) => matchesReservationSearch(reservation, search))
        .sort(
          (left, right) =>
            (right?.reservation_date ?? "").localeCompare(left?.reservation_date ?? "") ||
            (left?.reservation_number ?? "").localeCompare(right?.reservation_number ?? ""),
        );
    },
    [safeReservations, search],
  );

  const scopedPlants = useMemo(() => {
    if (Array.isArray(assignedPlants) && assignedPlants.length) {
      return assignedPlants;
    }
    return formOptions?.plants ?? [];
  }, [assignedPlants, formOptions?.plants]);

  const scopedWarehouses = useMemo(() => {
    if (Array.isArray(assignedWarehouses) && assignedWarehouses.length) {
      return assignedWarehouses;
    }
    return formOptions?.warehouses ?? [];
  }, [assignedWarehouses, formOptions?.warehouses]);

  const warehousesForPlant = useMemo(() => {
    if (!form?.plant_code) return [];
    const plantCode = String(form.plant_code).trim().toUpperCase();
    return scopedWarehouses.filter((warehouse) => {
      const warehousePlant = String(warehouse.plant_code || "").trim().toUpperCase();
      return warehousePlant === plantCode;
    });
  }, [form?.plant_code, scopedWarehouses]);

  useEffect(() => {
    if (view !== "create") return;
    if (scopedPlants.length !== 1) return;
    const plantCode = plantCodeOf(scopedPlants[0]);
    if (!plantCode) return;
    setForm((current) => {
      if (String(current?.plant_code || "").trim() === plantCode) return current;
      return {
        ...current,
        plant_code: plantCode,
        warehouse_code: "",
        lines: [createWarehouseReservationLine()],
      };
    });
  }, [view, scopedPlants, setForm]);

  useEffect(() => {
    if (view !== "create") return;
    if (!form?.plant_code) return;
    if (warehousesForPlant.length !== 1) return;
    const warehouseCode = warehouseCodeOf(warehousesForPlant[0]);
    if (!warehouseCode) return;
    setForm((current) => {
      if (String(current?.warehouse_code || "").trim() === warehouseCode) {
        return current;
      }
      return { ...current, warehouse_code: warehouseCode };
    });
  }, [view, form?.plant_code, warehousesForPlant, setForm]);

  const headerReady = Boolean(
    form?.reservation_date?.trim() &&
      form?.plant_code?.trim() &&
      form?.warehouse_code?.trim(),
  );

  const materials = useMemo(
    () => formOptions?.materials ?? [],
    [formOptions?.materials],
  );

  useEffect(() => {
    if (!materials.length || !form?.lines) {
      return;
    }

    setForm((current) => {
      if (!current?.lines) return current;
      let changed = false;
      const nextLines = current.lines.map((line) => {
        if (!line.material_code.trim()) {
          return line;
        }
        const selection = applyMasterMaterialSelection(
          line.material_code,
          materials,
        );
        if (!selection.material_code) {
          return line;
        }
        if (
          line.material_name === selection.material_name &&
          line.uom === selection.uom
        ) {
          return line;
        }
        changed = true;
        return { ...line, ...selection };
      });

      return changed ? { ...current, lines: nextLines } : current;
    });
  }, [materials]);

  useEffect(() => {
    onViewChange?.(
      view,
      view === "detail"
        ? (selectedReservation?.reservation_number ?? null)
        : view === "create"
          ? "Create Reservation"
          : null,
    );
  }, [onViewChange, selectedReservation?.reservation_number, view]);

  function backToList() {
    setView("list");
    onCloseReservation();
  }

  function startCreate() {
    onStartCreate();
    setView("create");
  }

  async function openReservation(reservation) {
    await onOpenReservation(reservation);
    setView("detail");
  }

  function exportReservations() {
    downloadCsv(
      "warehouse-reservations.csv",
      [
        "Reservation",
        "Date",
        "Plant",
        "Warehouse",
        "Reference",
        "Status",
        "Lines",
        "Open Line",
      ],
      filteredReservations.map((reservation) => [
        reservation.reservation_number,
        reservation.reservation_date,
        reservation.plant_code ?? "",
        reservation.warehouse_code ?? "",
        reservation.external_reference_no ?? "",
        reservation.status,
        reservation.item_count,
        reservation.open_item_count,
      ]),
    );
  }

  function updateLine(index, patch) {
    setForm((current) => ({
      ...current,
      lines: (current?.lines || []).map((line, lineIndex) =>
        lineIndex === index ? { ...line, ...patch } : line,
      ),
    }));
  }

  const stockShortfallLines = useMemo(() => {
    const lines = Array.isArray(form?.lines) ? form.lines : [];
    return lines
      .map((line) => {
        const code = String(line.material_code || "").trim().toUpperCase();
        if (!code || !inventoryByMaterialCode) return null;
        const availableStock = inventoryByMaterialCode.get(code) ?? 0;
        const requestedQty = Number(line.quantity) || 0;
        if (requestedQty <= 0) return null;
        if (availableStock >= requestedQty) return null;
        return {
          code,
          availableStock,
          requestedQty,
          uom: line.uom || "EA",
        };
      })
      .filter(Boolean);
  }, [form?.lines, inventoryByMaterialCode]);

  function requestCreateReservation() {
    if (stockShortfallLines.length > 0) {
      setStockConfirmOpen(true);
      return;
    }
    void onSaveCreate();
  }

  async function confirmCreateDespiteShortfall() {
    setStockConfirmOpen(false);
    await onSaveCreate();
  }

  if (view === "create") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-fit px-2 text-muted-foreground"
            onClick={backToList}
          >
            <svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </Button>
        </div>
        <AdminPanel
          title="Create Reservation"
          description=""
          className="overflow-visible"
          contentClassName="overflow-visible"
        >
          <div className="space-y-4 p-4 overflow-visible">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Reservation No.
                </span>
                <Input
                  value={form.reservation_number}
                  onChange={(e) =>
                    setForm((c) => ({
                      ...c,
                      reservation_number: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Auto-generated if blank"
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Reservation Date <span className="text-destructive">*</span>
                </span>
                <Input
                  type="date"
                  value={form.reservation_date}
                  onChange={(e) =>
                    setForm((c) => ({ ...c, reservation_date: e.target.value }))
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Plant <span className="text-destructive">*</span>
                </span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  value={form.plant_code}
                  disabled={scopedPlants.length === 1}
                  onChange={(e) =>
                    setForm((c) => ({
                      ...c,
                      plant_code: e.target.value,
                      warehouse_code: "",
                      lines: [createWarehouseReservationLine()],
                    }))
                  }
                >
                  {scopedPlants.length !== 1 ? (
                    <option value="">Select plant</option>
                  ) : null}
                  {scopedPlants.map((plant) => (
                    <option key={plant.id} value={plant.code}>
                      {plant.code} — {plant.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Warehouse <span className="text-destructive">*</span>
                </span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  value={form.warehouse_code}
                  disabled={!form.plant_code || warehousesForPlant.length === 1}
                  onChange={(e) =>
                    setForm((c) => ({
                      ...c,
                      warehouse_code: e.target.value,
                      lines: [createWarehouseReservationLine()],
                    }))
                  }
                >
                  <option value="">
                    {!form.plant_code ? "Select plant first" : "Select warehouse"}
                  </option>
                  {warehousesForPlant.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.warehouse_code}>
                      {warehouse.warehouse_code}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm md:col-span-2">
                <span className="text-xs font-medium text-muted-foreground">
                  External Reference
                </span>
                <Input
                  value={form.external_reference_no}
                  onChange={(e) =>
                    setForm((c) => ({
                      ...c,
                      external_reference_no: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Optional ERP / reservation reference"
                />
              </label>
              <label className="space-y-1.5 text-sm md:col-span-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Remark
                </span>
                <Input
                  value={form.remarks}
                  onChange={(e) =>
                    setForm((c) => ({ ...c, remarks: e.target.value }))
                  }
                />
              </label>
            </div>

            <div className="space-y-3 overflow-visible">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Reservation Line</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!headerReady}
                  onClick={() =>
                    setForm((c) => ({
                      ...c,
                      lines: [...c.lines, createWarehouseReservationLine()],
                    }))
                  }
                >
                  Add Line
                </Button>
              </div>
              {!headerReady ? (
                <p className="text-xs text-muted-foreground">
                  Fill reservation date, plant, and warehouse before selecting material.
                </p>
              ) : null}
              {(form?.lines || []).map((line, index) => {
                const code = line.material_code?.trim()?.toUpperCase();
                const availableStock = code && inventoryByMaterialCode ? (inventoryByMaterialCode.get(code) ?? 0) : null;
                const requestedQty = Number(line.quantity) || 0;
                const isOutOfStock = code && availableStock !== null && availableStock <= 0;
                const isInsufficient = code && availableStock !== null && availableStock > 0 && requestedQty > availableStock;
                const isSufficient = code && availableStock !== null && availableStock >= requestedQty && availableStock > 0;

                return (
                  <div
                    key={index}
                    className="relative z-10 space-y-2 rounded-lg border border-border/60 p-3 overflow-visible"
                  >
                    <div className="grid gap-3 overflow-visible md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_8rem_6rem]">
                      <label className="space-y-1.5 text-sm">
                        <span className="text-xs font-medium text-muted-foreground">
                          Material <span className="text-destructive">*</span>
                        </span>
                        <MasterMaterialSelect
                          value={line.material_code}
                          materials={headerReady ? materials : []}
                          disabled={!headerReady}
                          placeholder={
                            headerReady
                              ? "Select material"
                              : "Fill plant and warehouse first"
                          }
                          onChange={(materialCode) => {
                            const selection = applyMasterMaterialSelection(
                              materialCode,
                              materials,
                            );
                            updateLine(index, selection);
                          }}
                        />
                      </label>
                      <label className="space-y-1.5 text-sm">
                        <span className="text-xs font-medium text-muted-foreground">
                          Description
                        </span>
                        <Input
                          value={line.material_name}
                          readOnly
                          placeholder="From material master"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm">
                        <span className="text-xs font-medium text-muted-foreground">
                          Qty <span className="text-destructive">*</span>
                        </span>
                        <Input
                          value={line.quantity}
                          disabled={!headerReady || !line.material_code}
                          onChange={(e) =>
                            updateLine(index, { quantity: e.target.value })
                          }
                          placeholder="Qty"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm">
                        <span className="text-xs font-medium text-muted-foreground">
                          UOM
                        </span>
                        <Input
                          value={formatMasterLineUom(line.uom, line.material_code)}
                          readOnly
                          placeholder="Select material"
                          className="bg-muted/20"
                        />
                      </label>
                    </div>

                    {code ? (
                      <div className="flex items-center gap-2 pt-0.5">
                        {isOutOfStock ? (
                          <div className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                            <span>⚠️ Stock for {code} is not available (Current Stock: 0 {line.uom || "EA"})</span>
                          </div>
                        ) : isInsufficient ? (
                          <div className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                            <span>⚠️ Insufficient stock for {code}: only {availableStock} {line.uom || "EA"} available in bins ({requestedQty} requested)</span>
                          </div>
                        ) : isSufficient ? (
                          <div className="flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <span>✓ Available in bins: {availableStock} {line.uom || "EA"}</span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={backToList}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={requestCreateReservation}
                disabled={
                  working === "create-warehouse-reservation" ||
                  !canCreate ||
                  !headerReady
                }
              >
                {working === "create-warehouse-reservation"
                  ? "Creating..."
                  : "Create Reservation"}
              </Button>
            </div>
          </div>
        </AdminPanel>

        <Dialog
          open={stockConfirmOpen}
          onOpenChange={(open) => {
            if (!open) setStockConfirmOpen(false);
          }}
        >
          <DialogContent
            className="rounded-xl border border-border/80 bg-card p-0 sm:max-w-md shadow-xl"
            showCloseButton={false}
          >
            <DialogHeader className="border-b border-border/60 px-6 pt-6 pb-4">
              <DialogTitle>Create reservation?</DialogTitle>
              <DialogDescription asChild>
                <div className="space-y-2 pt-2 text-sm leading-relaxed text-muted-foreground">
                  {stockShortfallLines.map((row) => (
                    <p key={row.code}>
                      <span className="font-mono font-semibold text-foreground">
                        {row.code}
                      </span>
                      : only {row.availableStock} {row.uom} available in bins (
                      {row.requestedQty} requested)
                    </p>
                  ))}
                  <p className="font-medium text-foreground pt-1">
                    Do you want to create reservation?
                  </p>
                </div>
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStockConfirmOpen(false)}
                disabled={working === "create-warehouse-reservation"}
              >
                No
              </Button>
              <Button
                type="button"
                className="bg-blue-600 text-white hover:bg-blue-700"
                onClick={() => void confirmCreateDespiteShortfall()}
                disabled={working === "create-warehouse-reservation"}
              >
                {working === "create-warehouse-reservation" ? "Creating..." : "Yes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (view === "detail" && selectedReservation) {
    const returnableItemCount = selectedReservation.items.filter(
      (item) => returnableQuantity(item) > 0,
    ).length;
    const openLinkedReturns = linkedReturnDocuments.filter((document) =>
      ["OPEN", "IN_PROGRESS"].includes(document.status.toUpperCase()),
    );

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit px-2 text-muted-foreground"
          onClick={backToList}
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </Button>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <AdminPanel
            title="Reservation summary"
            description="Reserved demand header and progress."
          >
            {detailLoading ? (
              <p className="p-4 text-sm text-muted-foreground">
                Loading reservation...
              </p>
            ) : (
              <>
                <dl className="divide-y divide-border/50">
                  {[
                    [
                      "Reservation number",
                      selectedReservation.reservation_number,
                    ],
                    [
                      "Reservation date",
                      formatDate(selectedReservation.reservation_date),
                    ],
                    ["Plant", selectedReservation.plant_code ?? "—"],
                    ["Warehouse", selectedReservation.warehouse_code ?? "—"],
                    [
                      "Reference",
                      selectedReservation.external_reference_no ?? "—",
                    ],
                    [
                      "Process",
                      formatWarehouseProcessType(
                        selectedReservation.process_type,
                      ),
                    ],
                    ["Status", normalizeStatus(selectedReservation.status)],
                    ["Open Line", String(selectedReservation.open_item_count)],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-4 px-4 py-3"
                    >
                      <dt className="text-xs font-medium text-muted-foreground">
                        {label}
                      </dt>
                      <dd className="text-right text-sm font-medium">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="border-t border-border/50 px-4 py-3">
                  <StatusBadge status={selectedReservation.status} />
                </div>
                {canIssue &&
                  selectedReservation.process_type === "ISSUE" &&
                  selectedReservation.open_item_count > 0 ? (
                  <div className="border-t border-border/50 px-4 py-3">
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => void onIssueFromReservation?.()}
                      disabled={working === "create-issue-from-reservation"}
                    >
                      <PackageMinus className="size-4" aria-hidden />
                      {working === "create-issue-from-reservation"
                        ? "Creating issue..."
                        : "Create issue document"}
                    </Button>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Creates an ISSUE_RESERVATION document from open
                      reservation lines for pick execution.
                    </p>
                  </div>
                ) : null}
                {canReturn &&
                  selectedReservation.process_type === "RETURN" &&
                  returnableItemCount > 0 &&
                  openLinkedReturns.length === 0 ? (
                  <div className="space-y-3 border-t border-border/50 px-4 py-3">
                    <label className="space-y-1.5 text-sm">
                      <span className="text-xs font-medium text-muted-foreground">
                        Return destination bin
                      </span>
                      <Input
                        value={returnBinCode}
                        onChange={(event) =>
                          setReturnBinCode(event.target.value.toUpperCase())
                        }
                        placeholder="WMSD-RET-01"
                      />
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() =>
                        void onCreateReturnFromReservation?.(
                          returnBinCode.trim(),
                        )
                      }
                      disabled={
                        working === "create-return-from-reservation" ||
                        !returnBinCode.trim()
                      }
                    >
                      <RotateCcw className="size-4" aria-hidden />
                      {working === "create-return-from-reservation"
                        ? "Creating return..."
                        : "Create return document"}
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Creates a RETURN_RESERVATION document for issued
                      quantities not yet returned.
                    </p>
                  </div>
                ) : null}
                {linkedReturnDocuments.length ? (
                  <div className="space-y-2 border-t border-border/50 px-4 py-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Linked return documents
                    </p>
                    {linkedReturnDocuments.map((document) => (
                      <div
                        key={document.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2"
                      >
                        <div>
                          <div className="font-mono text-sm font-semibold">
                            {document.document_no}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {normalizeStatus(document.status)}
                          </div>
                        </div>
                        {canReturn &&
                          ["OPEN", "IN_PROGRESS"].includes(
                            document.status.toUpperCase(),
                          ) ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              void onConfirmReturnFromReservation?.(document.id)
                            }
                            disabled={
                              working ===
                              `confirm-reservation-return-${document.id}`
                            }
                          >
                            {working ===
                              `confirm-reservation-return-${document.id}`
                              ? "Confirming..."
                              : "Confirm"}
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            )}
          </AdminPanel>

          <AdminDataTable
            title="Reservation lines"
            description="Materials reserved on this document."
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Reserved
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Gross Issued
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Returned
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Net Issued
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Open
                  </AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {selectedReservation.items.length ? (
                  selectedReservation.items.map((item) => {
                    const netIssued =
                      item.net_issued_quantity != null
                        ? item.net_issued_quantity
                        : Math.max(
                            0,
                            Number(item.issued_quantity || 0) -
                              Number(item.returned_quantity || 0),
                          );
                    return (
                      <AdminTableBodyRow key={item.id} interactive={false}>
                        <AdminTableCell className={compactCellClass}>
                          {item.line_no}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <div className="font-mono text-sm font-semibold">
                            {item.material_code}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {item.material_name}
                          </div>
                        </AdminTableCell>
                        <AdminTableCell
                          className={cn(
                            compactCellClass,
                            "text-right tabular-nums",
                          )}
                        >
                          {item.quantity}
                        </AdminTableCell>
                        <AdminTableCell
                          className={cn(
                            compactCellClass,
                            "text-right tabular-nums text-muted-foreground",
                          )}
                        >
                          {item.issued_quantity}
                        </AdminTableCell>
                        <AdminTableCell
                          className={cn(
                            compactCellClass,
                            "text-right tabular-nums text-muted-foreground",
                          )}
                        >
                          {item.returned_quantity}
                        </AdminTableCell>
                        <AdminTableCell
                          className={cn(
                            compactCellClass,
                            "text-right tabular-nums font-semibold text-blue-600 dark:text-blue-400",
                          )}
                        >
                          {netIssued}
                        </AdminTableCell>
                        <AdminTableCell
                          className={cn(
                            compactCellClass,
                            "text-right tabular-nums font-semibold",
                          )}
                        >
                          {item.open_quantity}
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={7}>
                    No lines on this reservation.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>
      </div>
    );
  }

  const listPanel = (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <ListToolbar
        search={search}
        onSearchChange={setSearch}
        filteredCount={filteredReservations.length}
        totalCount={safeReservations.length}
        canCreate={canCreate}
        onExport={exportReservations}
        onCreate={startCreate}
      />

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>Reservation</AdminTableHeadCell>
            <AdminTableHeadCell>Date</AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Process</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="text-right">
              Open Line
            </AdminTableHeadCell>
            <AdminTableHeadCell className="w-10">
              <span className="sr-only">Open</span>
            </AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {filteredReservations.length ? (
            filteredReservations.map((reservation) => (
              <AdminTableBodyRow
                key={reservation.id}
                onClick={() => void openReservation(reservation)}
              >
                <AdminTableCell
                  className={cn(
                    compactCellClass,
                    "font-mono text-sm font-semibold",
                  )}
                >
                  {reservation.reservation_number}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass, "text-muted-foreground")}
                >
                  {formatDate(reservation.reservation_date)}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {reservation.plant_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {reservation.warehouse_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge
                    tone={
                      reservation.process_type === "RETURN" ? "warning" : "info"
                    }
                  >
                    {formatWarehouseProcessType(reservation.process_type)}
                  </AdminPillBadge>
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge tone="info">
                    {normalizeStatus(reservation.status)}
                  </AdminPillBadge>
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass, "text-right tabular-nums")}
                >
                  {reservation.open_item_count}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,
                    "w-10 text-muted-foreground/50",
                  )}
                >
                  <ChevronRight className="ml-auto size-4" aria-hidden />
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={8}>
              {safeReservations.length
                ? "No matching reservations."
                : "No warehouse reservations yet."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {embedded ? (
        listPanel
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>
      )}
    </div>
  );
}

export { createEmptyWarehouseReservationForm };
