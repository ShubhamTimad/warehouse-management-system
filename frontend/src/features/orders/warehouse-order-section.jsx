import { useEffect, useMemo, useState } from"react";
import {
  BookmarkCheck,
  ChevronRight,
  Download,
  PackageMinus,
  Plus,
  RotateCcw,
  Search,
} from"lucide-react";
import { PageLoader } from"@/components/ui/page-loader";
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
} from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import { Input } from"@/components/ui/input";
import { SearchableSelect } from"@/components/ui/searchable-select";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { downloadXlsx } from "@/utils/excel-export";
import { cn, displayLineNo } from"@/lib/utils";
import {
  formatDate,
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
import { OrderReservationModal } from"./order-reservation-modal";

import {
  createEmptyWarehouseOrderForm,
  createWarehouseOrderLine,
} from"./order-types";

const compactCellClass ="py-2.5";

function returnableQuantity(item) {
  return Math.max(
    0,
    Number(item.issued_quantity) - Number(item.returned_quantity),
  );
}

function matchesOrderSearch(order, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  const itemCodes = Array.isArray(order?.items)
    ? order.items.map((item) => item.material_code ??"")
    : [];
  return [
    order.order_number,
    order.external_reference_no ??"",
    order.process_type,
    order.plant_code ??"",
    order.warehouse_code ??"",
    order.status,
    order.remarks ??"",
    ...itemCodes,
  ]
    .join("")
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
          placeholder="Search by Order, Date, Plant, Warehouse, Process, Status..."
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

export function WarehouseOrderSection({
  orders,
  loading = false,
  formOptions,
  assignedPlants,
  assignedWarehouses,
  activeWarehouseCode = "",
  form,
  selectedOrder,
  detailLoading,
  working,
  canCreate = false,
  canIssue = false,
  canReturn = false,
  linkedReturnDocuments = [],
  embedded = true,
  inventoryByMaterialCode,
  setForm,
  onOpenOrder,
  onCloseOrder,
  onStartCreate,
  onSaveCreate,
  onIssueFromOrder,
  onCreateReturnFromOrder,
  onConfirmReturnFromOrder,
  onViewChange,
  navResetKey,
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [view, setView] = useState("list");
  const [returnBinCode, setReturnBinCode] = useState("WMSD-RET-01");
  const [reservationModalOpen, setReservationModalOpen] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search, navResetKey]);

  useEffect(() => {
    setView("list");
    onCloseOrder?.();
  }, [navResetKey]);

  const safeOrders = useMemo(
    () => (Array.isArray(orders) ? orders : (orders?.items ?? [])),
    [orders],
  );

  const filteredOrders = useMemo(
    () => {
      return [...safeOrders]
        .filter((order) => matchesOrderSearch(order, search))
        .sort(
          (left, right) =>
            (right?.order_date ??"").localeCompare(left?.order_date ??"") ||
            (left?.order_number ??"").localeCompare(right?.order_number ??""),
        );
    },
    [safeOrders, search],
  );

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const paginatedOrders = useMemo(() => {
    return filteredOrders.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredOrders, page, pageSize]);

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
    if (!form?.plant_code) return scopedWarehouses;
    const normalizedPlant = String(form.plant_code).trim().toUpperCase();
    return scopedWarehouses.filter(
      (warehouse) =>
        String(warehouse.plant_code || "").trim().toUpperCase() === normalizedPlant,
    );
  }, [form?.plant_code, scopedWarehouses]);

  useEffect(() => {
    if (view !== "create") return;
    if (form?.plant_code) return;

    const normalizedActiveWh = String(activeWarehouseCode || "").trim().toUpperCase();
    if (normalizedActiveWh) {
      const activeWh = scopedWarehouses.find(
        (w) =>
          String(w.warehouse_code || w.code || "").trim().toUpperCase() ===
          normalizedActiveWh,
      );
      if (activeWh?.plant_code) {
        setForm((current) => ({
          ...current,
          plant_code: activeWh.plant_code,
          warehouse_code: activeWh.warehouse_code || activeWh.code || "",
        }));
        return;
      }
    }

    if (scopedPlants.length === 1 && scopedPlants[0]?.code) {
      setForm((current) => ({
        ...current,
        plant_code: scopedPlants[0].code,
        warehouse_code: "",
      }));
    }
  }, [view, form?.plant_code, activeWarehouseCode, scopedWarehouses, scopedPlants, setForm]);

  useEffect(() => {
    if (view !== "create") return;
    if (!form?.plant_code) return;
    const normalizedCurrentWh = String(form?.warehouse_code || "").trim().toUpperCase();
    const currentValid =
      normalizedCurrentWh &&
      warehousesForPlant.some(
        (w) =>
          String(w.warehouse_code || w.code || "").trim().toUpperCase() ===
          normalizedCurrentWh,
      );
    if (currentValid) return;

    const normalizedActiveWh = String(activeWarehouseCode || "").trim().toUpperCase();
    if (normalizedActiveWh) {
      const matchedActive = warehousesForPlant.find(
        (w) =>
          String(w.warehouse_code || w.code || "").trim().toUpperCase() ===
          normalizedActiveWh,
      );
      if (matchedActive) {
        setForm((current) => ({
          ...current,
          warehouse_code: matchedActive.warehouse_code || matchedActive.code || "",
        }));
        return;
      }
    }

    if (warehousesForPlant.length === 1) {
      const onlyWh = warehousesForPlant[0]?.warehouse_code || warehousesForPlant[0]?.code || "";
      if (onlyWh) {
        setForm((current) => ({ ...current, warehouse_code: onlyWh }));
      }
    }
  }, [view, form?.plant_code, form?.warehouse_code, activeWarehouseCode, warehousesForPlant, setForm]);

  const materials = useMemo(
    () => formOptions?.materials ?? [],
    [formOptions?.materials],
  );

  useEffect(() => {
    if (view !== "create" || materials.length !== 1 || !form?.lines) return;
    const onlyMat = materials[0];
    if (!onlyMat?.material_code) return;
    setForm((current) => {
      if (!current?.lines) return current;
      let changed = false;
      const nextLines = current.lines.map((line) => {
        if (line.material_code?.trim()) return line;
        changed = true;
        return {
          ...line,
          ...applyMasterMaterialSelection(onlyMat.material_code, materials),
        };
      });
      return changed ? { ...current, lines: nextLines } : current;
    });
  }, [view, materials, form?.lines?.length, setForm]);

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
        ? (selectedOrder?.order_number ?? null)
        : view ==="create"
          ?"Create Order"
          : null,
    );
  }, [onViewChange, selectedOrder?.order_number, view]);

  function backToList() {
    setView("list");
    onCloseOrder();
  }

  function startCreate() {
    onStartCreate();
    setView("create");
  }

  async function openOrder(order) {
    await onOpenOrder(order);
    setView("detail");
  }

  function exportOrders() {
    downloadXlsx(
      "warehouse-orders.xlsx",
      ["Order No.", "Date", "Plant", "Warehouse", "Reference", "Status", "Lines", "Open Line"],
      filteredOrders.map((order) => [
        order.order_number,
        order.order_date,
        order.plant_code ?? "",
        order.warehouse_code ?? "",
        order.external_reference_no ?? "",
        order.status,
        order.item_count,
        order.open_item_count,
      ]),
      "Warehouse Orders",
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

  if (view ==="create") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <AdminPanel
          title="Create Order"
          description=""
          className="overflow-visible"
          contentClassName="overflow-visible"
          onBack={backToList}
        >
          <div className="space-y-4 p-4 overflow-visible">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Order No.
                </span>
                <Input
                  value={form.order_number}
                  onChange={(e) =>
                    setForm((c) => ({
                      ...c,
                      order_number: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Auto-generated if blank"
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Order Date
                </span>
                <Input
                  type="date"
                  value={form.order_date}
                  onChange={(e) =>
                    setForm((c) => ({ ...c, order_date: e.target.value }))
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Plant
                </span>
                <SearchableSelect
                  value={form.plant_code}
                  disabled={scopedPlants.length === 1}
                  allowClear={scopedPlants.length !== 1}
                  placeholder="Select plant"
                  searchPlaceholder="Search plant…"
                  onChange={(next) =>
                    setForm((c) => ({
                      ...c,
                      plant_code: next,
                      warehouse_code:"",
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
                  Warehouse
                </span>
                <SearchableSelect
                  value={form.warehouse_code}
                  disabled={!form.plant_code || warehousesForPlant.length === 1}
                  allowClear={warehousesForPlant.length !== 1}
                  placeholder={!form.plant_code ? "Select plant first" : "Select warehouse"}
                  searchPlaceholder="Search warehouse…"
                  onChange={(next) =>
                    setForm((c) => ({ ...c, warehouse_code: next }))
                  }
                  options={warehousesForPlant.map((warehouse) => ({
                    value: warehouse.warehouse_code || warehouse.code,
                    label: warehouse.warehouse_code || warehouse.code,
                    searchText: `${warehouse.warehouse_code || warehouse.code} ${warehouse.warehouse_name ||""}`,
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
                  placeholder="Optional ERP / work order reference"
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
                <p className="text-sm font-medium">Order Line</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm((c) => ({
                      ...c,
                      lines: [...c.lines, createWarehouseOrderLine()],
                    }))
                  }
                >
                  Add Line
                </Button>
              </div>
              {(form?.lines || []).map((line, index) => {
                const code = line.material_code?.trim()?.toUpperCase();
                const availableStock = code && inventoryByMaterialCode ? (inventoryByMaterialCode.get(code) ?? 0) : null;
                const orderedQty = Number(line.quantity) || 0;
                const isOutOfStock = code && availableStock !== null && availableStock <= 0;
                const isInsufficient = code && availableStock !== null && availableStock > 0 && orderedQty > availableStock;
                const isSufficient = code && availableStock !== null && availableStock >= orderedQty && availableStock > 0;

                return (
                  <div
                    key={index}
                    className="relative z-10 space-y-2 rounded-lg border border-border/60 p-3 overflow-visible"
                  >
                    <div className="grid gap-3 overflow-visible md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_8rem_6rem]">
                      <label className="space-y-1.5 text-sm">
                        <span className="text-xs font-medium text-muted-foreground">
                          Material
                        </span>
                        <MasterMaterialSelect
                          value={line.material_code}
                          materials={materials}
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
                          Qty
                        </span>
                        <Input
                          value={line.quantity}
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
                            <span>⚠️ Stock for {code} is not available (Current Stock: 0 {line.uom ||"EA"})</span>
                          </div>
                        ) : isInsufficient ? (
                          <div className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                            <span>⚠️ Insufficient stock for {code}: only {availableStock} {line.uom ||"EA"} available in bins ({orderedQty} ordered)</span>
                          </div>
                        ) : isSufficient ? (
                          <div className="flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <span>✓ Available in bins: {availableStock} {line.uom ||"EA"}</span>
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
                onClick={() => void onSaveCreate()}
                disabled={working ==="create-warehouse-order" || !canCreate}
              >
                {working ==="create-warehouse-order"
                  ?"Creating..."
                  :"Create Order"}
              </Button>
            </div>
          </div>
        </AdminPanel>
      </div>
    );
  }

  if (view ==="detail" && selectedOrder) {
    const returnableItemCount = selectedOrder.items.filter(
      (item) => returnableQuantity(item) > 0,
    ).length;
    const openLinkedReturns = linkedReturnDocuments.filter((document) =>
      ["OPEN","IN_PROGRESS"].includes(document.status.toUpperCase()),
    );

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <AdminPanel
            title="Order summary"
            description="Warehouse demand header and progress."
            onBack={backToList}
          >
            {detailLoading ? (
              <PageLoader className="min-h-40" />
            ) : (
              <>
                <dl className="divide-y divide-border/50">
                  {[
                    ["Order number", selectedOrder.order_number],
                    ["Order date", formatDate(selectedOrder.order_date)],
                    ["Plant", selectedOrder.plant_code ??"—"],
                    ["Warehouse", selectedOrder.warehouse_code ??"—"],
                    ["Reference", selectedOrder.external_reference_no ??"—"],
                    ["Process",
                      formatWarehouseProcessType(selectedOrder.process_type),
                    ],
                    ["Status", normalizeStatus(selectedOrder.status)],
                    ["Reserved Qty", String(selectedOrder.total_reserved_quantity ?? 0)],
                    ["Open Line", String(selectedOrder.open_item_count)],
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
                  <StatusBadge status={selectedOrder.status} />
                </div>

                {selectedOrder.process_type ==="ISSUE" &&
                selectedOrder.status !=="CLOSED" ? (
                  <div className="border-t border-border/50 px-4 py-3">
                    <Button
                      type="button"
                      variant="secondary"
                      className="w-full gap-2"
                      onClick={() => setReservationModalOpen(true)}
                    >
                      <BookmarkCheck className="size-4 text-primary" aria-hidden />
                      Manage Stock Reservations
                    </Button>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Reserve available warehouse stock against order lines without moving physical stock.
                    </p>
                  </div>
                ) : null}

                {canIssue &&
                  selectedOrder.process_type ==="ISSUE" &&
                  selectedOrder.open_item_count > 0 ? (
                  <div className="border-t border-border/50 px-4 py-3">
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => void onIssueFromOrder?.()}
                      disabled={working ==="create-issue-from-order"}
                    >
                      <PackageMinus className="size-4" aria-hidden />
                      {working ==="create-issue-from-order"
                        ?"Creating issue..."
                        :"Create issue document"}
                    </Button>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Creates an ISSUE_ORDER document from open order lines for
                      pick execution.
                    </p>
                  </div>
                ) : null}
                {canReturn &&
                  selectedOrder.process_type ==="RETURN" &&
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
                        void onCreateReturnFromOrder?.(returnBinCode.trim())
                      }
                      disabled={
                        working ==="create-return-from-order" ||
                        !returnBinCode.trim()
                      }
                    >
                      <RotateCcw className="size-4" aria-hidden />
                      {working ==="create-return-from-order"
                        ?"Creating return..."
                        :"Create return document"}
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Creates a RETURN_ORDER document for issued quantities not
                      yet returned.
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
                              void onConfirmReturnFromOrder?.(document.id)
                            }
                            disabled={
                              working === `confirm-return-${document.id}`
                            }
                          >
                            {working === `confirm-return-${document.id}`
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
          </AdminPanel>

          <AdminDataTable
            title="Order lines"
            description="Materials requested on this order."
          >
            <Table containerClassName="max-h-[265px] overflow-y-auto border-0 rounded-none">
              <TableHeader className="sticky top-0 z-10 bg-slate-50 shadow-xs dark:bg-slate-800">
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">
                    Ordered
                  </AdminTableHeadCell>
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
                {selectedOrder.items.length ? (
                  selectedOrder.items.map((item) => {
                    const netIssued =
                      item.net_issued_quantity != null
                        ? item.net_issued_quantity
                        : Math.max(
                            0,
                            Number(item.issued_quantity || 0) -
                              Number(item.returned_quantity || 0),
                          );
                    const reserved = Number(item.reserved_quantity || 0);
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
                          {reserved > 0 ? (
                            <AdminPillBadge tone="info">
                              {item.reserved_quantity}
                            </AdminPillBadge>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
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
                  <AdminTableEmptyRow colSpan={9}>
                    No lines on this order.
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
        filteredCount={filteredOrders.length}
        totalCount={safeOrders.length}
        canCreate={canCreate}
        onExport={exportOrders}
        onCreate={startCreate}
      />

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>Order No.</AdminTableHeadCell>
            <AdminTableHeadCell>Date</AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Process</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="!text-left">
              Reserved
            </AdminTableHeadCell>
            <AdminTableHeadCell className="!text-left">
              Open Line
            </AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <AdminTableEmptyRow colSpan={10}>
              <PageLoader className="min-h-32" />
            </AdminTableEmptyRow>
          ) : filteredOrders.length ? (
            paginatedOrders.map((order, idx) => {
              const totalReserved = Number(order.total_reserved_quantity || 0);
              return (
                <AdminTableBodyRow
                  key={order.id}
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
                      compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100",
                    )}
                  >
                    {order.order_number}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}
                  >
                    {formatDate(order.order_date)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {order.plant_code ??"—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {order.warehouse_code ??"—"}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <AdminPillBadge
                      tone={order.process_type ==="RETURN" ?"warning" :"info"}
                    >
                      {formatWarehouseProcessType(order.process_type)}
                    </AdminPillBadge>
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <AdminPillBadge tone="info">
                      {normalizeStatus(order.status)}
                    </AdminPillBadge>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"!text-left tabular-nums text-sm font-medium text-slate-900 dark:text-slate-100")}
                  >
                    {totalReserved > 0 ? (
                      <AdminPillBadge tone="info">
                        {order.total_reserved_quantity}
                      </AdminPillBadge>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"!text-left tabular-nums text-sm font-medium text-slate-900 dark:text-slate-100")}
                  >
                    {order.open_item_count}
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
                        void openOrder(order);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              );
            })
          ) : (
            <AdminTableEmptyRow colSpan={10}>
              {safeOrders.length
                ?"No matching orders."
                :"No warehouse orders yet."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
      <AdminTablePagination
        page={page}
        totalPages={totalPages}
        total={filteredOrders.length}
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

      {selectedOrder && (
        <OrderReservationModal
          order={selectedOrder}
          open={reservationModalOpen}
          onOpenChange={setReservationModalOpen}
          onUpdated={() => onOpenOrder?.(selectedOrder)}
        />
      )}
    </div>
  );
}

export { createEmptyWarehouseOrderForm };
