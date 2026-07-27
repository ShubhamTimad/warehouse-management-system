import { useEffect, useMemo, useState } from "react";
import { PackageMinus, ScanLine } from "lucide-react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import {
  formatQuantityWithUom,
  normalizeStatus,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

import { extractScannedBinCode } from "./warehouse-qr";

function lineOpenQuantity(item) {
  return Math.max(0, Number(item.open_quantity));
}

function taskRemainingQuantity(task) {
  return Math.max(0, Number(task.planned_qty) - Number(task.confirmed_qty));
}

function findOpenTaskForLine(tasks, item, documentId) {
  if (!documentId) {
    return null;
  }
  return (
    tasks.find(
      (task) =>
        task.document_id === documentId &&
        task.task_type === "PICK" &&
        task.line_no === item.line_no &&
        task.material_code === item.material_code &&
        ["OPEN", "IN_PROGRESS"].includes(task.status.toUpperCase()),
    ) ?? null
  );
}

export function MasterIssueScanPanel({
  source,
  issueDocumentId,
  tasks,
  inventoryQuants,
  working,
  preparing = false,
  canExecute = false,
  onPrepare,
  onConfirmPick,
  onComplete,
}) {
  const openLines = useMemo(
    () => source.items.filter((item) => lineOpenQuantity(item) > 0),
    [source.items],
  );
  const [selectedLineId, setSelectedLineId] = useState("");
  const [binScanInput, setBinScanInput] = useState("");
  const [selectedBinId, setSelectedBinId] = useState("");
  const [selectedBinCode, setSelectedBinCode] = useState("");
  const [selectedStorageUnitId, setSelectedStorageUnitId] = useState(null);
  const [confirmQty, setConfirmQty] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [feedback, setFeedback] = useState(null);

  const selectedLine = useMemo(
    () =>
      source.items.find((item) => item.id === selectedLineId) ??
      openLines[0] ??
      null,
    [openLines, selectedLineId, source.items],
  );

  const selectedTask = useMemo(
    () =>
      selectedLine
        ? findOpenTaskForLine(tasks, selectedLine, issueDocumentId)
        : null,
    [issueDocumentId, selectedLine, tasks],
  );

  useEffect(() => {
    void onPrepare();
  }, [source.id]);

  useEffect(() => {
    if (
      openLines.length &&
      !openLines.some((line) => line.id === selectedLineId)
    ) {
      setSelectedLineId(openLines[0]?.id ?? "");
    }
  }, [openLines, selectedLineId]);

  useEffect(() => {
    if (!issueDocumentId) {
      setCandidates([]);
      return;
    }

    let cancelled = false;
    void api
      .get(`/warehouse/issues/${issueDocumentId}/candidates`, { auth: true })
      .then((rows) => {
        if (!cancelled) {
          setCandidates(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCandidates([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [issueDocumentId, tasks]);

  useEffect(() => {
    if (
      source.status.toUpperCase() === "CLOSED" ||
      source.open_item_count <= 0
    ) {
      onComplete?.();
    }
  }, [onComplete, source.open_item_count, source.status]);

  const lineCandidates = useMemo(() => {
    if (!selectedLine) {
      return [];
    }
    return candidates.filter(
      (candidate) => candidate.material_code === selectedLine.material_code,
    );
  }, [candidates, selectedLine]);

  const stockAtSelectedBin = useMemo(() => {
    if (!selectedLine || !selectedBinCode) {
      return null;
    }
    const rows = inventoryQuants.filter(
      (quant) =>
        quant.material_code === selectedLine.material_code &&
        quant.bin_code?.toUpperCase() === selectedBinCode.toUpperCase() &&
        Number(quant.available_qty) > 0,
    );
    const availableQty = rows.reduce(
      (sum, row) => sum + Number(row.available_qty),
      0,
    );
    return {
      availableQty,
      storageUnitId: rows[0]?.su_no
        ? (rows.find((row) => row.bin_id === selectedBinId)?.bin_id ?? null)
        : null,
      rows,
    };
  }, [inventoryQuants, selectedBinCode, selectedBinId, selectedLine]);

  function applyCandidate(candidate) {
    if (candidate.bin_id) {
      setSelectedBinId(candidate.bin_id);
    }
    if (candidate.bin_code) {
      setSelectedBinCode(candidate.bin_code);
    }
    if (candidate.storage_unit_id) {
      setSelectedStorageUnitId(candidate.storage_unit_id);
    }
    const remainingLine = selectedLine ? lineOpenQuantity(selectedLine) : 0;
    const pickQty = Math.min(
      Number(candidate.remaining_qty),
      remainingLine,
      Number(candidate.available_qty),
    );
    if (Number.isFinite(pickQty) && pickQty > 0) {
      setConfirmQty(String(pickQty));
    }
  }

  const fallbackStockBins = useMemo(() => {
    if (!selectedLine || lineCandidates.length > 0) return [];
    const safeQuants = Array.isArray(inventoryQuants) ? inventoryQuants : [];
    return safeQuants
      .filter(
        (quant) =>
          quant.material_code?.toUpperCase() === selectedLine.material_code?.toUpperCase() &&
          quant.bin_code &&
          Number(quant.available_qty) > 0,
      )
      .slice(0, 8);
  }, [inventoryQuants, lineCandidates.length, selectedLine]);

  function resolveBinFromScan(value) {
    if (!selectedLine) {
      setFeedback("Select a line before scanning a bin.");
      return;
    }

    const binCode = extractScannedBinCode(value);
    setBinScanInput(binCode);

    if (!binCode) {
      return;
    }

    if (binCode === selectedLine.material_code?.toUpperCase()) {
      setFeedback(
        `${binCode} is a material code, not a bin code. Please scan or select a bin (e.g. BIN-A1-1-01).`,
      );
      return;
    }

    const candidate = lineCandidates.find(
      (row) => row.bin_code?.toUpperCase() === binCode,
    );
    if (candidate) {
      applyCandidate(candidate);
      setFeedback(`Bin ${binCode} selected from issue stock candidates.`);
      return;
    }

    const quant = (inventoryQuants || []).find(
      (row) =>
        row.bin_code?.toUpperCase() === binCode &&
        row.material_code?.toUpperCase() === selectedLine.material_code?.toUpperCase() &&
        Number(row.available_qty) > 0,
    );
    if (quant?.bin_id || quant?.bin_code) {
      const activeBinId = quant.bin_id || quant.bin_code || binCode;
      setSelectedBinId(activeBinId);
      setSelectedBinCode(quant.bin_code ?? binCode);
      setSelectedStorageUnitId(null);
      const remainingLine = lineOpenQuantity(selectedLine);
      const available = Number(quant.available_qty);
      setConfirmQty(String(Math.min(remainingLine, available)));
      setFeedback(
        `Bin ${binCode} matched warehouse stock for ${selectedLine.material_code}.`,
      );
      return;
    }

    setSelectedBinId(binCode);
    setSelectedBinCode(binCode);
    setSelectedStorageUnitId(null);
    setFeedback(
      `Bin ${binCode} captured. Confirm only if stock exists in this bin.`,
    );
  }

  async function handleConfirm() {
    if (!selectedLine || !selectedTask) {
      setFeedback(
        "Issue execution is still preparing. Wait a moment and try again.",
      );
      return;
    }
    const effectiveBinId = selectedBinId.trim() || selectedBinCode.trim();
    if (!effectiveBinId) {
      setFeedback("Scan or select a source bin before confirming.");
      return;
    }

    const qty = Number(confirmQty);
    const remainingLine = lineOpenQuantity(selectedLine);
    const remainingTask = taskRemainingQuantity(selectedTask);
    const maxQty = Math.min(remainingLine, remainingTask);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedback("Enter a valid quantity.");
      return;
    }
    if (qty > maxQty) {
      setFeedback(
        `Quantity cannot exceed remaining open quantity (${maxQty}).`,
      );
      return;
    }

    setFeedback(null);
    await onConfirmPick({
      task: selectedTask,
      sourceBinId: effectiveBinId,
      storageUnitId: selectedStorageUnitId,
      confirmedQty: String(qty),
    });

    setBinScanInput("");
    setSelectedBinId("");
    setSelectedBinCode("");
    setSelectedStorageUnitId(null);
    setConfirmQty("");
    setFeedback(
      "Pick confirmed. Scan another bin if more quantity is required.",
    );
  }

  if (!openLines.length) {
    return (
      <AdminPanel
        title="Issue complete"
        description="All demand lines on this source are fully issued."
      >
        <div className="space-y-3 p-4">
          <StatusBadge status={source.status} />
          <p className="text-sm text-muted-foreground">
            {source.status.toUpperCase() === "CLOSED"
              ? "This source is closed."
              : "No open lines remain for issue execution."}
          </p>
        </div>
      </AdminPanel>
    );
  }

  return (
    <AdminPanel
      title="Scan and issue"
      description="Select a line, scan source bins, and confirm quantity until the source is complete."
    >
      <div className="space-y-4 p-4">
        {preparing ? (
          <p className="text-sm text-muted-foreground">
            Preparing issue execution...
          </p>
        ) : null}

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Open lines
          </p>
          <div className="flex flex-wrap gap-2">
            {openLines.map((line) => (
              <button
                key={line.id}
                type="button"
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-sm",
                  selectedLine?.id === line.id
                    ? "border-primary bg-primary/5"
                    : "border-border/60",
                )}
                onClick={() => {
                  setSelectedLineId(line.id);
                  setBinScanInput("");
                  setSelectedBinId("");
                  setSelectedBinCode("");
                  setConfirmQty("");
                  setFeedback(null);
                }}
              >
                <div className="font-mono font-semibold">
                  {line.material_code}
                </div>
                <div className="text-xs text-muted-foreground">
                  Line {line.line_no} · Open{" "}
                  {formatQuantityWithUom(line.open_quantity, line.uom)}
                </div>
              </button>
            ))}
          </div>
        </div>

        {selectedLine ? (
          <div className="rounded-lg border border-border/60 bg-muted/10 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium">{selectedLine.material_name}</div>
                <div className="text-xs text-muted-foreground">
                  Remaining{" "}
                  {formatQuantityWithUom(
                    String(lineOpenQuantity(selectedLine)),
                    selectedLine.uom,
                  )}
                </div>
              </div>
              <StatusBadge status={selectedTask?.status ?? "OPEN"} />
            </div>
          </div>
        ) : null}

        <label className="block space-y-1.5 text-sm">
          <span className="text-xs font-medium text-muted-foreground">
            Scan source bin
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
              placeholder="Scan or type bin code"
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

        {lineCandidates.length ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Suggested bins for this line
            </p>
            <div className="max-h-36 space-y-2 overflow-y-auto">
              {lineCandidates.map((candidate) => (
                <button
                  key={`${candidate.document_item_id}-${candidate.bin_id}-${candidate.storage_unit_id}`}
                  type="button"
                  className="flex w-full items-center justify-between rounded-lg border border-border/60 px-3 py-2 text-left text-sm hover:bg-muted/40"
                  onClick={() => applyCandidate(candidate)}
                >
                  <span>
                    {candidate.bin_code ?? "—"}
                    {candidate.su_no ? ` · ${candidate.su_no}` : ""}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {candidate.available_qty} {selectedLine?.uom ?? ""}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : fallbackStockBins.length ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Available stock bins for {selectedLine?.material_code}
            </p>
            <div className="flex flex-wrap gap-2">
              {fallbackStockBins.map((quant) => (
                <Button
                  key={quant.id}
                  type="button"
                  variant={selectedBinCode === quant.bin_code ? "default" : "outline"}
                  size="sm"
                  className="h-8 font-mono text-xs"
                  onClick={() => resolveBinFromScan(quant.bin_code)}
                >
                  {quant.bin_code} ({quant.available_qty} {quant.uom})
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {selectedBinCode ? (
          <p className="text-xs text-muted-foreground">
            Selected bin:{" "}
            <span className="font-mono font-medium text-foreground">
              {selectedBinCode}
            </span>
            {stockAtSelectedBin
              ? ` · Available ${stockAtSelectedBin.availableQty} ${selectedLine?.uom ?? ""}`
              : ""}
          </p>
        ) : null}

        <label className="block space-y-1.5 text-sm">
          <span className="text-xs font-medium text-muted-foreground">
            Quantity to issue
          </span>
          <Input
            type="number"
            min={0}
            value={confirmQty}
            onChange={(event) => setConfirmQty(event.target.value)}
            placeholder="Enter quantity for this bin"
          />
        </label>

        <Button
          type="button"
          className="w-full"
          disabled={
            working === "confirm-issue" ||
            working === "prepare-issue-execution" ||
            !canExecute ||
            !selectedTask ||
            (!selectedBinId.trim() && !selectedBinCode.trim()) ||
            !confirmQty ||
            Number(confirmQty) <= 0
          }
          onClick={() => void handleConfirm()}
        >
          <PackageMinus className="size-4" aria-hidden />
          {working === "confirm-issue"
            ? "Confirming..."
            : "Confirm pick from bin"}
        </Button>

        {feedback ? (
          <p className="text-sm text-muted-foreground">{feedback}</p>
        ) : null}
        {!canExecute ? (
          <p className="text-xs text-muted-foreground">
            You need `warehouse_ops.tasks.confirm` permission to issue stock.
          </p>
        ) : null}
      </div>
    </AdminPanel>
  );
}
