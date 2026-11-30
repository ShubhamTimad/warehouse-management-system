import { useEffect, useState, useMemo, useRef } from "react";
import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { QRCodeSVG } from "qrcode.react";
import {
  Download,
  Eye,
  FileText,
  Printer,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
  File,
  FileSpreadsheet,
  FileImage,
  Layers,
  AlertCircle,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatUomDisplay, formatDate } from "@/pages/workspace/workspace-shared";

if (typeof window !== "undefined") {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(workerUrl, window.location.origin).toString();
  } catch (e) {
    console.warn("Could not set PDF worker URL", e);
  }
}

function detectFileType(name = "", url = "", type = "") {
  const lowerName = (name || "").toLowerCase();
  const lowerType = (type || "").toLowerCase();
  const lowerUrl = (url || "").toLowerCase();

  if (
    lowerType.includes("pdf") ||
    lowerName.endsWith(".pdf") ||
    lowerUrl.startsWith("data:application/pdf")
  ) {
    return "pdf";
  }

  if (
    lowerType.startsWith("image/") ||
    lowerName.match(/\.(png|jpe?g|webp|gif|svg|bmp)$/) ||
    lowerUrl.startsWith("data:image/")
  ) {
    return "image";
  }

  if (
    lowerType.includes("text") ||
    lowerType.includes("json") ||
    lowerType.includes("csv") ||
    lowerName.match(/\.(txt|csv|json|md|log|xml)$/)
  ) {
    return "text";
  }

  if (lowerName.match(/\.(xlsx?|ods|csv)$/)) {
    return "spreadsheet";
  }

  return "generic";
}

function getFileIcon(fileType) {
  switch (fileType) {
    case "pdf":
      return <FileText className="size-4 text-red-500" />;
    case "image":
      return <FileImage className="size-4 text-emerald-500" />;
    case "spreadsheet":
      return <FileSpreadsheet className="size-4 text-green-600" />;
    case "text":
      return <FileText className="size-4 text-blue-500" />;
    default:
      return <File className="size-4 text-slate-500" />;
  }
}

