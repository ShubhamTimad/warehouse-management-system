import { useEffect, useState, useMemo } from "react";
import {
  Download,
  FileSpreadsheet,
  PackageCheck,
  PackageMinus,
  Search,
  Layers,
  Barcode,
  Calendar,
  CheckCircle2,
  X,
  Filter,
} from "lucide-react";
import { api } from "@/lib/api";
import { renderError } from "@/pages/workspace/workspace-helpers";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function WarehouseReportsView() {
  const [activeTab, setActiveTab] = useState("stock"); // 'stock' | 'issued'
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [stockData, setStockData] = useState({ summary: {}, items: [] });
  const [issuedData, setIssuedData] = useState({ summary: {}, items: [] });
  const [selectedSerialsModal, setSelectedSerialsModal] = useState(null);

  useEffect(() => {
    loadReportsData();
  }, [activeTab]);

  async function loadReportsData() {
    setLoading(true);
    try {
      if (activeTab === "stock") {
        const res = await api.get(`/warehouse/reports/stock?search=${encodeURIComponent(searchQuery)}`, { auth: true });
        setStockData(res || { summary: {}, items: [] });
      } else {
        const res = await api.get(`/warehouse/reports/issued?search=${encodeURIComponent(searchQuery)}`, { auth: true });
        setIssuedData(res || { summary: {}, items: [] });
      }
    } catch (caught) {
      toast.error(renderError(caught, "Failed to load report data"));
    } finally {
      setLoading(false);
    }
  }

  function handleSearchSubmit(e) {
    if (e) e.preventDefault();
    loadReportsData();
  }

  function handleExportCsv() {
    const exportUrl = activeTab === "stock"
      ? `/warehouse/reports/stock/export?search=${encodeURIComponent(searchQuery)}`
      : `/warehouse/reports/issued/export?search=${encodeURIComponent(searchQuery)}`;
    
    // Create download link
    const token = localStorage.getItem("token") || "";
    fetch(exportUrl, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.blob())
      .then((blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = activeTab === "stock" ? "Material_Stock_Report.csv" : "Issued_Material_Report.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.success("Report CSV downloaded successfully");
      })
      .catch((err) => toast.error(renderError(err, "Failed to export report CSV")));
  }

  const stockSummary = stockData.summary || {};
  const issuedSummary = issuedData.summary || {};

  return (
    <div className="space-y-6">
      {/* Header & Title */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Warehouse Reports & Analytics
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time stock allocation and material issue audit trail reports.
          </p>
        </div>

        <Button
          type="button"
          variant="default"
          size="sm"
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 shadow-sm"
          onClick={handleExportCsv}
        >
          <Download className="h-4 w-4" />
          Export CSV Report
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Stock Positions
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black tabular-nums text-foreground mt-2">
            {stockSummary.total_positions || 0}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">Active bin allocations</p>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Available Stock
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <PackageCheck className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-2">
            {stockSummary.total_available_qty || 0} Units
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">Ready for issuance & transfer</p>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Issued Records
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <PackageMinus className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black tabular-nums text-foreground mt-2">
            {issuedSummary.total_issued_records || 0}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">Confirmed issue transactions</p>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Total Issued Qty
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Barcode className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black tabular-nums text-amber-600 dark:text-amber-400 mt-2">
            {issuedSummary.total_issued_qty || 0} Units
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">Issued to production / orders</p>
        </div>
      </div>

      {/* Tabs & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border/70 bg-card p-3 shadow-2xs">
        <div className="flex gap-1.5 bg-muted/40 p-1 rounded-lg">
          <button
            type="button"
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-bold transition-all",
              activeTab === "stock"
                ? "bg-background text-primary shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setActiveTab("stock")}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            Material In Stock Report
          </button>
          <button
            type="button"
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-bold transition-all",
              activeTab === "issued"
                ? "bg-background text-primary shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setActiveTab("issued")}
          >
            <PackageMinus className="h-3.5 w-3.5" />
            Issued Material Report
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search Material, Bin, Doc..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>
          <Button type="submit" size="xs" variant="secondary" className="h-8 font-bold">
            Search
          </Button>
        </form>
      </div>

      {/* REPORT CONTENT TABLE */}
      <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-8 text-center text-xs text-muted-foreground animate-pulse">
            Loading report data...
          </div>
        ) : activeTab === "stock" ? (
          /* MATERIAL IN STOCK REPORT TABLE */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b border-border/60 text-muted-foreground font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3">Material Code / Name</th>
                  <th className="p-3">Bin Code</th>
                  <th className="p-3">Storage Loc</th>
                  <th className="p-3 text-right">Available Qty</th>
                  <th className="p-3 text-right">Allocated Qty</th>
                  <th className="p-3">UOM</th>
                  <th className="p-3">Serial Management</th>
                  <th className="p-3">Last Inventory</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-mono">
                {stockData.items && stockData.items.length > 0 ? (
                  stockData.items.map((row) => (
                    <tr key={row.id} className="hover:bg-muted/20 transition-colors">
                      <td className="p-3">
                        <span className="font-bold text-foreground block">{row.material_code}</span>
                        <span className="text-[11px] font-sans text-muted-foreground">{row.material_name}</span>
                      </td>
                      <td className="p-3">
                        <span className="inline-flex items-center rounded bg-purple-500/10 px-2 py-0.5 font-mono text-xs font-bold text-purple-700 dark:text-purple-300">
                          {row.bin_code}
                        </span>
                      </td>
                      <td className="p-3 text-muted-foreground">{row.storage_location_code || "SL-COLD"}</td>
                      <td className="p-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {row.available_qty}
                      </td>
                      <td className="p-3 text-right text-muted-foreground">{row.allocated_qty}</td>
                      <td className="p-3 font-semibold text-foreground">{row.uom}</td>
                      <td className="p-3 font-sans">
                        {row.is_serial_managed ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                            onClick={() =>
                              setSelectedSerialsModal({
                                material_code: row.material_code,
                                bin_code: row.bin_code,
                                serials: row.serial_numbers,
                              })
                            }
                          >
                            <Barcode className="h-3 w-3" />
                            {row.serial_count} Serials (Click View)
                          </button>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Standard Stock</span>
                        )}
                      </td>
                      <td className="p-3 text-muted-foreground text-[11px]">
                        {row.last_inventory_date ? new Date(row.last_inventory_date).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-xs text-muted-foreground italic">
                      No stock positions found matching search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* ISSUED MATERIAL REPORT TABLE */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b border-border/60 text-muted-foreground font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3">Txn No / Ref Doc</th>
                  <th className="p-3">Material Code / Name</th>
                  <th className="p-3">From Bin</th>
                  <th className="p-3 text-right">Issued Qty</th>
                  <th className="p-3">UOM</th>
                  <th className="p-3">Issued Serials</th>
                  <th className="p-3">Posting Date</th>
                  <th className="p-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-mono">
                {issuedData.items && issuedData.items.length > 0 ? (
                  issuedData.items.map((row) => (
                    <tr key={row.id} className="hover:bg-muted/20 transition-colors">
                      <td className="p-3">
                        <span className="font-bold text-foreground block">{row.transaction_no}</span>
                        <span className="text-[11px] text-purple-600 dark:text-purple-400 font-sans">{row.reference_document_no}</span>
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-foreground block">{row.material_code}</span>
                        <span className="text-[11px] font-sans text-muted-foreground">{row.material_name}</span>
                      </td>
                      <td className="p-3">
                        <span className="inline-flex items-center rounded bg-slate-500/10 px-2 py-0.5 font-mono text-xs text-foreground">
                          {row.from_bin_code}
                        </span>
                      </td>
                      <td className="p-3 text-right font-bold text-amber-600 dark:text-amber-400">
                        {row.quantity}
                      </td>
                      <td className="p-3 font-semibold text-foreground">{row.uom}</td>
                      <td className="p-3 font-sans">
                        {row.issued_serials && row.issued_serials.length > 0 ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                            onClick={() =>
                              setSelectedSerialsModal({
                                material_code: row.material_code,
                                bin_code: row.from_bin_code,
                                serials: row.issued_serials,
                              })
                            }
                          >
                            <Barcode className="h-3 w-3" />
                            {row.issued_serials.length} Issued Serials
                          </button>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Standard Stock</span>
                        )}
                      </td>
                      <td className="p-3 text-muted-foreground text-[11px]">
                        {row.posting_date ? new Date(row.posting_date).toLocaleString() : "—"}
                      </td>
                      <td className="p-3 text-[11px] text-muted-foreground max-w-xs truncate">
                        {row.remarks || "Material Issued"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-xs text-muted-foreground italic">
                      No material issue records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SERIAL NUMBERS LIST MODAL */}
      {selectedSerialsModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Barcode className="h-5 w-5 text-primary" />
                  Serial Numbers List
                </h3>
                <p className="text-xs text-muted-foreground font-mono">
                  {selectedSerialsModal.material_code} • Bin {selectedSerialsModal.bin_code}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setSelectedSerialsModal(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {selectedSerialsModal.serials && selectedSerialsModal.serials.length > 0 ? (
                selectedSerialsModal.serials.map((sn, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-md border border-border/60 bg-muted/20 px-3 py-1.5 font-mono text-xs"
                  >
                    <span className="font-bold text-primary">{sn}</span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-sans font-semibold">
                      ✓ Active
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground italic py-4 text-center">
                  No serial records linked to this line.
                </p>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-border/60">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setSelectedSerialsModal(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
