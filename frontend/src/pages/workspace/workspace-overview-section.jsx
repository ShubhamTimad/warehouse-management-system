import { Fragment, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  Boxes,
  ClipboardList,
  Package,
  Printer,
  Truck,
  Warehouse,
} from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/dashboard/dashboard-kpi";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";

import { formatDate } from "./workspace-shared";

const FLOW_STEPS = [
  { step: "1", label: "Goods Receipt", detail: "Receive items", icon: Package },
  { step: "2", label: "Label Print", detail: "Print labels", icon: Printer },
  { step: "3", label: "Putaway", detail: "Put items in bin", icon: Warehouse },
  {
    step: "4",
    label: "Stock Available",
    detail: "Available in bin",
    icon: Boxes,
  },
  {
    step: "5",
    label: "Transfer / Issue / Return",
    detail: "Move or issue stock",
    icon: Truck,
  },
];

function formatMetricValue(value) {
  if (typeof value === "number") {
    return value.toLocaleString();
  }

  const parsed = Number.parseFloat(value);
  if (Number.isFinite(parsed)) {
    return Number.isInteger(parsed)
      ? parsed.toLocaleString()
      : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }

  return value;
}

function sortRecentGoodsReceipts(rows) {
  if (!Array.isArray(rows)) return [];
  return [...rows]
    .sort((left, right) => {
      const leftDate = Date.parse(left.posting_date ?? left.created_at);
      const rightDate = Date.parse(right.posting_date ?? right.created_at);
      return rightDate - leftDate;
    })
    .slice(0, 4);
}

