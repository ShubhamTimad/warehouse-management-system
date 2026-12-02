import {
  CheckCircle2,
  Lock,
  MapPin,
  Plus,
  QrCode,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScanPillButton } from "@/components/ui/scan-button";
import { getRackCodeFromBin } from "@/features/inventory/stock-utils";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { parseScannedQrText } from "@/utils/qr-scan-parser";

function toUpperSet(values) {
  if (!values) return null;
  const arr = values instanceof Set ? Array.from(values) : Array.isArray(values) ? values : [];
  const cleaned = arr.map((v) => String(v || "").trim().toUpperCase()).filter(Boolean);
  return cleaned.length > 0 ? new Set(cleaned) : null;
}

/**
 * Resolves a scanned Material Code, SR No., Batch Code, or SU across active inventory
 * so transfer workflows can auto-find and select Origin Bin(s) from Step 1.
 */
export async function lookupMaterialFirstCandidates(rawQuery, scope = {}) {
  const clean = parseScannedQrText(rawQuery || "", "SERIAL").trim().toUpperCase();
  if (!clean) {
    return { found: false, query: "", mode: "empty", matchedBins: [] };
  }

  const activeWh = String(scope.activeWarehouseCode || "").trim().toUpperCase();
  const allowedWhs = toUpperSet(scope.allowedWarehouseCodes);
  const allowedPlants = toUpperSet(scope.allowedPlantCodes);
  const binsByCode = scope.binsByCode instanceof Map ? scope.binsByCode : new Map();

  const matchesScope = (whCode, plantCode, binCode) => {
    const binMeta = binCode ? binsByCode.get(String(binCode).trim().toUpperCase()) : null;
    const wh = String(whCode || binMeta?.warehouse_code || "").trim().toUpperCase();
    const plant = String(plantCode || binMeta?.plant_code || "").trim().toUpperCase();
    if (activeWh && wh && wh !== activeWh) return false;
    if (activeWh && !wh && binMeta === undefined && binsByCode.size > 0) return false;
    if (allowedWhs && wh && !allowedWhs.has(wh)) return false;
    if (allowedPlants && plant && !allowedPlants.has(plant)) return false;
    return true;
  };

  const [serialsRes, quantsRes] = await Promise.all([
    api.get(`/warehouse/serials?search=${encodeURIComponent(clean)}&limit=25`, { auth: true }).catch(() => []),
    api.get("/warehouse/inventory/quants?only_positive=true&limit=1000", { auth: true }).catch(() => []),
  ]);

  const serialList = Array.isArray(serialsRes?.items)
    ? serialsRes.items
    : Array.isArray(serialsRes)
      ? serialsRes
      : [];
  const quantList = Array.isArray(quantsRes?.items)
    ? quantsRes.items
    : Array.isArray(quantsRes)
      ? quantsRes
      : [];

  // 1. Check exact Serial Number match first
  const exactSerial = serialList.find((s) => {
    const sn = String(s?.serial_no || s?.serial_number || "").trim().toUpperCase();
    if (sn !== clean) return false;
    const binCode = String(s?.current_bin_code || s?.bin_code || "").trim().toUpperCase();
    if (!binCode || binCode === "UNASSIGNED") return false;
    return matchesScope(s?.warehouse_code, s?.plant_code, binCode);
  });

  if (exactSerial) {
    const binCode = String(exactSerial.current_bin_code || exactSerial.bin_code || "").trim().toUpperCase();
    const binMeta = binsByCode.get(binCode);
    const rackCode = getRackCodeFromBin(exactSerial) || (binMeta ? getRackCodeFromBin(binMeta) : null);
    return {
      found: true,
      query: clean,
      mode: "serial",
      matchedBins: [
        {
          bin_code: binCode,
          storage_location_code: String(
            exactSerial.storage_location_code || binMeta?.storage_location_code || "",
          )
            .trim()
            .toUpperCase(),
          warehouse_code: String(exactSerial.warehouse_code || binMeta?.warehouse_code || "")
            .trim()
            .toUpperCase(),
          plant_code: String(exactSerial.plant_code || binMeta?.plant_code || "")
            .trim()
            .toUpperCase(),
          material_code: String(exactSerial.material_code || "").trim().toUpperCase(),
          material_name: exactSerial.material_name || "",
          batch_code: exactSerial.batch_code || "",
          available_qty: 1,
          uom: exactSerial.uom || "EA",
          matched_serial: clean,
          rack_code: rackCode,
        },
      ],
    };
  }

  // 2. Search active positive quants by Material Code, Batch Code, SU, or Material Name
  const scopedQuants = quantList.filter((q) => {
    const binCode = String(q?.bin_code || "").trim().toUpperCase();
    if (!binCode || Number.parseFloat(q?.available_qty || 0) <= 0) return false;
    return matchesScope(q?.warehouse_code, q?.plant_code, binCode);
  });

  const exactQuants = scopedQuants.filter((q) => {
    const m = String(q?.material_code || "").trim().toUpperCase();
    const b = String(q?.batch_code || "").trim().toUpperCase();
    const su = String(q?.su_no || "").trim().toUpperCase();
    return m === clean || (b && b === clean) || (su && su === clean);
  });

  const matchedQuants =
    exactQuants.length > 0
      ? exactQuants
      : scopedQuants.filter((q) => {
          const hay = [
            q?.material_code,
            q?.material_name,
            q?.batch_code,
            q?.su_no,
          ]
            .filter(Boolean)
            .join(" ")
            .toUpperCase();
          return hay.includes(clean);
        });

  const binMap = new Map();
  matchedQuants.forEach((q) => {
    const binCode = String(q.bin_code || "").trim().toUpperCase();
    const binMeta = binsByCode.get(binCode);
    const matCode = String(q.material_code || "").trim().toUpperCase();
    const qty = Number.parseFloat(q.available_qty || 0) || 0;
    const existing = binMap.get(binCode);
    const rackCode = getRackCodeFromBin(q) || (binMeta ? getRackCodeFromBin(binMeta) : null);

    if (!existing) {
      binMap.set(binCode, {
        bin_code: binCode,
        storage_location_code: String(q.storage_location_code || binMeta?.storage_location_code || "")
          .trim()
          .toUpperCase(),
        warehouse_code: String(q.warehouse_code || binMeta?.warehouse_code || "")
          .trim()
          .toUpperCase(),
        plant_code: String(q.plant_code || binMeta?.plant_code || "")
          .trim()
          .toUpperCase(),
        material_code: matCode,
        material_name: q.material_name || "",
        batch_code: q.batch_code || "",
        available_qty: qty,
        uom: q.uom || "EA",
        matched_serial: null,
        rack_code: rackCode,
      });
    } else {
      existing.available_qty = Number((existing.available_qty + qty).toFixed(3));
      if (existing.material_code !== matCode) {
        existing.material_code = `${existing.material_code}, ${matCode}`;
      }
      if (q.batch_code && !existing.batch_code) {
        existing.batch_code = q.batch_code;
      }
    }
  });

  const matchedBins = Array.from(binMap.values()).sort((a, b) =>
    `${a.warehouse_code}|${a.storage_location_code}|${a.bin_code}`.localeCompare(
      `${b.warehouse_code}|${b.storage_location_code}|${b.bin_code}`,
    ),
  );

  return {
    found: matchedBins.length > 0,
    query: clean,
    mode: "material",
    matchedBins,
  };
}

