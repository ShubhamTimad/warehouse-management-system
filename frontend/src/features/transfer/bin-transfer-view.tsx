import { useMemo, useState } from "react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { matchesTransferBinSearch, type TransferBinOption } from "@/features/transfer/transfer-shared";
import { formatQuantityWithUom } from "@/pages/workspace/workspace-shared";
import type { BinTransferExecuteResult, EmptyBinPublic, InventoryQuantPublic } from "@/types/api";
import type { FlashState } from "@/pages/workspace/workspace-types";

export type BinTransferView = "scan" | "done";

interface BinTransferInboundViewProps {
  sourceBinCode: string;
  sourceBinOptions: TransferBinOption[];
  sourceQuants: InventoryQuantPublic[];
  sourceQuantsLoading: boolean;
  selectedQuant: InventoryQuantPublic | null;
  selectedQuantId: string;
  transferQuantity: string;
  destinationBinCode: string;
  destinationBinOptions: TransferBinOption[];
  suggestedDestinationBins: EmptyBinPublic[];
  feedback: FlashState;
  lastTransferResult: BinTransferExecuteResult | null;
  canViewInventory: boolean;
  canConfirmTasks: boolean;
  working: string | null;
  onSourceBinCodeChange: (value: string) => void;
  onSelectSourceBin: (binCode: string) => void;
  onLoadSourceBin: () => void;
  onOpenSourceBinScanner: () => void;
  onSelectQuant: (quant: InventoryQuantPublic) => void;
  onTransferQuantityChange: (value: string) => void;
  onDestinationBinCodeChange: (value: string) => void;
  onSelectDestinationBin: (binCode: string) => void;
  onOpenDestinationBinScanner: () => void;
  onExecuteTransfer: () => void;
  onReset: () => void;
  onViewChange?: (view: BinTransferView, title?: string | null) => void;
}

