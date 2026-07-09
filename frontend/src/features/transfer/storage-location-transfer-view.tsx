import { useMemo, useState } from "react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  matchesTransferBinSearch,
  matchesTransferStorageLocationSearch,
  type TransferBinDetails,
  type TransferBinOption,
  type TransferStorageLocationOption,
} from "@/features/transfer/transfer-shared";
import { formatQuantityWithUom } from "@/pages/workspace/workspace-shared";
import type { InventoryQuantPublic } from "@/types/api";
import type { FlashState } from "@/pages/workspace/workspace-types";

export interface StorageLocationTransferResult {
  material_code: string;
  material_name: string;
  quantity: string;
  uom: string;
  from_bin_code: string;
  to_bin_code: string;
  source_warehouse_code: string | null;
  source_storage_location_code: string | null;
  destination_warehouse_code: string | null;
  destination_storage_location_code: string | null;
}

interface StorageLocationTransferViewProps {
  sourceStorageLocationCode: string;
  sourceStorageLocationOptions: TransferStorageLocationOption[];
  sourceBinCode: string;
  sourceBinOptions: TransferBinOption[];
  sourceQuants: InventoryQuantPublic[];
  sourceQuantsLoading: boolean;
  selectedQuant: InventoryQuantPublic | null;
  selectedQuantId: string;
  transferQuantity: string;
  destinationStorageLocationCode: string;
  destinationStorageLocationOptions: TransferStorageLocationOption[];
  destinationBinCode: string;
  destinationBinOptions: TransferBinOption[];
  selectedSourceBin: TransferBinDetails | null;
  selectedDestinationBin: TransferBinDetails | null;
  feedback: FlashState;
  lastTransferResult: StorageLocationTransferResult | null;
  canViewInventory: boolean;
  canConfirmTasks: boolean;
  working: string | null;
  onSourceStorageLocationCodeChange: (value: string) => void;
  onSelectSourceStorageLocation: (storageLocationCode: string) => void;
  onOpenSourceStorageLocationScanner: () => void;
  onSourceBinCodeChange: (value: string) => void;
  onSelectSourceBin: (binCode: string) => void;
  onCommitSourceBin: () => void;
  onOpenSourceBinScanner: () => void;
  onSelectQuant: (quant: InventoryQuantPublic) => void;
  onTransferQuantityChange: (value: string) => void;
  onDestinationStorageLocationCodeChange: (value: string) => void;
  onSelectDestinationStorageLocation: (storageLocationCode: string) => void;
  onOpenDestinationStorageLocationScanner: () => void;
  onDestinationBinCodeChange: (value: string) => void;
  onSelectDestinationBin: (binCode: string) => void;
  onOpenDestinationBinScanner: () => void;
  onExecuteTransfer: () => void;
  onReset: () => void;
}

function selectedStorageLocationDetails(
  code: string,
  options: TransferStorageLocationOption[],
): TransferStorageLocationOption | null {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return null;
  }
  return options.find((option) => option.storage_location_code === normalized) ?? null;
}

