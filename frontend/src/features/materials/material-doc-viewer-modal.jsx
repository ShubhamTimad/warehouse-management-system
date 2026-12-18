import { useEffect, useState, useMemo } from "react";
import {
  Download,
  FileText,
  Printer,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
  File,
  FileSpreadsheet,
  FileImage,
  AlertCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

async function loadPdfJs() {
  const pdfjsLib = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  if (typeof window !== "undefined") {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(workerUrl, window.location.origin).toString();
    } catch (e) {
      console.warn("Could not set PDF worker URL", e);
    }
  }
  return pdfjsLib;
}

async function loadXlsx() {
  return import("xlsx");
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
    lowerName.match(/\.(xlsx?|xlsm|xlsb|ods|csv)$/) ||
    lowerType.includes("spreadsheet") ||
    lowerType.includes("excel") ||
    lowerUrl.includes("spreadsheetml")
  ) {
    return "spreadsheet";
  }

  if (
    lowerType.includes("text") ||
    lowerType.includes("json") ||
    lowerName.match(/\.(txt|json|md|log|xml)$/)
  ) {
    return "text";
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
      return <FileSpreadsheet className="size-4 text-emerald-600" />;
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
  initialAttachment = null,
}) {
  const [selectedDocId, setSelectedDocId] = useState("");
  const [zoomScale, setZoomScale] = useState(1);
  const [pdfPages, setPdfPages] = useState([]);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [textContent, setTextContent] = useState("");
  const [textLoading, setTextLoading] = useState(false);
  const [spreadsheetSheets, setSpreadsheetSheets] = useState([]);
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [spreadsheetLoading, setSpreadsheetLoading] = useState(false);
  const [spreadsheetError, setSpreadsheetError] = useState("");

  // Build documents list strictly from uploaded attachments
  const docList = useMemo(() => {
    return (attachments || []).map((att, idx) => {
      const type = detectFileType(att.name, att.url, att.type);
      return {
        id: `att-${idx}-${att.name || "file"}`,
        name: att.name || `Attachment_${idx + 1}`,
        label: att.name || `Attachment ${idx + 1}`,
        url: att.url,
        fileType: type,
        size: att.size,
      };
    });
  }, [attachments]);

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

    if (docList.length > 0) {
      setSelectedDocId(docList[0].id);
    }
  }, [open, initialAttachment, docList]);

  const activeDoc = useMemo(() => {
    return docList.find((d) => d.id === selectedDocId) || docList[0] || null;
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

        const pdfjsLib = await loadPdfJs();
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
              ? `Could not render canvas: ${err.message}`
              : "Could not render canvas preview.",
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

  // Handle Spreadsheet (Excel / CSV / ODS) rendering
  useEffect(() => {
    if (!open || !activeDoc || activeDoc.fileType !== "spreadsheet") {
      setSpreadsheetSheets([]);
      setSpreadsheetError("");
      setSpreadsheetLoading(false);
      setActiveSheetIndex(0);
      return;
    }

    let isCancelled = false;
    setSpreadsheetLoading(true);
    setSpreadsheetError("");
    setSpreadsheetSheets([]);
    setActiveSheetIndex(0);

    async function loadSpreadsheet() {
      try {
        let arrayBuffer;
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
            arrayBuffer = bytes.buffer;
          } else {
            const res = await fetch(docUrl);
            arrayBuffer = await res.arrayBuffer();
          }
        } else {
          const res = await fetch(docUrl);
          arrayBuffer = await res.arrayBuffer();
        }

        const XLSX = await loadXlsx();
        const workbook = XLSX.read(arrayBuffer, { type: "array" });
        const sheets = workbook.SheetNames.map((sheetName) => {
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: "",
            blankrows: false,
          });
          return {
            name: sheetName,
            rows: jsonData,
          };
        });

        if (!isCancelled) {
          setSpreadsheetSheets(sheets);
          setSpreadsheetLoading(false);
        }
      } catch (err) {
        console.error("Spreadsheet parse error:", err);
        if (!isCancelled) {
          setSpreadsheetError(
            err?.message ? `Could not load spreadsheet: ${err.message}` : "Failed to load spreadsheet.",
          );
          setSpreadsheetLoading(false);
        }
      }
    }

    loadSpreadsheet();

    return () => {
      isCancelled = true;
    };
  }, [open, activeDoc]);

  const handleZoomIn = () => setZoomScale((prev) => Math.min(2.5, +(prev + 0.25).toFixed(2)));
  const handleZoomOut = () => setZoomScale((prev) => Math.max(0.5, +(prev - 0.25).toFixed(2)));
  const handleResetZoom = () => setZoomScale(1);

  const handleDownload = () => {
    if (!activeDoc || !activeDoc.url) return;
    const a = document.createElement("a");
    a.href = activeDoc.url;
    a.download = activeDoc.name || `${material?.material_code || "material"}-attachment`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!open || !material || !activeDoc) return null;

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
                {getFileIcon(activeDoc?.fileType)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-base font-bold text-foreground truncate">
                    {activeDoc?.name || "Uploaded File"}
                  </DialogTitle>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {activeDoc?.fileType}
                  </span>
                </div>
                <DialogDescription className="text-xs text-muted-foreground truncate">
                  {material.material_code} &bull; {material.material_name}
                </DialogDescription>
              </div>
            </div>

            {/* Actions: Zoom, Print, Download, Close */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Zoom Controls */}
              {activeDoc?.fileType === "pdf" || activeDoc?.fileType === "image" ? (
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
                title="Print Document"
              >
                <Printer className="size-3.5" />
                <span className="hidden sm:inline">Print</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleDownload}
                className="h-8 gap-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs"
                title="Download File"
              >
                <Download className="size-3.5" />
                <span className="hidden sm:inline">Download</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="size-8 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                title="Close Viewer (Esc)"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>

          {/* TABS IF MULTIPLE UPLOADED FILES */}
          {docList.length > 1 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 scrollbar-thin">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mr-1 shrink-0">
                Uploaded Files ({docList.length}):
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
                  <p className="text-sm font-medium text-muted-foreground">Opening Uploaded PDF…</p>
                </div>
              ) : null}

              {pdfError ? (
                <div className="flex flex-col items-center justify-center w-full max-w-4xl gap-3">
                  <iframe
                    src={activeDoc.url}
                    title={activeDoc.name}
                    className="w-full h-[72vh] rounded-xl border border-slate-300 dark:border-slate-800 bg-white"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleDownload}
                      className="gap-1.5"
                    >
                      <Download className="size-3.5" />
                      Download {activeDoc.name}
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
                  <p className="text-center py-12 text-sm text-muted-foreground">Loading Text Content…</p>
                ) : (
                  <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap break-all text-foreground overflow-auto max-h-[60vh]">
                    {textContent}
                  </pre>
                )}
              </div>
            </div>
          ) : null}

          {/* CASE 4: SPREADSHEET (EXCEL .xlsx / .xls / .csv) */}
          {activeDoc?.fileType === "spreadsheet" ? (
            <div className="flex flex-col h-full w-full bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-800 shadow-md overflow-hidden">
              {spreadsheetLoading ? (
                <div className="flex flex-col items-center justify-center py-24 gap-3">
                  <div className="size-8 animate-spin rounded-full border-3 border-emerald-600 border-t-transparent" />
                  <p className="text-sm font-medium text-muted-foreground">Opening Excel Spreadsheet…</p>
                </div>
              ) : null}

              {spreadsheetError ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-center px-4">
                  <AlertCircle className="size-10 text-rose-500" />
                  <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                    {spreadsheetError}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDownload}
                    className="gap-1.5"
                  >
                    <Download className="size-3.5" />
                    Download File Instead
                  </Button>
                </div>
              ) : null}

              {!spreadsheetLoading && !spreadsheetError && spreadsheetSheets.length > 0 ? (
                <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                  {/* Table area with horizontal and vertical scrolling */}
                  <div className="flex-1 overflow-auto p-2 scrollbar-thin">
                    {(() => {
                      const currentSheet = spreadsheetSheets[activeSheetIndex] || spreadsheetSheets[0];
                      const rows = currentSheet?.rows || [];
                      if (!rows.length) {
                        return (
                          <div className="flex items-center justify-center py-16 text-xs text-muted-foreground">
                            This sheet is empty.
                          </div>
                        );
                      }
                      // Find max column count
                      const maxCols = Math.max(...rows.map((r) => (Array.isArray(r) ? r.length : 0)), 1);

                      return (
                        <div className="inline-block min-w-full align-middle">
                          <table className="min-w-full border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-100 dark:bg-slate-800 sticky top-0 z-10">
                                <th className="border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-center text-[10px] font-bold text-slate-500 dark:text-slate-400 w-12 bg-slate-100 dark:bg-slate-800">
                                  #
                                </th>
                                {Array.from({ length: maxCols }).map((_, cIdx) => (
                                  <th
                                    key={cIdx}
                                    className="border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-left text-[11px] font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap bg-slate-100 dark:bg-slate-800"
                                  >
                                    {String.fromCharCode(65 + (cIdx % 26)) + (cIdx >= 26 ? Math.floor(cIdx / 26) : "")}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((row, rIdx) => {
                                const isHeader = rIdx === 0;
                                return (
                                  <tr
                                    key={rIdx}
                                    className={
                                      isHeader
                                        ? "bg-slate-50/80 dark:bg-slate-800/40 font-semibold"
                                        : rIdx % 2 === 0
                                        ? "bg-white dark:bg-slate-900 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20"
                                        : "bg-slate-50/30 dark:bg-slate-800/20 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20"
                                    }
                                  >
                                    <td className="border border-slate-200 dark:border-slate-800 px-2 py-1 text-center text-[10px] text-slate-400 font-mono select-none bg-slate-50 dark:bg-slate-850">
                                      {rIdx + 1}
                                    </td>
                                    {Array.from({ length: maxCols }).map((_, cIdx) => {
                                      const val = Array.isArray(row) ? row[cIdx] : "";
                                      return (
                                        <td
                                          key={cIdx}
                                          className="border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-slate-800 dark:text-slate-200 whitespace-nowrap overflow-hidden text-ellipsis max-w-[280px]"
                                          title={String(val ?? "")}
                                        >
                                          {String(val ?? "")}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Excel Sheet Tabs at bottom */}
                  {spreadsheetSheets.length > 0 ? (
                    <div className="shrink-0 flex items-center gap-1 border-t border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 overflow-x-auto">
                      <FileSpreadsheet className="size-4 text-emerald-600 mr-1 shrink-0" />
                      <span className="text-[11px] font-semibold text-slate-500 mr-2 shrink-0">Sheets:</span>
                      {spreadsheetSheets.map((sh, sIdx) => {
                        const isSheetActive = sIdx === activeSheetIndex;
                        return (
                          <button
                            key={sh.name + sIdx}
                            type="button"
                            onClick={() => setActiveSheetIndex(sIdx)}
                            className={`px-3 py-1 text-xs font-semibold rounded-t border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                              isSheetActive
                                ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 border-emerald-600 shadow-2xs"
                                : "text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                          >
                            {sh.name}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* CASE 5: GENERIC FALLBACK */}
          {activeDoc?.fileType === "generic" ? (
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
