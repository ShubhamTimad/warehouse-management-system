import { useEffect, useMemo, useState } from"react";
import {
  ChevronRight,
  ClipboardList,
  Download,
  PackageMinus,
  Plus,
  RotateCcw,
  Search,
} from"lucide-react";
import { PageLoader } from"@/components/ui/page-loader";
import { useDetailUrlParam } from "@/hooks/use-detail-url-param";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
} from "@/components/layout/list-page-ui";
import {
  AdminPillBadge,
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailPageHeader,
} from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from"@/components/ui/dialog";
import { Input } from"@/components/ui/input";
import { SearchableSelect } from"@/components/ui/searchable-select";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { downloadXlsx } from "@/utils/excel-export";
import { cn, displayLineNo } from"@/lib/utils";
import {
  formatDate,
  formatDateTime,
  normalizeStatus,
  StatusBadge,
} from"@/pages/workspace/workspace-shared";
import {
  applyMasterMaterialSelection,
  formatMasterLineUom,
  formatWarehouseProcessType,
  MasterMaterialSelect,
  MasterProcessTypeSelect,
} from"@/features/warehouse/master-form-fields";

import {
  createEmptyWarehouseReservationForm,
  createWarehouseReservationLine,
} from"./reservation-types";

const compactCellClass ="py-2.5";

function DetailRow({ label, value, labelWidth ="w-36 sm:w-44" }) {
  return (
    <div className="flex items-start text-xs sm:text-sm">
      <span className={cn("shrink-0 font-semibold text-foreground", labelWidth)}>
        {label}
      </span>
      <span className="mr-3 shrink-0 text-muted-foreground">:</span>
      <span className="min-w-0 flex-1 font-medium text-foreground break-words">
        {value ||"—"}
      </span>
    </div>
  );
}

function returnableQuantity(item) {
  return Math.max(
    0,
    Number(item.issued_quantity) - Number(item.returned_quantity),
  );
}

import { fuzzyMatchFields } from "@/lib/fuzzy-search";

function matchesReservationSearch(reservation, query) {
  const itemCodes = Array.isArray(reservation?.items)
    ? reservation.items.map((item) => item.material_code ?? "")
    : [];
  return fuzzyMatchFields(
    [
      reservation.reservation_number,
      reservation.external_reference_no,
      reservation.process_type,
      reservation.plant_code,
      reservation.warehouse_code,
      reservation.status,
      reservation.remarks,
      ...itemCodes,
    ],
    query,
  );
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
          placeholder="Search by Reservation No., Plant, Warehouse, Process ..."
          className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
        />
      </div>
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
  return downloadXlsx(filename, headers, rows);
}

function plantCodeOf(plant) {
  return String(plant?.code ||"").trim();
}

function warehouseCodeOf(warehouse) {
  return String(warehouse?.warehouse_code || warehouse?.code ||"").trim();
}

