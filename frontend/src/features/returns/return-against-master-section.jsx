import { useEffect, useMemo, useState } from"react";
import { ChevronRight, ClipboardList, Search } from"lucide-react";
import { PageLoader } from"@/components/ui/page-loader";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from"@/components/layout/list-page-ui";
import {
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailBackButton,
} from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import { Input } from"@/components/ui/input";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { cn, displayLineNo } from"@/lib/utils";
import {
  formatDate,
  normalizeStatus,
  StatusBadge,
} from"@/pages/workspace/workspace-shared";

import { MasterReturnScanPanel } from"@/features/warehouse/master-return-scan-panel";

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

function sourceReturnableLineCount(source) {
  return source.items.filter((item) => returnableQuantity(item) > 0).length;
}

export function ReturnAgainstMasterSection({
  sourceType,
  orders,
  reservations,
  selectedOrder,
  selectedReservation,
  detailLoading,
  working,
  canReturn = false,
  onOpenOrder,
  onOpenReservation,
  onCloseSource,
  onReturnLine,
  onRefreshSource,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");

  const selectedSource =
    sourceType ==="order" ? selectedOrder : selectedReservation;

  const filteredOrders = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return [...orders]
      .filter((order) => {
        if (!normalized) return true;
        return [
          order.order_number,
          order.external_reference_no ??"",
          order.plant_code ??"",
          order.warehouse_code ??"",
          order.status,
          ...(Array.isArray(order?.items)
            ? order.items.map((item) => item.material_code ??"")
            : []),
        ]
          .join("")
          .toLowerCase()
          .includes(normalized);
      })
      .sort(
        (left, right) =>
          sourceReturnableLineCount(right) - sourceReturnableLineCount(left) ||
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
          reservation.external_reference_no ??"",
          reservation.plant_code ??"",
          reservation.warehouse_code ??"",
          reservation.status,
          ...(Array.isArray(reservation?.items)
            ? reservation.items.map((item) => item.material_code ??"")
            : []),
        ]
          .join("")
          .toLowerCase()
          .includes(normalized);
      })
      .sort(
        (left, right) =>
          sourceReturnableLineCount(right) - sourceReturnableLineCount(left) ||
          right.reservation_date.localeCompare(left.reservation_date) ||
          left.reservation_number.localeCompare(right.reservation_number),
      );
  }, [reservations, search]);

  useEffect(() => {
    if (view ==="detail") {
      const title =
        sourceType ==="order"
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
    if (sourceType ==="order") {
      await onOpenOrder(orderOrReservation);
    } else {
      await onOpenReservation(orderOrReservation);
    }
    setView("detail");
  }

  if (view ==="detail" && selectedSource) {
    const sourceNumber =
      sourceType ==="order"
        ? selectedSource.order_number
        : selectedSource.reservation_number;
    const sourceDate =
      sourceType ==="order"
        ? selectedSource.order_date
        : selectedSource.reservation_date;
    const returnableLineCount = sourceReturnableLineCount(selectedSource);

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="rounded-xl border border-border/70 bg-card p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <DetailBackButton onClick={backToList} className="-ml-1" />
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                <ClipboardList className="size-4" />
              </div>
              <h2 className="text-sm font-bold text-foreground">
                {sourceType ==="order"
                  ?"Warehouse Order"
                  :"Warehouse Reservation"}
              </h2>
            </div>
            <StatusBadge status={selectedSource.status} />
          </div>

          {detailLoading ? (
            <PageLoader className="min-h-40" />
          ) : (
            <div className="grid gap-x-12 gap-y-2.5 sm:grid-cols-2">
              <div className="space-y-2">
                <DetailRow
                  label={sourceType ==="order" ?"Order" :"Reservation"}
                  value={sourceNumber}
                />
                <DetailRow label="Date" value={formatDate(sourceDate)} />
                <DetailRow
                  label="Plant"
                  value={selectedSource.plant_code ??"—"}
                />
              </div>
              <div className="space-y-2">
                <DetailRow
                  label="Warehouse"
                  value={selectedSource.warehouse_code ??"—"}
                />
                <DetailRow
                  label="Status"
                  value={normalizeStatus(selectedSource.status)}
                />
                <DetailRow
                  label="Returnable lines"
                  value={String(returnableLineCount)}
                />
              </div>
            </div>
          )}
        </div>

        <AdminDataTable
          title="Line Item"
          description="Issued and returnable quantities per line."
        >
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Line</AdminTableHeadCell>
                <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                <AdminTableHeadCell>Issued</AdminTableHeadCell>
                <AdminTableHeadCell>Returned</AdminTableHeadCell>
                <AdminTableHeadCell>Returnable</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {selectedSource.items.map((item) => (
                <AdminTableBodyRow key={item.id}>
                  <AdminTableCell className={compactCellClass}>
                    {displayLineNo(item.line_no)}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <div className="text-sm">
                      {item.material_code}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {item.material_name}
                    </div>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"tabular-nums")}
                  >
                    {item.issued_quantity}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"tabular-nums")}
                  >
                    {item.returned_quantity}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"tabular-nums")}
                  >
                    {returnableQuantity(item)} {item.uom}
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))}
            </TableBody>
          </Table>
        </AdminDataTable>

        <MasterReturnScanPanel
          source={selectedSource}
          working={working}
          canExecute={canReturn}
          onReturnLine={onReturnLine}
          onComplete={() => void onRefreshSource()}
        />
      </div>
    );
  }

  const listCount =
    sourceType ==="order"
      ? filteredOrders.length
      : filteredReservations.length;
  const totalCount =
    sourceType ==="order" ? orders.length : reservations.length;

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
              sourceType ==="order"
                ?"Search order no., reference, plant, or material"
                :"Search reservation no., reference, plant, or material"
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
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>
              {sourceType ==="order" ?"Order" :"Reservation"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>Date</AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Returnable lines</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {sourceType ==="order" ? (
            filteredOrders.length ? (
              filteredOrders.map((order, idx) => (
                <AdminTableBodyRow
                  key={order.id}
                  interactive={false}
                >
                  <AdminTableCell
                    className={cn(
                      compactCellClass, "w-14 font-mono text-xs text-muted-foreground",
                    )}
                  >
                    {idx + 1}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,"text-sm font-semibold",
                    )}
                  >
                    {order.order_number}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {formatDate(order.order_date)}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {order.plant_code ??"—"}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {order.warehouse_code ??"—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"tabular-nums")}
                  >
                    {sourceReturnableLineCount(order)}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <AdminPillBadge tone="info">
                      {normalizeStatus(order.status)}
                    </AdminPillBadge>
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
                        void openSource(order);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={8}>
                {orders.length
                  ?"No matching warehouse orders."
                  :"No return orders yet. Create a RETURN order under Warehouse Orders."}
              </AdminTableEmptyRow>
            )
          ) : filteredReservations.length ? (
            filteredReservations.map((reservation, idx) => (
              <AdminTableBodyRow
                key={reservation.id}
                interactive={false}
              >
                <AdminTableCell
                  className={cn(
                    compactCellClass, "w-14 font-mono text-xs text-muted-foreground",
                  )}
                >
                  {idx + 1}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,"text-sm font-medium text-slate-800 dark:text-slate-100",
                  )}
                >
                  {reservation.reservation_number}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {formatDate(reservation.reservation_date)}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {reservation.plant_code ??"—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {reservation.warehouse_code ??"—"}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass,"tabular-nums text-sm font-medium text-slate-800 dark:text-slate-100")}
                >
                  {sourceReturnableLineCount(reservation)}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge tone="info">
                    {normalizeStatus(reservation.status)}
                  </AdminPillBadge>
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
                      void openSource(reservation);
                    }}
                  >
                    Details
                  </Button>
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={8}>
              {reservations.length
                ?"No matching warehouse reservations."
                :"No return reservations yet. Create a RETURN reservation under Warehouse Reservations."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );
}
