import { useState } from "react";
import { LabelQrPreview } from "@/components/labels/label-qr-preview";
import { Calendar, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { formatLabelQuantity } from "@/pages/workspace/workspace-helpers";

export function LabelPreviewModal({
  printTarget,
  labelPreviewAction,
  working,
  canPrintLabels,
  canReprintLabels,
  onClose,
  onPrintAction,
  onReprintAction,
}) {
  const [activeUnitIndex, setActiveUnitIndex] = useState(0);
  const [viewMode, setViewMode] = useState("all"); // "all" | "single"

  const serialLabels = printTarget?.serialLabels;
  const hasMultipleSerials = Boolean(serialLabels && serialLabels.length > 1);
  const currentTarget =
    hasMultipleSerials
      ? serialLabels[activeUnitIndex] ?? printTarget
      : printTarget;

  const totalSerialsCount = serialLabels?.length ?? 1;
  const previewTargets =
    hasMultipleSerials
      ? viewMode === "single"
        ? [currentTarget]
        : serialLabels
      : currentTarget
        ? [currentTarget]
        : [];

  function renderLabelSheet(target, index) {
    return (
      <article
        key={`${target.serialNumber ?? target.qrPayload ?? index}`}
        className="label-preview-sheet-print w-[640px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8"
      >

        <div className="grid grid-cols-[160px_1fr] border-b-2 border-black">
          <div className="border-r-2 border-black flex items-center justify-center p-4">
            <LabelQrPreview value={target.qrPayload} size={120} />
          </div>

          <div>
            <div className="border-b-2 border-black p-4">
              <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                MATERIAL CODE
              </div>

              <div className="text-2xl font-normal text-black truncate">
                {target.materialCode}
              </div>
            </div>

            <div className="p-4">
              <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                MATERIAL DESCRIPTION
              </div>

              <div className="text-lg font-normal text-black leading-snug">
                {target.materialName}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[160px_1fr] border-b-2 border-black">
          <div className="border-r-2 border-black p-4">
            <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
              QUANTITY
            </div>

            <div className="text-lg font-normal text-black">
              {formatLabelQuantity(target.quantity, target.uom)}
            </div>
          </div>

          <div className="p-4">
            <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
              SUPPLIER
            </div>

            <div className="text-lg font-normal text-black truncate">
              {target.supplierName || "-"}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[160px_1fr] border-b-2 border-black">
          <div className="border-r-2 border-black p-4">
            <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
              GR DATE
            </div>

            <div className="text-lg font-normal text-black">
              {target.grDate || "-"}
            </div>
          </div>

          <div className="p-4">
            <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
              GR NO
            </div>

            <div className="text-lg font-normal text-black truncate">
              {target.documentNo || "-"}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[160px_1fr_1fr]">
          <div className="border-r-2 border-black p-4">
            <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
              {target.serialNumber ? "SERIAL NO" : "BATCH"}
            </div>

            <div className="text-lg font-normal text-black font-mono">
              {target.serialNumber || target.batchCode || "-"}
            </div>
          </div>

          <div className="border-r-2 border-black p-4">
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="w-4 h-4 text-black" strokeWidth={2.5} />

              <span className="text-[11px] uppercase font-bold text-black tracking-wider">
                DATE
              </span>
            </div>

            <div className="text-lg font-normal text-black">
              {target.labelDate || "-"}
            </div>
          </div>

          <div className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-4 h-4 text-black" strokeWidth={2.5} />

              <span className="text-[11px] uppercase font-bold text-black tracking-wider">
                TIME
              </span>
            </div>

            <div className="text-lg font-normal text-black">
              {target.labelTime || "-"}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="label-preview-title"
    >
      <div className="modal-card label-preview-modal">
        <div className="panel-head">
          <div>
            <h3 id="label-preview-title">
              {labelPreviewAction === "reprint"
                ? "Label reprint preview"
                : hasMultipleSerials
                  ? `Serial Labels Preview (${totalSerialsCount} Unit Labels)`
                  : "Label preview"}
            </h3>
            <p className="muted-copy">
              {labelPreviewAction === "reprint"
                ? "Review the label and send it to the printer after saving the reprint."
                : hasMultipleSerials
                  ? `Generating ${totalSerialsCount} unit QR labels (1 label per item). Preview unit ${activeUnitIndex + 1} of ${totalSerialsCount}.`
                  : "Receipt-style preview before final print."}
            </p>
          </div>
          <div className="action-row modal-actions">
            <button
              type="button"
              className="ghost-button"
              onClick={onClose}
            >
              Close
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={
                labelPreviewAction === "reprint"
                  ? onReprintAction
                  : onPrintAction
              }
              disabled={
                labelPreviewAction === "reprint"
                  ? working === "reprint-label" || !canReprintLabels
                  : working === "print-labels" || !canPrintLabels
              }
            >
              {labelPreviewAction === "reprint"
                ? working === "reprint-label"
                  ? "Reprinting..."
                  : "Reprint label"
                : working === "print-labels"
                  ? "Printing..."
                  : hasMultipleSerials
                    ? `Print All ${totalSerialsCount} Labels`
                    : "Print label"}
            </button>
          </div>
        </div>

        {hasMultipleSerials ? (
          <div className="flex items-center justify-between border-b border-border/50 bg-muted/20 px-6 py-2 text-xs font-medium text-foreground">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
                <button
                  type="button"
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                    viewMode === "all"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setViewMode("all")}
                >
                  Show All {totalSerialsCount} Labels
                </button>
                <button
                  type="button"
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                    viewMode === "single"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setViewMode("single")}
                >
                  Single Unit View
                </button>
              </div>

              {viewMode === "single" ? (
                <span className="inline-flex items-center rounded-full bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  Serial Unit {activeUnitIndex + 1} of {totalSerialsCount}
                </span>
              ) : null}
            </div>

            {viewMode === "single" ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-xs font-medium hover:bg-muted disabled:opacity-40"
                  onClick={() => setActiveUnitIndex((prev) => Math.max(0, prev - 1))}
                  disabled={activeUnitIndex === 0}
                >
                  <ChevronLeft className="size-3.5" /> Prev Unit
                </button>
                <button
                  type="button"
                  className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-xs font-medium hover:bg-muted disabled:opacity-40"
                  onClick={() => setActiveUnitIndex((prev) => Math.min(totalSerialsCount - 1, prev + 1))}
                  disabled={activeUnitIndex === totalSerialsCount - 1}
                >
                  Next Unit <ChevronRight className="size-3.5" />
                </button>
              </div>
            ) : (
              <span className="font-mono text-xs text-muted-foreground">
                Displaying all {totalSerialsCount} serial unit QR labels
              </span>
            )}
          </div>
        ) : null}

        <div className="label-preview-print-area">
          {previewTargets.map((target, index) => renderLabelSheet(target, index))}
        </div>
      </div>
    </div>
  );
}
