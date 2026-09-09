import { useEffect, useMemo, useState } from "react";
import { Download, Eye } from "lucide-react";
import { toast } from "sonner";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PdfPreviewDialog } from "@/components/reports/pdf-preview-dialog";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PhysicalScanSection } from "@/features/inventory/physical-inventory/physical-scan-section";
import { getTodayDateString } from "@/features/goods-receipts/goods-receipt-types";
import { downloadBlob, renderError } from "@/pages/workspace/workspace-helpers";

const TABS = [
  { key: "gr", label: "Material Receipt Report" },
  { key: "issued", label: "Material Issuance Report" },
  { key: "pi", label: "Physical Inventory Report" },
];

function formatDisplayDate(value) {
  if (!value) return "—";
  const text = String(value).slice(0, 10);
  const [year, month, day] = text.split("-");
  if (!year || !month || !day) return text;
  return `${day}/${month}/${year}`;
}

function formatQty(value) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return String(number);
}

export function WarehouseReportsView({
  warehouseCode = "",
  canViewGr = false,
  canViewIssued = false,
  canViewPi = false,
}) {
  const tabs = useMemo(
    () =>
      TABS.filter((tab) => {
        if (tab.key === "gr") return canViewGr;
        if (tab.key === "issued") return canViewIssued;
        return canViewPi;
      }),
    [canViewGr, canViewIssued, canViewPi],
  );
  const [tab, setTab] = useState(tabs[0]?.key || "gr");
  const [dateFrom, setDateFrom] = useState(() => {
    const today = getTodayDateString();
    return `${today.slice(0, 8)}01`;
  });
  const [dateTo, setDateTo] = useState(getTodayDateString);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [previewTitle, setPreviewTitle] = useState("");

  useEffect(() => {
    if (!tabs.some((item) => item.key === tab)) {
      setTab(tabs[0]?.key || "gr");
    }
  }, [tab, tabs]);

  function closePreview() {
    setPreviewBlob(null);
    setPreviewTitle("");
  }

  function validateDates(notify = true) {
    if (!warehouseCode) {
      if (notify) toast.error("Select a warehouse first.");
      return false;
    }
    if (!dateFrom || !dateTo) {
      if (notify) toast.error("Select from date and to date.");
      return false;
    }
    if (dateFrom > dateTo) {
      if (notify) toast.error("From date cannot be later than to date.");
      return false;
    }
    const today = getTodayDateString();
    if (dateFrom > today || dateTo > today) {
      if (notify) toast.error("Dates cannot be after today.");
      return false;
    }
    return true;
  }

  async function loadRows(notify = false) {
    if (tab === "pi" || !validateDates(notify)) return;
    setLoading(true);
    try {
      const path =
        tab === "issued"
          ? "/warehouse/reports/issued-reservations"
          : "/warehouse/reports/goods-receipts";
      const query = new URLSearchParams({
        warehouse_code: warehouseCode,
        from: dateFrom,
        to: dateTo,
      });
      const data = await api.get(`${path}?${query.toString()}`, { auth: true });
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setRows([]);
      toast.error(renderError(err, "Failed to load report"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setRows([]);
    if (tab === "pi") return;
    void loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, warehouseCode]);

  function pdfPath() {
    const path =
      tab === "issued"
        ? "/warehouse/reports/issued-reservations.pdf"
        : "/warehouse/reports/goods-receipts.pdf";
    const query = new URLSearchParams({
      warehouse_code: warehouseCode,
      from: dateFrom,
      to: dateTo,
    });
    return `${path}?${query.toString()}`;
  }

  function pdfFilename() {
    const name = tab === "issued" ? "issued-report" : "gr-report";
    return `${name}-${dateFrom}-to-${dateTo}.pdf`;
  }

  async function openPdf(download) {
    if (!validateDates()) return;
    try {
      const blob = await api.download(pdfPath(), { auth: true });
      if (download) {
        downloadBlob(blob, pdfFilename());
        return;
      }
      setPreviewTitle(tab === "issued" ? "Material Issuance Report" : "Material Receipt Report");
      setPreviewBlob(blob);
    } catch (err) {
      toast.error(renderError(err, "Failed to open PDF"));
    }
  }

  const isIssued = tab === "issued";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-border/70 bg-muted/30 p-1">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-bold transition-colors",
                tab === item.key
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        {warehouseCode ? (
          <span className="rounded-md bg-primary/10 px-2 py-1 font-mono text-xs font-semibold text-primary">
            WH: {warehouseCode}
          </span>
        ) : null}
      </div>

      {tab === "pi" ? (
        <PhysicalScanSection activeWarehouseCode={warehouseCode} reportsOnly pdfOnly />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border/70 bg-card p-4">
            <label className="flex min-w-40 flex-col gap-1 text-xs font-semibold text-muted-foreground">
              From date
              <Input type="date" max={getTodayDateString()} value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
            </label>
            <label className="flex min-w-40 flex-col gap-1 text-xs font-semibold text-muted-foreground">
              To date
              <Input type="date" max={getTodayDateString()} value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
            </label>
            <Button type="button" onClick={() => void loadRows(true)} disabled={loading}>
              {loading ? "Loading…" : "Show"}
            </Button>
            <Button type="button" variant="outline" className="gap-1" onClick={() => void openPdf(false)}>
              <Eye className="size-3.5" />
              Preview PDF
            </Button>
            <Button type="button" variant="outline" className="gap-1" onClick={() => void openPdf(true)}>
              <Download className="size-3.5" />
              Download PDF
            </Button>
          </div>

          <AdminDataTable
            title={isIssued ? "Material Issuance Report" : "Material Receipt Report"}
            description={
              isIssued
                ? "Issue against reservation for the selected warehouse and dates."
                : "Goods receipts for the selected warehouse and dates."
            }
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  {isIssued ? (
                    <>
                      <AdminTableHeadCell>Reservation No</AdminTableHeadCell>
                      <AdminTableHeadCell>Item</AdminTableHeadCell>
                      <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                      <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                      <AdminTableHeadCell className="text-right">Issued Qty</AdminTableHeadCell>
                      <AdminTableHeadCell>UOM</AdminTableHeadCell>
                      <AdminTableHeadCell>Issued Date</AdminTableHeadCell>
                      <AdminTableHeadCell>Issued By</AdminTableHeadCell>
                      <AdminTableHeadCell className="text-right">Remaining</AdminTableHeadCell>
                    </>
                  ) : (
                    <>
                      <AdminTableHeadCell>PO No</AdminTableHeadCell>
                      <AdminTableHeadCell>GR No</AdminTableHeadCell>
                      <AdminTableHeadCell>GR Date</AdminTableHeadCell>
                      <AdminTableHeadCell>Item</AdminTableHeadCell>
                      <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                      <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                      <AdminTableHeadCell className="text-right">Quantity</AdminTableHeadCell>
                      <AdminTableHeadCell>UOM</AdminTableHeadCell>
                    </>
                  )}
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {rows.length ? (
                  rows.map((row, index) => (
                    <AdminTableBodyRow key={`${isIssued ? row.reservation_no : `${row.gr_no}-${row.material_code}`}-${index}`}>
                      {isIssued ? (
                        <>
                          <AdminTableCell className="font-mono text-sm font-semibold">{row.reservation_no}</AdminTableCell>
                          <AdminTableCell>{row.line_no}</AdminTableCell>
                          <AdminTableCell className="font-mono text-xs">{row.material_code}</AdminTableCell>
                          <AdminTableCell>{row.material_description || "—"}</AdminTableCell>
                          <AdminTableCell className="text-right tabular-nums">{formatQty(row.issued_qty)}</AdminTableCell>
                          <AdminTableCell>{row.uom || "—"}</AdminTableCell>
                          <AdminTableCell>{formatDisplayDate(row.issued_date)}</AdminTableCell>
                          <AdminTableCell>{row.issued_by || "—"}</AdminTableCell>
                          <AdminTableCell className="text-right tabular-nums">{formatQty(row.remaining)}</AdminTableCell>
                        </>
                      ) : (
                        <>
                          <AdminTableCell className="font-mono text-xs">{row.po_no || "—"}</AdminTableCell>
                          <AdminTableCell className="font-mono text-sm font-semibold">{row.gr_no}</AdminTableCell>
                          <AdminTableCell>{formatDisplayDate(row.gr_date)}</AdminTableCell>
                          <AdminTableCell>{row.line_no}</AdminTableCell>
                          <AdminTableCell className="font-mono text-xs">{row.material_code}</AdminTableCell>
                          <AdminTableCell>{row.material_description || "—"}</AdminTableCell>
                          <AdminTableCell className="text-right tabular-nums">{formatQty(row.quantity)}</AdminTableCell>
                          <AdminTableCell>{row.uom || "—"}</AdminTableCell>
                        </>
                      )}
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={isIssued ? 9 : 8}>
                    {loading ? "Loading…" : "No rows for the selected warehouse and dates."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </>
      )}

      <PdfPreviewDialog
        open={Boolean(previewBlob)}
        title={previewTitle || "Report"}
        blob={previewBlob}
        onClose={closePreview}
      />
    </div>
  );
}
