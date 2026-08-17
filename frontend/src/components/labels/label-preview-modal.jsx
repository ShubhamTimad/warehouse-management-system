import { useState } from "react";
import { LabelQrPreview } from "@/components/labels/label-qr-preview";
import { Calendar, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { formatLabelQuantity } from "@/pages/workspace/workspace-helpers";

export function LabelPreviewModal({
  printTarget,
  labelPreviewAction,
  labelSize: propLabelSize,
  working,
  canPrintLabels,
  canReprintLabels,
  onClose,
  onSelectLabelSize,
  onPrintAction,
  onReprintAction,
}) {
  const [activeUnitIndex, setActiveUnitIndex] = useState(0);
  const [viewMode, setViewMode] = useState("all"); // "all" | "single"
  const [localLabelSize, setLocalLabelSize] = useState(() => {
    return localStorage.getItem("wms_label_size") || "large";
  });

  const labelSize = propLabelSize ?? localLabelSize;

  function handleSizeChange(size) {
    setLocalLabelSize(size);
    localStorage.setItem("wms_label_size", size);
    onSelectLabelSize?.(size);
  }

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
    const key = `${target.serialNumber ?? target.qrPayload ?? index}`;

    if (labelSize === "micro") {
      return (
        <article
          key={key}
          className="label-preview-sheet-print w-[240px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 p-4 flex flex-col items-center justify-center text-center shadow-sm"
        >
          <div className="p-2 border border-black/20 rounded-xl bg-white flex items-center justify-center">
            <LabelQrPreview value={target.qrPayload} size={160} />
          </div>
        </article>
      );
    }

    if (labelSize === "small") {
      return (
        <article
          key={key}
          className="label-preview-sheet-print w-[380px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
        >
          <div className="grid grid-cols-[130px_1fr]">
            <div className="border-r-2 border-black flex items-center justify-center p-3">
              <LabelQrPreview value={target.qrPayload} size={105} />
            </div>

            <div className="flex flex-col justify-between p-3.5 bg-slate-50/50">
              <div>
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  MATERIAL CODE
                </div>
                <div className="text-lg font-bold text-black truncate leading-tight">
                  {target.materialCode}
                </div>
              </div>

              <div className="border-t-2 border-black pt-2 mt-2">
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  {target.serialNumber ? "SERIAL NO" : "BATCH"}
                </div>
                <div className="text-sm font-semibold font-mono text-black truncate">
                  {target.serialNumber || target.batchCode || "-"}
                </div>
              </div>
            </div>
          </div>
        </article>
      );
    }

    if (labelSize === "medium") {
      return (
        <article
          key={key}
          className="label-preview-sheet-print w-[480px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
        >
          <div className="grid grid-cols-[140px_1fr] border-b-2 border-black">
            <div className="border-r-2 border-black flex items-center justify-center p-3.5">
              <LabelQrPreview value={target.qrPayload} size={110} />
            </div>

            <div className="p-3.5">
              <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                MATERIAL CODE
              </div>
              <div className="text-xl font-bold text-black truncate mb-1.5">
                {target.materialCode}
              </div>

              <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                MATERIAL DESCRIPTION
              </div>
              <div className="text-xs font-normal text-black line-clamp-2 leading-snug">
                {target.materialName}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2">
            <div className="border-r-2 border-black p-3.5">
              <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                {target.serialNumber ? "SERIAL NO" : "BATCH"}
              </div>
              <div className="text-sm font-bold text-black font-mono truncate">
                {target.serialNumber || target.batchCode || "-"}
              </div>
            </div>

            <div className="p-3.5">
              <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                QUANTITY
              </div>
              <div className="text-sm font-bold text-black truncate">
                {formatLabelQuantity(target.quantity, target.uom)}
              </div>
            </div>
          </div>
        </article>
      );
    }

    // Default: "large" (Full Details)
    return (
      <article
        key={key}
        className="label-preview-sheet-print w-[640px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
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

        {/* Label Format / Size Selector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 bg-muted/30 px-6 py-2.5 text-xs font-medium label-size-toolbar">
          <div className="flex items-center gap-2">
            <label htmlFor="preview-modal-label-size-select" className="font-semibold text-muted-foreground uppercase tracking-wider text-[10px] shrink-0">
              Label Size:
            </label>
            <select
              id="preview-modal-label-size-select"
              className="flex h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-semibold shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
              value={labelSize}
              onChange={(e) => handleSizeChange(e.target.value)}
            >
              <option value="micro">Micro (QR Code Only)</option>
              <option value="small">Small (QR + Code + Serial)</option>
              <option value="medium">Medium (QR + Code + Desc + Serial + Qty)</option>
              <option value="large">Large (Full Label Details)</option>
            </select>
          </div>
          <div className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-border bg-background p-0.5 shadow-xs">
            {[
              { key: "micro", label: "Micro" },
              { key: "small", label: "Small" },
              { key: "medium", label: "Medium" },
              { key: "large", label: "Large" },
            ].map((sizeOpt) => (
              <button
                key={sizeOpt.key}
                type="button"
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                  labelSize === sizeOpt.key
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
                onClick={() => handleSizeChange(sizeOpt.key)}
              >
                {sizeOpt.label}
              </button>
            ))}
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
