import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, Clock, History, Search, ShieldCheck } from "lucide-react";
import { AuditLogTimeline } from "@/components/common/audit-log-timeline";
import { useAuth } from "@/context/auth-context";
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
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

function auditDateTime(...values) {
  for (const value of values) {
    if (!value) continue;
    const formatted = formatDateTime(value);
    if (formatted && formatted !== "—") return formatted;
  }
  return "—";
}

import { PageLoader } from "@/components/ui/page-loader";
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
  onCloseRemaining,
  onRefreshSource,
  onViewChange,
  navResetKey,
  warehouseCode = "",
}) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");
  const [statusTab, setStatusTab] = useState("open");

  useEffect(() => {
    setView("list");
    onCloseSource?.();
  }, [navResetKey]);

  const auth = useAuth();
  const operatorName = auth?.user?.full_name || auth?.user?.username || "System User";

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
        const status = String(reservation?.status || "").trim().toUpperCase();
        const isClosed = status === "CLOSED" || status === "CANCELLED";
        if (statusTab === "closed") return isClosed;
        return !isClosed;
      })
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
      .sort((left, right) => {
        const leftTime = new Date(left?.created_at || left?.reservation_date || 0).getTime();
        const rightTime = new Date(right?.created_at || right?.reservation_date || 0).getTime();
        if (rightTime !== leftTime) return rightTime - leftTime;
        return String(right?.reservation_number ?? "").localeCompare(
          String(left?.reservation_number ?? ""),
        );
      });
  }, [reservations, search, statusTab]);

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
                ? "Warehouse Order"
                : "Warehouse Reservation"
            }
            onBack={backToList}
          // description="Scan bins and confirm quantity until all open lines are issued."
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
                    ["Status", normalizeStatus(selectedSource.status)],
                    ["Open Line", String(selectedSource.open_item_count)],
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
            title="Line Item"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>Description</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Ordered</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Gross Issued</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Returned</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Net Issued</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Open</AdminTableHeadCell>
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
                    <AdminTableBodyRow key={item.id} interactive={false}>
                      <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                        {displayLineNo(item.line_no)}
                      </AdminTableCell>
                      <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-medium text-slate-900 dark:text-slate-100")}>
                        {item.material_code || "—"}
                      </AdminTableCell>
                      <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                        {item.material_name || item.material_description || "—"}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(compactCellClass, "!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}
                      >
                        {formatQuantityWithUom(item.quantity, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(compactCellClass, "!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}
                      >
                        {formatQuantityWithUom(item.issued_quantity, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(compactCellClass, "!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}
                      >
                        {formatQuantityWithUom(item.returned_quantity || 0, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,
                          "!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums",
                        )}
                      >
                        {formatQuantityWithUom(netIssued, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,
                          "!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums",
                        )}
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

        <MasterIssueScanPanel
          source={selectedSource}
          issueDocumentId={issueDocumentId}
          tasks={tasks}
          inventoryQuants={inventoryQuants}
          warehouseCode={warehouseCode || selectedSource?.warehouse_code}
          working={working}
          preparing={preparingExecution || detailLoading}
          canExecute={canIssue}
          onPrepare={onPrepareExecution}
          onConfirmPick={onConfirmPick}
          onCloseRemaining={onCloseRemaining}
          onComplete={() => void onRefreshSource()}
        />

        {/* Issue Activity & Picking Audit Log Card */}
        {(() => {
          const docTypeLabel = sourceType === "order" ? "Warehouse Order" : "Reservation";
          const docNo = selectedSource.order_number || selectedSource.reservation_number || "Document";
          const createdTime = auditDateTime(
            selectedSource.created_at,
            selectedSource.order_date,
            selectedSource.reservation_date,
          );

          const creatorName =
            selectedSource.created_by_name ||
            selectedSource.created_by?.full_name ||
            selectedSource.created_by?.username ||
            operatorName;

          const events = [];

          // 1. Order/Reservation Created Event
          events.push({
            id: "doc-created",
            title: `${docTypeLabel} Created & Open for Issue`,
            action: "CREATED",
            display_time: createdTime,
            actor_name: creatorName,
            description: `${docTypeLabel} ${docNo} created for Plant ${selectedSource.plant_code || 'Plant'} (${selectedSource.warehouse_code || 'Warehouse'}). Total demand lines: ${(selectedSource.items || []).length}.`,
            iconColor: "text-blue-600 bg-blue-500/10 border-blue-500/20",
          });

          // 2. Item level issuance events
          (selectedSource.items || []).forEach((item, idx) => {
            const matCode = item.material_code || "Material";
            const matName = item.material_name || "";
            const issuedQty = Number(item.issued_quantity || 0);
            const openQty = Number(item.open_quantity || 0);

            if (issuedQty > 0) {
              events.push({
                id: `item-issued-${item.id || idx}`,
                title: `Stock Picked & Issued (${matCode})`,
                action: "ISSUED",
                display_time: auditDateTime(
                  item.updated_at,
                  selectedSource.updated_at,
                  selectedSource.created_at,
                ),
                actor_name: operatorName,
                description: `Issued ${formatQuantityWithUom(issuedQty, item.uom)} of ${matCode} (${matName}) for ${docNo}. Remaining open quantity: ${formatQuantityWithUom(openQty, item.uom)}.`,
                iconColor: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
              });
            }
          });

          // 3. Picking tasks bin scan events
          (tasks || []).forEach((task, idx) => {
            if (task.source_bin_code || task.scanned_bin_code) {
              const binCode = task.scanned_bin_code || task.source_bin_code;
              events.push({
                id: `task-scan-${task.id || idx}`,
                title: "Source Bin Validated for Picking",
                action: "BIN_VALIDATED",
                display_time: auditDateTime(
                  task.confirmed_at,
                  task.completed_at,
                  task.updated_at,
                  task.created_at,
                ),
                actor_name: operatorName,
                description: `Source bin ${binCode} scanned and validated for material line ${task.material_code || 'Item'}.`,
                iconColor: "text-purple-600 bg-purple-500/10 border-purple-500/20",
              });
            }
          });

          // 4. Overall status audit event
          const isCompleted = normalizeStatus(selectedSource.status) === "COMPLETED" || selectedSource.open_item_count === 0;
          if (isCompleted) {
            const completedTime = auditDateTime(
              selectedSource.completed_at,
              selectedSource.updated_at,
              selectedSource.created_at,
            );

            events.push({
              id: "fulfillment-completed",
              title: `${docTypeLabel} Fulfillment Completed`,
              action: "COMPLETED",
              display_time: completedTime,
              actor_name: operatorName,
              description: `All items on ${docNo} have been picked and issued from warehouse bins. Document status closed.`,
              iconColor: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
            });
          }

          return (
            <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <History className="size-5 text-primary" aria-hidden />
                  <h2 className="text-base font-bold tracking-tight text-foreground">
                    {docTypeLabel} Activity Trail
                  </h2>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {events.length} {events.length === 1 ? "record" : "records"}
                </span>
              </div>

              <div className="pt-2">
                <AuditLogTimeline items={events} emptyText="No activity trail recorded yet." />
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  const listCount =
    sourceType === "order"
      ? filteredOrders.length
      : filteredReservations.length;
  const totalCount =
    sourceType === "order"
      ? orders.length
      : reservations.filter((reservation) => {
          const status = String(reservation?.status || "").trim().toUpperCase();
          const isClosed = status === "CLOSED" || status === "CANCELLED";
          return statusTab === "closed" ? isClosed : !isClosed;
        }).length;

  return (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      {sourceType === "reservation" ? (
        <div className="flex flex-wrap items-center gap-1 border-b border-border/60 bg-muted/20 px-4 py-2">
          {[
            { id: "open", label: "Open" },
            { id: "closed", label: "Closed" },
          ].map((tab) => {
            const isActive = statusTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={cn(
                  "inline-flex items-center rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  isActive
                    ? "bg-background text-foreground shadow-sm border border-border/80"
                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}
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
            <AdminTableHeadCell>
              {sourceType === "reservation" ? "Date & Time" : "Date"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Open line</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="w-16 text-right">Action</AdminTableHeadCell>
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
                      "font-mono text-sm font-medium text-slate-900 dark:text-slate-100",
                    )}
                  >
                    {order.order_number}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                    {formatDate(order.order_date)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                    {order.plant_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                    {order.warehouse_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "tabular-nums text-sm font-normal text-slate-700 dark:text-slate-300")}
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
                      "w-16",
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
                    "font-mono text-sm font-medium text-slate-900 dark:text-slate-100",
                  )}
                >
                  {reservation.reservation_number}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                  {formatDateTime(reservation.created_at || reservation.reservation_date)}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                  {reservation.plant_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                  {reservation.warehouse_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass, "tabular-nums text-sm font-normal text-slate-700 dark:text-slate-300")}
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
                    "w-16",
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
            <AdminTableEmptyRow colSpan={7}>
              {statusTab === "closed"
                ? "No closed reservations."
                : reservations.length
                  ? "No open reservations."
                  : "No issue reservations yet. Create an ISSUE reservation under Warehouse Reservations."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );
}
