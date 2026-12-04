import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, PackagePlus, ScanLine, X } from "lucide-react";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import { ScanPillButton } from "@/components/ui/scan-button";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, displayLineNo } from "@/lib/utils";
import {
  formatQuantityWithUom,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";
import { extractScannedBinCode } from "./warehouse-qr";

function returnableQuantity(item) {
  return Math.max(
    0,
    Number(item.issued_quantity ?? item.issued_qty ?? item.open_quantity ?? 0) - Number(item.returned_quantity ?? 0),
  );
}

function parseScannedQrText(rawInput, mode) {
  if (!rawInput) return "";
  const trimmed = rawInput.trim();
  if (trimmed.includes("|")) {
    const parts = trimmed.split("|").map((p) => p.trim());
    if (mode === "SERIAL") {
      const serialPart = parts.find(
        (p) => p.startsWith("SN-") || p.toUpperCase().startsWith("SN"),
      );
      if (serialPart) return serialPart.toUpperCase();
      return parts[parts.length - 1].toUpperCase();
    }
    return parts[0].toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function MasterReturnScanPanel({
  source,
  working,
  canExecute = false,
  onReturnLine,
  onConfirmReturn,
  onComplete,
}) {
  const returnableLines = useMemo(
    () => (source?.items || []).filter((item) => returnableQuantity(item) > 0),
    [source?.items],
  );
  const [selectedLineId, setSelectedLineId] = useState("");

  // Step 1: Material / Serial QR Scan State
  const [materialScanInput, setMaterialScanInput] = useState("");
  const [validatedMaterialCode, setValidatedMaterialCode] = useState("");
  const [scannedSerials, setScannedSerials] = useState([]);

  // Step 2: Destination Bin Validation State
  const [binScanInput, setBinScanInput] = useState("");
  const [validatedBinCode, setValidatedBinCode] = useState("");

  // Confirm Qty & Feedback
  const [returnQty, setReturnQty] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [cameraScanTarget, setCameraScanTarget] = useState(null);

  const selectedLine = useMemo(
    () =>
      source?.items?.find((item) => item.id === selectedLineId) ??
      returnableLines[0] ??
      null,
    [returnableLines, selectedLineId, source?.items],
  );

  const maxReturnableQty = useMemo(
    () => (selectedLine ? returnableQuantity(selectedLine) : 0),
    [selectedLine],
  );

  const isSerialManaged = useMemo(() => {
    if (!selectedLine) return false;
    return Boolean(
      selectedLine.is_serial_managed ||
      selectedLine.tracking_type === "SERIAL" ||
      selectedLine.tracking_type === "SERIAL_MANAGED" ||
      selectedLine.serial_managed,
    );
  }, [selectedLine]);

  const isBinValidated = Boolean(
    validatedBinCode && validatedBinCode.trim(),
  );

  const isMaterialValidated = useMemo(() => {
    if (isSerialManaged) {
      return scannedSerials.length > 0;
    }
    return Boolean(
      validatedMaterialCode &&
      validatedMaterialCode.toUpperCase() ===
      selectedLine?.material_code?.toUpperCase(),
    );
  }, [isSerialManaged, scannedSerials.length, selectedLine?.material_code, validatedMaterialCode]);

  useEffect(() => {
    if (
      returnableLines.length &&
      !returnableLines.some((line) => line.id === selectedLineId)
    ) {
      handleSelectLine(returnableLines[0]?.id ?? "");
    }
  }, [returnableLines, selectedLineId]);

  const handleSelectLine = (lineId) => {
    setSelectedLineId(lineId);
    setBinScanInput("");
    setValidatedBinCode("");
    setMaterialScanInput("");
    setValidatedMaterialCode("");
    setScannedSerials([]);
    setReturnQty("");
    setFeedback(null);
  };

  function validateDestinationBin(candidateValue) {
    if (!selectedLine) {
      setFeedback({ type: "error", text: "Select an issued line first." });
      return;
    }

    if (!isMaterialValidated) {
      setFeedback({
        type: "error",
        text: isSerialManaged
          ? "Scan at least one serial QR first."
          : "Scan and validate the material QR first.",
      });
      return;
    }

    const rawCode = candidateValue || binScanInput;
    const binCode = extractScannedBinCode(rawCode);
    if (!binCode) {
      setFeedback({ type: "error", text: "Scan or enter a valid destination bin code." });
      return;
    }

    if (binCode === selectedLine.material_code?.toUpperCase()) {
      setFeedback({
        type: "error",
        text: `${binCode} is a material code, not a bin code. Scan a valid destination bin code (e.g. BIN-111222).`,
      });
      return;
    }

    setValidatedBinCode(binCode);
    setBinScanInput(binCode);

    setFeedback({
      type: "success",
      text: `Destination bin ${binCode} validated. Confirm quantity and complete return.`,
    });
  }

  function validateMaterialOrSerialScan(candidateValue) {
    if (!selectedLine) {
      setFeedback({ type: "error", text: "Select an issued line first." });
      return;
    }

    const rawInput = candidateValue ?? materialScanInput;
    const normalized = parseScannedQrText(
      rawInput,
      isSerialManaged ? "SERIAL" : "MATERIAL",
    );
    setMaterialScanInput(normalized);

    if (!normalized) {
      setFeedback({
        type: "error",
        text: isSerialManaged
          ? "Scan or enter a serial QR number first."
          : "Scan material QR code from the physical label first.",
      });
      return;
    }

    if (isSerialManaged) {
      if (scannedSerials.includes(normalized)) {
        setFeedback({
          type: "error",
          text: `Serial number ${normalized} has already been scanned for this return.`,
        });
        return;
      }

      const nextSerials = [...scannedSerials, normalized];
      setScannedSerials(nextSerials);
      setReturnQty(String(nextSerials.length));
      setMaterialScanInput("");
      setFeedback({
        type: "success",
        text: `Serial ${normalized} scanned and validated (${nextSerials.length} unit(s)). Now scan destination bin.`,
      });
    } else {
      if (normalized !== selectedLine?.material_code?.toUpperCase()) {
        setFeedback({
          type: "error",
          text: `Scanned material (${normalized}) does not match line material (${selectedLine?.material_code}).`,
        });
        return;
      }

      setValidatedMaterialCode(normalized);
      if (!returnQty || Number(returnQty) <= 0) {
        setReturnQty(String(maxReturnableQty));
      }
      setFeedback({
        type: "success",
        text: `Material QR validated for ${normalized}. Now scan destination bin.`,
      });
    }
  }

  function removeScannedSerial(sn) {
    const nextSerials = scannedSerials.filter((s) => s !== sn);
    setScannedSerials(nextSerials);
    setReturnQty(String(nextSerials.length));
  }

  async function handleConfirm() {
    if (!selectedLine) {
      setFeedback({ type: "error", text: "Select an issued line to return." });
      return;
    }

    if (!isMaterialValidated) {
      setFeedback({
        type: "error",
        text: isSerialManaged
          ? "Scan at least one serial QR before confirming return putaway."
          : "Scan and validate material QR code first.",
      });
      return;
    }

    if (!isBinValidated) {
      setFeedback({ type: "error", text: "Scan and validate the destination bin." });
      return;
    }

    const qty = Number(returnQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedback({ type: "error", text: "Enter a valid return quantity." });
      return;
    }

    if (qty > maxReturnableQty) {
      setFeedback({
        type: "error",
        text: `Return quantity cannot exceed total issued quantity (${maxReturnableQty}).`,
      });
      return;
    }

    setFeedback(null);
    if (onConfirmReturn) {
      await onConfirmReturn({
        line: selectedLine,
        toBinCode: validatedBinCode,
        quantity: qty,
        serialNumbers: isSerialManaged ? scannedSerials : [],
      });
    } else if (onReturnLine) {
      await onReturnLine(selectedLine, validatedBinCode, qty);
    }

    setBinScanInput("");
    setValidatedBinCode("");
    setMaterialScanInput("");
    setValidatedMaterialCode("");
    setScannedSerials([]);
    setReturnQty("");
    setFeedback({
      type: "success",
      text: `Return putaway confirmed for ${qty} ${selectedLine.uom ?? ""} to bin ${validatedBinCode}.`,
    });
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
      description="Select an issued line, scan destination bin, verify material/serial QR, and confirm return putaway."
    >
      <div className="space-y-4 p-4">
        {/* ISSUED LINES LIST */}
        <div className="space-y-2">
          {/* <p className="text-xs font-medium text-muted-foreground">
            Issued lines available for return
          </p> */}
          <div className="flex flex-wrap gap-2">
            {returnableLines.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                  selectedLine?.id === item.id
                    ? "border-primary bg-primary/5 font-semibold"
                    : "border-border/60 hover:border-border",
                )}
                onClick={() => handleSelectLine(item.id)}
              >
                <div className="font-mono font-semibold">
                  {item.material_code}
                </div>
                <div className="text-xs text-muted-foreground">
                  Line {displayLineNo(item.line_no)} · Issued{" "}
                  {formatQuantityWithUom(returnableQuantity(item), item.uom)}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* SELECTED LINE HEADER CARD */}
        {selectedLine ? (
          <div className="rounded-lg border border-border/60 bg-muted/20 p-3 text-sm flex items-center justify-between">
            <div>
              <div className="font-medium text-foreground">
                {selectedLine.material_name ?? selectedLine.material_code}
              </div>
              <div className="text-xs text-muted-foreground">
                Issued {returnableQuantity(selectedLine)} {selectedLine.uom ?? ""}
              </div>
            </div>
            <StatusBadge status={selectedLine.status ?? "ISSUED"} />
          </div>
        ) : null}

        {/* 2-STEP VERIFICATION CARDS GRID */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* STEP 1: MATERIAL / SERIAL QR SCAN CARD */}
          <div className="space-y-2 rounded-lg border border-blue-500/30 bg-background p-3 transition-colors">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded bg-blue-500/10 px-2 py-0.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                Step 1 • {isSerialManaged ? "Serial No. Scan" : "Material Scan"}
              </span>
              {isMaterialValidated ? (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  ✓ Verified
                </span>
              ) : (
                <span className="inline-flex items-center rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  Required First
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Input
                value={materialScanInput}
                onChange={(event) => setMaterialScanInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    validateMaterialOrSerialScan();
                  }
                }}
                placeholder={
                  isSerialManaged
                    ? "Scan serial QR code first (e.g. SN-000213)"
                    : "Scan material QR code first (e.g. MAT-CB-20)"
                }
              />
              <ScanPillButton
                onClick={() => setCameraScanTarget("SERIAL_MATERIAL")}
                disabled={working === "confirm-return"}
              />
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:border-blue-500/40 dark:text-blue-400 dark:hover:bg-blue-950/40 font-semibold"
                onClick={() => validateMaterialOrSerialScan()}
                disabled={working === "confirm-return"}
              >
                {isSerialManaged ? "Validate Serial" : "Validate Material"}
              </Button>
            </div>

            {/* SCANNED SERIAL UNITS LIST */}
            {isSerialManaged && scannedSerials.length > 0 ? (
              <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Scanned Serial Units ({scannedSerials.length}):
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {scannedSerials.map((sn) => (
                    <span
                      key={sn}
                      className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-xs font-mono font-semibold text-emerald-800 dark:text-emerald-200"
                    >
                      {sn}
                      <button
                        type="button"
                        onClick={() => removeScannedSerial(sn)}
                        className="rounded p-0.5 text-emerald-700/70 hover:bg-emerald-500/20 hover:text-red-600 transition-colors"
                        title={`Remove serial ${sn}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* STEP 2: DESTINATION BIN CARD */}
          <div
            className={cn(
              "space-y-2 rounded-lg border p-3 transition-colors",
              isMaterialValidated
                ? "border-purple-500/30 bg-purple-500/5 dark:bg-purple-950/10"
                : "border-amber-500/30 bg-amber-500/5 dark:bg-amber-950/10 opacity-70",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded bg-purple-500/10 px-2 py-0.5 text-xs font-bold text-purple-700 dark:text-purple-300">
                Step 2 • Bin Scan
              </span>
              {isMaterialValidated ? (
                isBinValidated ? (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    ✓ Bin Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                    Pending Bin Scan
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  {isSerialManaged ? "🔒 Scan Serial First" : "🔒 Scan Material First"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Input
                value={binScanInput}
                onChange={(event) =>
                  setBinScanInput(event.target.value.toUpperCase())
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    validateDestinationBin();
                  }
                }}
                disabled={!isMaterialValidated}
                placeholder="Scan or enter destination bin code (e.g. BIN-111222)"
              />
              <ScanPillButton
                onClick={() => setCameraScanTarget("DEST_BIN")}
                disabled={!isMaterialValidated || working === "confirm-return"}
              />
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:border-blue-500/40 dark:text-blue-400 dark:hover:bg-blue-950/40 font-semibold"
                onClick={() => validateDestinationBin()}
                disabled={!isMaterialValidated || working === "confirm-return"}
              >
                Validate Bin
              </Button>
            </div>

            <p className="text-xs text-muted-foreground pt-1">
              Selected destination bin:{" "}
              <span className="font-mono font-semibold text-foreground">
                {validatedBinCode || "—"}
              </span>
            </p>
          </div>
        </div>

        {/* QUANTITY TO RETURN */}
        <label className="block space-y-1.5 text-sm">
          <span className="text-xs font-medium text-muted-foreground">
            Quantity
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
                setFeedback({
                  type: "error",
                  text: `Return quantity capped at maximum issued quantity (${maxReturnableQty}).`,
                });
              } else {
                setReturnQty(val);
              }
            }}
            placeholder="Enter return quantity"
          />
        </label>

        {/* CONFIRM RETURN BUTTON */}
        <div className="flex justify-end pt-1">
          <Button
            type="button"
            size="sm"
            className="w-auto bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-xs"
            disabled={
              working === "confirm-return" ||
              !canExecute ||
              !isBinValidated ||
              !isMaterialValidated ||
              !returnQty ||
              Number(returnQty) <= 0
            }
            onClick={() => void handleConfirm()}
          >
            <PackagePlus className="mr-1.5 size-4" aria-hidden />
            {working === "confirm-return"
              ? "Confirming return..."
              : "Confirm Return Putaway"}
          </Button>
        </div>

        {/* FEEDBACK ALERT */}
        {feedback ? (
          <div
            className={cn(
              "flex items-center gap-2 rounded-lg border p-3 text-sm font-medium",
              feedback.type === "error"
                ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
            )}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            ) : null}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        {!canExecute ? (
          <p className="text-xs text-muted-foreground">
            You need `warehouse_ops.tasks.confirm` permission to process returns.
          </p>
        ) : null}
      </div>

      {cameraScanTarget ? (
        <CameraQrModal
          title={
            cameraScanTarget === "DEST_BIN"
              ? "Scan Destination Bin QR Code"
              : isSerialManaged
                ? "Scan Serial QR Code"
                : "Scan Material QR Code"
          }
          onResult={(scannedText) => {
            const target = cameraScanTarget;
            setCameraScanTarget(null);
            if (target === "DEST_BIN") {
              validateDestinationBin(scannedText);
            } else {
              validateMaterialOrSerialScan(scannedText);
            }
          }}
          onClose={() => setCameraScanTarget(null)}
        />
      ) : null}
    </AdminPanel>
  );
}
