import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Boxes,
  ClipboardCheck,
  Download,
  Eye,
  Package,
  Search,
  Settings2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PdfPreviewDialog } from "@/components/reports/pdf-preview-dialog";
import { api } from "@/lib/api";
import { getTodayDateString } from "@/features/goods-receipts/goods-receipt-types";
import { downloadBlob, renderError } from "@/pages/workspace/workspace-helpers";
import { downloadXlsx } from "@/utils/excel-export";
import {
  REPORT_TYPES,
  getAllFieldsForReport,
  getDefaultSelectedFields,
} from "./report-field-definitions";
import { SelectFieldsModal } from "./select-fields-modal";

function ReportCardGraphic({ type }) {
  if (type === "gr") {
    // Material Receipt: Vertical bar columns graphic (Right-aligned, Blue Theme)
    return (
      <svg
        className="h-36 w-full max-w-[320px] select-none"
        viewBox="0 0 280 120"
        preserveAspectRatio="xMaxYMax meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="grBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.08" />
          </linearGradient>
          <radialGradient id="grAura" cx="80%" cy="55%" r="50%">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Soft background aura on right */}
        <circle cx="215" cy="65" r="70" fill="url(#grAura)" />
        {/* Bars aligned to the right */}
        <rect x="70" y="65" width="15" height="48" rx="5" fill="url(#grBarGrad)" />
        <rect x="94" y="38" width="15" height="75" rx="5" fill="url(#grBarGrad)" />
        <rect x="118" y="60" width="15" height="53" rx="5" fill="url(#grBarGrad)" />
        <rect x="142" y="48" width="15" height="65" rx="5" fill="url(#grBarGrad)" />
        <rect x="166" y="22" width="15" height="91" rx="5" fill="url(#grBarGrad)" />
        <rect x="190" y="70" width="15" height="43" rx="5" fill="url(#grBarGrad)" />
        <rect x="214" y="42" width="15" height="71" rx="5" fill="url(#grBarGrad)" />
        <rect x="238" y="54" width="15" height="59" rx="5" fill="url(#grBarGrad)" />
        <line x1="60" y1="115" x2="275" y2="115" stroke="#cbd5e1" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.6" />
      </svg>
    );
  }

  if (type === "issued") {
    // Material Issuance: Sharp multi-peak mountain line & area chart bleeding to right edge
    return (
      <svg
        className="h-36 w-full max-w-[320px] select-none"
        viewBox="0 0 280 120"
        preserveAspectRatio="xMaxYMax meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="issuedAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.02" />
          </linearGradient>
          <radialGradient id="issuedAura" cx="80%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Soft background aura on right */}
        <circle cx="220" cy="60" r="80" fill="url(#issuedAura)" />
        {/* Shaded Area under chart reaching right edge */}
        <path
          d="M 15 110 L 70 72 L 105 88 L 155 48 L 195 66 L 250 26 L 280 16 L 280 118 L 15 118 Z"
          fill="url(#issuedAreaGrad)"
        />
        {/* Primary Peak Line */}
        <path
          d="M 15 110 L 70 72 L 105 88 L 155 48 L 195 66 L 250 26 L 280 16"
          stroke="#3b82f6"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Secondary subtle line */}
        <path
          d="M 15 116 L 80 102 L 135 106 L 205 90 L 280 76"
          stroke="#93c5fd"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Physical Inventory: Big ring / donut arc on far right + mini bars
  return (
    <svg
      className="h-36 w-full max-w-[320px] select-none"
      viewBox="0 0 280 120"
      preserveAspectRatio="xMaxYMax meet"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="piArcGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563eb" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="piBarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.08" />
        </linearGradient>
        <radialGradient id="piDiscGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#eff6ff" stopOpacity="0.1" />
        </radialGradient>
      </defs>
      {/* Background circular disc on the right */}
      <circle cx="230" cy="62" r="48" fill="url(#piDiscGrad)" />
      {/* Mini Bars to the left of the arc */}
      <rect x="75" y="80" width="11" height="34" rx="3.5" fill="url(#piBarGrad)" />
      <rect x="94" y="65" width="11" height="49" rx="3.5" fill="url(#piBarGrad)" />
      <rect x="113" y="48" width="11" height="66" rx="3.5" fill="url(#piBarGrad)" />
      <rect x="132" y="72" width="11" height="42" rx="3.5" fill="url(#piBarGrad)" />
      <rect x="151" y="58" width="11" height="56" rx="3.5" fill="url(#piBarGrad)" />
      {/* Segmented Arc / Ring on the far right */}
      <path
        d="M 230 16 A 46 46 0 1 1 184 88"
        stroke="url(#piArcGrad)"
        strokeWidth="13"
        strokeLinecap="round"
        fill="none"
      />
      {/* Inner accent ring */}
      <path
        d="M 230 24 A 38 38 0 0 1 268 72"
        stroke="#93c5fd"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeOpacity="0.6"
        fill="none"
      />
    </svg>
  );
}