function GridCell({ cell }) {
  return (
    <div
      className={cn(
        "relative group size-5 sm:size-6 rounded border transition-all duration-150 cursor-pointer shadow-sm hover:scale-105",
        cell.status === "empty" &&
          "bg-muted/30 border-border/75 hover:bg-muted/50",
        cell.status === "occupied" &&
          "bg-emerald-500/10 border-emerald-500/60 hover:bg-emerald-500/25",
        cell.status === "attention" &&
          "bg-brand/15 border-brand hover:bg-brand/35 animate-pulse",
      )}
    >
      {/* Tooltip on hover */}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 w-52 hidden group-hover:block z-50 p-3 rounded-xl bg-card text-foreground text-xs shadow-lg border border-border/80 pointer-events-none animate-in fade-in-50 slide-in-from-bottom-2 duration-150 text-left">
        <div className="font-bold mb-1.5 border-b border-border/50 pb-1 text-sm text-foreground flex justify-between">
          <span>Bin {cell.code}</span>
          <span
            className={cn(
              "text-[10px] px-1.5 rounded-full font-bold uppercase",
              cell.status === "empty" && "bg-muted text-muted-foreground",
              cell.status === "occupied" &&
                "bg-emerald-500/10 text-emerald-500",
              cell.status === "attention" && "bg-brand/10 text-brand",
            )}
          >
            {cell.status === "attention" ? "LOW STOCK" : cell.status}
          </span>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Warehouse:</span>{" "}
            <span className="font-medium">{cell.warehouse}</span>
          </div>
          {cell.rack && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rack:</span>{" "}
              <span className="font-medium">{cell.rack}</span>
            </div>
          )}
          {cell.station && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Station:</span>{" "}
              <span className="font-medium">{cell.station}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">Type:</span>{" "}
            <span className="font-medium">{cell.storageType}</span>
          </div>
          {cell.status !== "empty" && (
            <>
              <div className="flex justify-between">
                <span className="text-muted-foreground">SKUs:</span>{" "}
                <span className="font-medium">{cell.materialCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Positions:</span>{" "}
                <span className="font-medium">{cell.positions}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function WorkspaceOverviewSection({
  canViewInventory = true,
  dashboardSummary,
  emptyBins,
  goodsReceipts,
  occupiedBinCount = 0,
  occupiedBinSummaries = [],
  pendingPrintItemsCount = 0,
  putawayTasksCount = 0,
}) {
  const emptyBinTotal =
    dashboardSummary?.hierarchy.empty_bins_total ?? (Array.isArray(emptyBins) ? emptyBins.length : 0);
  const occupiedBinTotal =
    dashboardSummary?.hierarchy.occupied_bins_total ?? occupiedBinCount;

  const totalStockQty = useMemo(() => {
    const safeOccupied = Array.isArray(occupiedBinSummaries) ? occupiedBinSummaries : [];
    return safeOccupied.reduce((sum, b) => sum + Number(b.totalAvailableQty || 0), 0);
  }, [occupiedBinSummaries]);

  const storageUnitStockTotal = canViewInventory
    ? (dashboardSummary?.stock.storage_units_in_stock_total ?? (totalStockQty > 0 ? totalStockQty.toLocaleString() : occupiedBinCount ? String(occupiedBinCount) : "0"))
    : (dashboardSummary?.master_data.storage_units_total ?? "-");
  const pendingPutawayTotal =
    dashboardSummary?.operations.putaway_tasks_open ?? putawayTasksCount;
  const recentGoodsReceiptRows = sortRecentGoodsReceipts(goodsReceipts);

  const [activeHoverRack, setActiveHoverRack] = useState(null);

  const racksData = useMemo(
    () => [
      { name: "Rack 1", red: 3924, gray: 2100 },
      { name: "Rack 2", red: 3677, gray: 1800 },
      { name: "Rack 3", red: 5985, gray: 2800 },
      { name: "Rack 4", red: 4966, gray: 2400 },
      { name: "Rack 5", red: 5289, gray: 2600 },
      { name: "Rack 6", red: 4377, gray: 2000 },
      { name: "Rack 7", red: 6211, gray: 3000 },
      { name: "Rack 8", red: 4034, gray: 1900 },
      { name: "Rack 9", red: 5199, gray: 2500 },
      { name: "Rack 10", red: 4311, gray: 2100 },
      { name: "Rack 11", red: 9338, gray: 4500 },
      { name: "Rack 12", red: 4139, gray: 2000 },
    ],
    [],
  );

  const gridCells = useMemo(() => {
    const rows = ["A", "B", "C", "D", "E"];
    const leftCols = 6;
    const centerCols = 2;
    const rightCols = 6;

    const safeOccupied = Array.isArray(occupiedBinSummaries) ? occupiedBinSummaries : [];
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];
    const dbBins = [
      ...safeOccupied.map((b) => ({
        code: b.binCode,
        warehouse: b.warehouseCode,
        storageType: b.storageTypeCode,
        status: b.stockPositions > 3 ? "attention" : "occupied",
        materialCount: b.materialCount,
        positions: b.stockPositions,
        rack: b.rack,
        station: b.station,
      })),
      ...safeEmpty.map((b) => ({
        code: b.bin_code,
        warehouse: b.warehouse_code,
        storageType: b.storage_type_code,
        status: "empty",
        materialCount: 0,
        positions: 0,
        rack: b.rack,
        station: b.station,
      })),
    ];

    let dbIndex = 0;

    const buildSubBlock = (row, blockName, colsCount, subRow) => {
      const list = [];
      for (let col = 1; col <= colsCount; col++) {
        let status = "empty";
        let code = `${row}-${blockName.toUpperCase()[0]}${subRow}-${col}`;
        let warehouse = "WH001";
        let storageType =
          blockName === "left" || blockName === "right"
            ? "WMSD-RACK"
            : "WMSD-PICK";
        let materialCount = 0;
        let positions = 0;
        let rack_val = null;
        let station_val = null;

        if (dbIndex < dbBins.length) {
          const dbBin = dbBins[dbIndex++];
          status = dbBin.status;
          code = dbBin.code;
          warehouse = dbBin.warehouse;
          storageType = dbBin.storageType;
          materialCount = dbBin.materialCount || 0;
          positions = dbBin.positions || 0;
          rack_val = dbBin.rack || null;
          station_val = dbBin.station || null;
        } else {
          const rand =
            (row.charCodeAt(0) +
              col * 3 +
              subRow * 7 +
              (blockName === "left" ? 1 : blockName === "center" ? 2 : 3)) %
            10;
          if (rand < 5) {
            status = "occupied";
            materialCount = 2;
            positions = 3;
          } else if (rand === 5) {
            status = "attention";
            materialCount = 1;
            positions = 1;
          } else {
            status = "empty";
          }
          if (blockName === "left") {
            rack_val = "Rack 1";
            station_val = "Station 1";
          } else if (blockName === "right") {
            rack_val = "Rack 2";
            station_val = "Station 1";
          } else {
            station_val = "Station 2";
          }
        }

        list.push({
          id: `${row}-${blockName}-${subRow}-${col}`,
          code,
          warehouse,
          storageType,
          status,
          materialCount,
          positions,
          rack: rack_val,
          station: station_val,
        });
      }
      return list;
    };

    const finalGrid = [];

    rows.forEach((row, i) => {
      finalGrid.push({
        rowLabel: row,
        aisleLabel: `Aisle ${i + 1}`,
        leftSubRows: [
          buildSubBlock(row, "left", leftCols, 1),
          buildSubBlock(row, "left", leftCols, 2),
        ],

        centerSubRows: [
          buildSubBlock(row, "center", centerCols, 1),
          buildSubBlock(row, "center", centerCols, 2),
        ],

        rightSubRows: [
          buildSubBlock(row, "right", rightCols, 1),
          buildSubBlock(row, "right", rightCols, 2),
        ],
      });
    });

    return finalGrid;
  }, [emptyBins, occupiedBinSummaries]);

  return (
    <div className="flex flex-col gap-[var(--app-section-gap)]">

      {!canViewInventory ? (
        <p className="rounded-lg border border-border/70 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
          Inventory visibility is hidden for this role. Stock and bin cards show
          only the values allowed by current permissions.
        </p>
      ) : null}

      <AdminPanel
        title="Warehouse process flow"
        description="Standard receiving path from goods receipt through stock availability."
        contentClassName="p-4"
      >
        <div className="flex flex-wrap items-stretch gap-3">
          {FLOW_STEPS.map((step, index) => (
            <Fragment key={step.step}>
              <article className="flex min-w-[9.5rem] flex-1 items-start gap-3 rounded-lg border border-border/70 bg-muted/15 p-3">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {step.step}
                </span>
                <div className="min-w-0">
                  <div className="mb-1.5 flex items-center gap-2">
                    <step.icon className="size-4 text-primary" aria-hidden />
                    <strong className="text-sm font-semibold text-foreground">
                      {step.label}
                    </strong>
                  </div>
                  <p className="text-xs text-muted-foreground">{step.detail}</p>
                </div>
              </article>
              {index < FLOW_STEPS.length - 1 ? (
                <div
                  className="hidden items-center text-muted-foreground/50 xl:flex"
                  aria-hidden
                >
                  <ArrowRight className="size-4" />
                </div>
              ) : null}
            </Fragment>
          ))}
        </div>
      </AdminPanel>

      <KpiGrid>
        <KpiCard
          label="Empty bins"
          value={canViewInventory ? formatMetricValue(emptyBinTotal) : "-"}
          icon={Warehouse}
          accent
        />

        <KpiCard
          label="Bins in use"
          value={canViewInventory ? formatMetricValue(occupiedBinTotal) : "-"}
          icon={Boxes}
        />

        <KpiCard
          label="Total stock (SU)"
          value={formatMetricValue(storageUnitStockTotal)}
          icon={Package}
        />
        <KpiCard
          label="Pending putaway"
          value={formatMetricValue(pendingPutawayTotal)}
          icon={ClipboardList}
        />
      </KpiGrid>



      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <AdminPanel
            title="Empty bin preview"
            headerActions={
              <span className="text-xs font-medium text-muted-foreground">
                {canViewInventory ? `${emptyBinTotal} available` : "Hidden"}
              </span>
            }
          >
            {canViewInventory ? (
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Bin</AdminTableHeadCell>
                    {/* <AdminTableHeadCell>Storage type</AdminTableHeadCell> */}
                    <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                    {/* <AdminTableHeadCell>Status</AdminTableHeadCell> */}
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {Array.isArray(emptyBins) && emptyBins.length > 0 ? (
                    emptyBins.slice(0, 5).map((bin) => (
                      <TableRow key={bin.bin_id}>
                        <AdminTableCell>
                          <div className="font-medium">{bin.bin_code}</div>
                          <div className="text-xs text-foreground/80 font-medium">
                            {bin.bin_name}
                          </div>
                        </AdminTableCell>
                        {/* <AdminTableCell>{bin.storage_type_code}</AdminTableCell> */}
                        <AdminTableCell>{bin.warehouse_code}</AdminTableCell>
                        <AdminTableCell>
                          {/* <AdminPillBadge tone="success">Empty</AdminPillBadge> */}
                        </AdminTableCell>
                      </TableRow>
                    ))
                  ) : (
                    <AdminTableEmptyRow colSpan={4}>
                      No empty bins are currently visible.
                    </AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            ) : (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                Inventory visibility is hidden for this role.
              </p>
            )}
          </AdminPanel>

          <AdminPanel title="Recent goods receipts">
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>GR no.</AdminTableHeadCell>
                  <AdminTableHeadCell>Supplier</AdminTableHeadCell>
                  <AdminTableHeadCell>Receipt date</AdminTableHeadCell>
                  <AdminTableHeadCell>Items (SU)</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {recentGoodsReceiptRows.length > 0 ? (
                  recentGoodsReceiptRows.map((document) => (
                    <TableRow key={document.id}>
                      <AdminTableCell className="font-medium">
                        {document.document_no}
                      </AdminTableCell>
                      <AdminTableCell>
                        {document.supplier_name ??
                          document.supplier_code ??
                          "-"}
                      </AdminTableCell>
                      <AdminTableCell>
                        {formatDate(document.posting_date)}
                      </AdminTableCell>
                      <AdminTableCell>
                        {formatMetricValue(
                          document.total_quantity ||
                            String(document.item_count),
                        )}
                      </AdminTableCell>
                    </TableRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={4}>
                    No goods receipt documents are loaded yet.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminPanel>
        </div>

        <AdminPanel
          title="Bins currently in use"
          headerActions={
            <span className="text-xs font-medium text-muted-foreground">
              {canViewInventory ? `${occupiedBinTotal} stocked` : "Hidden"}
            </span>
          }
        >
          {canViewInventory ? (
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Bin</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Material(s)</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {occupiedBinSummaries.length > 0 ? (
                  occupiedBinSummaries.slice(0, 6).map((bin) => (
                    <TableRow key={bin.binId || bin.binCode}>
                      <AdminTableCell>
                        <div className="font-medium font-mono text-sm">{bin.binCode}</div>
                      </AdminTableCell>
                      <AdminTableCell className="font-medium text-foreground">{bin.warehouseCode}</AdminTableCell>
                      <AdminTableCell className="font-mono text-xs font-semibold text-foreground/90">
                        {bin.materialCodeDisplay ?? "—"}
                      </AdminTableCell>
                    </TableRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={3}>
                    No occupied bins are currently visible.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            <p className="px-5 py-4 text-sm text-muted-foreground">
              Inventory visibility is hidden for this role.
            </p>
          )}
        </AdminPanel>
      </div>

      {pendingPrintItemsCount > 0 ? (
        <p className="text-xs text-muted-foreground">
          {pendingPrintItemsCount.toLocaleString()} label print item(s) are
          waiting in the inbound queue.
        </p>
      ) : null}
    </div>
  );
}
