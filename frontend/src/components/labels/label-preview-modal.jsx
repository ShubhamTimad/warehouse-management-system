import { LabelQrPreview } from "@/components/labels/label-qr-preview";
import { Calendar, Clock } from "lucide-react";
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
                : "Label preview"}
            </h3>
            <p className="muted-copy">
              {labelPreviewAction === "reprint"
                ? "Review the label and send it to the printer after saving the reprint."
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
                  : "Print label"}
            </button>
          </div>
        </div>

        <div className="label-preview-print-area">
          <article className="w-[640px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8">

            {/* TOP SECTION */}
            <div className="grid grid-cols-[160px_1fr] border-b-2 border-black">

              {/* QR */}
              <div className="border-r-2 border-black flex items-center justify-center p-4">
                <LabelQrPreview
                  value={printTarget.qrPayload}
                  size={120}
                />
              </div>

              {/* Material */}
              <div>
                <div className="border-b-2 border-black p-4">
                  <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                    MATERIAL CODE
                  </div>

                  <div className="text-2xl font-normal text-black truncate">
                    {printTarget.materialCode}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                    MATERIAL DESCRIPTION
                  </div>

                  <div className="text-lg font-normal text-black leading-snug">
                    {printTarget.materialName}
                  </div>
                </div>
              </div>

            </div>

            {/* QUANTITY | SUPPLIER */}
            <div className="grid grid-cols-[160px_1fr] border-b-2 border-black">

              <div className="border-r-2 border-black p-4">
                <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                  QUANTITY
                </div>

                <div className="text-lg font-normal text-black">
                  {formatLabelQuantity(printTarget.quantity, printTarget.uom)}
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                  SUPPLIER
                </div>

                <div className="text-lg font-normal text-black truncate">
                  {printTarget.supplierName || "-"}
                </div>
              </div>

            </div>

            {/* GR DATE | GR NO */}
            <div className="grid grid-cols-[160px_1fr] border-b-2 border-black">

              <div className="border-r-2 border-black p-4">
                <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                  GR DATE
                </div>

                <div className="text-lg font-normal text-black">
                  {printTarget.grDate || "-"}
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                  GR NO
                </div>

                <div className="text-lg font-normal text-black truncate">
                  {printTarget.documentNo || "-"}
                </div>
              </div>

            </div>

            {/* BATCH | DATE | TIME */}
            <div className="grid grid-cols-[160px_1fr_1fr]">

              {/* Batch */}
              <div className="border-r-2 border-black p-4">
                <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                  BATCH
                </div>

                <div className="text-lg font-normal text-black">
                  {printTarget.batchCode || "-"}
                </div>
              </div>

              {/* Date */}
              <div className="border-r-2 border-black p-4">

                <div className="flex items-center gap-2 mb-1">
                  <Calendar className="w-4 h-4 text-black" strokeWidth={2.5} />

                  <span className="text-[11px] uppercase font-bold text-black tracking-wider">
                    DATE
                  </span>
                </div>

                <div className="text-lg font-normal text-black">
                  {printTarget.labelDate || "-"}
                </div>

              </div>

              {/* Time */}
              <div className="p-4">

                <div className="flex items-center gap-2 mb-1">
                  <Clock className="w-4 h-4 text-black" strokeWidth={2.5} />

                  <span className="text-[11px] uppercase font-bold text-black tracking-wider">
                    TIME
                  </span>
                </div>

                <div className="text-lg font-normal text-black">
                  {printTarget.labelTime || "-"}
                </div>

              </div>

            </div>

          </article>
        </div>
      </div>
    </div>
  );
}