/**
 * Step 1 primary Material / SR / Batch scanner that auto-finds and selects the Origin Bin.
 */
export function TransferMaterialFirstLookupBox({
  query = "",
  onQueryChange,
  onLookup,
  loading = false,
  lookupResult = null,
  selectedSourceBin = "",
  onSelectMatchedBin,
  onOpenScanner = null,
  disabled = false,
  inputRef = null,
}) {
  const normalizedSelectedBin = String(selectedSourceBin || "").trim().toUpperCase();

  return (
    <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3 dark:bg-primary/10">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
          <QrCode className="h-4 w-4" />
          Scan Material / SR No. / Batch
        </span>
      </div>

      <div className="flex gap-2">
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onLookup(query);
            }
          }}
          placeholder="Scan Material, SR No., or Batch..."
          disabled={disabled}
          className="font-mono text-xs bg-background h-9 border-primary/50 focus-visible:ring-primary"
        />
        <Button
          type="button"
          variant="default"
          size="sm"
          className="h-9 text-xs font-bold gap-1 shrink-0"
          onClick={() => onLookup(query)}
          disabled={loading || !query.trim() || disabled}
        >
          <Search className="h-3.5 w-3.5" />
          Find
        </Button>
        {onOpenScanner ? (
          <ScanPillButton onClick={onOpenScanner} disabled={disabled} />
        ) : null}
      </div>

      {lookupResult ? (
        lookupResult.found ? (
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-semibold text-muted-foreground">
              {lookupResult.mode === "serial"
                ? `SR No. ${lookupResult.query} located in Bin:`
                : `Found "${lookupResult.query}" in ${lookupResult.matchedBins.length} bin(s) — select Origin Bin:`}
            </p>
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
              {lookupResult.matchedBins.map((match) => {
                const isSelected = normalizedSelectedBin && normalizedSelectedBin === match.bin_code;
                return (
                  <button
                    key={`${match.bin_code}-${match.material_code}-${match.batch_code || "nobatch"}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelectMatchedBin(match)}
                    className={cn(
                      "w-full text-left rounded-md border p-2 text-xs transition-all",
                      isSelected
                        ? "border-emerald-500 bg-emerald-50/80 dark:border-emerald-700 dark:bg-emerald-950/30"
                        : "border-border bg-background hover:border-primary/60 hover:bg-primary/5",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span className="font-mono font-bold text-foreground">{match.bin_code}</span>
                        {match.storage_location_code ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                            {match.storage_location_code}
                          </span>
                        ) : null}
                        {match.warehouse_code ? (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {match.warehouse_code}
                          </span>
                        ) : null}
                      </div>
                      <span className="inline-flex items-center gap-1 rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[11px] font-bold text-foreground shrink-0">
                        {isSelected ? <CheckCircle2 className="h-3 w-3 text-emerald-600" /> : null}
                        {match.available_qty} {match.uom}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground font-mono">
                      <span className="font-bold text-foreground">{match.material_code}</span>
                      {match.matched_serial ? (
                        <span className="text-primary font-semibold">• SR: {match.matched_serial}</span>
                      ) : null}
                      {match.batch_code ? (
                        <span className="rounded bg-amber-50 px-1 text-amber-800 border border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800">
                          Batch: {match.batch_code}
                        </span>
                      ) : null}
                      {match.rack_code ? (
                        <span className="rounded bg-blue-500/10 px-1 text-blue-700 border border-blue-500/20 dark:text-blue-300">
                          Rack: {match.rack_code}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-md border border-destructive/30 bg-background p-2 text-[11px] text-destructive font-medium flex items-center gap-1.5">
            <XCircle className="h-3.5 w-3.5 shrink-0" />
            <span>No active stock or SR No. found for &ldquo;{lookupResult.query}&rdquo;.</span>
          </div>
        )
      ) : null}
    </div>
  );
}

/**
 * Shared Step 2 & Step 3 column showing Origin Bin Stock Items, in-bin scan bar,
 * editable Transfer Item manifest, and Lock button.
 */
export function TransferScanMaterialSection({
  sourceBinCode = "",
  sourceBinSuffix = "",
  highlightMaterialCode = "",
  isListLocked = false,
  serialScanInput = "",
  onSerialScanInputChange,
  onSerialScanSubmit,
  serialScanInputRef,
  onOpenSerialScanner,
  sourceQuants = [],
  quantDraftQtyMap = {},
  onQuantDraftQtyChange,
  onAddQuant,
  lockedTransferItems = [],
  verificationStatus = {},
  onLockList,
  onUnlockList = null,
  onUpdateManifestItemQty,
  onRemoveManifestItem,
}) {
  const hasSourceBin = Boolean((sourceBinCode || "").trim());
  const normalizedHighlight = String(highlightMaterialCode || "").trim().toUpperCase();

  const orderedQuants = normalizedHighlight
    ? [...sourceQuants].sort((a, b) => {
        const aMatch =
          String(a.material_code || "").toUpperCase().includes(normalizedHighlight) ||
          String(a.batch_code || "").toUpperCase().includes(normalizedHighlight);
        const bMatch =
          String(b.material_code || "").toUpperCase().includes(normalizedHighlight) ||
          String(b.batch_code || "").toUpperCase().includes(normalizedHighlight);
        if (aMatch === bMatch) return 0;
        return aMatch ? -1 : 1;
      })
    : sourceQuants;

  return (
    <section
      className={cn(
        "rounded-lg border border-border/60 p-3 bg-card shadow-2xs transition-all",
        isListLocked
          ? "flex h-full max-h-[min(36rem,calc(100vh-14rem))] min-h-0 flex-col gap-3"
          : "space-y-3",
        (!hasSourceBin || isListLocked) && "opacity-75",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
            2
          </span>
          Origin Bin &amp; Items
        </p>
        <div className="flex items-center gap-1.5">
          {hasSourceBin ? (
            <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
              {sourceBinCode}
            </span>
          ) : null}
          {isListLocked ? (
            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
              <Lock className="h-3 w-3" /> Locked
            </span>
          ) : null}
        </div>
      </div>

      {/* Continuous Serial / Material Scan Input within selected Origin Bin */}
      {!isListLocked ? (
        <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-2.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
            <QrCode className="h-3.5 w-3.5 text-primary" />
            Add More by Barcode / SR No. in Bin
          </span>

          <div className="flex gap-2">
            <Input
              ref={serialScanInputRef}
              value={serialScanInput}
              onChange={(e) => onSerialScanInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onSerialScanSubmit(serialScanInput);
                }
              }}
              placeholder={
                hasSourceBin
                  ? `Scan SR No. or Material in ${sourceBinCode}...`
                  : "Scan Material in Step 1 first..."
              }
              disabled={!hasSourceBin || isListLocked}
              className="font-mono text-xs bg-background h-9 border-primary/50 focus-visible:ring-primary"
            />
            <Button
              type="button"
              variant="default"
              size="sm"
              className="h-9 text-xs font-bold gap-1 shrink-0"
              onClick={() => onSerialScanSubmit(serialScanInput)}
              disabled={!hasSourceBin || isListLocked}
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
            <ScanPillButton
              onClick={onOpenSerialScanner}
              disabled={!hasSourceBin || isListLocked}
            />
          </div>
        </div>
      ) : null}

      {!hasSourceBin && !isListLocked ? (
        <p className="rounded-md border border-dashed border-border/70 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
          Scan Material, SR No., or Batch in Step 1 to auto-find and load Origin Bin stock, or select an Origin Bin manually.
        </p>
      ) : null}

      {/* Available Stock positions in bin */}
      {!isListLocked && hasSourceBin ? (
        <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
          <p className="text-[11px] font-semibold text-muted-foreground">
            Origin Bin Stock Items:
          </p>
          {orderedQuants.map((quant) => {
            const draftQty =
              quantDraftQtyMap[quant.id] ?? String(quant.available_qty || 1);
            const isHighlighted =
              normalizedHighlight &&
              (String(quant.material_code || "").toUpperCase().includes(normalizedHighlight) ||
                String(quant.batch_code || "").toUpperCase().includes(normalizedHighlight));
            return (
              <div
                key={quant.id || `${quant.material_code}-${quant.batch_code || "nobatch"}`}
                className={cn(
                  "flex flex-col gap-2 rounded-md border p-2.5 text-xs transition-colors",
                  isHighlighted
                    ? "border-primary/60 bg-primary/5"
                    : "border-border/60 bg-background",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-sm text-foreground">
                      {quant.material_code}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                      {quant.material_name}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      {quant.batch_code ? (
                        <span className="font-mono font-bold text-[10px] text-amber-700 bg-amber-50 dark:bg-amber-950 dark:text-amber-300 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                          Batch: {quant.batch_code}
                        </span>
                      ) : null}
                      {quant.su_no ? (
                        <span className="font-mono text-[10px] text-muted-foreground">
                          SU: {quant.su_no}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span className="font-mono font-bold text-xs bg-muted/60 px-2 py-1 rounded text-foreground shrink-0">
                    {quant.available_qty} {quant.uom}
                  </span>
                </div>

                {/* Actions for Batch / Standard Stock */}
                {quant.is_serial_managed ? null : (
                  <div className="flex items-center gap-2 pt-1 border-t border-border/40">
                    <span className="text-[11px] text-muted-foreground shrink-0 font-medium">
                      Qty to transfer:
                    </span>
                    <Input
                      type="number"
                      min="0.001"
                      max={quant.available_qty}
                      step="0.001"
                      value={draftQty}
                      onChange={(e) =>
                        onQuantDraftQtyChange(quant.id, e.target.value)
                      }
                      className="h-7 text-xs font-mono w-24 bg-muted/20"
                    />
                    <span className="text-xs font-mono text-muted-foreground">
                      {quant.uom}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      className="h-7 text-xs font-bold gap-1 ml-auto"
                      onClick={() => onAddQuant(quant, draftQty)}
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : null}

      {/* STEP 3: LOCKED TRANSFER LIST DISPLAY */}
      <div
        className={cn(
          "space-y-2 pt-2 border-t",
          isListLocked && "flex min-h-0 flex-1 flex-col",
        )}
      >
        <div className="flex shrink-0 items-center justify-between">
          <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
            Transfer Item ({lockedTransferItems.length} Items)
          </span>
          {!isListLocked && lockedTransferItems.length > 0 ? (
            <Button
              type="button"
              variant="default"
              size="xs"
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-1 h-7 text-xs"
              onClick={onLockList}
            >
              <Lock className="h-3 w-3" /> Lock
            </Button>
          ) : isListLocked && onUnlockList ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="h-7 text-xs font-bold gap-1"
              onClick={onUnlockList}
            >
              <Lock className="h-3 w-3" /> Unlock
            </Button>
          ) : null}
        </div>

        <div
          className={cn(
            "space-y-1.5 overflow-y-auto overscroll-contain",
            isListLocked ? "min-h-0 flex-1" : "max-h-56",
          )}
        >
          {lockedTransferItems.map((item) => {
            const isVerified = verificationStatus?.[item.id];
            const itemQty = item.transfer_qty ?? item.quantity ?? 1;
            const maxQty = Math.max(
              1,
              Math.floor(Number(item.available_qty) || Number(itemQty) || 1),
            );
            return (
              <div
                key={item.id}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-md border p-2 text-xs transition-all",
                  isVerified
                    ? "border-emerald-400 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40"
                    : isListLocked
                      ? "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20"
                      : "border-border bg-background",
                )}
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    {isVerified ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : isListLocked ? (
                      <Lock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    ) : null}
                    <span className="font-mono font-bold">
                      {item.material_code}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono font-semibold text-primary">
                    {item.serial_number
                      ? `SR No: ${item.serial_number}`
                      : item.batch_code
                        ? `Batch: ${item.batch_code}`
                        : "Standard Stock"}
                  </p>
                  <p className="text-[9px] text-muted-foreground font-mono">
                    Bin:{" "}
                    <span className="font-bold text-foreground">
                      {item.from_bin_code || sourceBinCode}
                    </span>
                    {sourceBinSuffix ? ` ${sourceBinSuffix}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!isListLocked && !item.serial_number && onUpdateManifestItemQty ? (
                    <Input
                      type="number"
                      min={1}
                      max={maxQty}
                      step={1}
                      inputMode="numeric"
                      value={itemQty}
                      onChange={(e) => onUpdateManifestItemQty(item.id, e.target.value)}
                      onKeyDown={(e) => {
                        if (
                          e.key === "." ||
                          e.key === "," ||
                          e.key === "e" ||
                          e.key === "E" ||
                          e.key === "+" ||
                          e.key === "-"
                        ) {
                          e.preventDefault();
                        }
                      }}
                      className="h-7 text-xs font-mono w-20 text-right bg-background"
                    />
                  ) : (
                    <span className="font-mono font-bold text-xs">{itemQty}</span>
                  )}
                  <span className="font-mono font-semibold text-xs text-muted-foreground">
                    {item.uom}
                  </span>
                  {!isListLocked ? (
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-destructive p-1"
                      onClick={() => onRemoveManifestItem(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
          {lockedTransferItems.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-2">
              No items added to transfer list yet.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
