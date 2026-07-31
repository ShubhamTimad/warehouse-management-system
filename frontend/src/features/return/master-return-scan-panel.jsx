import { useEffect, useMemo, useState } from "react";
import { PackagePlus, ScanLine } from "lucide-react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractScannedBinCode } from "@/features/warehouse/warehouse-qr";

function lineIssuedQuantity(item) {
  return Math.max(0, Number(item.issued_quantity ?? 0));
}

export function MasterReturnScanPanel({
  source,
  emptyBins = [],
  working = null,
  canExecute = false,
  onConfirmReturn,
}) {
  const returnableLines = useMemo(
    () => (source?.items || []).filter((item) => lineIssuedQuantity(item) > 0),
    [source?.items],
  );

  const [selectedLineId, setSelectedLineId] = useState("");
  const [binScanInput, setBinScanInput] = useState("");
  const [selectedBinCode, setSelectedBinCode] = useState("");
  const [returnQty, setReturnQty] = useState("");
  const [feedback, setFeedback] = useState(null);

  const selectedLine = useMemo(
    () =>
      source?.items?.find((item) => item.id === selectedLineId) ??
      returnableLines[0] ??
      null,
    [returnableLines, selectedLineId, source?.items],
  );

  const maxReturnableQty = useMemo(
    () => (selectedLine ? lineIssuedQuantity(selectedLine) : 0),
    [selectedLine],
  );

  useEffect(() => {
    if (
      returnableLines.length &&
      !returnableLines.some((line) => line.id === selectedLineId)
    ) {
      setSelectedLineId(returnableLines[0]?.id ?? "");
    }
  }, [returnableLines, selectedLineId]);

  useEffect(() => {
    if (selectedLine) {
      const qty = lineIssuedQuantity(selectedLine);
      if (qty > 0) {
        setReturnQty(String(qty));
      }
    }
  }, [selectedLine]);

  const recommendedBins = useMemo(() => {
    const safeBins = Array.isArray(emptyBins) ? emptyBins : [];
    return safeBins.slice(0, 8);
  }, [emptyBins]);

  useEffect(() => {
    if (!selectedBinCode && recommendedBins.length > 0 && recommendedBins[0]?.bin_code) {
      const firstBin = recommendedBins[0].bin_code;
      setSelectedBinCode(firstBin);
      setBinScanInput(firstBin);
    }
  }, [recommendedBins, selectedBinCode]);

  function resolveBinFromScan(value) {
    if (!selectedLine) {
      setFeedback("Select a line before scanning or entering a bin.");
      return;
    }
    const binCode = extractScannedBinCode(value);
    setBinScanInput(binCode);
    if (!binCode) return;

    setSelectedBinCode(binCode);
    setFeedback(`Destination bin ${binCode} selected for return putaway.`);
  }

  async function handleConfirm() {
    if (!selectedLine) {
      setFeedback("Select an issued line to return.");
      return;
    }
    const binCode = selectedBinCode.trim();
    if (!binCode) {
      setFeedback("Scan or select a destination bin for return putaway.");
      return;
    }

    const qty = Number(returnQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedback("Enter a valid return quantity.");
      return;
    }
    if (qty > maxReturnableQty) {
      setFeedback(
        `Return quantity cannot exceed total issued quantity (${maxReturnableQty}).`,
      );
      return;
    }

    setFeedback(null);
    await onConfirmReturn({
      line: selectedLine,
      toBinCode: binCode,
      quantity: qty,
    });

    setBinScanInput("");
    setSelectedBinCode("");
    setReturnQty("");
    setFeedback("Return putaway confirmed successfully.");
  }

  if (!returnableLines.length) {
    return (
      <AdminPanel
        title="No returnable lines"
        description="All items for this document have either zero issued quantity or have already been returned."
      >
        <p className="p-4 text-sm text-muted-foreground">
          No issued stock available to return.
        </p>
      </AdminPanel>
    );
  }

  return (
    <AdminPanel
      title="Scan & Return Putaway"
      description="Select an issued line, scan or choose a destination bin, and confirm return putaway."
    >
      <div className="space-y-4 p-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Issued lines available for return
          </p>
          <div className="flex flex-wrap gap-2">
            {returnableLines.map((item) => (
              <Button
                key={item.id}
                type="button"
                variant={selectedLine?.id === item.id ? "default" : "outline"}
                size="sm"
                className="h-auto flex-col items-start px-3 py-1.5 text-left"
                onClick={() => setSelectedLineId(item.id)}
              >
                <span className="font-semibold">{item.material_code}</span>
                <span className="text-[11px] opacity-80">
                  Line {item.line_no} · Issued {lineIssuedQuantity(item)} {item.uom ?? ""}
                </span>
              </Button>
            ))}
          </div>
        </div>

        {selectedLine ? (
          <div className="rounded-lg border border-border/60 bg-muted/20 p-3 text-sm">
            <div className="font-medium text-foreground">
              {selectedLine.material_name ?? selectedLine.material_code}
            </div>
            <div className="text-xs text-muted-foreground">
              Issued {lineIssuedQuantity(selectedLine)} {selectedLine.uom ?? ""}
            </div>
          </div>
        ) : null}

        <label className="block space-y-1.5 text-sm">
          <span className="text-xs font-medium text-muted-foreground">
            Destination Putaway Bin
          </span>
          <div className="flex gap-2">
            <Input
              value={binScanInput}
              onChange={(event) =>
                setBinScanInput(event.target.value.toUpperCase())
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  resolveBinFromScan(binScanInput);
                }
              }}
              placeholder="Scan or type destination bin code"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => resolveBinFromScan(binScanInput)}
            >
              <ScanLine className="size-4" aria-hidden />
              Apply
            </Button>
          </div>
        </label>

        {recommendedBins.length ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Suggested empty bins for putaway
            </p>
            <div className="flex flex-wrap gap-2">
              {recommendedBins.map((binItem) => (
                <Button
                  key={binItem.id}
                  type="button"
                  variant={selectedBinCode === binItem.bin_code ? "default" : "outline"}
                  size="sm"
                  className="h-8 font-mono text-xs"
                  onClick={() => resolveBinFromScan(binItem.bin_code)}
                >
                  {binItem.bin_code}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {selectedBinCode ? (
          <p className="text-xs text-muted-foreground">
            Selected destination bin:{" "}
            <span className="font-mono font-medium text-foreground">
              {selectedBinCode}
            </span>
          </p>
        ) : null}

        <label className="block space-y-1.5 text-sm">
          <span className="text-xs font-medium text-muted-foreground">
            Quantity to return
          </span>
          <Input
            type="number"
            min={0}
            max={maxReturnableQty}
            value={returnQty}
            onChange={(event) => {
              const val = event.target.value;
              if (val !== "" && Number(val) > maxReturnableQty) {
                setReturnQty(String(maxReturnableQty));
                setFeedback(
                  `Return quantity capped at maximum issued quantity (${maxReturnableQty}).`,
                );
              } else {
                setReturnQty(val);
              }
            }}
            placeholder="Enter return quantity"
          />
        </label>

        <Button
          type="button"
          className="w-full"
          disabled={
            working === "confirm-return" ||
            !canExecute ||
            !selectedBinCode.trim() ||
            !returnQty ||
            Number(returnQty) <= 0
          }
          onClick={() => void handleConfirm()}
        >
          <PackagePlus className="size-4" aria-hidden />
          {working === "confirm-return"
            ? "Confirming return..."
            : "Confirm Return Putaway"}
        </Button>

        {feedback ? (
          <p className="text-sm text-muted-foreground">{feedback}</p>
        ) : null}
        {!canExecute ? (
          <p className="text-xs text-muted-foreground">
            You need `warehouse_ops.tasks.confirm` permission to process returns.
          </p>
        ) : null}
      </div>
    </AdminPanel>
  );
}