export function WarehouseReportsView({
  warehouseCode = "",
  canViewGr = true,
  canViewIssued = true,
  canViewPi = true,
}) {
  const [hubSearchQuery, setHubSearchQuery] = useState("");
  const [piDocuments, setPiDocuments] = useState([]);
  const [loadingPiDocs, setLoadingPiDocs] = useState(false);

  // Per-report filter state (fields, dateFrom, dateTo, isTodayOnly, piNo)
  const [reportStateMap, setReportStateMap] = useState(() => {
    const today = getTodayDateString();
    const firstOfMonth = `${today.slice(0, 8)}01`;
    return {
      gr: {
        fields: getDefaultSelectedFields("gr"),
        dateFrom: firstOfMonth,
        dateTo: today,
        isTodayOnly: false,
      },
      issued: {
        fields: getDefaultSelectedFields("issued"),
        dateFrom: firstOfMonth,
        dateTo: today,
        isTodayOnly: false,
      },
      pi: {
        fields: getDefaultSelectedFields("pi"),
        dateFrom: firstOfMonth,
        dateTo: today,
        isTodayOnly: false,
        piNo: "",
      },
    };
  });

  // Fetch PI documents when warehouse changes
  useEffect(() => {
    let active = true;
    async function fetchPiDocs() {
      if (!warehouseCode) {
        setPiDocuments([]);
        return;
      }
      setLoadingPiDocs(true);
      try {
        const res = await api.get("/warehouse/physical-scan/sessions", {
          params: { warehouse_code: warehouseCode, limit: 100 },
          auth: true,
        });
        if (active) {
          const rawDocs = Array.isArray(res) ? res : res?.items || [];
          const docs = rawDocs.map((d) => ({
            id: d.id,
            pi_no: d.session_no || d.pi_no,
            warehouse_code: d.warehouse_code,
            status: d.status,
            item_count: d.line_count ?? (Array.isArray(d.lines) ? d.lines.length : 0),
            count_due_date: d.started_at ? d.started_at.slice(0, 10) : d.count_due_date,
            created_at: d.started_at || d.created_at,
          }));
          setPiDocuments(docs);
          if (docs.length > 0) {
            setReportStateMap((prev) => ({
              ...prev,
              pi: {
                ...prev.pi,
                piNo: prev.pi.piNo || docs[0].pi_no,
              },
            }));
          }
        }
      } catch (err) {
        console.error("Failed to load PI documents for reports:", err);
      } finally {
        if (active) setLoadingPiDocs(false);
      }
    }
    fetchPiDocs();
    return () => {
      active = false;
    };
  }, [warehouseCode]);

  const [modalReportKey, setModalReportKey] = useState(null);

  // PDF Preview & Loading state
  const [loadingReportKey, setLoadingReportKey] = useState(null);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [previewTitle, setPreviewTitle] = useState("");
  const [activePreviewReportKey, setActivePreviewReportKey] = useState(null);

  // Filter visible cards based on search query and permissions
  const visibleCards = useMemo(() => {
    const list = [
      { key: "gr", allowed: canViewGr },
      { key: "issued", allowed: canViewIssued },
      { key: "pi", allowed: canViewPi },
    ]
      .filter((item) => item.allowed)
      .map((item) => REPORT_TYPES[item.key]);

    const q = hubSearchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q)) ||
        (c.pills && c.pills.some((p) => p.label.toLowerCase().includes(q))),
    );
  }, [canViewGr, canViewIssued, canViewPi, hubSearchQuery]);

  function validateDates(dateFrom, dateTo) {
    if (!warehouseCode) {
      toast.error("Select a warehouse first.");
      return false;
    }
    if (!dateFrom || !dateTo) {
      toast.error("Select from date and to date.");
      return false;
    }
    if (dateFrom > dateTo) {
      toast.error("From date cannot be later than to date.");
      return false;
    }
    const today = getTodayDateString();
    if (dateFrom > today || dateTo > today) {
      toast.error("Dates cannot be after today.");
      return false;
    }
    return true;
  }

  function buildPdfUrl(reportKey, fields, dateFrom, dateTo, piNo) {
    const config = REPORT_TYPES[reportKey];
    const columnsParam = fields.join(",");
    const params = {
      warehouse_code: warehouseCode,
      columns: columnsParam,
    };
    if (reportKey === "pi") {
      if (piNo) {
        params.pi_no = piNo;
      } else if (dateFrom && dateTo) {
        params.from = dateFrom;
        params.to = dateTo;
      }
    } else {
      params.from = dateFrom;
      params.to = dateTo;
    }
    const query = new URLSearchParams(params);
    return `${config.pdfPath}?${query.toString()}`;
  }

  function getPdfFilename(reportKey, dateFrom, dateTo, piNo) {
    if (reportKey === "pi" && piNo) {
      return `pi-report-${piNo}.pdf`;
    }
    return `${reportKey}-report-${dateFrom}-to-${dateTo}.pdf`;
  }

  function getExcelFilename(reportKey, dateFrom, dateTo, piNo) {
    if (reportKey === "pi" && piNo) {
      return `pi-report-${piNo}.xlsx`;
    }
    return `${reportKey}-report-${dateFrom}-to-${dateTo}.xlsx`;
  }

  function formatExcelCell(value, fieldDef) {
    if (value === null || value === undefined || value === "") return "";
    if (fieldDef?.type === "date") {
      const str = String(value).slice(0, 10);
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
      return match ? `${match[3]}/${match[2]}/${match[1]}` : str;
    }
    if (fieldDef?.type === "number") {
      const num = Number(value);
      return Number.isFinite(num) ? num : String(value);
    }
    return String(value);
  }

  async function handleGenerateExcel(reportKey, filterConfig) {
    const { fields, dateFrom, dateTo, isTodayOnly, piNo } = filterConfig;
    if (!warehouseCode) {
      toast.error("Select a warehouse first.");
      return;
    }

    if (reportKey === "pi") {
      if (!piNo && !dateFrom) {
        toast.error("Please select a PI Document to export report.");
        return;
      }
    } else {
      if (!validateDates(dateFrom, dateTo)) return;
    }

    const activeKeys =
      Array.isArray(fields) && fields.length > 0
        ? fields
        : getDefaultSelectedFields(reportKey);

    setReportStateMap((prev) => ({
      ...prev,
      [reportKey]: {
        fields: activeKeys,
        dateFrom,
        dateTo,
        isTodayOnly,
        piNo,
      },
    }));

    setLoadingReportKey(reportKey);
    try {
      const config = REPORT_TYPES[reportKey];
      const params = { warehouse_code: warehouseCode, limit: "5000" };
      if (reportKey === "pi") {
        if (piNo) {
          params.pi_no = piNo;
        } else if (dateFrom && dateTo) {
          params.from = dateFrom;
          params.to = dateTo;
        }
      } else {
        params.from = dateFrom;
        params.to = dateTo;
      }
      const query = new URLSearchParams(params);
      const rowsData = await api.get(`${config.apiPath}?${query.toString()}`, { auth: true });
      const rowsList = Array.isArray(rowsData) ? rowsData : [];

      const allDefs = getAllFieldsForReport(reportKey);
      const defMap = new Map(allDefs.map((f) => [f.key, f]));
      const selectedDefs = activeKeys.map((k) => defMap.get(k)).filter(Boolean);

      const headers = selectedDefs.map((f) => f.label);
      const excelRows = rowsList.map((row) =>
        selectedDefs.map((f) => formatExcelCell(row?.[f.key], f)),
      );

      downloadXlsx(
        getExcelFilename(reportKey, dateFrom, dateTo, piNo),
        headers,
        excelRows,
        config.title,
      );
      toast.success(`${config.title} Excel downloaded.`);
      setModalReportKey(null);
    } catch (err) {
      toast.error(renderError(err, "Failed to generate Excel report"));
    } finally {
      setLoadingReportKey(null);
    }
  }

  async function handleGeneratePdf(reportKey, filterConfig, isDownload) {
    const { fields, dateFrom, dateTo, isTodayOnly, piNo } = filterConfig;
    if (!warehouseCode) {
      toast.error("Select a warehouse first.");
      return;
    }

    if (reportKey === "pi") {
      if (!piNo && !dateFrom) {
        toast.error("Please select a PI Document to view report.");
        return;
      }
    } else {
      if (!validateDates(dateFrom, dateTo)) return;
    }

    // Update state for this report
    setReportStateMap((prev) => ({
      ...prev,
      [reportKey]: {
        fields,
        dateFrom,
        dateTo,
        isTodayOnly,
        piNo,
      },
    }));

    setLoadingReportKey(reportKey);
    try {
      const config = REPORT_TYPES[reportKey];
      const url = buildPdfUrl(reportKey, fields, dateFrom, dateTo, piNo);
      const blob = await api.download(url, { auth: true });

      if (isDownload) {
        downloadBlob(blob, getPdfFilename(reportKey, dateFrom, dateTo, piNo));
        toast.success(`${config.title} PDF downloaded.`);
        setModalReportKey(null);
        return;
      }

      setPreviewTitle(`${config.title} Report${piNo ? ` — ${piNo}` : ""}`);
      setPreviewBlob(blob);
      setActivePreviewReportKey(reportKey);
      setModalReportKey(null);
    } catch (err) {
      toast.error(renderError(err, "Failed to generate PDF"));
    } finally {
      setLoadingReportKey(null);
    }
  }

  const activeModalState = modalReportKey ? reportStateMap[modalReportKey] : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleCards.map((report) => {
          return (
            <div
              key={report.key}
              onClick={() => setModalReportKey(report.key)}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 pb-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md cursor-pointer min-h-[230px] sm:min-h-[245px] dark:bg-card dark:border-border/80 bg-[radial-gradient(ellipse_at_88%_65%,rgba(59,130,246,0.11),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_88%_65%,rgba(59,130,246,0.16),transparent_60%)]"
            >
              {/* Top Header: Title */}
              <div className="z-10 flex items-start justify-between">
                <h3 className="text-base font-bold text-slate-800 tracking-tight dark:text-slate-100">
                  {report.title}
                </h3>
              </div>

              {/* Right Background: Chart Graphic (SVG with Blue Theme) */}
              <div className="absolute inset-y-0 right-0 w-full sm:w-[85%] flex items-end justify-end pointer-events-none overflow-hidden pb-0 pr-0">
                <ReportCardGraphic type={report.key} />
              </div>

              {/* Bottom Right: Action Button in Blue Theme */}
              <div className="z-10 flex justify-end pt-12">
                <Button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setModalReportKey(report.key);
                  }}
                  className="h-8.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white shadow-2xs transition-all hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700"
                >
                  Summary
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Report Filter & Fields Modal with Date range on the upper side */}
      {modalReportKey && activeModalState ? (
        <SelectFieldsModal
          open={Boolean(modalReportKey)}
          onClose={() => setModalReportKey(null)}
          reportTypeKey={modalReportKey}
          selectedFields={activeModalState.fields}
          dateFrom={activeModalState.dateFrom}
          dateTo={activeModalState.dateTo}
          isTodayOnly={activeModalState.isTodayOnly}
          piDocuments={piDocuments}
          piNo={activeModalState.piNo}
          loadingPiDocs={loadingPiDocs}
          isLoading={loadingReportKey === modalReportKey}
          onPreviewPdf={(config) => handleGeneratePdf(modalReportKey, config, false)}
          onDownloadPdf={(config) => handleGeneratePdf(modalReportKey, config, true)}
          onDownloadExcel={(config) => handleGenerateExcel(modalReportKey, config)}
          onApply={(config) => {
            setReportStateMap((prev) => ({
              ...prev,
              [modalReportKey]: config,
            }));
            setModalReportKey(null);
            toast.success("Filters applied.");
          }}
        />
      ) : null}

      {/* PDF Preview Dialog */}
      <PdfPreviewDialog
        open={Boolean(previewBlob)}
        title={previewTitle || "Report Preview"}
        blob={previewBlob}
        onClose={() => {
          setPreviewBlob(null);
          setPreviewTitle("");
          setActivePreviewReportKey(null);
        }}
        onDownload={
          activePreviewReportKey && previewBlob
            ? () => {
                const state = reportStateMap[activePreviewReportKey];
                downloadBlob(previewBlob, getPdfFilename(activePreviewReportKey, state.dateFrom, state.dateTo, state.piNo));
                toast.success("PDF report downloaded.");
              }
            : undefined
        }
      />
    </div>
  );
}
