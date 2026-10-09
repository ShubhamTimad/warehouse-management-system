import { useState } from "react";
import { LabelQrPreview } from "@/components/labels/label-qr-preview";
import { LabelBarcodePreview } from "@/components/labels/label-barcode-preview";
import { Calendar, Clock, ChevronLeft, ChevronRight, Radio } from "lucide-react";
import { formatLabelQuantity } from "@/pages/workspace/workspace-helpers";

export function LabelPreviewModal({
  printTarget,
  labelPreviewAction,
  labelSize: propLabelSize,
  codeType: propCodeType,
  working,
  canPrintLabels,
  canReprintLabels,
  onClose,
  onSelectLabelSize,
  onSelectCodeType,
  onPrintAction,
  onReprintAction,
}) {
  const [activeUnitIndex, setActiveUnitIndex] = useState(0);
  const [viewMode, setViewMode] = useState("all"); // "all" | "single"
  const [localLabelSize, setLocalLabelSize] = useState(() => {
    return localStorage.getItem("wms_label_size") || "large";
  });
  const [localCodeType, setLocalCodeType] = useState(() => {
    return localStorage.getItem("wms_label_code_type") || "qr";
  });

  const labelSize = propLabelSize ?? localLabelSize;
  const codeType = propCodeType ?? localCodeType;

  function handleSizeChange(size) {
    setLocalLabelSize(size);
    localStorage.setItem("wms_label_size", size);
    onSelectLabelSize?.(size);
  }

  function handleCodeTypeChange(type) {
    setLocalCodeType(type);
    localStorage.setItem("wms_label_code_type", type);
    onSelectCodeType?.(type);
  }

  const packageLabels = printTarget?.packageLabels;
  const serialLabels = printTarget?.serialLabels;
  const isPackagingMulti = Boolean(packageLabels && packageLabels.length > 0);
  const isSerialMulti = Boolean(!isPackagingMulti && serialLabels && serialLabels.length > 0);
  const multiLabels = packageLabels || serialLabels;
  const hasMultipleItems = Boolean(multiLabels && multiLabels.length > 1);
  const currentTarget =
    hasMultipleItems
      ? multiLabels[activeUnitIndex] ?? printTarget
      : printTarget;

  const totalItemsCount = multiLabels?.length ?? 1;
  const packTypeLabel = currentTarget?.packType || "Package";
  const previewTargets =
    hasMultipleItems
      ? viewMode === "single"
        ? [currentTarget]
        : multiLabels
      : currentTarget
        ? [currentTarget]
        : [];

  function renderLabelSheet(target, index) {
    const key = `${target.serialNumber ?? target.qrPayload ?? index}-${codeType}`;

    // ==========================================
    // RFID CODE (EPC SMART LABEL / BARCODE HYBRID)
    // ==========================================
    if (codeType === "rfid") {
      const epcTag = target.serialNumber
        ? `EPC-96: 3034-00E2-${target.materialCode}-${target.serialNumber}`
        : target.batchCode
          ? `EPC-96: 3034-00E2-${target.materialCode}-${target.batchCode}`
          : `EPC-96: 3034-00E2-${target.materialCode}-${target.documentNo || "GEN2"}`;

      if (labelSize === "micro") {
        return (
          <article
            key={key}
            className="label-preview-sheet-print w-[300px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 p-3.5 flex flex-col items-center justify-center text-center shadow-sm"
          >
            <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-800 border border-slate-300 mb-2">
              <Radio className="w-3 h-3 text-blue-600" />
              <span>RFID EPC GEN2</span>
            </div>
            <div className="p-2 border border-black/20 rounded-xl bg-white flex items-center justify-center w-full">
              <LabelBarcodePreview
                value={target.qrPayload}
                target={target}
                width={1.4}
                height={55}
                fontSize={11}
              />
            </div>
            <div className="mt-1 text-[9px] font-mono text-slate-700 font-bold truncate max-w-full">
              {epcTag}
            </div>
          </article>
        );
      }

      if (labelSize === "small") {
        return (
          <article
            key={key}
            className="label-preview-sheet-print w-[400px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
          >
            {/* Top RFID Header */}
            <div className="flex items-center justify-between border-b-2 border-black bg-slate-900 px-3.5 py-1.5 text-white">
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider uppercase">
                <Radio className="w-3.5 h-3.5 text-cyan-400" />
                <span>RFID SMART LABEL</span>
              </div>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-mono font-bold text-cyan-300">
                UHF 860-960 MHz
              </span>
            </div>

            {/* Barcode encoding RFID EPC */}
            <div className="border-b-2 border-black p-3 flex flex-col items-center justify-center bg-white">
              <LabelBarcodePreview
                value={target.qrPayload}
                target={target}
                width={1.3}
                height={52}
                fontSize={11}
              />
            </div>

            {/* Bottom Info Grid */}
            <div className="grid grid-cols-2 bg-slate-50/50">
              <div className="border-r-2 border-black p-3">
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  MATERIAL CODE
                </div>
                <div className="text-base font-semibold text-black truncate">
                  {target.materialCode}
                </div>
              </div>

              <div className="p-3">
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  {target.serialNumber ? "SERIAL NO." : "BATCH"}
                </div>
                <div className="text-sm font-semibold font-mono text-black truncate">
                  {target.serialNumber || target.batchCode || "-"}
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
            className="label-preview-sheet-print w-[500px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
          >
            {/* Top RFID Header */}
            <div className="flex items-center justify-between border-b-2 border-black bg-slate-900 px-4 py-2 text-white">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider uppercase">
                <Radio className="w-4 h-4 text-cyan-400" />
                <span>RFID TAG · EPC GEN2</span>
              </div>
              <div className="text-[10px] font-mono font-bold text-cyan-300">
                {epcTag}
              </div>
            </div>

            {/* Barcode Band */}
            <div className="border-b-2 border-black p-3.5 flex flex-col items-center justify-center bg-white">
              <LabelBarcodePreview
                value={target.qrPayload}
                target={target}
                width={1.4}
                height={60}
                fontSize={12}
              />
            </div>

            <div className="grid grid-cols-2 border-b-2 border-black">
              <div className="border-r-2 border-black p-3.5">
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  MATERIAL CODE
                </div>
                <div className="text-lg font-normal text-black truncate">
                  {target.materialCode}
                </div>
              </div>

              <div className="p-3.5">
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
                  {target.serialNumber ? "SERIAL NO." : "BATCH"}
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

      // Large RFID Smart Label
      return (
        <article
          key={key}
          className="label-preview-sheet-print w-[640px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
        >
          {/* Top RFID Smart Tag Header Banner */}
          <div className="flex items-center justify-between border-b-2 border-black bg-slate-900 px-5 py-2.5 text-white">
            <div className="flex items-center gap-2 text-sm font-extrabold tracking-wider uppercase">
              <Radio className="w-4 h-4 text-cyan-400" />
              <span>RFID SMART LABEL · EPC GEN2</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-mono font-bold text-cyan-300">
                UHF 860-960 MHz
              </span>
              <span className="text-[11px] font-mono font-bold text-slate-300">
                {epcTag}
              </span>
            </div>
          </div>

          {/* Full-Width Barcode Band */}
          <div className="border-b-2 border-black p-4 flex flex-col items-center justify-center bg-white">
            <LabelBarcodePreview
              value={target.qrPayload}
              target={target}
              width={1.6}
              height={70}
              fontSize={12}
            />
          </div>

          <div className="grid grid-cols-2 border-b-2 border-black">
            <div className="border-r-2 border-black p-4">
              <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                MATERIAL CODE
              </div>
              <div className="text-xl font-normal text-black truncate">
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

          <div className="grid grid-cols-2 border-b-2 border-black">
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

          <div className="grid grid-cols-3">
            <div className="border-r-2 border-black p-4">
              <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                {target.serialNumber ? "SERIAL NO." : "BATCH"}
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

    // ==========================================
    // 1D BARCODE DEDICATED FULL-WIDTH FORMAT
    // ==========================================
    if (codeType === "barcode") {
      if (labelSize === "micro") {
        return (
          <article
            key={key}
            className="label-preview-sheet-print w-[300px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 p-4 flex flex-col items-center justify-center text-center shadow-sm"
          >
            <div className="p-2 border border-black/20 rounded-xl bg-white flex items-center justify-center w-full">
              <LabelBarcodePreview
                value={target.qrPayload}
                target={target}
                width={1.4}
                height={60}
                fontSize={12}
              />
            </div>
          </article>
        );
      }

      if (labelSize === "small") {
        return (
          <article
            key={key}
            className="label-preview-sheet-print w-[400px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
          >
            {/* Top Full-Width Barcode Header */}
            <div className="border-b-2 border-black p-3.5 flex flex-col items-center justify-center bg-white">
              <LabelBarcodePreview
                value={target.qrPayload}
                target={target}
                width={1.3}
                height={55}
                fontSize={11}
              />
            </div>

            {/* Bottom Info Grid */}
            <div className="grid grid-cols-2 bg-slate-50/50">
              <div className="border-r-2 border-black p-3">
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  MATERIAL CODE
                </div>
                <div className="text-base font-semibold text-black truncate">
                  {target.materialCode}
                </div>
              </div>

              <div className="p-3">
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  {target.serialNumber ? "SERIAL NO." : "BATCH"}
                </div>
                <div className="text-sm font-semibold font-mono text-black truncate">
                  {target.serialNumber || target.batchCode || "-"}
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
            className="label-preview-sheet-print w-[500px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
          >
            {/* Top Full-Width Barcode Header */}
            <div className="border-b-2 border-black p-4 flex flex-col items-center justify-center bg-white">
              <LabelBarcodePreview
                value={target.qrPayload}
                target={target}
                width={1.4}
                height={65}
                fontSize={12}
              />
            </div>

            <div className="grid grid-cols-2 border-b-2 border-black">
              <div className="border-r-2 border-black p-3.5">
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  MATERIAL CODE
                </div>
                <div className="text-lg font-normal text-black truncate">
                  {target.materialCode}
                </div>
              </div>

              <div className="p-3.5">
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
                  {target.serialNumber ? "SERIAL NO." : "BATCH"}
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

      // Large Barcode Label (Full Details with Full Width Barcode)
      return (
        <article
          key={key}
          className="label-preview-sheet-print w-[640px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 shadow-sm"
        >
          {/* Top Full-Width Barcode Band */}
          <div className="border-b-2 border-black p-4 flex flex-col items-center justify-center bg-white">
            <LabelBarcodePreview
              value={target.qrPayload}
              target={target}
              width={1.6}
              height={75}
              fontSize={12}
            />
          </div>

          <div className="grid grid-cols-2 border-b-2 border-black">
            <div className="border-r-2 border-black p-4">
              <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                MATERIAL CODE
              </div>
              <div className="text-xl font-normal text-black truncate">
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

          <div className="grid grid-cols-2 border-b-2 border-black">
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

          <div className="grid grid-cols-3">
            <div className="border-r-2 border-black p-4">
              <div className="text-[11px] uppercase font-bold text-black tracking-wider mb-1">
                {target.serialNumber ? "SERIAL NO." : "BATCH"}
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

    // ==========================================
    // 2D QR CODE SIDE-BY-SIDE FORMAT
    // ==========================================
    if (labelSize === "micro") {
      return (
        <article
          key={key}
          className="label-preview-sheet-print w-[240px] max-w-full mx-auto bg-white text-black border-2 border-black rounded-2xl overflow-hidden font-sans mb-8 p-4 flex flex-col items-center justify-center text-center shadow-sm"
        >
          <div className="p-2 border border-black/20 rounded-xl bg-white flex flex-col items-center justify-center w-full">
            <LabelQrPreview value={target.qrPayload} size={140} />
            {target.materialCode ? (
              <div className="mt-1.5 text-xs font-bold text-black tracking-wide truncate max-w-full font-mono">
                {target.materialCode}
              </div>
            ) : null}
            {target.serialNumber ? (
              <div className="text-[10px] font-semibold text-black/80 font-mono truncate max-w-full">
                SN: {target.serialNumber}
              </div>
            ) : null}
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
                <div className="text-xl  text-black truncate leading-tight">
                  {target.materialCode}
                </div>
              </div>

              <div className="border-t-2 border-black pt-2 mt-2">
                <div className="text-[10px] uppercase font-bold text-black tracking-wider mb-0.5">
                  {target.serialNumber ? "SERIAL NO." : "BATCH"}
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
              <div className="text-xl  text-black truncate mb-1.5">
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
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <span className="text-[10px] uppercase font-bold text-black tracking-wider">
                  {target.serialNumber ? "SERIAL NO." : "BATCH"}
                </span>
                {target.packageRef ? (
                  <span className="rounded bg-black/10 px-1.5 py-0.2 text-[10px] font-bold text-black font-mono">
                    {target.packageRef}
                  </span>
                ) : null}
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

    // Default: "large" (Full Details with Square QR Code)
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

              <div className="text-xl font-normal text-black truncate">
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

        <div className="grid grid-cols-[160px_1fr_1fr]">
          <div className="border-r-2 border-black p-4">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[11px] uppercase font-bold text-black tracking-wider">
                {target.serialNumber ? "SERIAL NO." : "BATCH"}
              </span>
              {target.packageRef ? (
                <span className="rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-bold text-black font-mono">
                  {target.packageRef}
                </span>
              ) : null}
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
                ? "Label Reprint Preview"
                : isPackagingMulti
                  ? `Packaging Labels Preview (${totalItemsCount} ${packTypeLabel} Labels)`
                  : isSerialMulti
                    ? `Serial Labels Preview (${totalItemsCount} Unit Labels)`
                    : "Label Preview"}
            </h3>
            <p className="muted-copy">
              {labelPreviewAction === "reprint"
                ? "Review the label and send it to the printer after saving the reprint."
                : isPackagingMulti
                  ? `Generating ${totalItemsCount} ${packTypeLabel} labels (${currentTarget.quantity} ${currentTarget.uom || "PCS"} per ${packTypeLabel}). Previewing ${activeUnitIndex + 1} of ${totalItemsCount}.`
                  : isSerialMulti
                    ? `Generating ${totalItemsCount} unit QR labels (1 label per item). Preview unit ${activeUnitIndex + 1} of ${totalItemsCount}.`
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
                  : isPackagingMulti
                    ? `Print All ${totalItemsCount} ${packTypeLabel} Labels`
                    : isSerialMulti
                      ? `Print All ${totalItemsCount} Labels`
                      : "Print label"}
            </button>
          </div>
        </div>

        {/* Label Format / Size & Code Type Selector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 bg-muted/30 px-6 py-2.5 text-xs font-medium label-size-toolbar">
          <div className="flex flex-wrap items-center gap-4">
            {/* Size Selector */}
            <div className="flex items-center gap-2">
              <span className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">
                Size:
              </span>
              <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-0.5 shadow-xs">
                {[
                  { key: "micro", label: "Micro" },
                  { key: "small", label: "Small" },
                  { key: "medium", label: "Medium" },
                  { key: "large", label: "Large" },
                ].map((sizeOpt) => (
                  <button
                    key={sizeOpt.key}
                    type="button"
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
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

            {/* Code Type Selector */}
            <div className="flex items-center gap-2">
              <span className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">
                Code Format:
              </span>
              <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-0.5 shadow-xs">
                {[
                  { key: "qr", label: "QR Code" },
                  { key: "barcode", label: "Barcode" },
                  { key: "rfid", label: "RFID Code" },
                ].map((typeOpt) => (
                  <button
                    key={typeOpt.key}
                    type="button"
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                      codeType === typeOpt.key
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }`}
                    onClick={() => handleCodeTypeChange(typeOpt.key)}
                  >
                    {typeOpt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {hasMultipleItems ? (
          <div className="flex items-center justify-between border-b border-border/50 bg-muted/20 px-6 py-2 text-xs font-medium text-foreground">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
                <button
                  type="button"
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${viewMode === "all"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                    }`}
                  onClick={() => setViewMode("all")}
                >
                  Show All {totalItemsCount} {isPackagingMulti ? `${packTypeLabel} Labels` : "Labels"}
                </button>
                <button
                  type="button"
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${viewMode === "single"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                    }`}
                  onClick={() => setViewMode("single")}
                >
                  Single {isPackagingMulti ? packTypeLabel : "Unit"} View
                </button>
              </div>

              {viewMode === "single" ? (
                <span className="inline-flex items-center rounded-full bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {isPackagingMulti ? `${packTypeLabel} ${activeUnitIndex + 1} of ${totalItemsCount}` : `Serial Unit ${activeUnitIndex + 1} of ${totalItemsCount}`}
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
                  <ChevronLeft className="size-3.5" /> Prev {isPackagingMulti ? packTypeLabel : "Unit"}
                </button>
                <button
                  type="button"
                  className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-xs font-medium hover:bg-muted disabled:opacity-40"
                  onClick={() => setActiveUnitIndex((prev) => Math.min(totalItemsCount - 1, prev + 1))}
                  disabled={activeUnitIndex === totalItemsCount - 1}
                >
                  Next {isPackagingMulti ? packTypeLabel : "Unit"} <ChevronRight className="size-3.5" />
                </button>
              </div>
            ) : (
              <span className="font-mono text-xs text-muted-foreground">
                Displaying all {totalItemsCount} {isPackagingMulti ? `${packTypeLabel.toLowerCase()} packaging QR labels` : "serial unit QR labels"}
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