export function MaterialDocViewerModal({
  open,
  onClose,
  material,
  attachments = [],
  quants = [],
  initialAttachment = null,
}) {
  const [selectedDocId, setSelectedDocId] = useState("profile-doc");
  const [zoomScale, setZoomScale] = useState(1);
  const [pdfPages, setPdfPages] = useState([]);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [textContent, setTextContent] = useState("");
  const [textLoading, setTextLoading] = useState(false);
  const printAreaRef = useRef(null);

  // Build documents list
  const docList = useMemo(() => {
    const list = [
      {
        id: "profile-doc",
        name: `${material?.material_code || "Material"}_Profile_Doc.pdf`,
        label: "Profile Spec Sheet",
        fileType: "profile-spec",
        isProfileDoc: true,
      },
    ];

    (attachments || []).forEach((att, idx) => {
      const type = detectFileType(att.name, att.url, att.type);
      list.push({
        id: `att-${idx}-${att.name}`,
        name: att.name || `Document_${idx + 1}`,
        label: att.name || `Attachment ${idx + 1}`,
        url: att.url,
        fileType: type,
        size: att.size,
        isProfileDoc: false,
      });
    });

    return list;
  }, [material, attachments]);

  // Synchronize initial document when opened
  useEffect(() => {
    if (!open) return;
    setZoomScale(1);

    if (initialAttachment) {
      const match = docList.find(
        (d) =>
          d.url === initialAttachment.url ||
          d.name === initialAttachment.name ||
          d.id.includes(initialAttachment.name),
      );
      if (match) {
        setSelectedDocId(match.id);
        return;
      }
    }

    // If attachments exist, default to the first attachment, otherwise the profile doc
    if (attachments && attachments.length > 0) {
      setSelectedDocId(docList[1]?.id || "profile-doc");
    } else {
      setSelectedDocId("profile-doc");
    }
  }, [open, initialAttachment, attachments, docList]);

  const activeDoc = useMemo(() => {
    return docList.find((d) => d.id === selectedDocId) || docList[0];
  }, [docList, selectedDocId]);

  // Handle PDF rendering
  useEffect(() => {
    if (!open || !activeDoc || activeDoc.fileType !== "pdf") {
      setPdfPages([]);
      setPdfError("");
      setPdfLoading(false);
      return;
    }

    let isCancelled = false;
    setPdfLoading(true);
    setPdfError("");
    setPdfPages([]);

    async function loadPdf() {
      try {
        let pdfSource;
        const docUrl = activeDoc.url;

        if (docUrl.startsWith("data:")) {
          const base64Index = docUrl.indexOf(";base64,");
          if (base64Index !== -1) {
            const base64 = docUrl.substring(base64Index + 8);
            const binaryString = window.atob(base64);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            pdfSource = { data: bytes };
          } else {
            const res = await fetch(docUrl);
            const buf = await res.arrayBuffer();
            pdfSource = { data: new Uint8Array(buf) };
          }
        } else {
          pdfSource = { url: docUrl };
        }

        const pdf = await pdfjsLib.getDocument(pdfSource).promise;
        const rendered = [];

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (isCancelled) return;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const context = canvas.getContext("2d");
          await page.render({ canvasContext: context, viewport }).promise;
          rendered.push(canvas.toDataURL("image/png"));
        }

        if (!isCancelled) {
          setPdfPages(rendered);
          setPdfLoading(false);
        }
      } catch (err) {
        console.error("PDF render error:", err);
        if (!isCancelled) {
          setPdfError(
            err?.message
              ? `Could not render PDF preview: ${err.message}`
              : "Could not render PDF preview.",
          );
          setPdfLoading(false);
        }
      }
    }

    loadPdf();

    return () => {
      isCancelled = true;
    };
  }, [open, activeDoc]);

  // Handle Text/CSV rendering
  useEffect(() => {
    if (!open || !activeDoc || activeDoc.fileType !== "text") {
      setTextContent("");
      setTextLoading(false);
      return;
    }

    let isCancelled = false;
    setTextLoading(true);

    async function loadText() {
      try {
        let text = "";
        const docUrl = activeDoc.url;
        if (docUrl.startsWith("data:")) {
          const base64Index = docUrl.indexOf(";base64,");
          if (base64Index !== -1) {
            const base64 = docUrl.substring(base64Index + 8);
            text = decodeURIComponent(escape(window.atob(base64)));
          } else {
            const res = await fetch(docUrl);
            text = await res.text();
          }
        } else {
          const res = await fetch(docUrl);
          text = await res.text();
        }

        if (!isCancelled) {
          setTextContent(text);
          setTextLoading(false);
        }
      } catch (err) {
        if (!isCancelled) {
          setTextContent(`Unable to load text preview: ${err.message}`);
          setTextLoading(false);
        }
      }
    }

    loadText();

    return () => {
      isCancelled = true;
    };
  }, [open, activeDoc]);

  const handleZoomIn = () => setZoomScale((prev) => Math.min(2.5, +(prev + 0.25).toFixed(2)));
  const handleZoomOut = () => setZoomScale((prev) => Math.max(0.5, +(prev - 0.25).toFixed(2)));
  const handleResetZoom = () => setZoomScale(1);

  const handleDownload = () => {
    if (!activeDoc) return;

    if (activeDoc.isProfileDoc) {
      window.print();
      return;
    }

    const a = document.createElement("a");
    a.href = activeDoc.url;
    a.download = activeDoc.name || `${material?.material_code || "doc"}-attachment`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!open || !material) return null;

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose?.()}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="backdrop-blur-none"
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[92vh] w-[96vw] max-w-5xl flex flex-col p-0 overflow-hidden rounded-2xl bg-card border border-border/80 shadow-2xl"
      >
        {/* TOP TOOLBAR & HEADER */}
        <DialogHeader className="shrink-0 flex flex-col gap-2 border-b border-border/80 bg-background/95 px-5 py-3.5">
          <div className="flex items-center justify-between gap-4">
            {/* Title & Metadata */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
                <FileText className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-base font-bold text-foreground truncate">
                    {activeDoc?.label || "Document Viewer"}
                  </DialogTitle>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {activeDoc?.fileType === "profile-spec" ? "Official Doc" : activeDoc?.fileType}
                  </span>
                </div>
                <DialogDescription className="text-xs text-muted-foreground truncate">
                  {material.material_code} &bull; {material.material_name}
                </DialogDescription>
              </div>
            </div>

            {/* Actions: Zoom, Print, Download, Close */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Zoom Controls (only for PDF, image, or profile spec) */}
              {activeDoc?.fileType !== "generic" ? (
                <div className="hidden sm:flex items-center rounded-lg border border-border/70 bg-muted/40 p-0.5 mr-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 rounded-md text-foreground hover:bg-muted cursor-pointer"
                    onClick={handleZoomOut}
                    title="Zoom Out"
                  >
                    <ZoomOut className="size-3.5" />
                  </Button>
                  <span className="w-12 text-center text-xs font-semibold tabular-nums text-foreground">
                    {Math.round(zoomScale * 100)}%
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 rounded-md text-foreground hover:bg-muted cursor-pointer"
                    onClick={handleZoomIn}
                    title="Zoom In"
                  >
                    <ZoomIn className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 rounded-md text-foreground hover:bg-muted cursor-pointer"
                    onClick={handleResetZoom}
                    title="Reset Zoom"
                  >
                    <RotateCcw className="size-3.5" />
                  </Button>
                </div>
              ) : null}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="h-8 gap-1.5 text-xs font-semibold cursor-pointer border-border/80"
                title="Print document"
              >
                <Printer className="size-3.5" />
                <span className="hidden sm:inline">Print</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleDownload}
                className="h-8 gap-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs"
                title="Download document"
              >
                <Download className="size-3.5" />
                <span className="hidden sm:inline">
                  {activeDoc?.isProfileDoc ? "Export" : "Download"}
                </span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="size-8 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                title="Close viewer (Esc)"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>

          {/* DOCUMENT SELECTOR TABS (If multiple docs or attachments available) */}
          {docList.length > 1 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 scrollbar-thin">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mr-1 shrink-0">
                Documents:
              </span>
              {docList.map((doc) => {
                const isActive = doc.id === selectedDocId;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      setSelectedDocId(doc.id);
                      setZoomScale(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? "bg-blue-600 text-white shadow-2xs"
                        : "bg-muted/50 hover:bg-muted text-foreground border border-border/60"
                    }`}
                  >
                    {getFileIcon(doc.fileType)}
                    <span className="truncate max-w-[180px]">{doc.label}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </DialogHeader>

        {/* MAIN VIEWER AREA */}
        <div className="relative flex-1 min-h-0 bg-slate-100 dark:bg-slate-950/80 p-4 sm:p-6 overflow-auto">
          {/* CASE 1: PDF DOCUMENT */}
          {activeDoc?.fileType === "pdf" ? (
            <div
              className="flex flex-col items-center justify-start min-h-full transition-transform duration-150 origin-top"
              style={{ transform: `scale(${zoomScale})` }}
            >
              {pdfLoading ? (
                <div className="flex flex-col items-center justify-center py-24 gap-3">
                  <div className="size-8 animate-spin rounded-full border-3 border-blue-600 border-t-transparent" />
                  <p className="text-sm font-medium text-muted-foreground">Rendering document pages…</p>
                </div>
              ) : null}

              {pdfError ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 max-w-md text-center">
                  <AlertCircle className="size-10 text-amber-500" />
                  <p className="text-sm font-semibold text-foreground">Preview Rendering Notice</p>
                  <p className="text-xs text-muted-foreground">{pdfError}</p>
                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleDownload}
                      className="gap-1.5"
                    >
                      <Download className="size-3.5" />
                      Download PDF Directly
                    </Button>
                  </div>
                </div>
              ) : null}

              {!pdfLoading && !pdfError && pdfPages.length > 0 ? (
                <div className="flex flex-col gap-4 w-full max-w-3xl pb-10">
                  {pdfPages.map((pageSrc, pageIdx) => (
                    <div
                      key={pageIdx}
                      className="relative rounded-lg shadow-md border border-slate-300 dark:border-slate-800 bg-white overflow-hidden"
                    >
                      <img
                        src={pageSrc}
                        alt={`Page ${pageIdx + 1}`}
                        className="w-full h-auto block"
                      />
                      <div className="absolute bottom-2 right-3 rounded bg-black/60 px-2 py-0.5 text-[11px] font-mono text-white backdrop-blur-xs">
                        Page {pageIdx + 1} of {pdfPages.length}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* CASE 2: IMAGE DOCUMENT */}
          {activeDoc?.fileType === "image" ? (
            <div
              className="flex items-center justify-center min-h-full transition-transform duration-150 origin-center"
              style={{ transform: `scale(${zoomScale})` }}
            >
              <div className="relative max-w-3xl rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden p-2">
                <img
                  src={activeDoc.url}
                  alt={activeDoc.name}
                  className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
                />
              </div>
            </div>
          ) : null}

          {/* CASE 3: TEXT / CSV DOCUMENT */}
          {activeDoc?.fileType === "text" ? (
            <div className="flex justify-center min-h-full">
              <div
                className="w-full max-w-3xl rounded-xl border border-border/80 bg-white dark:bg-slate-900 p-6 shadow-md transition-transform duration-150 origin-top"
                style={{ transform: `scale(${zoomScale})` }}
              >
                <div className="flex items-center justify-between border-b border-border/60 pb-3 mb-4">
                  <span className="text-xs font-mono font-semibold text-muted-foreground">
                    {activeDoc.name}
                  </span>
                  <span className="text-xs text-muted-foreground font-mono">
                    {textContent.length.toLocaleString()} characters
                  </span>
                </div>
                {textLoading ? (
                  <p className="text-center py-12 text-sm text-muted-foreground">Loading text content…</p>
                ) : (
                  <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap break-all text-foreground overflow-auto max-h-[60vh]">
                    {textContent}
                  </pre>
                )}
              </div>
            </div>
          ) : null}

          {/* CASE 4: GENERIC / OFFICE DOCUMENT FALLBACK */}
          {activeDoc?.fileType === "generic" || activeDoc?.fileType === "spreadsheet" ? (
            <div className="flex flex-col items-center justify-center min-h-full py-16 gap-4 text-center">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                {getFileIcon(activeDoc.fileType)}
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-foreground">{activeDoc.name}</h4>
                <p className="text-xs text-muted-foreground max-w-sm">
                  This document format is not rendered directly in the web viewer. You can download and open it in your desktop application.
                </p>
              </div>
              <Button
                type="button"
                onClick={handleDownload}
                className="h-10 gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg px-6 shadow-xs cursor-pointer"
              >
                <Download className="size-4" />
                Download Document
              </Button>
            </div>
          ) : null}

          {/* CASE 5: MATERIAL PROFILE SPECIFICATION DOCUMENT SHEET */}
          {activeDoc?.fileType === "profile-spec" ? (
            <div
              ref={printAreaRef}
              className="flex justify-center min-h-full pb-8 transition-transform duration-150 origin-top"
              style={{ transform: `scale(${zoomScale})` }}
            >
              <div className="w-full max-w-3xl rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-8 shadow-xl space-y-6">
                {/* Document Header */}
                <div className="flex items-start justify-between border-b-2 border-slate-800 dark:border-slate-200 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="flex size-7 items-center justify-center rounded-lg bg-blue-600 text-white font-bold text-xs">
                        WMS
                      </div>
                      <span className="text-xs font-bold tracking-wider uppercase text-blue-600 dark:text-blue-400">
                        Warehouse Management System
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold tracking-tight">
                      MATERIAL SPECIFICATION PROFILE
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Document Ref: DOC-MAT-{material.material_code} &bull; Generated: {formatDate(new Date())}
                    </p>
                  </div>

                  {/* QR Code */}
                  <div className="flex flex-col items-center rounded-lg border border-slate-200 dark:border-slate-800 p-2 bg-slate-50 dark:bg-slate-800">
                    <QRCodeSVG
                      value={material.material_code || "MATERIAL"}
                      size={64}
                      level="M"
                    />
                    <span className="mt-1 font-mono text-[9px] font-bold text-foreground">
                      {material.material_code}
                    </span>
                  </div>
                </div>

                {/* Section A: Material General Specifications */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 border-b border-border/60 pb-1">
                    <CheckCircle2 className="size-3.5" />
                    General Material Information
                  </div>

                  <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-xs">
                    <div className="grid grid-cols-[130px_1fr] border-b border-dashed border-slate-200 dark:border-slate-800 pb-1.5">
                      <span className="font-semibold text-muted-foreground">Material Code:</span>
                      <span className="font-bold text-foreground font-mono">{material.material_code}</span>
                    </div>

                    <div className="grid grid-cols-[130px_1fr] border-b border-dashed border-slate-200 dark:border-slate-800 pb-1.5">
                      <span className="font-semibold text-muted-foreground">Material Group:</span>
                      <span className="font-medium text-foreground">{material.material_group || "—"}</span>
                    </div>

                    <div className="grid grid-cols-[130px_1fr] border-b border-dashed border-slate-200 dark:border-slate-800 pb-1.5">
                      <span className="font-semibold text-muted-foreground">Material Name:</span>
                      <span className="font-bold text-foreground">{material.material_name}</span>
                    </div>

                    <div className="grid grid-cols-[130px_1fr] border-b border-dashed border-slate-200 dark:border-slate-800 pb-1.5">
                      <span className="font-semibold text-muted-foreground">Base Unit (UOM):</span>
                      <span className="font-semibold text-foreground">{formatUomDisplay(material.base_uom)}</span>
                    </div>

                    <div className="col-span-2 grid grid-cols-[130px_1fr] border-b border-dashed border-slate-200 dark:border-slate-800 pb-1.5">
                      <span className="font-semibold text-muted-foreground">Description:</span>
                      <span className="font-normal text-foreground leading-relaxed">
                        {material.material_description?.trim() || "Standard warehouse catalog inventory item."}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section B: Inventory Thresholds & Parameters */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 border-b border-border/60 pb-1">
                    <Layers className="size-3.5" />
                    Inventory & Stock Thresholds
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase">Min Stock</span>
                      <p className="mt-0.5 text-base font-bold text-foreground">
                        {Number(material.min_stock || 0).toLocaleString()} {formatUomDisplay(material.base_uom)}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase">Reorder Level</span>
                      <p className="mt-0.5 text-base font-bold text-blue-600 dark:text-blue-400">
                        {Number(material.reorder_value || material.reorder_level || 0).toLocaleString()}{" "}
                        {formatUomDisplay(material.base_uom)}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase">Total In-Stock</span>
                      <p className="mt-0.5 text-base font-bold text-emerald-600 dark:text-emerald-400">
                        {(quants || []).reduce((sum, q) => sum + Number(q.available_qty || 0), 0).toLocaleString()}{" "}
                        {formatUomDisplay(material.base_uom)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section C: Current Bin Locations */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-border/60 pb-1">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      <FileText className="size-3.5" />
                      Current Bin Inventory Allocation ({quants.length} locations)
                    </div>
                  </div>

                  {quants && quants.length > 0 ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-100 dark:bg-slate-800 font-semibold text-muted-foreground border-b border-slate-200 dark:border-slate-700">
                          <tr>
                            <th className="py-2 px-3">Warehouse</th>
                            <th className="py-2 px-3">Bin Code</th>
                            <th className="py-2 px-3">Batch</th>
                            <th className="py-2 px-3 text-right">Available Qty</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {quants.slice(0, 8).map((q, qIdx) => (
                            <tr key={q.id || qIdx}>
                              <td className="py-1.5 px-3 font-mono">{q.warehouse_code || "—"}</td>
                              <td className="py-1.5 px-3 font-mono font-bold">{q.bin_code || "—"}</td>
                              <td className="py-1.5 px-3 font-mono">{q.batch_code || "—"}</td>
                              <td className="py-1.5 px-3 text-right font-bold text-foreground">
                                {Number(q.available_qty || 0).toLocaleString()} {formatUomDisplay(q.uom || material.base_uom)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic py-2">
                      No active bin allocations recorded for this material.
                    </p>
                  )}
                </div>

                {/* Document Footer Verification */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>TIMAD WMS Standard Material Master Document</span>
                  <span>Page 1 of 1 &bull; System Verified</span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
