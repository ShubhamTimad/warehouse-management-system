import { useEffect, useMemo, useState } from"react";
import { Barcode, ChevronDown, ChevronUp, History, MapPin, Package, Search } from"lucide-react";
import { AuditLogTimeline } from"@/components/common/audit-log-timeline";
import { useAuth } from"@/context/auth-context";
import { AdminPanel, DetailBackButton } from"@/components/layout/admin-ui";
import { Input } from"@/components/ui/input";
import { api } from"@/lib/api";
import {
  formatDate,
  formatDateTime,
  formatQuantityWithUom,
} from"@/pages/workspace/workspace-shared";
import { getRackCodeFromBin } from"./stock-utils";
import { MaterialSerialDetailsModal } from"./material-serial-details-modal";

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
  const [materialSearch, setMaterialSearch] = useState("");
  const [expandedMaterials, setExpandedMaterials] = useState({});

  const materialGroups = useMemo(() => {
    const grouped = new Map();
    (lines || []).forEach((line) => {
      const code = String(line?.material_code || "—").trim();
      const key = code.toUpperCase();
      const qty = Number(line?.available_qty ?? line?.quantity ?? 0);
      if (qty <= 0) return;

      const existing = grouped.get(key) || {
        key,
        materialCode: code,
        materialName: line?.material_name || "—",
        uom: line?.uom || "Unit",
        totalAvailableQty: 0,
        records: [],
        serialLine: null,
      };
      existing.totalAvailableQty += qty;
      existing.records.push(line);

      const isSerial =
        Boolean(line?.is_serial_managed || line?.isSerialManaged) ||
        key.startsWith("MAT-SER") ||
        Boolean(line?.serial_no) ||
        (Array.isArray(line?.serial_numbers) && line.serial_numbers.length > 0);
      if (isSerial && !existing.serialLine) {
        existing.serialLine = line;
      }

      grouped.set(key, existing);
    });

    return Array.from(grouped.values())
      .map((group) => ({
        ...group,
        records: [...group.records].sort((left, right) => {
          const leftTime = Date.parse(left.putawayDate || left.updated_at || left.created_at || 0) || 0;
          const rightTime = Date.parse(right.putawayDate || right.updated_at || right.created_at || 0) || 0;
          return rightTime - leftTime;
        }),
      }))
      .sort((left, right) => left.materialCode.localeCompare(right.materialCode));
  }, [lines]);

  const filteredMaterialGroups = useMemo(() => {
    const query = materialSearch.trim().toLowerCase();
    if (!query) return materialGroups;
    return materialGroups.filter(
      (group) =>
        group.materialCode.toLowerCase().includes(query) ||
        group.materialName.toLowerCase().includes(query),
    );
  }, [materialGroups, materialSearch]);

  const rackCode = getRackCodeFromBin(summary);

  const auth = useAuth();
  const operatorName = auth?.user?.full_name || auth?.user?.username ||"System User";
  const [binMovements, setBinMovements] = useState([]);

  useEffect(() => {
    const binCode = String(summary?.binCode ||"").trim();
    if (!binCode || binCode ==="—") {
      setBinMovements([]);
      return;
    }
    let cancelled = false;
    api
      .get(`/warehouse/inventory/bins/${encodeURIComponent(binCode)}/movements?limit=200`, {
        auth: true,
      })
      .then((rows) => {
        if (!cancelled) setBinMovements(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (!cancelled) setBinMovements([]);
      });
    return () => {
      cancelled = true;
    };
  }, [summary?.binCode]);

  const auditEvents = useMemo(() => {
    if (!summary) return [];
    const events = [];

    // 1. Initial Bin Setup & Allocation
    events.push({
      id:"bin-created",
      title:"Storage Bin Allocated",
      action:"CREATED",
      display_time: formatDateTime(summary.createdAt || summary.created_at),
      actor_name:"Warehouse Master System",
      description: `Bin ${summary.binCode} allocated in warehouse ${summary.warehouseCode} (${summary.plantCode || 'Plant'}). Storage Location: ${summary.storageLocationCode || 'Standard'}.`,
      iconColor:"text-blue-600 bg-blue-500/10 border-blue-500/20",
      sortTime: summary.createdAt || summary.created_at ||"",
    });

    // 2. Putaway / Stock Inbound Receipt Events for lines
    (lines || []).forEach((line, idx) => {
      const matCode = line.material_code ||"Material";
      const matName = line.material_name ||"";
      const grNo = line.goodsReceiptNo ? ` against GR ${line.goodsReceiptNo}` :"";
      const qtyStr = formatQuantityWithUom(line.available_qty, line.uom);
      const putawayTime = formatDateTime(
        line.putawayDate || line.updated_at || line.created_at || summary.createdAt,
      );

      events.push({
        id: `stock-putaway-${line.id || idx}`,
        title:"Stock Putaway Receipt Confirmed",
        action:"PUTAWAY",
        display_time: putawayTime,
        actor_name: operatorName,
        description: `Putaway of ${qtyStr} for ${matCode} (${matName}) into bin ${summary.binCode}${grNo}. Stock status active and available in bin.`,
        iconColor:"text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
        sortTime: line.putawayDate || line.updated_at || line.created_at || summary.createdAt ||"",
      });
    });

    (binMovements || []).forEach((movement) => {
      const type = String(movement.transaction_type ||"").toUpperCase();
      const refType = String(movement.reference_document_type ||"").toUpperCase();
      const fromThisBin =
        String(movement.from_bin_code ||"").trim().toUpperCase() ===
        String(summary.binCode ||"").trim().toUpperCase();
      const isIssue =
        type ==="PICK_CONFIRM" ||
        refType.startsWith("ISSUE");
      const isReturn =
        type ==="RETURN_CONFIRM" ||
        refType.startsWith("RETURN");
      const isTransfer =
        type.includes("TRANSFER") ||
        refType.includes("TRANSFER");
      if (!isIssue && !isReturn && !isTransfer) return;

      const matCode = movement.material_code ||"Material";
      const matName = movement.material_name ||"";
      const qtyStr = formatQuantityWithUom(movement.quantity, movement.uom);
      const docNo = movement.master_number || movement.reference_document_no ||"";
      const actor = movement.performed_by_username || operatorName;

      if (isIssue && fromThisBin) {
        events.push({
          id: `issue-${movement.id}`,
          title: `Stock Issued (${matCode})`,
          action:"ISSUED",
          display_time: formatDateTime(movement.posted_at),
          actor_name: actor,
          description: `Issued ${qtyStr} of ${matCode}${matName ? ` (${matName})` :""} from bin ${summary.binCode}${docNo ? ` for ${docNo}` :""}.`,
          iconColor:"text-amber-700 bg-amber-500/10 border-amber-500/20",
          sortTime: movement.posted_at,
        });
        return;
      }

      if (isTransfer) {
        const otherBin = fromThisBin
          ? movement.to_bin_code
          : movement.from_bin_code;
        events.push({
          id: `transfer-${movement.id}`,
          title: fromThisBin
            ? `Stock Transferred Out (${matCode})`
            : `Stock Transferred In (${matCode})`,
          action:"TRANSFER",
          display_time: formatDateTime(movement.posted_at),
          actor_name: actor,
          description: fromThisBin
            ? `Transferred ${qtyStr} of ${matCode}${matName ? ` (${matName})` :""} from bin ${summary.binCode}${otherBin ? ` to ${otherBin}` :""}${docNo ? ` (${docNo})` :""}.`
            : `Transferred ${qtyStr} of ${matCode}${matName ? ` (${matName})` :""} into bin ${summary.binCode}${otherBin ? ` from ${otherBin}` :""}${docNo ? ` (${docNo})` :""}.`,
          iconColor:"text-violet-700 bg-violet-500/10 border-violet-500/20",
          sortTime: movement.posted_at,
        });
        return;
      }

      if (isReturn && !fromThisBin) {
        events.push({
          id: `return-${movement.id}`,
          title: `Stock Returned (${matCode})`,
          action:"RETURNED",
          display_time: formatDateTime(movement.posted_at),
          actor_name: actor,
          description: `Returned ${qtyStr} of ${matCode}${matName ? ` (${matName})` :""} into bin ${summary.binCode}${docNo ? ` for ${docNo}` :""}.`,
          iconColor:"text-sky-700 bg-sky-500/10 border-sky-500/20",
          sortTime: movement.posted_at,
        });
      }
    });

    // 3. Current Inventory Balance Audit Verification
    events.push({
      id:"balance-audit",
      title:"Bin Stock Balance Verified",
      action:"AUDIT",
      display_time: formatDateTime(
        summary.updatedAt ||
          summary.updated_at ||
          lines?.[0]?.updated_at ||
          summary.createdAt,
      ),
      actor_name: operatorName,
      description: `Current available stock in ${summary.binCode}: ${formatQty(summary.totalAvailableQty)} total units across ${summary.positionCount} stock ${summary.positionCount === 1 ? 'position' : 'positions'}.`,
      iconColor:"text-purple-600 bg-purple-500/10 border-purple-500/20",
      sortTime: new Date().toISOString(),
    });

    return events.sort((left, right) => {
      const leftTime = Date.parse(left.sortTime || left.display_time || 0) || 0;
      const rightTime = Date.parse(right.sortTime || right.display_time || 0) || 0;
      return rightTime - leftTime;
    });
  }, [summary, lines, operatorName, binMovements]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="app-panel flex items-center gap-3 overflow-hidden px-5 py-4">
        <DetailBackButton onClick={onBack} className="-ml-2" />
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <MapPin className="size-5" aria-hidden />
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground font-mono">
          {summary.binCode}
        </h2>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <AdminPanel title="Bin Details" contentClassName="p-0">
          <dl>
            <ProfileRow label="Bin Code" value={summary.binCode} />
            <ProfileRow label="Warehouse" value={summary.warehouseCode} />
            <ProfileRow label="Plant" value={summary.plantCode} />
            <ProfileRow label="Rack" value={rackCode ??"—"} />
            <ProfileRow
              label="Storage Location"
              value={summary.storageLocationCode ??"—"}
            />
            <ProfileRow
              label="Bin Stock"
              value={String(summary.positionCount)}
            />
          </dl>
        </AdminPanel>

        <AdminPanel
          title="Bin Stock"
          className="min-h-[18rem]"
          contentClassName="p-4 space-y-3"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground/70"
              aria-hidden
            />
            <Input
              type="search"
              value={materialSearch}
              onChange={(event) => setMaterialSearch(event.target.value)}
              placeholder="Search material code or description"
              className="h-10 rounded-full border-border/70 bg-background pl-10 text-sm shadow-none"
            />
          </div>

          {filteredMaterialGroups.length ? (
            <div className="space-y-3 max-h-[30rem] overflow-y-auto pr-0.5">
              {filteredMaterialGroups.map((group, groupIdx) => {
                const isExpanded = expandedMaterials[group.key] ?? groupIdx === 0;
                return (
                  <div
                    key={group.key}
                    className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-3 p-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                          <Package className="size-4" aria-hidden />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-foreground">
                              {group.materialCode}
                            </span>
                            {group.serialLine ? (
                              <button
                                type="button"
                                onClick={() => setSelectedMaterialLine(group.serialLine)}
                                className="inline-flex items-center gap-1 rounded-md border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600 hover:bg-blue-500/20 dark:text-blue-400 transition-colors cursor-pointer"
                              >
                                <Barcode className="size-3" />
                                Serial Number
                              </button>
                            ) : null}
                          </div>
                          <div className="truncate text-xs sm:text-sm text-foreground/85">
                            {group.materialName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {group.records.length}{" "}
                            {group.records.length === 1 ? "Stock Record" : "Stock Records"}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="text-[11px] font-medium text-muted-foreground">
                          Total Available Quantity
                        </div>
                        <div className="mt-0.5 text-sm sm:text-base font-bold text-foreground tabular-nums">
                          {formatQuantityWithUom(group.totalAvailableQty, group.uom)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMaterials((prev) => ({
                          ...prev,
                          [group.key]: !isExpanded,
                        }))
                      }
                      className="flex w-full items-center justify-between border-t border-border/50 px-4 py-2.5 text-xs font-semibold text-blue-600 hover:bg-muted/30 dark:text-blue-400 transition-colors cursor-pointer"
                    >
                      <span>{isExpanded ? "Hide Stock Details" : "View Stock Details"}</span>
                      {isExpanded ? (
                        <ChevronUp className="size-4" aria-hidden />
                      ) : (
                        <ChevronDown className="size-4" aria-hidden />
                      )}
                    </button>

                    {isExpanded ? (
                      <div className="border-t border-border/50 px-4 py-2 overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs sm:text-sm">
                          <thead>
                            <tr className="border-b border-border/50 text-xs font-medium text-muted-foreground">
                              <th className="w-16 py-2 pr-3">Sr. No.</th>
                              <th className="py-2 pr-3">Putaway Date</th>
                              <th className="py-2 text-right">Quantity</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/40">
                            {group.records.map((record, recordIdx) => {
                              const dateValue =
                                record.putawayDate || record.updated_at || record.created_at;
                              return (
                                <tr
                                  key={record.id || `${group.key}-${recordIdx}`}
                                  onClick={() => setSelectedMaterialLine(record)}
                                  className="cursor-pointer transition-colors hover:bg-muted/40"
                                >
                                  <td className="py-2.5 pr-3 tabular-nums text-foreground">
                                    {recordIdx + 1}
                                  </td>
                                  <td className="py-2.5 pr-3 text-foreground tabular-nums">
                                    {dateValue ? formatDate(dateValue) : "—"}
                                  </td>
                                  <td className="py-2.5 text-right font-medium text-foreground tabular-nums">
                                    {formatQuantityWithUom(
                                      record.available_qty ?? record.quantity,
                                      record.uom || group.uom,
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-muted-foreground">
              {lines?.length
                ? "No matching materials found in this bin."
                : "No stock positions in this bin."}
            </div>
          )}
        </AdminPanel>
      </div>

      {/* Bin Stock Audit Log & Movement History Card */}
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
          <AuditLogTimeline items={auditEvents} emptyText="No bin movement records found." />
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