export function WarehouseReservationSection({
  reservations,
  loading = false,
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
  activeWarehouseCode = "",
  inventoryByMaterialCode,
  inventoryQuants = [],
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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [view, setView] = useState("list");
  const [returnBinCode, setReturnBinCode] = useState("WMSD-RET-01");
  const [stockConfirmOpen, setStockConfirmOpen] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search, navResetKey]);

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
        .filter((reservation) => {
          const status = String(reservation?.status ||"").trim().toUpperCase();
          return status !=="CLOSED" && status !=="CANCELLED";
        })
        .filter((reservation) => matchesReservationSearch(reservation, search))
        .sort((left, right) => {
          const leftTime = new Date(left?.created_at || left?.reservation_date || 0).getTime();
          const rightTime = new Date(right?.created_at || right?.reservation_date || 0).getTime();
          if (rightTime !== leftTime) return rightTime - leftTime;
          return String(right?.reservation_number ??"").localeCompare(
            String(left?.reservation_number ??""),
          );
        });
    },
    [safeReservations, search],
  );

  const totalPages = Math.max(1, Math.ceil(filteredReservations.length / pageSize));
  const paginatedReservations = useMemo(() => {
    return filteredReservations.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredReservations, page, pageSize]);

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
      const warehousePlant = String(warehouse.plant_code ||"").trim().toUpperCase();
      return warehousePlant === plantCode;
    });
  }, [form?.plant_code, scopedWarehouses]);

  useEffect(() => {
    if (view !=="create") return;
    if (form?.plant_code) return;

    const normalizedActiveWh = String(activeWarehouseCode || "").trim().toUpperCase();
    if (normalizedActiveWh) {
      const activeWh = scopedWarehouses.find(
        (w) => warehouseCodeOf(w).toUpperCase() === normalizedActiveWh,
      );
      if (activeWh?.plant_code) {
        setForm((current) => ({
          ...current,
          plant_code: activeWh.plant_code,
          warehouse_code: warehouseCodeOf(activeWh),
          lines: [createWarehouseReservationLine()],
        }));
        return;
      }
    }

    if (scopedPlants.length !== 1) return;
    const plantCode = plantCodeOf(scopedPlants[0]);
    if (!plantCode) return;
    setForm((current) => {
      if (String(current?.plant_code ||"").trim() === plantCode) return current;
      return {
        ...current,
        plant_code: plantCode,
        warehouse_code:"",
        lines: [createWarehouseReservationLine()],
      };
    });
  }, [view, form?.plant_code, activeWarehouseCode, scopedWarehouses, scopedPlants, setForm]);

  useEffect(() => {
    if (view !=="create") return;
    if (!form?.plant_code) return;
    const normalizedCurrentWh = String(form?.warehouse_code || "").trim().toUpperCase();
    const currentValid =
      normalizedCurrentWh &&
      warehousesForPlant.some(
        (w) => warehouseCodeOf(w).toUpperCase() === normalizedCurrentWh,
      );
    if (currentValid) return;

    const normalizedActiveWh = String(activeWarehouseCode || "").trim().toUpperCase();
    if (normalizedActiveWh) {
      const matchedActive = warehousesForPlant.find(
        (w) => warehouseCodeOf(w).toUpperCase() === normalizedActiveWh,
      );
      if (matchedActive) {
        setForm((current) => ({ ...current, warehouse_code: warehouseCodeOf(matchedActive) }));
        return;
      }
    }

    if (warehousesForPlant.length !== 1) return;
    const warehouseCode = warehouseCodeOf(warehousesForPlant[0]);
    if (!warehouseCode) return;
    setForm((current) => {
      if (String(current?.warehouse_code ||"").trim() === warehouseCode) {
        return current;
      }
      return { ...current, warehouse_code: warehouseCode };
    });
  }, [view, form?.plant_code, form?.warehouse_code, activeWarehouseCode, warehousesForPlant, setForm]);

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
      view ==="detail"
        ? (selectedReservation?.reservation_number ?? null)
        : view ==="create"
          ?"Create Reservation"
          : null,
    );
  }, [onViewChange, selectedReservation?.reservation_number, view]);

  const { detailId, setDetailId, clearDetailId } = useDetailUrlParam("detail");

  function backToList() {
    clearDetailId();
    setView("list");
    onCloseReservation();
  }

  function startCreate() {
    clearDetailId();
    onStartCreate();
    setView("create");
  }

  async function openReservation(reservation) {
    setDetailId(reservation.id || reservation.reservation_number);
    await onOpenReservation(reservation);
    setView("detail");
  }

  useEffect(() => {
    if (!detailId) {
      if (view === "detail") {
        setView("list");
        onCloseReservation();
      }
      return;
    }
    if (
      view === "detail" &&
      (String(selectedReservation?.id) === detailId ||
        selectedReservation?.reservation_number === detailId)
    ) {
      return;
    }
    const match = reservations.find(
      (r) => String(r.id) === detailId || r.reservation_number === detailId,
    );
    if (match) {
      void (async () => {
        await onOpenReservation(match);
        setView("detail");
      })();
    }
  }, [detailId, reservations]);

  function exportReservations() {
    downloadXlsx(
      "warehouse-reservations.xlsx",
      ["Reservation No.", "Date", "Plant", "Warehouse", "Reference", "Status", "Lines", "Open Line"],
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
      "Warehouse Reservations",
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

  function availableBinsForMaterial(materialCode) {
    const code = String(materialCode ||"").trim().toUpperCase();
    const warehouse = String(form?.warehouse_code ||"").trim().toUpperCase();
    if (!code || !warehouse) return [];
    return (Array.isArray(inventoryQuants) ? inventoryQuants : [])
      .filter((quant) => {
        const qty = Number(quant.available_qty) || 0;
        return (
          String(quant.material_code ||"").trim().toUpperCase() === code &&
          String(quant.warehouse_code ||"").trim().toUpperCase() === warehouse &&
          Boolean(quant.bin_code) &&
          qty > 0
        );
      })
      .sort((left, right) => Number(right.available_qty) - Number(left.available_qty));
  }

  function availableQtyForMaterial(materialCode) {
    return availableBinsForMaterial(materialCode).reduce(
      (sum, quant) => sum + (Number(quant.available_qty) || 0),
      0,
    );
  }

  const stockShortfallLines = useMemo(() => {
    const lines = Array.isArray(form?.lines) ? form.lines : [];
    return lines
      .map((line) => {
        const code = String(line.material_code ||"").trim().toUpperCase();
        if (!code || !form?.warehouse_code) return null;
        const availableStock = availableQtyForMaterial(code);
        const requestedQty = Number(line.quantity) || 0;
        if (requestedQty <= 0) return null;
        if (availableStock >= requestedQty) return null;
        return {
          code,
          availableStock,
          requestedQty,
          uom: line.uom ||"EA",
        };
      })
      .filter(Boolean);
  }, [form?.lines, form?.warehouse_code, inventoryQuants]);

  async function requestCreateReservation() {
    if (stockShortfallLines.length > 0) {
      setStockConfirmOpen(true);
      return;
    }
    const created = await onSaveCreate();
    if (created) backToList();
  }

  async function confirmCreateDespiteShortfall() {
    setStockConfirmOpen(false);
    const created = await onSaveCreate();
    if (created) backToList();
  }

  if (view ==="create") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <AdminPanel
          title="Create Reservation"
          description=""
          className="overflow-visible"
          contentClassName="overflow-visible"
          onBack={backToList}
        >
          <div className="space-y-4 p-4 overflow-visible">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Reservation No.
                </span>
                <Input
                  value={form.reservation_number}
                  disabled
                  placeholder="Auto-Generate"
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
                <SearchableSelect
                  value={form.plant_code}
                  disabled={scopedPlants.length === 1}
                  placeholder="Select Plant"
                  searchPlaceholder="Search plant…"
                  allowClear={scopedPlants.length !== 1}
                  onChange={(next) =>
                    setForm((c) => ({
                      ...c,
                      plant_code: next,
                      warehouse_code:"",
                      lines: [createWarehouseReservationLine()],
                    }))
                  }
                  options={scopedPlants.map((plant) => ({
                    value: plant.code,
                    label: `${plant.code} — ${plant.name}`,
                    searchText: `${plant.code} ${plant.name}`,
                  }))}
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Warehouse <span className="text-destructive">*</span>
                </span>
                <SearchableSelect
                  value={form.warehouse_code}
                  disabled={!form.plant_code || warehousesForPlant.length === 1}
                  placeholder={
                    !form.plant_code ?"Select plant first" :"Select warehouse"
                  }
                  searchPlaceholder="Search warehouse…"
                  allowClear={warehousesForPlant.length !== 1}
                  onChange={(next) =>
                    setForm((c) => ({
                      ...c,
                      warehouse_code: next,
                      lines: [createWarehouseReservationLine()],
                    }))
                  }
                  options={warehousesForPlant.map((warehouse) => ({
                    value: warehouse.warehouse_code,
                    label: warehouse.warehouse_code,
                    searchText: `${warehouse.warehouse_code} ${warehouse.warehouse_name ||""}`,
                  }))}
                />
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
                  placeholder="Optional ERP / Reservation Reference"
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
                              ?"Select material"
                              :"Fill plant and warehouse first"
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
                          placeholder="From Material Master"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm">
                        <span className="text-xs font-medium text-muted-foreground">
                          Qty <span className="text-destructive">*</span>
                        </span>
                        <Input
                          value={line.quantity}
                          inputMode="decimal"
                          disabled={!headerReady || !line.material_code}
                          onChange={(e) => {
                            const next = e.target.value.replace(/[^\d.]/g,"");
                            const [whole, ...rest] = next.split(".");
                            const quantity = rest.length
                              ? `${whole}.${rest.join("")}`
                              : whole;
                            updateLine(index, { quantity });
                          }}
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
                          placeholder="Select Material"
                          className="bg-muted/20"
                        />
                      </label>
                    </div>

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
                onClick={() => void requestCreateReservation()}
                disabled={
                  working ==="create-warehouse-reservation" ||
                  !canCreate ||
                  !headerReady
                }
              >
                {working ==="create-warehouse-reservation"
                  ?"Creating..."
                  :"Create Reservation"}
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
              <DialogTitle>Create Reservation?</DialogTitle>
              <DialogDescription asChild>
                <div className="space-y-2 pt-2 text-sm leading-relaxed text-muted-foreground">
                  {stockShortfallLines.map((row) => (
                    <p key={row.code}>
                      <span className="font-semibold text-foreground">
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
                disabled={working ==="create-warehouse-reservation"}
              >
                No
              </Button>
              <Button
                type="button"
                className="bg-blue-600 text-white hover:bg-blue-700"
                onClick={() => void confirmCreateDespiteShortfall()}
                disabled={working ==="create-warehouse-reservation"}
              >
                {working ==="create-warehouse-reservation" ?"Creating..." :"Yes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (view ==="detail" && selectedReservation) {
    const returnableItemCount = selectedReservation.items.filter(
      (item) => returnableQuantity(item) > 0,
    ).length;
    const openLinkedReturns = linkedReturnDocuments.filter((document) =>
      ["OPEN","IN_PROGRESS"].includes(document.status.toUpperCase()),
    );

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <DetailPageHeader
          title={selectedReservation.reservation_number}
          status={<StatusBadge status={selectedReservation.status} />}
          onBack={backToList}
        />
        <div className="rounded-xl border border-border/70 bg-card p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
              <ClipboardList className="size-4" />
            </div>
            <h2 className="text-sm font-bold text-foreground">
              Reservation Summary
            </h2>
          </div>

          {detailLoading ? (
            <PageLoader className="min-h-40" />
          ) : (
            <>
              <div className="grid gap-x-12 gap-y-2.5 sm:grid-cols-2">
                <div className="space-y-2">
                  <DetailRow
                    label="Reservation Number"
                    value={selectedReservation.reservation_number}
                  />
                  <DetailRow
                    label="Reservation Date"
                    value={formatDate(selectedReservation.reservation_date)}
                  />
                  <DetailRow
                    label="Plant"
                    value={selectedReservation.plant_code ??"—"}
                  />
                  <DetailRow
                    label="Warehouse"
                    value={selectedReservation.warehouse_code ??"—"}
                  />
                </div>
                <div className="space-y-2">
                  <DetailRow
                    label="Reference"
                    value={selectedReservation.external_reference_no ??"—"}
                  />
                  <DetailRow
                    label="Process"
                    value={formatWarehouseProcessType(
                      selectedReservation.process_type,
                    )}
                  />
                  <DetailRow
                    label="Status"
                    value={normalizeStatus(selectedReservation.status)}
                  />
                  <DetailRow
                    label="Open Line"
                    value={String(selectedReservation.open_item_count)}
                  />
                </div>
              </div>

              {canIssue &&
              selectedReservation.process_type ==="ISSUE" &&
              selectedReservation.open_item_count > 0 ? (
                <div className="border-t border-border/50 pt-4 space-y-2">
                  <Button
                    type="button"
                    onClick={() => void onIssueFromReservation?.()}
                    disabled={working ==="create-issue-from-reservation"}
                  >
                    <PackageMinus className="size-4" aria-hidden />
                    {working ==="create-issue-from-reservation"
                      ?"Creating issue..."
                      :"Create issue document"}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Creates an ISSUE_RESERVATION document from open reservation
                    lines for pick execution.
                  </p>
                </div>
              ) : null}

              {canReturn &&
              selectedReservation.process_type ==="RETURN" &&
              returnableItemCount > 0 &&
              openLinkedReturns.length === 0 ? (
                <div className="space-y-3 border-t border-border/50 pt-4">
                  <label className="space-y-1.5 text-sm block max-w-sm">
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
                    onClick={() =>
                      void onCreateReturnFromReservation?.(
                        returnBinCode.trim(),
                      )
                    }
                    disabled={
                      working ==="create-return-from-reservation" ||
                      !returnBinCode.trim()
                    }
                  >
                    <RotateCcw className="size-4" aria-hidden />
                    {working ==="create-return-from-reservation"
                      ?"Creating return..."
                      :"Create return document"}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Creates a RETURN_RESERVATION document for issued quantities
                    not yet returned.
                  </p>
                </div>
              ) : null}

              {linkedReturnDocuments.length ? (
                <div className="space-y-2 border-t border-border/50 pt-4">
                  <p className="text-xs font-medium text-muted-foreground">
                    Linked return documents
                  </p>
                  {linkedReturnDocuments.map((document) => (
                    <div
                      key={document.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2"
                    >
                      <div>
                        <div className="text-sm font-semibold">
                          {document.document_no}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {normalizeStatus(document.status)}
                        </div>
                      </div>
                      {canReturn &&
                      ["OPEN","IN_PROGRESS"].includes(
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
                            ?"Confirming..."
                            :"Confirm"}
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>

        <AdminDataTable
          title="Reservation Lines"
          description="Materials Reserved on This Document."
        >
          <Table containerClassName="max-h-[265px] overflow-y-auto border-0 rounded-none">
            <TableHeader className="sticky top-0 z-10 bg-slate-50 shadow-xs dark:bg-slate-800">
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Line</AdminTableHeadCell>
                <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                <AdminTableHeadCell className="!text-left">
                  Reserved
                </AdminTableHeadCell>
                <AdminTableHeadCell className="!text-left">
                  Gross Issued
                </AdminTableHeadCell>
                <AdminTableHeadCell className="!text-left">
                  Returned
                </AdminTableHeadCell>
                <AdminTableHeadCell className="!text-left">
                  Net Issued
                </AdminTableHeadCell>
                <AdminTableHeadCell className="!text-left">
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
                      <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                        {displayLineNo(item.line_no)}
                      </AdminTableCell>
                      <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                        {item.material_code ||"—"}
                      </AdminTableCell>
                      <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                        {item.material_name || item.material_description ||"—"}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums",
                        )}
                      >
                        {item.quantity}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums",
                        )}
                      >
                        {item.issued_quantity}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums",
                        )}
                      >
                        {item.returned_quantity}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums",
                        )}
                      >
                        {netIssued}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums",
                        )}
                      >
                        {item.open_quantity}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  );
                })
              ) : (
                <AdminTableEmptyRow colSpan={8}>
                  No lines on this reservation.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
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
        totalCount={safeReservations.filter((reservation) => {
          const status = String(reservation?.status ||"").trim().toUpperCase();
          return status !=="CLOSED" && status !=="CANCELLED";
        }).length}
        canCreate={canCreate}
        onExport={exportReservations}
        onCreate={startCreate}
      />

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>Reservation No.</AdminTableHeadCell>
            <AdminTableHeadCell>Date & Time</AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Process</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="!text-left">
              Open Line
            </AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <AdminTableEmptyRow colSpan={9}>
              <PageLoader className="min-h-32" />
            </AdminTableEmptyRow>
          ) : filteredReservations.length ? (
            paginatedReservations.map((reservation, idx) => (
              <AdminTableBodyRow
                key={reservation.id}
                interactive={false}
              >
                <AdminTableCell
                  className={cn(
                    compactCellClass, "w-14 font-mono text-xs text-muted-foreground",
                  )}
                >
                  {(page - 1) * pageSize + idx + 1}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,"text-sm font-medium text-slate-800 dark:text-slate-100",
                  )}
                >
                  {reservation.reservation_number}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}
                >
                  {formatDateTime(reservation.created_at || reservation.reservation_date)}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {reservation.plant_code ??"—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {reservation.warehouse_code ??"—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge
                    tone={
                      reservation.process_type ==="RETURN" ?"warning" :"info"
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
                  className={cn(compactCellClass,"!text-left tabular-nums text-sm font-medium text-slate-800 dark:text-slate-100")}
                >
                  {reservation.open_item_count}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,"w-16",
                  )}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-7 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      void openReservation(reservation);
                    }}
                  >
                    Details
                  </Button>
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={9}>
              {safeReservations.length
                ?"No matching reservations."
                :"No warehouse reservations yet."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
      <AdminTablePagination
        page={page}
        totalPages={totalPages}
        total={filteredReservations.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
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
