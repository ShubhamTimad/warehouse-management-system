import { useEffect, useMemo, useState } from "react";
import { ChevronRight, PackageMinus, Search } from "lucide-react";
import { AdminDataTable, AdminTableBodyRow } from "@/components/layout/list-page-ui";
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
import { formatDate, normalizeStatus, StatusBadge } from "@/pages/workspace/workspace-shared";
import type {
  WarehouseDocumentPublic,
  WarehouseOrderPublic,
  WarehouseReservationPublic,
  WarehouseTaskPublic,
} from "@/types/api";
import { IssuePickConfirmPanel } from "./issue-pick-confirm-panel";

export type IssueAgainstMasterView = "list" | "detail" | "pick";
export type IssueSourceType = "order" | "reservation";

const compactCellClass = "py-2.5";

function documentBelongsToOrder(document: WarehouseDocumentPublic, order: WarehouseOrderPublic): boolean {
  return (
    document.external_reference_no === order.order_number ||
    document.meta_json?.warehouse_order_id === order.id
  );
}

function documentBelongsToReservation(
  document: WarehouseDocumentPublic,
  reservation: WarehouseReservationPublic,
): boolean {
  return (
    document.external_reference_no === reservation.reservation_number ||
    document.meta_json?.warehouse_reservation_id === reservation.id
  );
}

function hasOpenIssueDocument(documents: WarehouseDocumentPublic[]): boolean {
  return documents.some((document) => ["OPEN", "IN_PROGRESS"].includes(document.status.toUpperCase()));
}

interface IssueAgainstMasterSectionProps {
  sourceType: IssueSourceType;
  orders: WarehouseOrderPublic[];
  reservations: WarehouseReservationPublic[];
  issueDocuments: WarehouseDocumentPublic[];
  tasks: WarehouseTaskPublic[];
  selectedOrder: WarehouseOrderPublic | null;
  selectedReservation: WarehouseReservationPublic | null;
  selectedIssueDocument: WarehouseDocumentPublic | null;
  detailLoading: boolean;
  working: string | null;
  canIssue?: boolean;
  taskDueAt: string;
  taskPriority: string;
  onOpenOrder: (order: WarehouseOrderPublic) => void | Promise<void>;
  onOpenReservation: (reservation: WarehouseReservationPublic) => void | Promise<void>;
  onCloseSource: () => void;
  onCreateIssue: () => void | Promise<void>;
  onSelectIssueDocument: (document: WarehouseDocumentPublic) => void;
  onCreateTasks: () => void | Promise<void>;
  onConfirmTask: (payload: {
    task: WarehouseTaskPublic;
    sourceBinId: string;
    storageUnitId: string | null;
    confirmedQty: string;
  }) => void | Promise<void>;
  onTaskDueAtChange: (value: string) => void;
  onTaskPriorityChange: (value: string) => void;
  onViewChange?: (view: IssueAgainstMasterView, title?: string | null) => void;
}

