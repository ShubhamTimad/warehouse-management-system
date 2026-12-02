import {
  CheckCircle2,
  Lock,
  MapPin,
  Plus,
  QrCode,
  Search,
  Tag,
  Trash2,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScanPillButton } from "@/components/ui/scan-button";
import { cn } from "@/lib/utils";

/**
 * Shared Step 1 helper card to locate which bin currently holds a scanned/typed SR No.
 */
export function TransferSrLookupBox({
  srLookupQuery,
  onSrLookupQueryChange,
  onLookupSrLocation,
  srLookupLoading = false,
  srLookupResult = null,
  disabled = false,
  getRackCode = null,
}) {
  return (
    <div className="space-y-2 pt-2 border-t border-border/40">
      <p className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
        <MapPin className="h-3.5 w-3.5 text-primary" />
        Search SR No.
      </p>
      <div className="flex gap-2">
        <Input
          value={srLookupQuery}
          onChange={(e) => onSrLookupQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onLookupSrLocation(srLookupQuery);
            }
          }}
          placeholder="Enter SR No. (e.g. SN-000213)..."
          className="h-8 font-mono text-xs bg-background"
          disabled={disabled}
        />
        <Button
          type="button"
          variant="outline"
          size="xs"
          className="h-8 px-2.5 text-xs font-bold"
          onClick={() => onLookupSrLocation(srLookupQuery)}
          disabled={srLookupLoading || !srLookupQuery.trim() || disabled}
        >
          <Search className="h-3.5 w-3.5" />
        </Button>
      </div>

      {srLookupResult ? (
        <div className="rounded-md border p-2 bg-background text-[11px] space-y-1">
          {srLookupResult.found ? (
            <div>
              <p className="font-mono font-bold text-primary flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {srLookupResult.serial_number}
              </p>
              <p className="text-muted-foreground flex flex-wrap items-center gap-1.5 pt-0.5">
                <span>Located in Bin:</span>
                <span className="font-mono font-bold text-foreground bg-amber-100 px-1 rounded dark:bg-amber-950 dark:text-amber-300">
                  {srLookupResult.bin_code}
                </span>
                {typeof getRackCode === "function" && getRackCode(srLookupResult) ? (
                  <>
                    <span className="text-muted-foreground/60">•</span>
                    <span>Rack:</span>
                    <span className="font-mono font-bold text-blue-700 dark:text-blue-300 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                      {getRackCode(srLookupResult)}
                    </span>
                  </>
                ) : null}
              </p>
              <p className="text-[10px] text-muted-foreground">
                Material Code: {srLookupResult.material_code}{" "}
                {srLookupResult.batch_code && srLookupResult.batch_code !== "—"
                  ? `| Batch: ${srLookupResult.batch_code}`
                  : ""}
              </p>
            </div>
          ) : (
            <p className="text-destructive font-medium flex items-center gap-1">
              <XCircle className="h-3.5 w-3.5" />
              {srLookupResult.message}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Shared Step 2 & Step 3 column styled after the Bin-to-Bin Scan Material & Transfer Item panel.
 */
export function TransferScanMaterialSection({
  sourceBinCode = "",
  sourceBinSuffix = "",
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
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
            2
          </span>
          Scan Material
        </p>
        {isListLocked ? (
          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
            <Lock className="h-3 w-3" /> Locked
          </span>
        ) : null}
      </div>

      {/* Serial / Material Barcode Scanner Input */}
      {!isListLocked ? (
        <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3 dark:bg-primary/10">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <QrCode className="h-4 w-4" />
              Scan Serial Barcode / QR (SR No.)
            </span>
          </div>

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
              placeholder="Scan SR No. belonging to source bin..."
              disabled={!hasSourceBin || isListLocked}
              className="font-mono text-xs bg-background h-9 border-primary/50 focus-visible:ring-primary"
            />
            <Button
              type="button"
              variant="default"
              size="sm"
              className="h-9 text-xs font-bold gap-1"
              onClick={() => onSerialScanSubmit(serialScanInput)}
              disabled={!hasSourceBin || isListLocked}
            >
              <Tag className="h-3.5 w-3.5" />
              Scan
            </Button>
            <ScanPillButton
              onClick={onOpenSerialScanner}
              disabled={!hasSourceBin || isListLocked}
            />
          </div>
        </div>
      ) : null}

      {/* Available Stock positions in bin */}
      {!isListLocked && hasSourceBin ? (
        <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
          <p className="text-[11px] font-semibold text-muted-foreground">
            Origin Bin Stock Items:
          </p>
          {sourceQuants.map((quant) => {
            const draftQty =
              quantDraftQtyMap[quant.id] ?? String(quant.available_qty || 1);
            return (
              <div
                key={quant.id || `${quant.material_code}-${quant.batch_code || "nobatch"}`}
                className="flex flex-col gap-2 rounded-md border border-border/60 p-2.5 bg-background text-xs"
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
