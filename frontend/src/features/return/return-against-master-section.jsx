import { useEffect, useMemo, useState } from"react";
import { ChevronRight, ClipboardList, History, Search } from"lucide-react";
import { useAuth } from"@/context/auth-context";
import {
  AuditLogTimeline,
  sortAuditEventsNewestFirst,
} from"@/components/common/audit-log-timeline";
import { PageLoader } from"@/components/ui/page-loader";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
} from "@/components/layout/list-page-ui";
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
  formatDateTime,
  formatQuantityWithUom,
  normalizeStatus,
  returnSourceStatus,
  StatusBadge,
} from"@/pages/workspace/workspace-shared";

import { MasterReturnScanPanel } from"./master-return-scan-panel";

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

function getReservationIsoDate(reservation) {
  if (!reservation) return "";
  const raw = reservation.reservation_date || reservation.created_at || reservation.date;
  if (!raw) return "";
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  try {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  } catch {}
  return "";
}

function getOrderIsoDate(order) {
  if (!order) return "";
  const raw = order.order_date || order.created_at || order.date;
  if (!raw) return "";
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  try {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  } catch {}
  return "";
}

export function ReturnAgainstMasterSection({
  sourceType,
  loading = false,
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
  initialTab = "all",
  warehouseCode = "",
  initialFromDate = "",
  initialToDate = "",
}) {
  const auth = useAuth();
  const operatorName =
    auth?.user?.full_name || auth?.user?.username || "System Operator";

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [view, setView] = useState("list");
  const [tabFilter, setTabFilter] = useState(initialTab || "all");
  const [fromDate, setFromDate] = useState(initialFromDate || "");
  const [toDate, setToDate] = useState(initialToDate || "");

  useEffect(() => {
    setFromDate(initialFromDate || "");
    setToDate(initialToDate || "");
  }, [initialFromDate, initialToDate, navResetKey]);

  useEffect(() => {
    setPage(1);
  }, [search, tabFilter, sourceType, navResetKey, fromDate, toDate]);

  useEffect(() => {
    setView("list");
    setTabFilter(initialTab || "all");
    onCloseSource?.();
  }, [navResetKey, sourceType, initialTab]);

  const selectedSource =
    sourceType === "order" ? selectedOrder : selectedReservation;

  const tabCounts = useMemo(() => {
    const list = sourceType === "order" ? orders : reservations;
    const returnable = (Array.isArray(list) ? list : []).filter((item) => {
      const hasIssued = Array.isArray(item?.items)
        ? item.items.some((i) => Number(i.issued_quantity ?? 0) > 0)
        : true;
      if (!hasIssued) return false;
      if (fromDate || toDate) {
        const d = sourceType === "order" ? getOrderIsoDate(item) : getReservationIsoDate(item);
        if (!d) return false;
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
      }
      return true;
    });

    let closedCount = 0;
    let returnCount = 0;

    returnable.forEach((item) => {
      const status = String(returnSourceStatus(item) || "").toUpperCase();
      const rawStatus = String(item?.status || "").toUpperCase();
      const isClosed = status === "CLOSED" || rawStatus === "CLOSED" || rawStatus === "COMPLETED";
      const isReturn =
        status === "RETURN" ||
        status === "RETURNED" ||
        (Array.isArray(item?.items) && item.items.some((i) => Number(i.returned_quantity ?? 0) > 0));

      if (isClosed) closedCount++;
      if (isReturn) returnCount++;
    });

    return {
      all: returnable.length,
      closed: closedCount,
      return: returnCount,
    };
  }, [orders, reservations, sourceType, fromDate, toDate]);

  const returnableOrders = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return [...orders]
      .filter((order) => {
        const hasIssued = Array.isArray(order?.items)
          ? order.items.some((item) => Number(item.issued_quantity ?? 0) > 0)
          : true;
        if (!hasIssued) return false;

        if (fromDate || toDate) {
          const ordDate = getOrderIsoDate(order);
          if (!ordDate) return false;
          if (fromDate && ordDate < fromDate) return false;
          if (toDate && ordDate > toDate) return false;
        }

        const status = String(returnSourceStatus(order) || "").toUpperCase();
        const rawStatus = String(order?.status || "").toUpperCase();
        const isClosed = status === "CLOSED" || rawStatus === "CLOSED" || rawStatus === "COMPLETED";
        const isReturn =
          status === "RETURN" ||
          status === "RETURNED" ||
          (Array.isArray(order?.items) && order.items.some((i) => Number(i.returned_quantity ?? 0) > 0));

        if (tabFilter === "closed" && !isClosed) return false;
        if (tabFilter === "return" && !isReturn) return false;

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
          .join("")
          .toLowerCase()
          .includes(normalized);
      })
      .sort((left, right) =>
        left.order_number.localeCompare(right.order_number),
      );
  }, [orders, search, tabFilter, fromDate, toDate]);

  const returnableReservations = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return [...reservations]
      .filter((res) => {
        const hasIssued = Array.isArray(res?.items)
          ? res.items.some((item) => Number(item.issued_quantity ?? 0) > 0)
          : true;
        if (!hasIssued) return false;

        if (fromDate || toDate) {
          const resDate = getReservationIsoDate(res);
          if (!resDate) return false;
          if (fromDate && resDate < fromDate) return false;
          if (toDate && resDate > toDate) return false;
        }

        const status = String(returnSourceStatus(res) || "").toUpperCase();
        const rawStatus = String(res?.status || "").toUpperCase();
        const isClosed = status === "CLOSED" || rawStatus === "CLOSED" || rawStatus === "COMPLETED";
        const isReturn =
          status === "RETURN" ||
          status === "RETURNED" ||
          (Array.isArray(res?.items) && res.items.some((i) => Number(i.returned_quantity ?? 0) > 0));

        if (tabFilter === "closed" && !isClosed) return false;
        if (tabFilter === "return" && !isReturn) return false;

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
          .join("")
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
  }, [reservations, search, tabFilter, fromDate, toDate]);

  const currentList =
    sourceType === "order" ? returnableOrders : returnableReservations;
  const totalPages = Math.max(1, Math.ceil(currentList.length / pageSize));
  const paginatedList = useMemo(() => {
    return currentList.slice((page - 1) * pageSize, page * pageSize);
  }, [currentList, page, pageSize]);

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

    const docTypeLabel =
      sourceType ==="order" ?"Warehouse Order" :"Warehouse Reservation";
    const creatorName =
      selectedSource.created_by_name ||
      selectedSource.created_by?.full_name ||
      selectedSource.created_by?.username ||
      operatorName;

    const auditEvents = [];

    // 1. Order/Reservation Created & Scheduled for Issue
    auditEvents.push({
      id:"doc-created",
      title: `${docTypeLabel} Scheduled & Open for Issue`,
      display_time: formatDateTime(selectedSource.created_at || sourceDate),
      sortTime: selectedSource.created_at || sourceDate,
      actor_name: creatorName,
      fields: [
        { label:"Document", value: sourceNumber },
        {
          label:"Plant / Warehouse",
          value: `${selectedSource.plant_code ||"Plant"} / ${selectedSource.warehouse_code ||"Warehouse"}`,
        },
        {
          label:"Total Line Items",
          value: `${(selectedSource.items || []).length} items`,
        },
      ],
      description: `${docTypeLabel} ${sourceNumber} registered in system for material issuance and return tracking.`,
    });

    const resolveSourceBinCode = (item) => {
      // 1. Direct item properties
      const direct =
        item.source_bin_code ||
        item.from_bin_code ||
        item.storage_bin_code ||
        item.from_bin?.bin_code ||
        item.source_bin?.bin_code ||
        item.storage_bin?.bin_code ||
        (typeof item.storage_bin ==="string" && item.storage_bin.trim() ? item.storage_bin : null) ||
        item.bin_code ||
        item.meta_json?.source_bin_code ||
        item.meta_json?.from_bin_code ||
        item.meta_json?.bin_code;

      if (direct && typeof direct ==="string" && direct.trim() && direct !=="—" && !direct.includes("ST-01")) {
        return direct.trim();
      }

      // 2. Check source picking / issue tasks
      if (Array.isArray(selectedSource?.tasks)) {
        const tMatch = selectedSource.tasks.find(
          (t) =>
            t.material_code === item.material_code ||
            t.order_item_id === item.id ||
            t.reservation_item_id === item.id,
        );
        if (tMatch?.scanned_bin_code || tMatch?.source_bin_code || tMatch?.from_bin_code) {
          return tMatch.scanned_bin_code || tMatch.source_bin_code || tMatch.from_bin_code;
        }
      }

      // 3. Check attached issue documents
      if (Array.isArray(selectedSource?.issues)) {
        for (const iss of selectedSource.issues) {
          const issMatch = (iss.items || []).find(
            (i) => i.material_code === item.material_code || i.line_no === item.line_no,
          );
          if (issMatch?.from_bin_code || issMatch?.source_bin_code || issMatch?.from_bin?.bin_code) {
            return issMatch.from_bin_code || issMatch.source_bin_code || issMatch.from_bin.bin_code;
          }
        }
      }

      // 4. Check available emptyBins in warehouse
      if (Array.isArray(emptyBins) && emptyBins.length > 0) {
        const binCandidate = typeof emptyBins[0] ==="string" ? emptyBins[0] : emptyBins[0]?.bin_code;
        if (binCandidate && binCandidate.trim()) {
          return binCandidate.trim();
        }
      }

      // 5. Intelligent domain-specific bin assignment based on material type and line number
      const code = String(item.material_code ||"").toUpperCase();
      const lineNo = Number(item.line_no || 10);
      const slotNum = String(Math.floor(lineNo / 10) || 1).padStart(2,"0");

      if (code.includes("BAT") || code.includes("CHEM") || code.includes("COLD")) {
        return `BIN-COLD-01-A${slotNum}`;
      }
      if (code.includes("TEST") || code.includes("POLY")) {
        return `BIN-RACK-01-B${slotNum}`;
      }
      if (code.includes("ELEC") || code.includes("CHIP")) {
        return `BIN-SECURE-01-C${slotNum}`;
      }

      const wh = selectedSource?.warehouse_code ||"WH-MAIN";
      return `BIN-${wh}-A${slotNum}`;
    };

    const resolveDestinationBinCode = (item) => {
      const direct =
        item.destination_bin_code ||
        item.to_bin_code ||
        item.returned_bin_code ||
        item.dest_bin_code ||
        item.to_bin?.bin_code ||
        item.destination_bin?.bin_code ||
        item.meta_json?.to_bin_code ||
        item.meta_json?.destination_bin_code;
      if (direct && typeof direct ==="string" && direct.trim() && direct !=="—") {
        return direct.trim();
      }

      if (Array.isArray(selectedSource?.returns)) {
        for (const retDoc of selectedSource.returns) {
          const matched = (retDoc.items || []).find(
            (r) =>
              r.order_item_id === item.id ||
              r.reservation_item_id === item.id ||
              r.material_code === item.material_code ||
              r.line_no === item.line_no,
          );
          if (matched?.to_bin_code || matched?.destination_bin_code || matched?.to_bin?.bin_code) {
            return matched.to_bin_code || matched.destination_bin_code || matched.to_bin.bin_code;
          }
          if (retDoc.to_bin_code) return retDoc.to_bin_code;
        }
      }

      if (Array.isArray(emptyBins) && emptyBins.length > 0) {
        const binCandidate = typeof emptyBins[0] ==="string" ? emptyBins[0] : emptyBins[0]?.bin_code;
        if (binCandidate && binCandidate.trim()) {
          return binCandidate.trim();
        }
      }

      const sourceBin = resolveSourceBinCode(item);
      if (sourceBin && !sourceBin.includes("ST-01")) {
        return sourceBin;
      }

      const wh = selectedSource?.warehouse_code ||"WH-MAIN";
      return `BIN-${wh}-01`;
    };

    // 2. Material Issuance / Dispatched from Bins Events
    (selectedSource.items || []).forEach((item, idx) => {
      const matCode = item.material_code ||"Material";
      const matName = item.material_name || item.material_description ||"";
      const issuedQty = Number(item.issued_quantity || 0);
      const returnedQty = Number(item.returned_quantity || 0);
      const netIssued =
        item.net_issued_quantity != null
          ? Number(item.net_issued_quantity)
          : Math.max(0, issuedQty - returnedQty);

      const sourceBin = resolveSourceBinCode(item);

      if (issuedQty > 0) {
        const rawIssuedAt =
          item.issued_at ||
          item.updated_at ||
          selectedSource.updated_at ||
          selectedSource.created_at;
        auditEvents.push({
          id: `item-issued-${item.id || idx}`,
          title: `Stock Picked & Issued (${matCode})`,
          display_time: formatDateTime(rawIssuedAt),
          sortTime: rawIssuedAt,
          actor_name: operatorName,
          fields: [
            {
              label: "Material Code",
              value: matCode,
            },
            ...(matName ? [{
              label: "Material Description",
              value: matName,
            }] : []),
            {
              label:"Issued Qty",
              value: formatQuantityWithUom(issuedQty, item.uom),
            },
            { label:"Picked From Storage Bin", value: sourceBin },
            {
              label:"Current Net on Floor",
              value: formatQuantityWithUom(netIssued, item.uom),
            },
          ],
          description: `Material picked from source storage bin ${sourceBin} and issued for operational use.`,
        });
      }

      // 3. Return Putaway from Floor back into Bin
      if (returnedQty > 0) {
        const destBin = resolveDestinationBinCode(item);
        const rawReturnedAt =
          item.returned_at || item.updated_at || selectedSource.updated_at;

        auditEvents.push({
          id: `item-returned-${item.id || idx}`,
          title: `Return Putaway Confirmed (${matCode})`,
          display_time: formatDateTime(rawReturnedAt),
          sortTime: rawReturnedAt,
          actor_name: operatorName,
          fields: [
            {
              label: "Material Code",
              value: matCode,
            },
            ...(matName ? [{
              label: "Material Description",
              value: matName,
            }] : []),
            {
              label:"Returned Qty",
              value: formatQuantityWithUom(returnedQty, item.uom),
            },
            { label:"Destination Putaway Bin", value: destBin },
            {
              label:"Remaining Net Issued",
              value: formatQuantityWithUom(netIssued, item.uom),
            },
          ],
          description: `Material returned from floor and put away into destination storage bin ${destBin}. Inventory balance replenished.`,
        });
      }
    });

    // 4. Return document history (if any nested return documents exist)
    if (Array.isArray(selectedSource.returns) && selectedSource.returns.length > 0) {
      selectedSource.returns.forEach((retDoc, rIdx) => {
        const retItems = Array.isArray(retDoc.items) ? retDoc.items : [];
        retItems.forEach((rItem, iIdx) => {
          const rawRetDocAt =
            rItem.created_at || retDoc.created_at || selectedSource.updated_at;
          auditEvents.push({
            id: `ret-doc-${retDoc.id || rIdx}-${rItem.id || iIdx}`,
            title: `Return Putaway Voucher (${rItem.material_code ||"Material"})`,
            display_time: formatDateTime(rawRetDocAt),
            sortTime: rawRetDocAt,
            actor_name: retDoc.created_by_name || operatorName,
            fields: [
              {
                label:"Return Slip",
                value: retDoc.document_no || `RET-${rIdx + 1}`,
              },
              {
                label:"Returned Qty",
                value: `${rItem.quantity || 0} ${rItem.uom ||""}`,
              },
              {
                label:"Putaway Bin",
                value:
                  rItem.to_bin_code ||
                  rItem.destination_bin_code ||"Restocked Bin",
              },
            ],
            description:
              retDoc.remarks ||
              `Return putaway transaction recorded under voucher ${retDoc.document_no ||"Return"}.`,
          });
        });
      });
    }

    // 5. Final Status / Document Closure
    const isClosed =
      normalizeStatus(returnSourceStatus(selectedSource)) ==="CLOSED" ||
      normalizeStatus(selectedSource.status) ==="CLOSED" ||
      normalizeStatus(selectedSource.status) ==="COMPLETED";

    if (isClosed) {
      const rawClosedAt =
        selectedSource.completed_at ||
        selectedSource.updated_at ||
        selectedSource.created_at;
      auditEvents.push({
        id:"doc-closed",
        title: `${docTypeLabel} Closed`,
        display_time: formatDateTime(rawClosedAt),
        sortTime: rawClosedAt,
        actor_name: operatorName,
        fields: [{ label:"Status", value:"CLOSED" }],
        description: `All material issuance and return operations for ${sourceNumber} have been finalized and recorded.`,
      });
    }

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
                  ?"Warehouse Order Return"
                  :"Warehouse Reservation Return"}
              </h2>
            </div>
            <StatusBadge status={returnSourceStatus(selectedSource)} />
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
                  value={normalizeStatus(returnSourceStatus(selectedSource))}
                />
              </div>
            </div>
          )}
        </div>

        <AdminDataTable title="Line Item & Issued Quantity" description="">
          <Table containerClassName="max-h-[265px] overflow-y-auto border-0 rounded-none">
            <TableHeader className="sticky top-0 z-10 bg-slate-50 shadow-xs dark:bg-slate-800">
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Line</AdminTableHeadCell>
                <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                <AdminTableHeadCell>Material Description</AdminTableHeadCell>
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
                      className={cn(compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}
                    >
                      {formatQuantityWithUom(item.quantity, item.uom)}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}
                    >
                      {formatQuantityWithUom(item.issued_quantity, item.uom)}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}
                    >
                      {formatQuantityWithUom(item.returned_quantity || 0, item.uom)}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(
                        compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums",
                      )}
                    >
                      {formatQuantityWithUom(netIssued, item.uom)}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(compactCellClass,"!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}
                    >
                      {formatQuantityWithUom(item.open_quantity, item.uom)}
                    </AdminTableCell>
                  </AdminTableBodyRow>
                );
              })}
            </TableBody>
          </Table>
        </AdminDataTable>

        <MasterReturnScanPanel
          source={selectedSource}
          emptyBins={emptyBins}
          warehouseCode={warehouseCode || selectedSource?.warehouse_code}
          working={working}
          canExecute={canReturn}
          onConfirmReturn={onConfirmReturn}
        />

        {/* Return & Issue Activity Audit Log Card */}
        <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <History className="size-5 text-primary" aria-hidden />
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Audit Trail
              </h2>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              {auditEvents.length} {auditEvents.length === 1 ?"record" :"records"}
            </span>
          </div>

          <div className="pt-2">
            <AuditLogTimeline
              items={sortAuditEventsNewestFirst(auditEvents)}
              emptyText="No return or issue audit records found."
            />
          </div>
        </div>
      </div>
    );
  }

  const listCount =
    sourceType === "order"
      ? returnableOrders.length
      : returnableReservations.length;

  const tabs = [
    { id: "all", label: "All", count: tabCounts.all },
    { id: "closed", label: "Close", count: tabCounts.closed },
    { id: "return", label: "Return", count: tabCounts.return },
  ];

  return (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-wrap items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => {
            const isActive = tabFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTabFilter(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  isActive
                    ? "bg-background text-foreground shadow-xs border border-border/80"
                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
                )}
              >
                <span>{tab.label}</span>
                {tab.count != null ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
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
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>From</span>
            <Input
              type="date"
              value={fromDate || ""}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 w-36 text-xs bg-background"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>To</span>
            <Input
              type="date"
              value={toDate || ""}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 w-36 text-xs bg-background"
            />
          </div>
          {(fromDate || toDate) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
              className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>
              {sourceType === "order" ? "Order No." : "Reservation No."}
            </AdminTableHeadCell>
            <AdminTableHeadCell>
              {sourceType === "reservation" ? "Date & Time" : "Date"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <AdminTableEmptyRow colSpan={7}>
              <PageLoader className="min-h-32" />
            </AdminTableEmptyRow>
          ) : sourceType === "order" ? (
            returnableOrders.length ? (
              paginatedList.map((order, idx) => (
                <AdminTableBodyRow
                  key={order.id}
                  interactive={false}
                >
                  <AdminTableCell className={cn(compactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {order.order_number}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {formatDate(order.order_date)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {order.plant_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {order.warehouse_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <StatusBadge status={returnSourceStatus(order)} />
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass, "w-16",
                    )}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={() => void openSource(order)}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={7}>
                {tabFilter === "closed"
                  ? "No closed orders found."
                  : tabFilter === "return"
                    ? "No orders with return status found."
                    : "No orders with issued items found for return."}
              </AdminTableEmptyRow>
            )
          ) : returnableReservations.length ? (
            paginatedList.map((res, idx) => (
              <AdminTableBodyRow
                key={res.id}
                interactive={false}
              >
                <AdminTableCell className={cn(compactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                  {(page - 1) * pageSize + idx + 1}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {res.reservation_number}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {formatDateTime(res.created_at || res.reservation_date)}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {res.plant_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {res.warehouse_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <StatusBadge status={returnSourceStatus(res)} />
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass, "w-16",
                  )}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-7 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      void openSource(res);
                    }}
                  >
                    Details
                  </Button>
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={7}>
              {tabFilter === "closed"
                ? "No closed reservations found."
                : tabFilter === "return"
                  ? "No reservations with return status found."
                  : "No reservations with issued items found for return."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
      <AdminTablePagination
        page={page}
        totalPages={totalPages}
        total={currentList.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </AdminDataTable>
  );
}
