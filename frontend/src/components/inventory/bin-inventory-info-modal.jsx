import { useEffect, useState } from "react";
import { Boxes, MapPin, Package, ShieldCheck, Tag, Warehouse } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { inventoryService } from "@/services/inventoryService";
import { labelService } from "@/services/labelService";
import { api } from "@/lib/api";
import { formatQuantityWithUom } from "@/pages/workspace/workspace-shared";

export function BinInventoryInfoModal({ binCode, open, onClose }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [quants, setQuants] = useState([]);
  const [labels, setLabels] = useState([]);
  const [masterHierarchy, setMasterHierarchy] = useState(null);

  useEffect(() => {
    if (!open || !binCode) {
      setQuants([]);
      setLabels([]);
      setMasterHierarchy(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      inventoryService.getInventoryQuants(500),
      labelService.getLabels(500).catch(() => []),
      api.get("/admin/destination-bins").catch(() => []),
      api.get("/admin/racks").catch(() => []),
      api.get("/admin/storage-locations").catch(() => []),
      api.get("/admin/warehouses").catch(() => []),
      api.get("/admin/plants").catch(() => []),
    ])
      .then(([resQuants, resLabels, binsRes, racksRes, slocsRes, whRes, plantsRes]) => {
        if (cancelled) return;

        const normalizedBin = binCode.trim().toUpperCase();

        // 1. Quants matching bin
        const allQuants = Array.isArray(resQuants) ? resQuants : resQuants?.items || [];
        const matched = allQuants.filter(
          (q) =>
            q.bin_code?.trim().toUpperCase() === normalizedBin ||
            q.bin?.bin_code?.trim().toUpperCase() === normalizedBin
        );
        setQuants(matched);
        setLabels(Array.isArray(resLabels) ? resLabels : resLabels?.items || []);

        // 2. Resolve Master Hierarchy: Bin -> Rack -> SLoc -> WH -> Plant
        const binsList = Array.isArray(binsRes) ? binsRes : binsRes?.items || [];
        const racksList = Array.isArray(racksRes) ? racksRes : racksRes?.items || [];
        const slocsList = Array.isArray(slocsRes) ? slocsRes : slocsRes?.items || [];
        const whList = Array.isArray(whRes) ? whRes : whRes?.items || [];
        const plantsList = Array.isArray(plantsRes) ? plantsRes : plantsRes?.items || [];

        const targetBinObj = binsList.find((b) => b.bin_code?.trim().toUpperCase() === normalizedBin);
        const targetRack = targetBinObj?.rack_id
          ? racksList.find((r) => String(r.id) === String(targetBinObj.rack_id))
          : undefined;
        const targetSLoc = (targetBinObj?.storage_location_id || targetRack?.storage_location_id)
          ? slocsList.find(
              (s) => String(s.id) === String(targetBinObj?.storage_location_id || targetRack?.storage_location_id)
            )
          : undefined;
        const targetWH = targetSLoc?.warehouse_id
          ? whList.find((w) => String(w.id) === String(targetSLoc.warehouse_id))
          : undefined;
        const targetPlant = targetWH?.plant_id
          ? plantsList.find((p) => String(p.id) === String(targetWH.plant_id))
          : undefined;

        setMasterHierarchy({
          binName: targetBinObj?.bin_name || binCode,
          rackCode: targetRack?.rack_code || "-",
          rackName: targetRack?.rack_name || "",
          storageLocationCode: targetSLoc?.storage_location_code || "-",
          storageLocationName: targetSLoc?.storage_location_name || "",
          warehouseCode: targetWH?.warehouse_code || "-",
          warehouseName: targetWH?.warehouse_name || "",
          plantCode: targetPlant?.code || "-",
          plantName: targetPlant?.name || "",
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load bin inventory."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, binCode]);

  const totalQty = quants.reduce(
    (sum, q) => sum + (Number(q.available_qty) || 0),
    0
  );

  const binInfo = quants[0] || {};
  const warehouseCode = masterHierarchy?.warehouseCode !== "-" ? masterHierarchy?.warehouseCode : (binInfo.warehouse_code || binInfo.warehouse?.warehouse_code || "-");
  const storageLocationCode = masterHierarchy?.storageLocationCode !== "-" ? masterHierarchy?.storageLocationCode : (binInfo.storage_location_code || binInfo.storage_location?.storage_location_code || "-");
  const plantCode = masterHierarchy?.plantCode !== "-" ? masterHierarchy?.plantCode : (binInfo.plant_code || binInfo.plant?.code || "-");
  const rackCode = masterHierarchy?.rackCode || "-";

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border/80 bg-card p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border/60 px-6 pt-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Boxes className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Bin Details & Material Info · {binCode}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Full hierarchy (Rack, Storage Location, Warehouse, Plant) and live stored materials.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 p-6">
          {/* Bin Full Location Hierarchy Cards (Plant, Warehouse, SLoc, Rack) */}
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/60 bg-muted/20 p-4 sm:grid-cols-4">
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium text-muted-foreground">Plant</p>
              <p className="font-mono text-xs font-bold text-foreground">{plantCode}</p>
              {masterHierarchy?.plantName ? (
                <p className="truncate text-[10px] text-muted-foreground">{masterHierarchy.plantName}</p>
              ) : null}
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium text-muted-foreground">Warehouse</p>
              <p className="font-mono text-xs font-bold text-foreground">{warehouseCode}</p>
              {masterHierarchy?.warehouseName ? (
                <p className="truncate text-[10px] text-muted-foreground">{masterHierarchy.warehouseName}</p>
              ) : null}
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium text-muted-foreground">Storage Location</p>
              <p className="font-mono text-xs font-bold text-foreground">{storageLocationCode}</p>
              {masterHierarchy?.storageLocationName ? (
                <p className="truncate text-[10px] text-muted-foreground">{masterHierarchy.storageLocationName}</p>
              ) : null}
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium text-muted-foreground">Rack</p>
              <p className="font-mono text-xs font-bold text-foreground">{rackCode}</p>
              {masterHierarchy?.rackName ? (
                <p className="truncate text-[10px] text-muted-foreground">{masterHierarchy.rackName}</p>
              ) : null}
            </div>
          </div>

          {/* Stored Materials Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Stored Materials ({quants.length})
              </h4>
              {quants.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="size-3" />
                  Active Bin Stock
                </span>
              )}
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Loading bin contents and materials...
              </div>
            ) : error ? (
              <div className="rounded-md bg-destructive/10 p-3 text-center text-xs text-destructive">
                {error}
              </div>
            ) : quants.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No active materials stored inside bin <span className="font-mono font-semibold">{binCode}</span>.
                Bin is empty and available for putaway.
              </div>
            ) : (
              <div className="space-y-3">
                {quants.map((q, idx) => {
                  const matCode = q.material_code || q.material?.material_code || "N/A";
                  const matName = q.material_name || q.material?.material_name || "Material";
                  
                  // Find all matching serial numbers from labels or quant metadata
                  const matchedSerials = labels
                    .filter(
                      (lbl) =>
                        lbl.material_code === matCode &&
                        (lbl.su_no === q.su_no || lbl.batch_code === q.batch_code || !q.su_no)
                    )
                    .map((lbl) => lbl.qr_payload?.serial_no || lbl.serial_no || lbl.su_no)
                    .filter(Boolean);

                  const uniqueSerials = Array.from(new Set(matchedSerials));
                  const serialDisplay =
                    uniqueSerials.length > 0
                      ? uniqueSerials.join(", ")
                      : q.serial_no || q.qr_payload?.serial_no || q.su_no || "N/A";

                  const batchCode = q.batch_code || q.batch?.batch_code || null;
                  const qtyStr = formatQuantityWithUom(q.available_qty, q.uom || "Unit");

                  return (
                    <div
                      key={q.id || idx}
                      className="rounded-lg border border-border/70 bg-background p-4 shadow-sm space-y-2.5 transition-all hover:border-border"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-foreground">
                              {matCode}
                            </span>
                            <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                              Material Code
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-foreground">
                            {matName}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-sm font-bold text-primary">
                            {qtyStr}
                          </p>
                          <p className="text-[10px] text-muted-foreground">Available Qty</p>
                        </div>
                      </div>

                      {/* Detail Pill Badges: Serial, Batch, SU */}
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-border/40 text-xs">
                        <div className="flex items-center gap-1 rounded bg-blue-500/10 px-2 py-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                          <Tag className="size-3" />
                          <span>Serial No.: <strong className="font-mono">{serialDisplay}</strong></span>
                        </div>
                        {batchCode && (
                          <div className="flex items-center gap-1 rounded bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            <Package className="size-3" />
                            <span>Batch No: <strong className="font-mono">{batchCode}</strong></span>
                          </div>
                        )}
                        {q.goodsReceiptNo && (
                          <div className="flex items-center gap-1 rounded bg-purple-500/10 px-2 py-1 text-[11px] font-medium text-purple-600 dark:text-purple-400">
                            <MapPin className="size-3" />
                            <span>GR Ref: <strong className="font-mono">{q.goodsReceiptNo}</strong></span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-border/50 px-6 py-3 text-right">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
