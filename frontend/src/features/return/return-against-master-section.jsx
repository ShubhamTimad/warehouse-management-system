import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { PageLoader } from "@/components/ui/page-loader";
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
import { cn, displayLineNo } from "@/lib/utils";
import {
  formatDate,
  formatDateTime,
  formatQuantityWithUom,
  normalizeStatus,
  returnSourceStatus,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

import { MasterReturnScanPanel } from "./master-return-scan-panel";

const compactCellClass = "py-2.5";

export function ReturnAgainstMasterSection({
  sourceType,
  orders = [],
  reservations = [],
  emptyBins = [],
  selectedOrder = null,
  selectedReservation = null,
  detailLoading = false,
  working = null,
  canReturn = false,
  onOpenOrder,
  onOpenReservation,
  onCloseSource,
  onConfirmReturn,
  onViewChange,
  navResetKey,
  warehouseCode = "",
}) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");

  useEffect(() => {
    setView("list");
    onCloseSource?.();
  }, [navResetKey]);

  const selectedSource =
    sourceType === "order" ? selectedOrder : selectedReservation;

  const returnableOrders = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return [...orders]
      .filter((order) => {
        const hasIssued = Array.isArray(order?.items)
          ? order.items.some((item) => Number(item.issued_quantity ?? 0) > 0)
          : true;
        if (!hasIssued) return false;
        if (!normalized) return true;
        return [
          order.order_number,
          order.external_reference_no ?? "",
          order.plant_code ?? "",
          order.warehouse_code ?? "",
          order.status,
          ...(Array.isArray(order?.items)
            ? order.items.map((item) => item.material_code ?? "")
            : []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      })
      .sort((left, right) =>
        left.order_number.localeCompare(right.order_number),
      );
  }, [orders, search]);

  const returnableReservations = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return [...reservations]
      .filter((res) => {
        const hasIssued = Array.isArray(res?.items)
          ? res.items.some((item) => Number(item.issued_quantity ?? 0) > 0)
          : true;
        if (!hasIssued) return false;
        if (!normalized) return true;
        return [
          res.reservation_number,
          res.external_reference_no ?? "",
          res.plant_code ?? "",
          res.warehouse_code ?? "",
          res.status,
          ...(Array.isArray(res?.items)
            ? res.items.map((item) => item.material_code ?? "")
            : []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      })
      .sort((left, right) => {
        const leftTime = new Date(left?.created_at || left?.reservation_date || 0).getTime();
        const rightTime = new Date(right?.created_at || right?.reservation_date || 0).getTime();
        if (rightTime !== leftTime) return rightTime - leftTime;
        return String(right?.reservation_number ?? "").localeCompare(
          String(left?.reservation_number ?? ""),
        );
      });
  }, [reservations, search]);

  useEffect(() => {
    if (view === "detail") {
      const title =
        sourceType === "order"
          ? (selectedOrder?.order_number ?? null)
          : (selectedReservation?.reservation_number ?? null);
      onViewChange?.(view, title);
      return;
    }
    onViewChange?.(view, null);
  }, [
    onViewChange,
    selectedOrder?.order_number,
    selectedReservation?.reservation_number,
    sourceType,
    view,
  ]);

  function backToList() {
    setView("list");
    onCloseSource();
  }

  async function openSource(orderOrReservation) {
    if (sourceType === "order") {
      await onOpenOrder(orderOrReservation);
    } else {
      await onOpenReservation(orderOrReservation);
    }
    setView("detail");
  }

  if (view === "detail" && selectedSource) {
    const sourceNumber =
      sourceType === "order"
        ? selectedSource.order_number
        : selectedSource.reservation_number;
    const sourceDate =
      sourceType === "order"
        ? selectedSource.order_date
        : selectedSource.reservation_date;

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <AdminPanel
            title={
              sourceType === "order"
                ? "Warehouse Order Return"
                : "Warehouse Reservation Return"
            }
            description=""
            onBack={backToList}
          >
            {detailLoading ? (
              <PageLoader className="min-h-40" />
            ) : (
              <>
                <dl className="divide-y divide-border/50">
                  {[
                    [
                      sourceType === "order" ? "Order" : "Reservation",
                      sourceNumber,
                    ],
                    ["Date", formatDate(sourceDate)],
                    ["Plant", selectedSource.plant_code ?? "—"],
                    ["Warehouse", selectedSource.warehouse_code ?? "—"],
                    ["Status", normalizeStatus(returnSourceStatus(selectedSource))],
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
                  <StatusBadge status={returnSourceStatus(selectedSource)} />
                </div>
              </>
            )}
          </AdminPanel>

          <AdminDataTable
            title="Line Item & Issued Quantity"
            description=""
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>Ordered</AdminTableHeadCell>
                  <AdminTableHeadCell>Gross Issued</AdminTableHeadCell>
                  <AdminTableHeadCell>Returned</AdminTableHeadCell>
                  <AdminTableHeadCell>Net Issued</AdminTableHeadCell>
                  <AdminTableHeadCell>Open</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {selectedSource.items.map((item) => {
                  const netIssued =
                    item.net_issued_quantity != null
                      ? item.net_issued_quantity
                      : Math.max(
                          0,
                          Number(item.issued_quantity || 0) -
                            Number(item.returned_quantity || 0),
                        );
                  return (
                    <AdminTableBodyRow key={item.id}>
                      <AdminTableCell className={compactCellClass}>
                        {displayLineNo(item.line_no)}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <div className="font-medium text-foreground">
                          {item.material_code}
                        </div>
                        {item.material_name ? (
                          <div className="text-xs text-muted-foreground">
                            {item.material_name}
                          </div>
                        ) : null}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(compactCellClass, "tabular-nums")}
                      >
                        {formatQuantityWithUom(item.quantity, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(compactCellClass, "tabular-nums text-muted-foreground")}
                      >
                        {formatQuantityWithUom(item.issued_quantity, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(compactCellClass, "tabular-nums text-muted-foreground")}
                      >
                        {formatQuantityWithUom(item.returned_quantity || 0, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,
                          "tabular-nums font-semibold text-blue-600 dark:text-blue-400",
                        )}
                      >
                        {formatQuantityWithUom(netIssued, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(compactCellClass, "tabular-nums font-semibold")}
                      >
                        {formatQuantityWithUom(item.open_quantity, item.uom)}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  );
                })}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>

        <MasterReturnScanPanel
          source={selectedSource}
          emptyBins={emptyBins}
          warehouseCode={warehouseCode || selectedSource?.warehouse_code}
          working={working}
          canExecute={canReturn}
          onConfirmReturn={onConfirmReturn}
        />
      </div>
    );
  }

  const listCount =
    sourceType === "order"
      ? returnableOrders.length
      : returnableReservations.length;

  return (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
            aria-hidden
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={
              sourceType === "order"
                ? "Search orders for return..."
                : "Search reservations for return..."
            }
            className="pl-9"
          />
        </div>
        <span className="text-xs font-medium text-muted-foreground">
          {listCount} available for return
        </span>
      </div>

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>
              {sourceType === "order" ? "Order" : "Reservation"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>
              {sourceType === "reservation" ? "Date & Time" : "Date"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="w-10">
              <span className="sr-only">Open</span>
            </AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {sourceType === "order" ? (
            returnableOrders.length ? (
              returnableOrders.map((order) => (
                <AdminTableBodyRow
                  key={order.id}
                  className="cursor-pointer hover:bg-muted/40"
                  onClick={() => void openSource(order)}
                >
                  <AdminTableCell className={compactCellClass}>
                    <div className="font-semibold text-foreground">
                      {order.order_number}
                    </div>
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {formatDate(order.order_date)}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {order.plant_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {order.warehouse_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <StatusBadge status={returnSourceStatus(order)} />
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "w-10 text-muted-foreground/50 text-right",
                    )}
                  >
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                No orders with issued items found for return.
              </AdminTableEmptyRow>
            )
          ) : returnableReservations.length ? (
            returnableReservations.map((res) => (
              <AdminTableBodyRow
                key={res.id}
                className="cursor-pointer hover:bg-muted/40"
                onClick={() => void openSource(res)}
              >
                <AdminTableCell className={compactCellClass}>
                  <div className="font-semibold text-foreground">
                    {res.reservation_number}
                  </div>
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {formatDateTime(res.created_at || res.reservation_date)}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {res.plant_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {res.warehouse_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <StatusBadge status={returnSourceStatus(res)} />
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,
                    "w-10 text-muted-foreground/50 text-right",
                  )}
                >
                  <ChevronRight className="ml-auto size-4" aria-hidden />
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={6}>
              No reservations with issued items found for return.
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );
}
