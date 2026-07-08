import { useEffect, useMemo, useState } from "react";
import { RotateCcw, ScanLine } from "lucide-react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatQuantityWithUom, StatusBadge } from "@/pages/workspace/workspace-shared";
import type { WarehouseOrderPublic, WarehouseReservationPublic } from "@/types/api";
import { extractScannedBinCode } from "./warehouse-qr";

type SourceItem = WarehouseOrderPublic["items"][number] | WarehouseReservationPublic["items"][number];
type SourceMaster = WarehouseOrderPublic | WarehouseReservationPublic;

function returnableQuantity(item: SourceItem): number {
  return Math.max(0, Number(item.issued_quantity) - Number(item.returned_quantity));
}

interface MasterReturnScanPanelProps {
  source: SourceMaster;
  working: string | null;
  canExecute?: boolean;
  onReturnLine: (payload: { lineItemId: string; quantity: string; toBinCode: string }) => void | Promise<void>;
  onComplete?: () => void;
}

export function MasterReturnScanPanel({
  source,
  working,
  canExecute = false,
  onReturnLine,
  onComplete,
}: MasterReturnScanPanelProps) {
  const returnableLines = useMemo(
    () => source.items.filter((item) => returnableQuantity(item) > 0),
    [source.items],
  );
  const [selectedLineId, setSelectedLineId] = useState<string>("");
  const [binScanInput, setBinScanInput] = useState("");
  const [returnBinCode, setReturnBinCode] = useState("");
  const [returnQty, setReturnQty] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedLine = useMemo(
    () => source.items.find((item) => item.id === selectedLineId) ?? returnableLines[0] ?? null,
    [returnableLines, selectedLineId, source.items],
  );

  useEffect(() => {
    if (returnableLines.length && !returnableLines.some((line) => line.id === selectedLineId)) {
      setSelectedLineId(returnableLines[0]?.id ?? "");
    }
  }, [returnableLines, selectedLineId]);

  useEffect(() => {
    if (!returnableLines.length) {
      onComplete?.();
    }
  }, [onComplete, returnableLines.length]);

  useEffect(() => {
    if (selectedLine) {
      setReturnQty(String(returnableQuantity(selectedLine)));
    }
  }, [selectedLine]);

  function applyBinScan(value: string) {
    const binCode = extractScannedBinCode(value);
    setBinScanInput(binCode);
    setReturnBinCode(binCode);
    setFeedback(`Return bin ${binCode} selected.`);
  }

  async function handleConfirm() {
    if (!selectedLine) {
      setFeedback("Select a line to return.");
      return;
    }
    if (!returnBinCode.trim()) {
      setFeedback("Scan or enter the return destination bin.");
      return;
    }

    const qty = Number(returnQty);
    const maxQty = returnableQuantity(selectedLine);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedback("Enter a valid return quantity.");
      return;
    }
    if (qty > maxQty) {
      setFeedback(`Return quantity cannot exceed ${maxQty}.`);
      return;
    }

    setFeedback(null);
    await onReturnLine({
      lineItemId: selectedLine.id,
      quantity: String(qty),
      toBinCode: returnBinCode.trim(),
    });
    setReturnQty("");
    setFeedback("Return posted. Scan another bin or select the next line if needed.");
  }

  if (!returnableLines.length) {
    return (
      <AdminPanel title="Return complete" description="All returnable quantities have been posted back.">
        <div className="space-y-3 p-4">
          <StatusBadge status={source.status} />
          <p className="text-sm text-muted-foreground">No issued quantities remain to return on this source.</p>
        </div>
      </AdminPanel>
    );
  }

  return (
    <AdminPanel
      title="Scan and return"
      description="Select a line, scan the return bin, and confirm quantity until returnable stock is cleared."
    >
      <div className="space-y-4 p-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Returnable lines</p>
          <div className="flex flex-wrap gap-2">
            {returnableLines.map((line) => (
              <button
                key={line.id}
                type="button"
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-sm",
                  selectedLine?.id === line.id ? "border-primary bg-primary/5" : "border-border/60",
                )}
                onClick={() => {
                  setSelectedLineId(line.id);
                  setFeedback(null);
                }}
              >
                <div className="font-mono font-semibold">{line.material_code}</div>
                <div className="text-xs text-muted-foreground">
                  Line {line.line_no} · Returnable {formatQuantityWithUom(String(returnableQuantity(line)), line.uom)}
                </div>
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1.5 text-sm">
          <span className="text-xs font-medium text-muted-foreground">Scan return bin</span>
          <div className="flex gap-2">
            <Input
              value={binScanInput}
              onChange={(event) => setBinScanInput(event.target.value.toUpperCase())}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyBinScan(binScanInput);
                }
              }}
              placeholder="Scan or type return bin"
            />
            <Button type="button" variant="outline" onClick={() => applyBinScan(binScanInput)}>
              <ScanLine className="size-4" aria-hidden />
              Apply
            </Button>
          </div>
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="text-xs font-medium text-muted-foreground">Return quantity</span>
          <Input
            type="number"
            min={0}
            value={returnQty}
            onChange={(event) => setReturnQty(event.target.value)}
          />
        </label>

        <Button
          type="button"
          className="w-full"
          disabled={working === "return-line" || !canExecute || !selectedLine || !returnBinCode.trim()}
          onClick={() => void handleConfirm()}
        >
          <RotateCcw className="size-4" aria-hidden />
          {working === "return-line" ? "Posting return..." : "Confirm return to bin"}
        </Button>

        {feedback ? <p className="text-sm text-muted-foreground">{feedback}</p> : null}
      </div>
    </AdminPanel>
  );
}
