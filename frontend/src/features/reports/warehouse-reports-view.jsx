import { useMemo, useState } from "react";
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
import {
  REPORT_TYPES,
  getDefaultSelectedFields,
} from "./report-field-definitions";
import { SelectFieldsModal } from "./select-fields-modal";

export function WarehouseReportsView({
  warehouseCode = "",
  canViewGr = true,
  canViewIssued = true,
  canViewPi = true,
}) {
  const [hubSearchQuery, setHubSearchQuery] = useState("");

  // Per-report filter state (fields, dateFrom, dateTo, isTodayOnly)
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
      },
    };
  });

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
        c.description.toLowerCase().includes(q) ||
        c.pills.some((p) => p.label.toLowerCase().includes(q)),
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

  function buildPdfUrl(reportKey, fields, dateFrom, dateTo) {
    const config = REPORT_TYPES[reportKey];
    const columnsParam = fields.join(",");
    const query = new URLSearchParams({
      warehouse_code: warehouseCode,
      from: dateFrom,
      to: dateTo,
      columns: columnsParam,
    });
    return `${config.pdfPath}?${query.toString()}`;
  }

  function getPdfFilename(reportKey, dateFrom, dateTo) {
    return `${reportKey}-report-${dateFrom}-to-${dateTo}.pdf`;
  }

  async function handleGeneratePdf(reportKey, filterConfig, isDownload) {
    const { fields, dateFrom, dateTo, isTodayOnly } = filterConfig;
    if (!validateDates(dateFrom, dateTo)) return;

    // Update state for this report
    setReportStateMap((prev) => ({
      ...prev,
      [reportKey]: {
        fields,
        dateFrom,
        dateTo,
        isTodayOnly,
      },
    }));

    setLoadingReportKey(reportKey);
    try {
      const config = REPORT_TYPES[reportKey];
      const url = buildPdfUrl(reportKey, fields, dateFrom, dateTo);
      const blob = await api.download(url, { auth: true });

      if (isDownload) {
        downloadBlob(blob, getPdfFilename(reportKey, dateFrom, dateTo));
        toast.success(`${config.title} PDF downloaded.`);
        setModalReportKey(null);
        return;
      }

      setPreviewTitle(`${config.title} Report`);
      setPreviewBlob(blob);
      setActivePreviewReportKey(reportKey);
      setModalReportKey(null);
    } catch (err) {
      toast.error(renderError(err, "Failed to generate PDF"));
    } finally {
      setLoadingReportKey(null);
    }
  }

  function getReportIcon(iconName) {
    switch (iconName) {
      case "Package":
        return <Package className="size-6 text-blue-600" />;
      case "ExternalLink":
        return <ArrowUpRight className="size-6 text-blue-600" />;
      case "ClipboardCheck":
        return <ClipboardCheck className="size-6 text-blue-600" />;
      default:
        return <Boxes className="size-6 text-blue-600" />;
    }
  }

  function getPillIcon(iconName) {
    switch (iconName) {
      case "TrendingUp":
        return <TrendingUp className="size-3.5 text-blue-500" />;
      case "BarChart3":
        return <BarChart3 className="size-3.5 text-blue-500" />;
      case "Download":
        return <Download className="size-3.5 text-blue-500" />;
      default:
        return <Package className="size-3.5 text-blue-500" />;
    }
  }

  const activeModalState = modalReportKey ? reportStateMap[modalReportKey] : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* Cards Grid (Matching Screenshot 1) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleCards.map((report) => {
          const state = reportStateMap[report.key] || {
            fields: getDefaultSelectedFields(report.key),
          };

          return (
            <div
              key={report.key}
              className="flex flex-col justify-between rounded-2xl border border-blue-100/80 bg-gradient-to-b from-white to-blue-50/20 p-6 shadow-xs transition-all hover:shadow-md hover:border-blue-300/80 dark:border-border/80 dark:from-card dark:to-muted/20"
            >
              <div>
                {/* Top Header: Icon + Title & Description */}
                <div className="flex items-start gap-4">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100/70 border border-blue-200/80 shadow-2xs dark:bg-blue-950/60 dark:border-blue-800/60">
                    {getReportIcon(report.icon)}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-lg font-bold text-foreground leading-tight">
                      {report.title}
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {report.description}
                    </p>
                  </div>
                </div>

                {/* Feature Pills */}
                <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/50 pt-4 text-xs">
                  {report.pills.map((pill, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-muted-foreground">
                      {getPillIcon(pill.icon)}
                      <span className="font-semibold text-foreground">{pill.type}</span>
                      <span className="text-[11px] text-muted-foreground">{pill.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-col gap-2 pt-2 border-t border-border/40">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                  {/* <span>Included columns:</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {state.fields.length} fields
                  </span> */}
                </div>

                <div className="flex items-center gap-3">
                  {/* View Report */}
                  <Button
                    type="button"
                    onClick={() => setModalReportKey(report.key)}
                    className="flex-1 gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all h-10"
                  >
                    <Download className="size-3.5" />
                    View Report
                  </Button>

                  {/* Select Fields */}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setModalReportKey(report.key)}
                    className="flex-1 gap-1.5 rounded-xl border-blue-200 text-blue-600 hover:bg-blue-50 text-xs font-semibold shadow-2xs dark:border-blue-900 dark:text-blue-400 dark:hover:bg-blue-950 h-10"
                  >
                    <Settings2 className="size-3.5" />
                    Select Fields
                  </Button>
                </div>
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
          isLoading={loadingReportKey === modalReportKey}
          onPreviewPdf={(config) => handleGeneratePdf(modalReportKey, config, false)}
          onDownloadPdf={(config) => handleGeneratePdf(modalReportKey, config, true)}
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
                downloadBlob(previewBlob, getPdfFilename(activePreviewReportKey, state.dateFrom, state.dateTo));
                toast.success("PDF report downloaded.");
              }
            : undefined
        }
      />
    </div>
  );
}
