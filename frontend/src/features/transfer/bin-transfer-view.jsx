import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { matchesTransferBinSearch } from "@/features/transfer/transfer-shared";
import { formatQuantityWithUom } from "@/pages/workspace/workspace-shared";

export function BinTransferInboundView({
  sourceStorageLocationCode = "",
  sourceBinCode = "",
  sourceBinOptions = [],
  sourceQuants = [],
  sourceQuantsLoading = false,
  selectedQuant = null,
  selectedQuantId = "",
  transferQuantity = "",
  destinationStorageLocationCode = "",
  destinationBinCode = "",
  destinationBinOptions = [],
  suggestedDestinationBins = [],
  selectedSourceBin = null,
  selectedDestinationBin = null,
  feedback = null,
  lastTransferResult = null,
  canViewInventory = true,
  canConfirmTasks = true,
  working = null,
  onSourceBinCodeChange,
  onSelectSourceBin,
  onCommitSourceBin,
  onOpenSourceBinScanner,
  onSelectQuant,
  onTransferQuantityChange,
  onDestinationBinCodeChange,
  onSelectDestinationBin,
  onCommitDestinationBin,
  onOpenDestinationBinScanner,
  onSaveDraft,
  onExecuteTransfer,
  onReset,
}) {
  const [sourceBinFilter, setSourceBinFilter] = useState("");
  const [destinationBinFilter, setDestinationBinFilter] = useState("");

  const filteredSourceBinOptions = useMemo(
    () =>
      sourceBinOptions.filter((bin) =>
        matchesTransferBinSearch(bin, sourceBinFilter),
      ),
    [sourceBinFilter, sourceBinOptions],
  );

  const filteredDestinationBinOptions = useMemo(
    () =>
      destinationBinOptions.filter((bin) =>
        matchesTransferBinSearch(bin, destinationBinFilter),
      ),
    [destinationBinFilter, destinationBinOptions],
  );

  const sourceContext = selectedQuant ?? sourceQuants[0] ?? null;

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
        description="Scan or select source and destination bins. Storage locations are derived automatically from the selected bins."
      >
        <div className="space-y-4 p-4">
          {!canViewInventory ? (
            <p className="text-sm text-muted-foreground">
              Inventory view permission is required.
            </p>
          ) : null}

          {feedback ? (
            <p
              className={cn(
                "text-sm font-medium",
                feedback.type === "error"
                  ? "text-destructive"
                  : "text-emerald-700",
              )}
            >
              {feedback.text}
            </p>
          ) : null}

          {lastTransferResult ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 p-4 text-sm">
              <p className="font-medium text-emerald-900">Transfer posted</p>
              <p className="mt-1 text-emerald-800">
                {formatQuantityWithUom(
                  lastTransferResult.quantity,
                  lastTransferResult.uom,
                )}{" "}
                {lastTransferResult.material_code} moved from{" "}
                {lastTransferResult.from_bin_code}{" "}
                {lastTransferResult.source_storage_location_code
                  ? `(${lastTransferResult.source_storage_location_code})`
                  : ""}{" "}
                to {lastTransferResult.to_bin_code}{" "}
                {lastTransferResult.destination_storage_location_code
                  ? `(${lastTransferResult.destination_storage_location_code})`
                  : ""}
                .
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                {lastTransferResult.transaction_no} ·{" "}
                {new Date(lastTransferResult.posted_at).toLocaleString()}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={onReset}
              >
                Start another transfer
              </Button>
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-3">
            {/* STEP 1: SOURCE BIN */}
            <section className="space-y-3 rounded-lg border border-border/60 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Step 1 · Source bin
              </p>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">
                  Storage location
                </span>
                <Input
                  value={
                    sourceStorageLocationCode ||
                    selectedSourceBin?.storage_location_code ||
                    sourceContext?.storage_location_code ||
                    ""
                  }
                  readOnly
                  placeholder="Auto-selected from source bin"
                  disabled={!canViewInventory}
                  className="font-mono"
                />
              </label>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">From bin</span>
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
                      {bin.stock_positions
                        ? ` · ${bin.stock_positions} stock`
                        : ""}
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
                  onChange={(event) =>
                    onSourceBinCodeChange(event.target.value)
                  }
                  onBlur={() => {
                    if (sourceBinCode.trim()) onCommitSourceBin();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && sourceBinCode.trim()) {
                      event.preventDefault();
                      onCommitSourceBin();
                    }
                  }}
                  placeholder="Or type source bin code"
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

              {selectedSourceBin ||
              sourceContext ||
              sourceStorageLocationCode.trim() ? (
                <div className="grid gap-2 rounded-lg bg-muted/30 p-3 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Plant</span>
                    <span className="font-medium">
                      {selectedSourceBin?.plant_code ??
                        sourceContext?.plant_code ??
                        "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Warehouse</span>
                    <span className="font-medium">
                      {selectedSourceBin?.warehouse_code ??
                        sourceContext?.warehouse_code ??
                        "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">
                      Storage location
                    </span>
                    <span className="font-medium">
                      {selectedSourceBin?.storage_location_code ??
                        sourceContext?.storage_location_code ??
                        sourceStorageLocationCode ??
                        "—"}
                    </span>
                  </div>
                </div>
              ) : null}
            </section>

            {/* STEP 2: MATERIAL & QTY */}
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
                <p className="text-xs text-muted-foreground">
                  Select or scan a source bin first.
                </p>
              )}

              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                {sourceQuants.length ? (
                  sourceQuants.map((quant) => {
                    const isSelected = selectedQuantId === quant.id;
                    return (
                      <button
                        key={quant.id}
                        type="button"
                        className={cn(
                          "flex w-full flex-col gap-1 rounded-md border p-2.5 text-left transition-all",
                          isSelected
                            ? "border-primary bg-primary/10 ring-1 ring-primary/30 dark:bg-primary/20 shadow-sm"
                            : "border-border/60 bg-background hover:border-border hover:bg-muted/40",
                        )}
                        onClick={() => onSelectQuant(quant)}
                        disabled={!canViewInventory || step < 2}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "flex h-4 w-4 items-center justify-center rounded-full border text-[10px]",
                                isSelected
                                  ? "border-primary bg-primary text-primary-foreground font-bold"
                                  : "border-muted-foreground/40",
                              )}
                            >
                              {isSelected ? (
                                <Check className="h-3 w-3 stroke-[3]" />
                              ) : null}
                            </span>
                            <span className="font-mono text-sm font-semibold">
                              {quant.material_code}
                            </span>
                          </div>
                          <span className="text-xs tabular-nums font-semibold">
                            {quant.available_qty} {quant.uom}
                          </span>
                        </div>
                        <span className="truncate text-xs text-muted-foreground pl-6">
                          {quant.material_name}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground pl-6">
                          {quant.storage_location_code ? (
                            <span>{quant.storage_location_code}</span>
                          ) : null}
                          {quant.warehouse_code ? (
                            <span>{quant.warehouse_code}</span>
                          ) : null}
                          {quant.stock_status ? (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                              {quant.stock_status}
                            </span>
                          ) : null}
                          {quant.batch_code ? (
                            <span>Batch: {quant.batch_code}</span>
                          ) : null}
                          {quant.su_no ? <span>SU: {quant.su_no}</span> : null}
                        </div>
                      </button>
                    );
                  })
                ) : sourceBinCode.trim() && !sourceQuantsLoading ? (
                  <p className="text-xs text-muted-foreground">
                    No available stock in this bin.
                  </p>
                ) : null}
              </div>

              {selectedQuant ? (
                <label className="block space-y-1 text-sm">
                  <span className="text-xs text-muted-foreground">
                    Transfer quantity
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step="0.001"
                    value={transferQuantity}
                    onChange={(event) =>
                      onTransferQuantityChange(event.target.value)
                    }
                    placeholder={`Max ${selectedQuant.available_qty}`}
                  />
                </label>
              ) : null}
            </section>

            {/* STEP 3: DESTINATION BIN */}
            <section
              className={cn(
                "space-y-3 rounded-lg border border-border/60 p-3",
                step < 3 && "opacity-50",
              )}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Step 3 · Destination bin
              </p>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">
                  Storage location
                </span>
                <Input
                  value={
                    destinationStorageLocationCode ||
                    selectedDestinationBin?.storage_location_code ||
                    ""
                  }
                  readOnly
                  placeholder="Auto-selected from destination bin"
                  disabled={!canViewInventory || !selectedQuant}
                  className="font-mono"
                />
              </label>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">To bin</span>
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
                      {bin.storage_type_code
                        ? ` · ${bin.storage_type_code}`
                        : ""}
                    </option>
                  ))}
                </select>
              </label>

              {destinationBinOptions.length > 8 ? (
                <Input
                  value={destinationBinFilter}
                  onChange={(event) =>
                    setDestinationBinFilter(event.target.value)
                  }
                  placeholder="Filter destination bins"
                  disabled={!canViewInventory || !selectedQuant}
                  className="h-8 text-xs"
                />
              ) : null}

              {suggestedDestinationBins.length ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Empty bins
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {suggestedDestinationBins.map((bin) => (
                      <Button
                        key={bin.bin_id ?? bin.bin_code}
                        type="button"
                        variant={
                          destinationBinCode === bin.bin_code
                            ? "default"
                            : "outline"
                        }
                        size="sm"
                        className="h-8 font-mono text-xs"
                        disabled={!canViewInventory || !selectedQuant}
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
                  onChange={(event) =>
                    onDestinationBinCodeChange(event.target.value)
                  }
                  onBlur={() => {
                    if (destinationBinCode.trim() && onCommitDestinationBin) {
                      onCommitDestinationBin();
                    }
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      destinationBinCode.trim() &&
                      onCommitDestinationBin
                    ) {
                      event.preventDefault();
                      onCommitDestinationBin();
                    }
                  }}
                  placeholder="Or type destination bin code"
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

              <div className="grid gap-2 rounded-lg bg-muted/30 p-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Plant</span>
                  <span className="font-medium">
                    {selectedDestinationBin?.plant_code ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Warehouse</span>
                  <span className="font-medium">
                    {selectedDestinationBin?.warehouse_code ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">
                    Storage location
                  </span>
                  <span className="font-medium">
                    {selectedDestinationBin?.storage_location_code ??
                      destinationStorageLocationCode ??
                      "—"}
                  </span>
                </div>
              </div>

              {selectedQuant ? (
                <div className="rounded-md bg-muted/30 p-2 text-xs text-muted-foreground">
                  <p>
                    Moving{" "}
                    <span className="font-mono font-medium text-foreground">
                      {selectedQuant.material_code}
                    </span>{" "}
                    from{" "}
                    <span className="font-mono font-medium text-foreground">
                      {sourceBinCode}
                    </span>
                  </p>
                </div>
              ) : null}

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  disabled={!sourceBinCode.trim() || working === "submit-bin-transfer" || working === "save-bin-transfer-draft"}
                  onClick={onSaveDraft}
                >
                  {working === "save-bin-transfer-draft" ? "Saving..." : "Save to Draft"}
                </Button>

                <Button
                  type="button"
                  className="flex-1"
                  disabled={!canTransfer || working === "submit-bin-transfer"}
                  onClick={onExecuteTransfer}
                >
                  {working === "submit-bin-transfer"
                    ? "Posting transfer..."
                    : "Transfer"}
                </Button>
              </div>
            </section>
          </div>
        </div>
      </AdminPanel>
    </div>
  );
}
