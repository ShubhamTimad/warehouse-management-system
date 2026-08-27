import { useEffect, useMemo, useState } from "react";
import {
  BookmarkCheck,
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
import { OrderReservationModal } from "./order-reservation-modal";

import {
  createEmptyWarehouseOrderForm,
  createWarehouseOrderLine,
} from "./order-types";

const compactCellClass = "py-2.5";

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
    ? order.items.map((item) => item.material_code ?? "")
    : [];
  return [
    order.order_number,
    order.external_reference_no ?? "",
    order.process_type,
    order.plant_code ?? "",
    order.warehouse_code ?? "",
    order.status,
    order.remarks ?? "",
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
          placeholder="Search order no., reference, plant, or material"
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

export function WarehouseOrderSection({
  orders,
  formOptions,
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
  const [view, setView] = useState("list");
  const [returnBinCode, setReturnBinCode] = useState("WMSD-RET-01");
  const [reservationModalOpen, setReservationModalOpen] = useState(false);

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
            (right?.order_date ?? "").localeCompare(left?.order_date ?? "") ||
            (left?.order_number ?? "").localeCompare(right?.order_number ?? ""),
        );
    },
    [safeOrders, search],
  );

  const warehousesForPlant = useMemo(() => {
    if (!form?.plant_code) return formOptions?.warehouses ?? [];
    return (formOptions?.warehouses ?? []).filter(
      (warehouse) => warehouse.plant_code === form?.plant_code,
    );
  }, [form?.plant_code, formOptions?.warehouses]);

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
        ? (selectedOrder?.order_number ?? null)
        : view === "create"
          ? "Create Order"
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
    downloadCsv(
      "warehouse-orders.csv",
      [
        "Order",
        "Date",
        "Plant",
        "Warehouse",
        "Reference",
        "Status",
        "Lines",
        "Open Line",
      ],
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
          title="Create Order"
          description=""
          className="overflow-visible"
          contentClassName="overflow-visible"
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
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={form.plant_code}
                  onChange={(e) =>
                    setForm((c) => ({
                      ...c,
                      plant_code: e.target.value,
                      warehouse_code: "",
                    }))
                  }
                >
                  <option value="">Select plant</option>
                  {(formOptions?.plants ?? []).map((plant) => (
                    <option key={plant.id} value={plant.code}>
                      {plant.code} — {plant.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Warehouse
                </span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  value={form.warehouse_code}
                  onChange={(e) =>
                    setForm((c) => ({ ...c, warehouse_code: e.target.value }))
                  }
                >
                  <option value="">Select warehouse</option>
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
                            <span>⚠️ Stock for {code} is not available (Current Stock: 0 {line.uom || "EA"})</span>
                          </div>
                        ) : isInsufficient ? (
                          <div className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                            <span>⚠️ Insufficient stock for {code}: only {availableStock} {line.uom || "EA"} available in bins ({orderedQty} ordered)</span>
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
                onClick={() => void onSaveCreate()}
                disabled={working === "create-warehouse-order" || !canCreate}
              >
                {working === "create-warehouse-order"
                  ? "Creating..."
                  : "Create Order"}
              </Button>
            </div>
          </div>
        </AdminPanel>
      </div>
    );
  }

  if (view === "detail" && selectedOrder) {
    const returnableItemCount = selectedOrder.items.filter(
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
            title="Order summary"
            description="Warehouse demand header and progress."
          >
            {detailLoading ? (
              <p className="p-4 text-sm text-muted-foreground">
                Loading order...
              </p>
            ) : (
              <>
                <dl className="divide-y divide-border/50">
                  {[
                    ["Order number", selectedOrder.order_number],
                    ["Order date", formatDate(selectedOrder.order_date)],
                    ["Plant", selectedOrder.plant_code ?? "—"],
                    ["Warehouse", selectedOrder.warehouse_code ?? "—"],
                    ["Reference", selectedOrder.external_reference_no ?? "—"],
                    [
                      "Process",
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

                {selectedOrder.process_type === "ISSUE" &&
                selectedOrder.status !== "CLOSED" ? (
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
                  selectedOrder.process_type === "ISSUE" &&
                  selectedOrder.open_item_count > 0 ? (
                  <div className="border-t border-border/50 px-4 py-3">
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => void onIssueFromOrder?.()}
                      disabled={working === "create-issue-from-order"}
                    >
                      <PackageMinus className="size-4" aria-hidden />
                      {working === "create-issue-from-order"
                        ? "Creating issue..."
                        : "Create issue document"}
                    </Button>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Creates an ISSUE_ORDER document from open order lines for
                      pick execution.
                    </p>
                  </div>
                ) : null}
                {canReturn &&
                  selectedOrder.process_type === "RETURN" &&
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
                        working === "create-return-from-order" ||
                        !returnBinCode.trim()
                      }
                    >
                      <RotateCcw className="size-4" aria-hidden />
                      {working === "create-return-from-order"
                        ? "Creating return..."
                        : "Create return document"}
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
                              void onConfirmReturnFromOrder?.(document.id)
                            }
                            disabled={
                              working === `confirm-return-${document.id}`
                            }
                          >
                            {working === `confirm-return-${document.id}`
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
            title="Order lines"
            description="Materials requested on this order."
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Ordered
                  </AdminTableHeadCell>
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
                            "text-right tabular-nums",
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
                  <AdminTableEmptyRow colSpan={8}>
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
            <AdminTableHeadCell>Order</AdminTableHeadCell>
            <AdminTableHeadCell>Date</AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Process</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="text-right">
              Reserved
            </AdminTableHeadCell>
            <AdminTableHeadCell className="text-right">
              Open Line
            </AdminTableHeadCell>
            <AdminTableHeadCell className="w-10">
              <span className="sr-only">Open</span>
            </AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {filteredOrders.length ? (
            filteredOrders.map((order) => {
              const totalReserved = Number(order.total_reserved_quantity || 0);
              return (
                <AdminTableBodyRow
                  key={order.id}
                  onClick={() => void openOrder(order)}
                >
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "font-mono text-sm font-semibold",
                    )}
                  >
                    {order.order_number}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-muted-foreground")}
                  >
                    {formatDate(order.order_date)}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {order.plant_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {order.warehouse_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <AdminPillBadge
                      tone={order.process_type === "RETURN" ? "warning" : "info"}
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
                    className={cn(compactCellClass, "text-right tabular-nums")}
                  >
                    {totalReserved > 0 ? (
                      <AdminPillBadge tone="info">
                        {order.total_reserved_quantity}
                      </AdminPillBadge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-right tabular-nums")}
                  >
                    {order.open_item_count}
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
              );
            })
          ) : (
            <AdminTableEmptyRow colSpan={9}>
              {safeOrders.length
                ? "No matching orders."
                : "No warehouse orders yet."}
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
