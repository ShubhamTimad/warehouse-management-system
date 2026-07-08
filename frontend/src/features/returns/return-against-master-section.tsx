import { useEffect, useMemo, useState } from "react";
import { ChevronRight, RotateCcw, Search } from "lucide-react";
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
import type { WarehouseDocumentPublic, WarehouseOrderPublic, WarehouseReservationPublic } from "@/types/api";

export type ReturnAgainstMasterView = "list" | "detail";
export type ReturnSourceType = "order" | "reservation";

const compactCellClass = "py-2.5";
const DEFAULT_RETURN_BIN = "WMSD-RET-01";

function returnableQuantity(item: { issued_quantity: string; returned_quantity: string }): number {
  return Math.max(0, Number(item.issued_quantity) - Number(item.returned_quantity));
}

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

function hasOpenReturnDocument(documents: WarehouseDocumentPublic[]): boolean {
  return documents.some((document) => ["OPEN", "IN_PROGRESS"].includes(document.status.toUpperCase()));
}

function sourceReturnableLineCount(source: WarehouseOrderPublic | WarehouseReservationPublic): number {
  return source.items.filter((item) => returnableQuantity(item) > 0).length;
}

interface ReturnAgainstMasterSectionProps {
  sourceType: ReturnSourceType;
  orders: WarehouseOrderPublic[];
  reservations: WarehouseReservationPublic[];
  returnDocuments: WarehouseDocumentPublic[];
  selectedOrder: WarehouseOrderPublic | null;
  selectedReservation: WarehouseReservationPublic | null;
  detailLoading: boolean;
  working: string | null;
  canReturn?: boolean;
  onOpenOrder: (order: WarehouseOrderPublic) => void | Promise<void>;
  onOpenReservation: (reservation: WarehouseReservationPublic) => void | Promise<void>;
  onCloseSource: () => void;
  onCreateReturn: (toBinCode: string) => void | Promise<void>;
  onConfirmReturn: (documentId: string) => void | Promise<void>;
  onViewChange?: (view: ReturnAgainstMasterView, title?: string | null) => void;
}