export function BinTransferInboundView({
  sourceBinCode,
  sourceBinOptions,
  sourceQuants,
  sourceQuantsLoading,
  selectedQuant,
  selectedQuantId,
  transferQuantity,
  destinationBinCode,
  destinationBinOptions,
  suggestedDestinationBins,
  feedback,
  lastTransferResult,
  canViewInventory,
  canConfirmTasks,
  working,
  onSourceBinCodeChange,
  onSelectSourceBin,
  onLoadSourceBin,
  onOpenSourceBinScanner,
  onSelectQuant,
  onTransferQuantityChange,
  onDestinationBinCodeChange,
  onSelectDestinationBin,
  onOpenDestinationBinScanner,
  onExecuteTransfer,
  onReset,
}: BinTransferInboundViewProps) {
  const [sourceBinFilter, setSourceBinFilter] = useState("");
  const [destinationBinFilter, setDestinationBinFilter] = useState("");

  const filteredSourceBinOptions = useMemo(
    () => sourceBinOptions.filter((bin) => matchesTransferBinSearch(bin, sourceBinFilter)),
    [sourceBinFilter, sourceBinOptions],
  );

  const filteredDestinationBinOptions = useMemo(
    () => destinationBinOptions.filter((bin) => matchesTransferBinSearch(bin, destinationBinFilter)),
    [destinationBinFilter, destinationBinOptions],
  );

  const step = !sourceBinCode.trim()
    ? 1
    : !selectedQuant
      ? 2
      : !destinationBinCode.trim()
        ? 3
        : 4;

  const canTransfer =
    Boolean(selectedQuant) &&
    Boolean(sourceBinCode.trim()) &&
    Boolean(destinationBinCode.trim()) &&
    Boolean(transferQuantity.trim()) &&
    canConfirmTasks;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <AdminPanel
        title="Bin-to-bin transfer"
        description="Select or scan source bin, pick material and quantity, then select or scan destination bin."
      >
        <div className="space-y-4 p-4">
          {!canViewInventory ? (
            <p className="text-sm text-muted-foreground">Inventory view permission is required.</p>
          ) : null}

          {feedback ? (
            <p className={cn("text-sm", feedback.type === "error" ? "text-destructive" : "text-emerald-700")}>
              {feedback.text}
            </p>
          ) : null}

          {lastTransferResult ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 p-4 text-sm">
              <p className="font-medium text-emerald-900">Transfer posted</p>
              <p className="mt-1 text-emerald-800">
                {formatQuantityWithUom(lastTransferResult.quantity, lastTransferResult.uom)}{" "}
                {lastTransferResult.material_code} moved from {lastTransferResult.from_bin_code} to{" "}
                {lastTransferResult.to_bin_code}.
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                {lastTransferResult.transaction_no} ·{" "}
                {new Date(lastTransferResult.posted_at).toLocaleString()}
              </p>
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onReset}>
                Start another transfer
              </Button>
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-3">
            <section className="space-y-2 rounded-lg border border-border/60 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Step 1 · Source bin
              </p>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">Select bin with stock</span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm font-mono shadow-sm"
                  value={sourceBinCode}
                  disabled={!canViewInventory || sourceQuantsLoading}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    if (!nextValue) {
                      onSourceBinCodeChange("");
                      return;
                    }
                    onSelectSourceBin(nextValue);
                  }}
                >
                  <option value="">Choose source bin…</option>
                  {filteredSourceBinOptions.map((bin) => (
                    <option key={bin.bin_code} value={bin.bin_code}>
                      {bin.bin_code}
                      {bin.stock_positions ? ` · ${bin.stock_positions} position${bin.stock_positions === 1 ? "" : "s"}` : ""}
                      {bin.warehouse_code ? ` · ${bin.warehouse_code}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              {sourceBinOptions.length > 8 ? (
                <Input
                  value={sourceBinFilter}
                  onChange={(event) => setSourceBinFilter(event.target.value)}
                  placeholder="Filter bins"
                  disabled={!canViewInventory}
                  className="h-8 text-xs"
                />
              ) : null}

              <div className="flex gap-2">
                <Input
                  value={sourceBinCode}
                  onChange={(event) => onSourceBinCodeChange(event.target.value)}
                  placeholder="Or type bin code"
                  disabled={!canViewInventory}
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenSourceBinScanner}
                  disabled={!canViewInventory}
                >
                  Scan
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full"
                onClick={onLoadSourceBin}
                disabled={!canViewInventory || !sourceBinCode.trim() || sourceQuantsLoading}
              >
                {sourceQuantsLoading ? "Loading stock..." : "Load materials in bin"}
              </Button>
            </section>

            <section
              className={cn(
                "space-y-2 rounded-lg border border-border/60 p-3",
                step < 2 && "opacity-50",
              )}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Step 2 · Material & qty
              </p>
              {sourceBinCode.trim() ? (
                <p className="text-xs text-muted-foreground">
                  {sourceQuantsLoading
                    ? "Loading..."
                    : `${sourceQuants.length} stock position${sourceQuants.length === 1 ? "" : "s"} in ${sourceBinCode}`}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Select a source bin first.</p>
              )}
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {sourceQuants.length ? (
                  sourceQuants.map((quant) => (
                    <button
                      key={quant.id}
                      type="button"
                      className={cn(
                        "flex w-full flex-col gap-0.5 rounded-md border border-transparent px-2 py-2 text-left transition-colors hover:bg-muted/40",
                        selectedQuantId === quant.id && "border-primary/30 bg-muted/50",
                      )}
                      onClick={() => onSelectQuant(quant)}
                      disabled={!canViewInventory || step < 2}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-semibold">{quant.material_code}</span>
                        <span className="text-xs tabular-nums">
                          {quant.available_qty} {quant.uom}
                        </span>
                      </div>
                      <span className="truncate text-xs text-muted-foreground">{quant.material_name}</span>
                      {(quant.batch_code || quant.su_no) && (
                        <span className="text-xs text-muted-foreground">
                          {quant.batch_code ?? quant.su_no}
                        </span>
                      )}
                    </button>
                  ))
                ) : sourceBinCode.trim() && !sourceQuantsLoading ? (
                  <p className="text-xs text-muted-foreground">No available stock in this bin.</p>
                ) : null}
              </div>
              {selectedQuant ? (
                <label className="block space-y-1 text-sm">
                  <span className="text-xs text-muted-foreground">Transfer quantity</span>
                  <Input
                    type="number"
                    min={0}
                    step="0.001"
                    value={transferQuantity}
                    onChange={(event) => onTransferQuantityChange(event.target.value)}
                    placeholder={`Max ${selectedQuant.available_qty}`}
                  />
                </label>
              ) : null}
            </section>

            <section
              className={cn(
                "space-y-2 rounded-lg border border-border/60 p-3",
                step < 3 && "opacity-50",
              )}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Step 3 · Destination bin
              </p>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">Select destination bin</span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm font-mono shadow-sm"
                  value={destinationBinCode}
                  disabled={!canViewInventory || !selectedQuant}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    if (!nextValue) {
                      onDestinationBinCodeChange("");
                      return;
                    }
                    onSelectDestinationBin(nextValue);
                  }}
                >
                  <option value="">Choose destination bin…</option>
                  {filteredDestinationBinOptions.map((bin) => (
                    <option key={bin.bin_code} value={bin.bin_code}>
                      {bin.bin_code}
                      {bin.storage_type_code ? ` · ${bin.storage_type_code}` : ""}
                      {bin.warehouse_code ? ` · ${bin.warehouse_code}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              {destinationBinOptions.length > 8 ? (
                <Input
                  value={destinationBinFilter}
                  onChange={(event) => setDestinationBinFilter(event.target.value)}
                  placeholder="Filter bins"
                  disabled={!canViewInventory || !selectedQuant}
                  className="h-8 text-xs"
                />
              ) : null}

              {suggestedDestinationBins.length ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">Empty bins</p>
                  <div className="flex flex-wrap gap-2">
                    {suggestedDestinationBins.map((bin) => (
                      <Button
                        key={bin.bin_id}
                        type="button"
                        variant={destinationBinCode === bin.bin_code ? "default" : "outline"}
                        size="sm"
                        className="h-8 font-mono text-xs"
                        disabled={!selectedQuant}
                        onClick={() => onSelectDestinationBin(bin.bin_code)}
                      >
                        {bin.bin_code}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="flex gap-2">
                <Input
                  value={destinationBinCode}
                  onChange={(event) => onDestinationBinCodeChange(event.target.value)}
                  placeholder="Or type bin code"
                  disabled={!canViewInventory || !selectedQuant}
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenDestinationBinScanner}
                  disabled={!canViewInventory || !selectedQuant}
                >
                  Scan
                </Button>
              </div>
              {selectedQuant ? (
                <div className="rounded-md bg-muted/30 p-2 text-xs text-muted-foreground">
                  <p>
                    Moving{" "}
                    <span className="font-mono font-medium text-foreground">
                      {selectedQuant.material_code}
                    </span>{" "}
                    from{" "}
                    <span className="font-mono font-medium text-foreground">{sourceBinCode}</span>
                  </p>
                </div>
              ) : null}
              {!canConfirmTasks ? (
                <p className="text-xs text-muted-foreground">Transfer permission is required.</p>
              ) : null}
              <Button
                type="button"
                className="w-full"
                onClick={onExecuteTransfer}
                disabled={!canTransfer || working === "submit-bin-transfer"}
              >
                {working === "submit-bin-transfer" ? "Transferring..." : "Transfer"}
              </Button>
            </section>
          </div>
        </div>
      </AdminPanel>
    </div>
  );
}