export function StorageLocationTransferView({
  sourceStorageLocationCode,
  sourceStorageLocationOptions,
  sourceBinCode,
  sourceBinOptions,
  sourceQuants,
  sourceQuantsLoading,
  selectedQuant,
  selectedQuantId,
  transferQuantity,
  destinationStorageLocationCode,
  destinationStorageLocationOptions,
  destinationBinCode,
  destinationBinOptions,
  selectedSourceBin,
  selectedDestinationBin,
  feedback,
  lastTransferResult,
  canViewInventory,
  canConfirmTasks,
  working,
  onSourceStorageLocationCodeChange,
  onSelectSourceStorageLocation,
  onOpenSourceStorageLocationScanner,
  onSourceBinCodeChange,
  onSelectSourceBin,
  onCommitSourceBin,
  onOpenSourceBinScanner,
  onSelectQuant,
  onTransferQuantityChange,
  onDestinationStorageLocationCodeChange,
  onSelectDestinationStorageLocation,
  onOpenDestinationStorageLocationScanner,
  onDestinationBinCodeChange,
  onSelectDestinationBin,
  onOpenDestinationBinScanner,
  onExecuteTransfer,
  onReset,
}: StorageLocationTransferViewProps) {
  const [sourceStorageLocationFilter, setSourceStorageLocationFilter] = useState("");
  const [sourceBinFilter, setSourceBinFilter] = useState("");
  const [destinationStorageLocationFilter, setDestinationStorageLocationFilter] = useState("");
  const [destinationBinFilter, setDestinationBinFilter] = useState("");

  const filteredSourceStorageLocationOptions = useMemo(
    () =>
      sourceStorageLocationOptions.filter((location) =>
        matchesTransferStorageLocationSearch(location, sourceStorageLocationFilter),
      ),
    [sourceStorageLocationFilter, sourceStorageLocationOptions],
  );

  const filteredSourceBinOptions = useMemo(
    () => sourceBinOptions.filter((bin) => matchesTransferBinSearch(bin, sourceBinFilter)),
    [sourceBinFilter, sourceBinOptions],
  );

  const filteredDestinationStorageLocationOptions = useMemo(
    () =>
      destinationStorageLocationOptions.filter((location) =>
        matchesTransferStorageLocationSearch(location, destinationStorageLocationFilter),
      ),
    [destinationStorageLocationFilter, destinationStorageLocationOptions],
  );

  const filteredDestinationBinOptions = useMemo(
    () => destinationBinOptions.filter((bin) => matchesTransferBinSearch(bin, destinationBinFilter)),
    [destinationBinFilter, destinationBinOptions],
  );

  const selectedSourceStorageLocation = selectedStorageLocationDetails(
    sourceStorageLocationCode,
    sourceStorageLocationOptions,
  );
  const selectedDestinationStorageLocation = selectedStorageLocationDetails(
    destinationStorageLocationCode,
    destinationStorageLocationOptions,
  );
  const sourceContext = selectedQuant ?? sourceQuants[0] ?? null;

  const step = !sourceStorageLocationCode.trim()
    ? 1
    : !sourceBinCode.trim()
      ? 1
      : !selectedQuant
        ? 2
        : !destinationStorageLocationCode.trim()
          ? 3
          : !destinationBinCode.trim()
            ? 3
            : 4;

  const canTransfer =
    Boolean(selectedQuant) &&
    Boolean(sourceStorageLocationCode.trim()) &&
    Boolean(sourceBinCode.trim()) &&
    Boolean(destinationStorageLocationCode.trim()) &&
    Boolean(destinationBinCode.trim()) &&
    Boolean(transferQuantity.trim()) &&
    canConfirmTasks;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <AdminPanel
        title="Storage-location transfer"
        description="Select or scan source storage location and bin, choose material and quantity, then select or scan destination storage location and bin."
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
              <p className="font-medium text-emerald-900">Storage-location transfer posted</p>
              <p className="mt-1 text-emerald-800">
                {formatQuantityWithUom(lastTransferResult.quantity, lastTransferResult.uom)}{" "}
                {lastTransferResult.material_code} moved from {lastTransferResult.from_bin_code} (
                {lastTransferResult.source_storage_location_code ?? "—"}) to {lastTransferResult.to_bin_code} (
                {lastTransferResult.destination_storage_location_code ?? "—"}).
              </p>
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onReset}>
                Start another transfer
              </Button>
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-3">
            <section className="space-y-3 rounded-lg border border-border/60 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Step 1 · Source location & bin
              </p>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">Storage location</span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm font-mono shadow-sm"
                  value={sourceStorageLocationCode}
                  disabled={!canViewInventory}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    if (!nextValue) {
                      onSourceStorageLocationCodeChange("");
                      return;
                    }
                    onSelectSourceStorageLocation(nextValue);
                  }}
                >
                  <option value="">Choose source storage location…</option>
                  {filteredSourceStorageLocationOptions.map((location) => (
                    <option key={location.storage_location_code} value={location.storage_location_code}>
                      {location.storage_location_code}
                      {location.warehouse_code ? ` · ${location.warehouse_code}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              {sourceStorageLocationOptions.length > 8 ? (
                <Input
                  value={sourceStorageLocationFilter}
                  onChange={(event) => setSourceStorageLocationFilter(event.target.value)}
                  placeholder="Filter storage locations"
                  disabled={!canViewInventory}
                  className="h-8 text-xs"
                />
              ) : null}

              <div className="flex gap-2">
                <Input
                  value={sourceStorageLocationCode}
                  onChange={(event) => onSourceStorageLocationCodeChange(event.target.value.toUpperCase())}
                  placeholder="Or type storage location code"
                  disabled={!canViewInventory}
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenSourceStorageLocationScanner}
                  disabled={!canViewInventory}
                >
                  Scan
                </Button>
              </div>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">Bin in storage location</span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm font-mono shadow-sm"
                  value={sourceBinCode}
                  disabled={!canViewInventory || !sourceStorageLocationCode.trim() || sourceQuantsLoading}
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
                      {bin.stock_positions ? ` · ${bin.stock_positions} stock` : ""}
                    </option>
                  ))}
                </select>
              </label>

              {sourceBinOptions.length > 8 ? (
                <Input
                  value={sourceBinFilter}
                  onChange={(event) => setSourceBinFilter(event.target.value)}
                  placeholder="Filter bins"
                  disabled={!canViewInventory || !sourceStorageLocationCode.trim()}
                  className="h-8 text-xs"
                />
              ) : null}

              <div className="flex gap-2">
                <Input
                  value={sourceBinCode}
                  onChange={(event) => onSourceBinCodeChange(event.target.value)}
                  onBlur={() => {
                    if (sourceStorageLocationCode.trim() && sourceBinCode.trim()) {
                      onCommitSourceBin();
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && sourceStorageLocationCode.trim() && sourceBinCode.trim()) {
                      event.preventDefault();
                      onCommitSourceBin();
                    }
                  }}
                  placeholder="Or type source bin code"
                  disabled={!canViewInventory || !sourceStorageLocationCode.trim()}
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenSourceBinScanner}
                  disabled={!canViewInventory || !sourceStorageLocationCode.trim()}
                >
                  Scan
                </Button>
              </div>

              {selectedSourceStorageLocation || selectedSourceBin || sourceContext ? (
                <div className="grid gap-2 rounded-lg bg-muted/30 p-3 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Plant</span>
                    <span className="font-medium">
                      {selectedSourceStorageLocation?.plant_code ??
                        selectedSourceBin?.plant_code ??
                        sourceContext?.plant_code ??
                        "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Warehouse</span>
                    <span className="font-medium">
                      {selectedSourceStorageLocation?.warehouse_code ??
                        selectedSourceBin?.warehouse_code ??
                        sourceContext?.warehouse_code ??
                        "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Storage location</span>
                    <span className="font-medium">
                      {selectedSourceStorageLocation?.storage_location_code ??
                        selectedSourceBin?.storage_location_code ??
                        sourceContext?.storage_location_code ??
                        "—"}
                    </span>
                  </div>
                </div>
              ) : null}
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
                <p className="text-xs text-muted-foreground">Select source storage location and bin first.</p>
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
                      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                        <span>{quant.storage_location_code ?? "—"}</span>
                        <span>{quant.warehouse_code ?? "—"}</span>
                        {(quant.batch_code || quant.su_no) && <span>{quant.batch_code ?? quant.su_no}</span>}
                      </div>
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
                "space-y-3 rounded-lg border border-border/60 p-3",
                step < 3 && "opacity-50",
              )}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Step 3 · Destination location & bin
              </p>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">Storage location</span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm font-mono shadow-sm"
                  value={destinationStorageLocationCode}
                  disabled={!canViewInventory || !selectedQuant}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    if (!nextValue) {
                      onDestinationStorageLocationCodeChange("");
                      return;
                    }
                    onSelectDestinationStorageLocation(nextValue);
                  }}
                >
                  <option value="">Choose destination storage location…</option>
                  {filteredDestinationStorageLocationOptions.map((location) => (
                    <option key={location.storage_location_code} value={location.storage_location_code}>
                      {location.storage_location_code}
                      {location.warehouse_code ? ` · ${location.warehouse_code}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              {destinationStorageLocationOptions.length > 8 ? (
                <Input
                  value={destinationStorageLocationFilter}
                  onChange={(event) => setDestinationStorageLocationFilter(event.target.value)}
                  placeholder="Filter storage locations"
                  disabled={!canViewInventory || !selectedQuant}
                  className="h-8 text-xs"
                />
              ) : null}

              <div className="flex gap-2">
                <Input
                  value={destinationStorageLocationCode}
                  onChange={(event) => onDestinationStorageLocationCodeChange(event.target.value.toUpperCase())}
                  placeholder="Or type storage location code"
                  disabled={!canViewInventory || !selectedQuant}
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenDestinationStorageLocationScanner}
                  disabled={!canViewInventory || !selectedQuant}
                >
                  Scan
                </Button>
              </div>

              <label className="block space-y-1 text-sm">
                <span className="text-xs text-muted-foreground">Bin in storage location</span>
                <select
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm font-mono shadow-sm"
                  value={destinationBinCode}
                  disabled={!canViewInventory || !selectedQuant || !destinationStorageLocationCode.trim()}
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
                    </option>
                  ))}
                </select>
              </label>

              {destinationBinOptions.length > 8 ? (
                <Input
                  value={destinationBinFilter}
                  onChange={(event) => setDestinationBinFilter(event.target.value)}
                  placeholder="Filter destination bins"
                  disabled={!canViewInventory || !selectedQuant || !destinationStorageLocationCode.trim()}
                  className="h-8 text-xs"
                />
              ) : null}

              <div className="flex gap-2">
                <Input
                  value={destinationBinCode}
                  onChange={(event) => onDestinationBinCodeChange(event.target.value)}
                  placeholder="Or type destination bin code"
                  disabled={!canViewInventory || !selectedQuant || !destinationStorageLocationCode.trim()}
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenDestinationBinScanner}
                  disabled={!canViewInventory || !selectedQuant || !destinationStorageLocationCode.trim()}
                >
                  Scan
                </Button>
              </div>

              <div className="grid gap-2 rounded-lg bg-muted/30 p-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Plant</span>
                  <span className="font-medium">
                    {selectedDestinationStorageLocation?.plant_code ?? selectedDestinationBin?.plant_code ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Warehouse</span>
                  <span className="font-medium">
                    {selectedDestinationStorageLocation?.warehouse_code ??
                      selectedDestinationBin?.warehouse_code ??
                      "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Storage location</span>
                  <span className="font-medium">
                    {selectedDestinationStorageLocation?.storage_location_code ??
                      selectedDestinationBin?.storage_location_code ??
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
                    <span className="font-mono font-medium text-foreground">{sourceBinCode}</span>
                    {sourceStorageLocationCode ? (
                      <>
                        {" "}
                        in{" "}
                        <span className="font-mono font-medium text-foreground">
                          {sourceStorageLocationCode}
                        </span>
                      </>
                    ) : null}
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
                disabled={!canTransfer || working === "submit-storage-location-transfer"}
              >
                {working === "submit-storage-location-transfer" ? "Transferring..." : "Transfer"}
              </Button>
            </section>
          </div>
        </div>
      </AdminPanel>
    </div>
  );
}
