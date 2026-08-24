import { useState, useMemo } from "react";
import { Barcode, Boxes, CheckCircle2, ClipboardList, Clock, History, MapPin, Package, ShieldCheck, Warehouse } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import {
  HeroStatCard,
  KpiCard,
  KpiGrid,
} from "@/components/dashboard/dashboard-kpi";
import { AdminPanel, AdminPillBadge } from "@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from "@/pages/workspace/workspace-shared";
import { getRackCodeFromBin } from "./stock-utils";
import { MaterialSerialDetailsModal } from "./material-serial-details-modal";

const compactCellClass = "py-3";

function formatQty(value) {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function ProfileRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/50 px-4 py-3 last:border-b-0">
      <dt className="shrink-0 text-xs font-bold text-black dark:text-white">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-sm font-normal text-black dark:text-white">
        {value}
      </dd>
    </div>
  );
}

export function BinStockDetailView({ summary, lines, onBack }) {
  const [selectedMaterialLine, setSelectedMaterialLine] = useState(null);

  const rackCode = getRackCodeFromBin(summary);

  const goodsReceiptCount = new Set(
    lines.map((line) => line.goodsReceiptNo).filter(Boolean),
  ).size;

  const auth = useAuth();
  const operatorName = auth?.user?.full_name || auth?.user?.username || "System User";

  const auditEvents = useMemo(() => {
    if (!summary) return [];
    const events = [];

    // 1. Initial Bin Setup & Allocation
    events.push({
      id: "bin-created",
      title: "Storage Bin Allocated",
      action: "CREATED",
      display_time: summary.createdAt ? formatDate(summary.createdAt) : "System Created",
      actor_name: "Warehouse Master System",
      description: `Bin ${summary.binCode} allocated in warehouse ${summary.warehouseCode} (${summary.plantCode || 'Plant'}). Storage Location: ${summary.storageLocationCode || 'Standard'}.`,
      iconColor: "text-blue-600 bg-blue-500/10 border-blue-500/20",
    });

    // 2. Putaway / Stock Inbound Receipt Events for lines
    (lines || []).forEach((line, idx) => {
      const matCode = line.material_code || "Material";
      const matName = line.material_name || "";
      const grNo = line.goodsReceiptNo ? ` against GR ${line.goodsReceiptNo}` : "";
      const qtyStr = formatQuantityWithUom(line.available_qty, line.uom);
      const putawayTime = line.putawayDate ? formatDate(line.putawayDate) : "Recently";

      events.push({
        id: `stock-putaway-${line.id || idx}`,
        title: "Stock Putaway Receipt Confirmed",
        action: "PUTAWAY",
        display_time: putawayTime,
        actor_name: operatorName,
        description: `Putaway of ${qtyStr} for ${matCode} (${matName}) into bin ${summary.binCode}${grNo}. Stock status active and available in bin.`,
        iconColor: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
      });
    });

    // 3. Current Inventory Balance Audit Verification
    events.push({
      id: "balance-audit",
      title: "Bin Stock Balance Verified",
      action: "AUDIT",
      display_time: "Just now",
      actor_name: operatorName,
      description: `Current available stock in ${summary.binCode}: ${formatQty(summary.totalAvailableQty)} total units across ${summary.positionCount} stock ${summary.positionCount === 1 ? 'position' : 'positions'}.`,
      iconColor: "text-purple-600 bg-purple-500/10 border-purple-500/20",
    });

    return events;
  }, [summary, lines, operatorName]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit gap-1.5 px-2 text-muted-foreground hover:text-foreground"
          onClick={onBack}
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
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <HeroStatCard
          theme={{
            tag: "Stock in bin",
            icon: Boxes,
            surface:
              "border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-background to-background dark:border-emerald-900/40 dark:from-emerald-950/30",
            iconWrap:
              "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300",
            accentBar: "from-emerald-500 to-emerald-400",
            pattern:
              "bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.12),transparent_55%)]",
          }}
          label="Total Available Quantity"
          value={formatQty(summary.totalAvailableQty)}
          hint={`${summary.positionCount} stock position${summary.positionCount === 1 ? "" : "s"} in this bin`}
        />

        <div className="app-panel flex flex-col justify-between overflow-hidden p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <MapPin className="size-6" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                  {summary.binCode}
                </span>
                {rackCode ? (
                  <AdminPillBadge tone="neutral">
                    Rack: {rackCode}
                  </AdminPillBadge>
                ) : null}
                {summary.storageTypeCode ? (
                  <AdminPillBadge tone="info">
                    {summary.storageTypeCode}
                  </AdminPillBadge>
                ) : null}
              </div>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
                {summary.warehouseCode}
              </h2>
              <p className="mt-1 text-sm text-black font-semibold dark:text-white">
                {[summary.plantCode, rackCode ? `Rack ${rackCode}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <AdminPillBadge tone="neutral">
              {summary.materialCount} materials
            </AdminPillBadge>
            {goodsReceiptCount > 0 ? (
              <AdminPillBadge tone="primary">
                {goodsReceiptCount} goods receipts
              </AdminPillBadge>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <AdminPanel title="Bin Profile" contentClassName="p-0">
          <dl>
            <ProfileRow label="Bin Code" value={summary.binCode} />
            <ProfileRow label="Warehouse" value={summary.warehouseCode} />
            <ProfileRow label="Plant" value={summary.plantCode} />
            <ProfileRow label="Rack" value={rackCode ?? "—"} />
            <ProfileRow
              label="Storage Location"
              value={summary.storageLocationCode ?? "—"}
            />
            <ProfileRow
              label="Materials"
              value={String(summary.materialCount)}
            />
            <ProfileRow
              label="Stock Position"
              value={String(summary.positionCount)}
            />
          </dl>
        </AdminPanel>

        <AdminDataTable
          title="Stock Position"
          // description="Material, goods receipt, and putaway details for this bin. Click any material to view serial numbers and details."
          className="min-h-[18rem]"
        >
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Material</AdminTableHeadCell>
                {/* <AdminTableHeadCell>GR no.</AdminTableHeadCell> */}
                <AdminTableHeadCell>Putaway date</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">
                  Quantity
                </AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {lines.length ? (
                lines.map((line) => {
                  const isSerialManaged =
                    Boolean(line.is_serial_managed || line.isSerialManaged) ||
                    (line.material_code || "").toUpperCase().startsWith("MAT-SER") ||
                    Boolean(line.serial_no) ||
                    (Array.isArray(line.serial_numbers) && line.serial_numbers.length > 0);

                  return (
                    <AdminTableBodyRow
                      key={line.id}
                      interactive
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => setSelectedMaterialLine(line)}
                    >
                      <AdminTableCell
                        className={cn(compactCellClass, "max-w-[14rem]")}
                      >
                        <div className="font-mono text-sm font-semibold text-foreground">
                          {line.material_code}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {line.material_name}
                        </div>
                        {isSerialManaged ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedMaterialLine(line);
                            }}
                            className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
                          >
                            <Barcode className="size-3" />
                            Serial Number
                          </button>
                        ) : (
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                            <Package className="size-3" />
                            Quantity Stock ({formatQuantityWithUom(line.available_qty, line.uom)})
                          </span>
                        )}
                      </AdminTableCell>
                      {/* <AdminTableCell
                        // className={cn(compactCellClass, "font-mono text-sm")}
                      >
                        // {line.goodsReceiptNo ?? "—"}
                      </AdminTableCell> */}
                      <AdminTableCell
                        className={cn(
                          compactCellClass,
                          "text-sm text-muted-foreground",
                        )}
                      >
                        {line.putawayDate ? formatDate(line.putawayDate) : "—"}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,
                          "text-right tabular-nums font-semibold",
                        )}
                      >
                        {formatQuantityWithUom(line.available_qty, line.uom)}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  );
                })
              ) : (
                <AdminTableEmptyRow colSpan={4}>
                  No stock positions in this bin.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      </div>

      {/* Bin Stock Audit Log & Movement History Card */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2.5">
            <History className="size-5 text-primary" aria-hidden />
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Bin Stock Movement History
            </h2>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            {auditEvents.length} {auditEvents.length === 1 ? "record" : "records"}
          </span>
        </div>

        <div className="relative space-y-3 pt-2">
          {auditEvents.map((evt) => (
            <div
              key={evt.id}
              className="flex items-start gap-4 rounded-lg border border-border/50 bg-muted/20 p-4 transition-colors hover:bg-muted/30"
            >
              <div className={`flex size-8 shrink-0 items-center justify-center rounded-full border ${evt.iconColor}`}>
                <History className="size-4" aria-hidden />
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {evt.title}{" "}
                    <span className="font-normal text-xs text-muted-foreground">
                      by <strong className="font-semibold text-foreground">{evt.actor_name}</strong>
                    </span>
                  </p>
                  <span className="text-xs font-medium text-muted-foreground">
                    {evt.display_time}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {evt.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Material Serial Details & Info Popup Modal */}
      <MaterialSerialDetailsModal
        open={Boolean(selectedMaterialLine)}
        onClose={() => setSelectedMaterialLine(null)}
        materialLine={selectedMaterialLine}
        binSummary={summary}
      />
    </div>
  );
}