export function ReturnAgainstMasterSection({
  sourceType,
  orders,
  reservations,
  returnDocuments,
  selectedOrder,
  selectedReservation,
  detailLoading,
  working,
  canReturn = false,
  onOpenOrder,
  onOpenReservation,
  onCloseSource,
  onCreateReturn,
  onConfirmReturn,
  onViewChange,
}: ReturnAgainstMasterSectionProps) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ReturnAgainstMasterView>("list");
  const [returnBinCode, setReturnBinCode] = useState(DEFAULT_RETURN_BIN);

  const selectedSource = sourceType === "order" ? selectedOrder : selectedReservation;

  const linkedReturnDocuments = useMemo(() => {
    if (!selectedSource) {
      return [];
    }
    return returnDocuments
      .filter((document) =>
        sourceType === "order"
          ? documentBelongsToOrder(document, selectedSource as WarehouseOrderPublic)
          : documentBelongsToReservation(document, selectedSource as WarehouseReservationPublic),
      )
      .sort((left, right) => right.document_no.localeCompare(left.document_no));
  }, [returnDocuments, selectedSource, sourceType]);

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
          sourceReturnableLineCount(right) - sourceReturnableLineCount(left) ||
          right.reservation_date.localeCompare(left.reservation_date) ||
          left.reservation_number.localeCompare(right.reservation_number),
      );
  }, [reservations, search]);

  useEffect(() => {
    if (view === "detail") {
      const title =
        sourceType === "order"
          ? selectedOrder?.order_number ?? null
          : selectedReservation?.reservation_number ?? null;
      onViewChange?.(view, title);
      return;
    }
    onViewChange?.(view, null);
  }, [onViewChange, selectedOrder?.order_number, selectedReservation?.reservation_number, sourceType, view]);

  function backToList() {
    setView("list");
    onCloseSource();
  }

  async function openSource(orderOrReservation: WarehouseOrderPublic | WarehouseReservationPublic) {
    if (sourceType === "order") {
      await onOpenOrder(orderOrReservation as WarehouseOrderPublic);
    } else {
      await onOpenReservation(orderOrReservation as WarehouseReservationPublic);
    }
    setReturnBinCode(DEFAULT_RETURN_BIN);
    setView("detail");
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
    const returnableLineCount = sourceReturnableLineCount(selectedSource);
    const openReturnExists = hasOpenReturnDocument(linkedReturnDocuments);
    const canCreateReturn =
      canReturn &&
      selectedSource.process_type === "RETURN" &&
      returnableLineCount > 0 &&
      !openReturnExists &&
      Boolean(selectedSource.warehouse_code);
    const createWorkingKey = sourceType === "order" ? "create-return-from-order" : "create-return-from-reservation";
    const confirmWorkingPrefix = sourceType === "order" ? "confirm-return-" : "confirm-reservation-return-";

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button type="button" variant="ghost" size="sm" className="h-8 w-fit px-2 text-muted-foreground" onClick={backToList}>
          Back to list
        </Button>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <AdminPanel
            title={sourceType === "order" ? "Warehouse order" : "Warehouse reservation"}
            description="Source demand used to create and confirm return documents."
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
                    ["Returnable lines", String(returnableLineCount)],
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
                {canCreateReturn ? (
                  <div className="space-y-3 border-t border-border/50 px-4 py-3">
                    <label className="space-y-1.5 text-sm">
                      <span className="text-xs font-medium text-muted-foreground">Return destination bin</span>
                      <Input
                        value={returnBinCode}
                        onChange={(event) => setReturnBinCode(event.target.value.toUpperCase())}
                        placeholder={DEFAULT_RETURN_BIN}
                      />
                    </label>
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => void onCreateReturn(returnBinCode.trim())}
                      disabled={working === createWorkingKey || !returnBinCode.trim()}
                    >
                      <RotateCcw className="size-4" aria-hidden />
                      {working === createWorkingKey ? "Creating return..." : "Create return document"}
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Creates a {sourceType === "order" ? "RETURN_ORDER" : "RETURN_RESERVATION"} document for issued
                      quantities not yet returned.
                    </p>
                  </div>
                ) : null}
                {openReturnExists ? (
                  <p className="border-t border-border/50 px-4 py-3 text-xs text-muted-foreground">
                    An open return document already exists for this {sourceType}. Confirm it below to post stock back.
                  </p>
                ) : null}
                {!returnableLineCount && !linkedReturnDocuments.length ? (
                  <p className="border-t border-border/50 px-4 py-3 text-xs text-muted-foreground">
                    No issued quantities are available to return on this {sourceType}.
                  </p>
                ) : null}
              </>
            )}
          </AdminPanel>

          <AdminDataTable title="Demand lines" description="Issued and returnable quantities per line.">
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>Issued</AdminTableHeadCell>
                  <AdminTableHeadCell>Returned</AdminTableHeadCell>
                  <AdminTableHeadCell>Returnable</AdminTableHeadCell>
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
                    <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>{item.issued_quantity}</AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>{item.returned_quantity}</AdminTableCell>
                    <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>
                      {returnableQuantity(item)} {item.uom}
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>

        <AdminDataTable title="Return documents" description={`Return documents linked to ${sourceNumber}.`}>
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Document</AdminTableHeadCell>
                <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                <AdminTableHeadCell>Status</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">Action</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {linkedReturnDocuments.length ? (
                linkedReturnDocuments.map((document) => {
                  const canConfirm =
                    canReturn && ["OPEN", "IN_PROGRESS"].includes(document.status.toUpperCase());
                  return (
                    <AdminTableBodyRow key={document.id}>
                      <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-semibold")}>
                        {document.document_no}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>{document.warehouse_code ?? "—"}</AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <StatusBadge status={document.status} />
                      </AdminTableCell>
                      <AdminTableCell className={cn(compactCellClass, "text-right")}>
                        {canConfirm ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => void onConfirmReturn(document.id)}
                            disabled={working === `${confirmWorkingPrefix}${document.id}`}
                          >
                            {working === `${confirmWorkingPrefix}${document.id}` ? "Confirming..." : "Confirm return"}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  );
                })
              ) : (
                <AdminTableEmptyRow colSpan={4}>
                  No return documents yet. Create one when issued quantities are available to return.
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
            <AdminTableHeadCell>Returnable lines</AdminTableHeadCell>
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
                  <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>{sourceReturnableLineCount(order)}</AdminTableCell>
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
                <AdminTableCell className={cn(compactCellClass, "tabular-nums")}>
                  {sourceReturnableLineCount(reservation)}
                </AdminTableCell>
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