export function IssueAgainstMasterSection({
  sourceType,
  orders,
  reservations,
  issueDocuments,
  tasks,
  selectedOrder,
  selectedReservation,
  selectedIssueDocument,
  detailLoading,
  working,
  canIssue = false,
  taskDueAt,
  taskPriority,
  onOpenOrder,
  onOpenReservation,
  onCloseSource,
  onCreateIssue,
  onSelectIssueDocument,
  onCreateTasks,
  onConfirmTask,
  onTaskDueAtChange,
  onTaskPriorityChange,
  onViewChange,
}: IssueAgainstMasterSectionProps) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState<IssueAgainstMasterView>("list");
  const [selectedTask, setSelectedTask] = useState<WarehouseTaskPublic | null>(null);

  const selectedSource = sourceType === "order" ? selectedOrder : selectedReservation;

  const linkedIssueDocuments = useMemo(() => {
    if (!selectedSource) {
      return [];
    }
    return issueDocuments
      .filter((document) =>
        sourceType === "order"
          ? documentBelongsToOrder(document, selectedSource as WarehouseOrderPublic)
          : documentBelongsToReservation(document, selectedSource as WarehouseReservationPublic),
      )
      .sort((left, right) => right.document_no.localeCompare(left.document_no));
  }, [issueDocuments, selectedSource, sourceType]);

  const linkedPickTasks = useMemo(() => {
    const documentIds = new Set(linkedIssueDocuments.map((document) => document.id));
    return tasks
      .filter((task) => task.task_type === "PICK" && task.document_id && documentIds.has(task.document_id))
      .sort((left, right) => left.task_no.localeCompare(right.task_no));
  }, [linkedIssueDocuments, tasks]);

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
          ...order.items.map((item) => item.material_code),
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      })
      .sort(
        (left, right) =>
          Number(right.open_item_count > 0) - Number(left.open_item_count > 0) ||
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
          ...reservation.items.map((item) => item.material_code),
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      })
      .sort(
        (left, right) =>
          Number(right.open_item_count > 0) - Number(left.open_item_count > 0) ||
          right.reservation_date.localeCompare(left.reservation_date) ||
          left.reservation_number.localeCompare(right.reservation_number),
      );
  }, [reservations, search]);

  useEffect(() => {
    if (view === "pick") {
      onViewChange?.(view, selectedTask?.task_no ?? null);
      return;
    }
    if (view === "detail") {
      const title =
        sourceType === "order"
          ? selectedOrder?.order_number ?? null
          : selectedReservation?.reservation_number ?? null;
      onViewChange?.(view, title);
      return;
    }
    onViewChange?.(view, null);
  }, [
    onViewChange,
    selectedOrder?.order_number,
    selectedReservation?.reservation_number,
    selectedTask?.task_no,
    sourceType,
    view,
  ]);

  useEffect(() => {
    if (!linkedIssueDocuments.length) {
      return;
    }
    if (
      !selectedIssueDocument ||
      !linkedIssueDocuments.some((document) => document.id === selectedIssueDocument.id)
    ) {
      onSelectIssueDocument(linkedIssueDocuments[0]);
    }
  }, [linkedIssueDocuments, onSelectIssueDocument, selectedIssueDocument]);

  function backToList() {
    setView("list");
    setSelectedTask(null);
    onCloseSource();
  }

  function backToDetail() {
    setView("detail");
    setSelectedTask(null);
  }

  async function openSource(orderOrReservation: WarehouseOrderPublic | WarehouseReservationPublic) {
    if (sourceType === "order") {
      await onOpenOrder(orderOrReservation as WarehouseOrderPublic);
    } else {
      await onOpenReservation(orderOrReservation as WarehouseReservationPublic);
    }
    setView("detail");
    setSelectedTask(null);
  }

  function openPickTask(task: WarehouseTaskPublic) {
    setSelectedTask(task);
    setView("pick");
  }

  if (view === "pick" && selectedTask) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button type="button" variant="ghost" size="sm" className="h-8 w-fit px-2 text-muted-foreground" onClick={backToDetail}>
          Back to {sourceType === "order" ? "order" : "reservation"}
        </Button>
        <IssuePickConfirmPanel
          task={selectedTask}
          working={working}
          canConfirm={canIssue}
          onConfirmTask={async (payload) => {
            await onConfirmTask(payload);
            backToDetail();
          }}
        />
      </div>
    );
  }

  if (view === "detail" && selectedSource) {
    const sourceNumber =
      sourceType === "order"
        ? (selectedSource as WarehouseOrderPublic).order_number
        : (selectedSource as WarehouseReservationPublic).reservation_number;
    const sourceDate =
      sourceType === "order"
        ? (selectedSource as WarehouseOrderPublic).order_date
        : (selectedSource as WarehouseReservationPublic).reservation_date;
    const openIssueExists = hasOpenIssueDocument(linkedIssueDocuments);
    const canCreateIssue =
      canIssue && selectedSource.process_type === "ISSUE" && selectedSource.open_item_count > 0 && !openIssueExists && Boolean(selectedSource.warehouse_code);

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button type="button" variant="ghost" size="sm" className="h-8 w-fit px-2 text-muted-foreground" onClick={backToList}>
          Back to list
        </Button>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <AdminPanel
            title={sourceType === "order" ? "Warehouse order" : "Warehouse reservation"}
            description="Source demand used to create and execute issue documents."
          >
            {detailLoading ? (
              <p className="p-4 text-sm text-muted-foreground">Loading...</p>
            ) : (
              <>
                <dl className="divide-y divide-border/50">
                  {[
                    [sourceType === "order" ? "Order" : "Reservation", sourceNumber],
                    ["Date", formatDate(sourceDate)],
                    ["Plant", selectedSource.plant_code ?? "—"],
                    ["Warehouse", selectedSource.warehouse_code ?? "—"],
                    ["Reference", selectedSource.external_reference_no ?? "—"],
                    ["Status", normalizeStatus(selectedSource.status)],
                    ["Open lines", String(selectedSource.open_item_count)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 px-4 py-3">
                      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                      <dd className="text-right text-sm font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="border-t border-border/50 px-4 py-3">
                  <StatusBadge status={selectedSource.status} />
                </div>
                {canCreateIssue ? (
                  <div className="border-t border-border/50 px-4 py-3">
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => void onCreateIssue()}
                      disabled={working === `create-issue-from-${sourceType}`}
                    >
                      <PackageMinus className="size-4" aria-hidden />
                      {working === `create-issue-from-${sourceType}` ? "Creating issue..." : "Create issue document"}
                    </Button>
                  </div>
                ) : null}
                {openIssueExists ? (
                  <p className="border-t border-border/50 px-4 py-3 text-xs text-muted-foreground">
                    An open issue document already exists for this {sourceType}. Create pick tasks or confirm picks below.
                  </p>
                ) : null}
              </>
            )}
          </AdminPanel>

          <AdminDataTable title="Demand lines" description="Ordered, issued, and open quantities per line.">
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
                    <AdminTableCell className={compactCellClass}>{item.line_no}</AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <div className="font-mono text-sm">{item.material_code}</div>
                      <div className="truncate text-xs text-muted-foreground">{item.material_name}</div>
                    </AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>
                      {item.quantity} {item.uom}
                    </AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>{item.issued_quantity}</AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>{item.open_quantity}</AdminTableCell>
                  </AdminTableBodyRow>
                ))}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <AdminDataTable title="Issue documents" description={`Issue documents linked to ${sourceNumber}.`}>
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Document</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {linkedIssueDocuments.length ? (
                  linkedIssueDocuments.map((document) => (
                    <AdminTableBodyRow
                      key={document.id}
                      onClick={() => onSelectIssueDocument(document)}
                      data-state={selectedIssueDocument?.id === document.id ? "selected" : undefined}
                    >
                      <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-semibold")}>
                        {document.document_no}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>{document.warehouse_code ?? "—"}</AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <StatusBadge status={document.status} />
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={3}>
                    No issue documents yet. Create one from open demand lines.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>

          <AdminPanel title="Create pick tasks" description="Generate pick tasks for the selected issue document.">
            {selectedIssueDocument && linkedIssueDocuments.some((document) => document.id === selectedIssueDocument.id) ? (
              <div className="space-y-4 p-4">
                <dl className="grid gap-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Document</dt>
                    <dd className="font-medium">{selectedIssueDocument.document_no}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Status</dt>
                    <dd className="font-medium">{normalizeStatus(selectedIssueDocument.status)}</dd>
                  </div>
                </dl>
                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">Priority</span>
                  <select
                    className="h-9 w-full rounded-md border border-border/60 bg-background px-3 text-sm"
                    value={taskPriority}
                    onChange={(event) => onTaskPriorityChange(event.target.value)}
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">Due at</span>
                  <input
                    type="datetime-local"
                    className="h-9 w-full rounded-md border border-border/60 bg-background px-3 text-sm"
                    value={taskDueAt}
                    onChange={(event) => onTaskDueAtChange(event.target.value)}
                  />
                </label>
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => void onCreateTasks()}
                  disabled={working === "create-tasks" || !canIssue}
                >
                  {working === "create-tasks" ? "Creating..." : "Create pick tasks"}
                </Button>
              </div>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">Select an issue document to create pick tasks.</p>
            )}
          </AdminPanel>
        </div>

        <AdminDataTable title="Pick tasks" description="Confirm picks against stock for this source.">
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Task</AdminTableHeadCell>
                <AdminTableHeadCell>Document</AdminTableHeadCell>
                <AdminTableHeadCell>Material</AdminTableHeadCell>
                <AdminTableHeadCell>Qty</AdminTableHeadCell>
                <AdminTableHeadCell>Status</AdminTableHeadCell>
                <AdminTableHeadCell className="w-10">
                  <span className="sr-only">Open</span>
                </AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {linkedPickTasks.length ? (
                linkedPickTasks.map((task) => (
                  <AdminTableBodyRow key={task.id} onClick={() => openPickTask(task)}>
                    <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-semibold")}>{task.task_no}</AdminTableCell>
                    <AdminTableCell className={compactCellClass}>{task.document_no ?? "—"}</AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <div className="font-mono text-sm">{task.material_code ?? "—"}</div>
                      <div className="truncate text-xs text-muted-foreground">{task.material_name ?? ""}</div>
                    </AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>
                      {task.planned_qty} {task.uom}
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <AdminPillBadge tone="info">{normalizeStatus(task.status)}</AdminPillBadge>
                    </AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "w-10 text-muted-foreground/50")}>
                      <ChevronRight className="ml-auto size-4" aria-hidden />
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={6}>
                  No pick tasks yet. Create an issue document and generate pick tasks.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      </div>
    );
  }

  const listCount = sourceType === "order" ? filteredOrders.length : filteredReservations.length;
  const totalCount = sourceType === "order" ? orders.length : reservations.length;

  return (
    <AdminDataTable className="min-h-[20rem] flex-1" contentClassName="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70" aria-hidden />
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
          {listCount === totalCount ? `${totalCount} records` : `${listCount} / ${totalCount}`}
        </span>
      </div>
      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>{sourceType === "order" ? "Order" : "Reservation"}</AdminTableHeadCell>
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
                <AdminTableBodyRow key={order.id} onClick={() => void openSource(order)}>
                  <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-semibold")}>{order.order_number}</AdminTableCell>
                  <AdminTableCell className={compactCellClass}>{formatDate(order.order_date)}</AdminTableCell>
                  <AdminTableCell className={compactCellClass}>{order.plant_code ?? "—"}</AdminTableCell>
                  <AdminTableCell className={compactCellClass}>{order.warehouse_code ?? "—"}</AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>{order.open_item_count}</AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <AdminPillBadge tone="info">{normalizeStatus(order.status)}</AdminPillBadge>
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "w-10 text-muted-foreground/50")}>
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={7}>
                {orders.length ? "No matching warehouse orders." : "No warehouse orders yet. Create one under Warehouse Orders."}
              </AdminTableEmptyRow>
            )
          ) : filteredReservations.length ? (
            filteredReservations.map((reservation) => (
              <AdminTableBodyRow key={reservation.id} onClick={() => void openSource(reservation)}>
                <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-semibold")}>
                  {reservation.reservation_number}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>{formatDate(reservation.reservation_date)}</AdminTableCell>
                <AdminTableCell className={compactCellClass}>{reservation.plant_code ?? "—"}</AdminTableCell>
                <AdminTableCell className={compactCellClass}>{reservation.warehouse_code ?? "—"}</AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>{reservation.open_item_count}</AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge tone="info">{normalizeStatus(reservation.status)}</AdminPillBadge>
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "w-10 text-muted-foreground/50")}>
                  <ChevronRight className="ml-auto size-4" aria-hidden />
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={7}>
              {reservations.length
                ? "No matching warehouse reservations."
                : "No warehouse reservations yet. Create one under Warehouse Reservations."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );
}
