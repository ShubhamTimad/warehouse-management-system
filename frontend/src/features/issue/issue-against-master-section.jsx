import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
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
  formatQuantityWithUom,
  normalizeStatus,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

import { MasterIssueScanPanel } from "@/features/warehouse/master-issue-scan-panel";

const compactCellClass = "py-2.5";

export function IssueAgainstMasterSection({
  sourceType,
  orders,
  reservations,
  issueDocumentId,
  tasks,
  inventoryQuants,
  selectedOrder,
  selectedReservation,
  detailLoading,
  working,
  preparingExecution = false,
  canIssue = false,
  onOpenOrder,
  onOpenReservation,
  onCloseSource,
  onPrepareExecution,
  onConfirmPick,
  onRefreshSource,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");

  const selectedSource =
    sourceType === "order" ? selectedOrder : selectedReservation;

  const filteredOrders = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return [...orders]
      .filter((order) => {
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
      .sort(
        (left, right) =>
          Number(right.open_item_count > 0) -
            Number(left.open_item_count > 0) ||
          right.order_date.localeCompare(left.order_date) ||
          left.order_number.localeCompare(right.order_number),
      );
  }, [orders, search]);

  const filteredReservations = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return [...reservations]
      .filter((reservation) => {
        if (!normalized) return true;
        return [
          reservation.reservation_number,
          reservation.external_reference_no ?? "",
          reservation.plant_code ?? "",
          reservation.warehouse_code ?? "",
          reservation.status,
          ...(Array.isArray(reservation?.items)
            ? reservation.items.map((item) => item.material_code ?? "")
            : []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      })
      .sort(
        (left, right) =>
          Number(right.open_item_count > 0) -
            Number(left.open_item_count > 0) ||
          right.reservation_date.localeCompare(left.reservation_date) ||
          left.reservation_number.localeCompare(right.reservation_number),
      );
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
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit px-2 text-muted-foreground"
          onClick={backToList}
        >
          Back to list
        </Button>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <AdminPanel
            title={
              sourceType === "order"
                ? "Warehouse order"
                : "Warehouse reservation"
            }
            description="Scan bins and confirm quantity until all open lines are issued."
          >
            {detailLoading ? (
              <p className="p-4 text-sm text-muted-foreground">Loading...</p>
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
                    ["Status", normalizeStatus(selectedSource.status)],
                    ["Open lines", String(selectedSource.open_item_count)],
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
                  <StatusBadge status={selectedSource.status} />
                </div>
              </>
            )}
          </AdminPanel>

          <AdminDataTable
            title="Demand lines"
            description="Issued and remaining quantities per line."
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>Ordered</AdminTableHeadCell>
                  <AdminTableHeadCell>Issued</AdminTableHeadCell>
                  <AdminTableHeadCell>Open</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {selectedSource.items.map((item) => (
                  <AdminTableBodyRow key={item.id}>
                    <AdminTableCell className={compactCellClass}>
                      {item.line_no}
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <div className="font-mono text-sm">
                        {item.material_code}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {item.material_name}
                      </div>
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(compactCellClass, "tabular-nums")}
                    >
                      {formatQuantityWithUom(item.quantity, item.uom)}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(compactCellClass, "tabular-nums")}
                    >
                      {formatQuantityWithUom(item.issued_quantity, item.uom)}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(
                        compactCellClass,
                        "tabular-nums font-semibold",
                      )}
                    >
                      {formatQuantityWithUom(item.open_quantity, item.uom)}
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>

        <MasterIssueScanPanel
          source={selectedSource}
          issueDocumentId={issueDocumentId}
          tasks={tasks}
          inventoryQuants={inventoryQuants}
          working={working}
          preparing={preparingExecution || detailLoading}
          canExecute={canIssue}
          onPrepare={onPrepareExecution}
          onConfirmPick={onConfirmPick}
          onComplete={() => void onRefreshSource()}
        />
      </div>
    );
  }

  const listCount =
    sourceType === "order"
      ? filteredOrders.length
      : filteredReservations.length;
  const totalCount =
    sourceType === "order" ? orders.length : reservations.length;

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
                ? "Search order no., reference, plant, or material"
                : "Search reservation no., reference, plant, or material"
            }
            className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
          />
        </div>
        <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
          {listCount === totalCount
            ? `${totalCount} records`
            : `${listCount} / ${totalCount}`}
        </span>
      </div>
      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>
              {sourceType === "order" ? "Order" : "Reservation"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>Date</AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Open lines</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="w-10">
              <span className="sr-only">Open</span>
            </AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {sourceType === "order" ? (
            filteredOrders.length ? (
              filteredOrders.map((order) => (
                <AdminTableBodyRow
                  key={order.id}
                  onClick={() => void openSource(order)}
                >
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "font-mono text-sm font-semibold",
                    )}
                  >
                    {order.order_number}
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
                  <AdminTableCell
                    className={cn(compactCellClass, "tabular-nums")}
                  >
                    {order.open_item_count}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <AdminPillBadge tone="info">
                      {normalizeStatus(order.status)}
                    </AdminPillBadge>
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
              <AdminTableEmptyRow colSpan={7}>
                {orders.length
                  ? "No matching warehouse orders."
                  : "No issue orders yet. Create an ISSUE order under Warehouse Orders."}
              </AdminTableEmptyRow>
            )
          ) : filteredReservations.length ? (
            filteredReservations.map((reservation) => (
              <AdminTableBodyRow
                key={reservation.id}
                onClick={() => void openSource(reservation)}
              >
                <AdminTableCell
                  className={cn(
                    compactCellClass,
                    "font-mono text-sm font-semibold",
                  )}
                >
                  {reservation.reservation_number}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {formatDate(reservation.reservation_date)}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {reservation.plant_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {reservation.warehouse_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass, "tabular-nums")}
                >
                  {reservation.open_item_count}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge tone="info">
                    {normalizeStatus(reservation.status)}
                  </AdminPillBadge>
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
            <AdminTableEmptyRow colSpan={7}>
              {reservations.length
                ? "No matching warehouse reservations."
                : "No issue reservations yet. Create an ISSUE reservation under Warehouse Reservations."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );
}
