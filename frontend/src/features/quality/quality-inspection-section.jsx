import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  Filter,
  PackageCheck,
  PackageMinus,
  PackageX,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { AdminPanel, AdminPillBadge } from "@/components/layout/admin-ui";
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
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from "@/pages/workspace/workspace-shared";

const REJECTION_REASONS = [
  "Packaging Damaged",
  "Failed Quality Specification",
  "Dimensional / Weight Mismatch",
  "Expired / Shelf Life Exceeded",
  "Physical Contamination / Foreign Material",
  "Incorrect Material / Supplier Mislabel",
  "Missing Certificate of Analysis (CoA)",
  "Other Quality Defect",
];

const DEFAULT_CHECKLIST = [
  { id: "c1", label: "Visual Appearance & Surface Cleanliness", passed: true },
  { id: "c2", label: "Packaging Integrity & Security Seal", passed: true },
  { id: "c3", label: "Dimensional, Label & Weight Verification", passed: true },
  { id: "c4", label: "Certificate of Analysis (CoA) Verification", passed: true },
];

export function QualityInspectionSection({
  inspections = [],
  bins = [],
  working = null,
  canInspect = true,
  onSubmitInspection,
  onNavigateToPage,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedInspection, setSelectedInspection] = useState(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState(false);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  // Inspection Form State
  const [acceptedQty, setAcceptedQty] = useState("");
  const [rejectedQty, setRejectedQty] = useState("");
  const [rejectionReason, setRejectionReason] = useState(REJECTION_REASONS[0]);
  const [customRejectionReason, setCustomRejectionReason] = useState("");
  const [rejectionBinCode, setRejectionBinCode] = useState("QA-REJECT");
  const [autoCreateSupplierReturn, setAutoCreateSupplierReturn] = useState(true);
  const [remarks, setRemarks] = useState("");
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);
  const [coaVerified, setCoaVerified] = useState(true);

  // Metrics
  const stats = useMemo(() => {
    const total = inspections.length;
    const pending = inspections.filter((i) => i.status === "PENDING").length;
    const accepted = inspections.filter((i) => i.status === "ACCEPTED").length;
    const rejected = inspections.filter(
      (i) => i.status === "REJECTED" || i.status === "PARTIAL_ACCEPTED",
    ).length;
    return { total, pending, accepted, rejected };
  }, [inspections]);

  // Filtered Inspections
  const filteredInspections = useMemo(() => {
    return inspections.filter((item) => {
      if (statusFilter === "PENDING" && item.status !== "PENDING") return false;
      if (statusFilter === "ACCEPTED" && item.status !== "ACCEPTED") return false;
      if (statusFilter === "REJECTED" && item.status !== "REJECTED") return false;
      if (statusFilter === "PARTIAL" && item.status !== "PARTIAL_ACCEPTED") return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        item.inspection_no?.toLowerCase().includes(q) ||
        item.document_no?.toLowerCase().includes(q) ||
        item.po_no?.toLowerCase().includes(q) ||
        item.reference_no?.toLowerCase().includes(q) ||
        item.material_code?.toLowerCase().includes(q) ||
        item.material_name?.toLowerCase().includes(q) ||
        item.supplier_name?.toLowerCase().includes(q) ||
        item.supplier_code?.toLowerCase().includes(q)
      );
    });
  }, [inspections, statusFilter, searchQuery]);

  function openInspectionModal(item) {
    setSelectedInspection(item);
    const recv = Number(item.received_qty) || 0;
    setAcceptedQty(String(recv));
    setRejectedQty("0");
    setRejectionReason(REJECTION_REASONS[0]);
    setCustomRejectionReason("");
    setRejectionBinCode("QA-REJECT");
    setAutoCreateSupplierReturn(true);
    setRemarks("");
    setChecklist(DEFAULT_CHECKLIST);
    setCoaVerified(true);
    setIsInspectModalOpen(true);
  }

  function openDetailDrawer(item) {
    setSelectedInspection(item);
    setIsDetailDrawerOpen(true);
  }

  function handleAcceptedChange(val) {
    setAcceptedQty(val);
    const recv = Number(selectedInspection?.received_qty) || 0;
    const acc = Number(val);
    if (!isNaN(acc) && acc >= 0 && acc <= recv) {
      setRejectedQty(String(Number((recv - acc).toFixed(3))));
    }
  }

  function handleRejectedChange(val) {
    setRejectedQty(val);
    const recv = Number(selectedInspection?.received_qty) || 0;
    const rej = Number(val);
    if (!isNaN(rej) && rej >= 0 && rej <= recv) {
      setAcceptedQty(String(Number((recv - rej).toFixed(3))));
    }
  }

  function toggleChecklistItem(id) {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, passed: !item.passed } : item,
      ),
    );
  }

  async function handleSubmit() {
    if (!selectedInspection) return;
    const acc = Number(acceptedQty) || 0;
    const rej = Number(rejectedQty) || 0;
    const reason =
      rejectionReason === "Other Quality Defect"
        ? customRejectionReason.trim()
        : rejectionReason;

    const payload = {
      accepted_qty: acc,
      rejected_qty: rej,
      rejection_reason: rej > 0 ? reason || "Quality Inspection Rejection" : null,
      rejection_bin_code: rej > 0 ? rejectionBinCode.trim() || "QA-REJECT" : null,
      auto_create_supplier_return: autoCreateSupplierReturn,
      remarks: remarks.trim() || null,
      checklist,
      certificate_of_analysis: coaVerified,
    };

    await onSubmitInspection(selectedInspection.id, payload);
    setIsInspectModalOpen(false);
  }

  const recvNum = Number(selectedInspection?.received_qty) || 0;
  const accNum = Number(acceptedQty) || 0;
  const rejNum = Number(rejectedQty) || 0;
  const isBalanceValid = Math.abs(accNum + rejNum - recvNum) < 0.0001 && accNum >= 0 && rejNum >= 0;

  return (
    <div className="space-y-5">
      {/* Top Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-3.5 shadow-2xs">
          <div className="flex size-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
            <ClipboardCheck className="size-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total Lots</p>
            <p className="text-lg font-bold text-foreground">{stats.total}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 shadow-2xs">
          <div className="flex size-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <AlertCircle className="size-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-amber-700/80 dark:text-amber-300/80">
              Pending Check
            </p>
            <p className="text-lg font-bold text-amber-900 dark:text-amber-200">
              {stats.pending}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 shadow-2xs">
          <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <PackageCheck className="size-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-emerald-700/80 dark:text-emerald-300/80">
              Accepted Stock
            </p>
            <p className="text-lg font-bold text-emerald-900 dark:text-emerald-200">
              {stats.accepted}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 shadow-2xs">
          <div className="flex size-10 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <PackageX className="size-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-rose-700/80 dark:text-rose-300/80">
              Rejected / Return
            </p>
            <p className="text-lg font-bold text-rose-900 dark:text-rose-200">
              {stats.rejected}
            </p>
          </div>
        </div>
      </div>

      {/* Main List Container */}
      <AdminPanel
        title="Quality Inspection Lots"
        description="Inspect received goods receipts, evaluate quality checks, accept or reject quantities, and route stock."
      >
        <div className="space-y-4 p-4">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search QI, GR No, PO No, Material..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-8 text-xs"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-muted/30 p-1">
              {[
                { key: "ALL", label: "All" },
                { key: "PENDING", label: `Pending (${stats.pending})` },
                { key: "ACCEPTED", label: "Accepted" },
                { key: "REJECTED", label: "Rejected" },
                { key: "PARTIAL", label: "Partial" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    statusFilter === tab.key
                      ? "bg-background text-foreground shadow-2xs font-semibold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <AdminDataTable>
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Inspection No.</AdminTableHeadCell>
                  <AdminTableHeadCell>GR / PO Reference</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>Supplier</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">Received</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">Accepted</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">Rejected</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-center">Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredInspections.length === 0 ? (
                  <AdminTableEmptyRow colSpan={9}>
                    No quality inspection lots found.
                  </AdminTableEmptyRow>
                ) : (
                  filteredInspections.map((item) => {
                    const isPending = item.status === "PENDING";
                    const isAccepted = item.status === "ACCEPTED";
                    const isRejected = item.status === "REJECTED";
                    const isPartial = item.status === "PARTIAL_ACCEPTED";

                    return (
                      <AdminTableBodyRow key={item.id}>
                        <AdminTableCell className="font-semibold text-foreground">
                          {item.inspection_no}
                        </AdminTableCell>

                        <AdminTableCell>
                          <div className="font-medium text-foreground">
                            {item.document_no}
                          </div>
                          {item.po_no ? (
                            <div className="text-2xs text-blue-600 dark:text-blue-400 font-mono">
                              PO: {item.po_no}
                            </div>
                          ) : item.reference_no ? (
                            <div className="text-2xs text-muted-foreground font-mono">
                              Ref: {item.reference_no}
                            </div>
                          ) : null}
                        </AdminTableCell>

                        <AdminTableCell>
                          <div className="font-medium text-foreground">
                            {item.material_code}
                          </div>
                          <div className="text-xs text-muted-foreground truncate max-w-[180px]">
                            {item.material_name}
                          </div>
                        </AdminTableCell>

                        <AdminTableCell>
                          <div className="text-xs text-foreground truncate max-w-[150px]">
                            {item.supplier_name || item.supplier_code || "—"}
                          </div>
                        </AdminTableCell>

                        <AdminTableCell className="text-right font-mono font-medium">
                          {formatQuantityWithUom(item.received_qty, item.uom)}
                        </AdminTableCell>

                        <AdminTableCell className="text-right font-mono text-emerald-600 font-medium">
                          {isPending
                            ? "—"
                            : formatQuantityWithUom(item.accepted_qty, item.uom)}
                        </AdminTableCell>

                        <AdminTableCell className="text-right font-mono text-rose-600 font-medium">
                          {isPending
                            ? "—"
                            : formatQuantityWithUom(item.rejected_qty, item.uom)}
                        </AdminTableCell>

                        <AdminTableCell className="text-center">
                          {isPending ? (
                            <AdminPillBadge variant="warning">
                              Pending
                            </AdminPillBadge>
                          ) : isAccepted ? (
                            <AdminPillBadge variant="success">
                              Accepted
                            </AdminPillBadge>
                          ) : isRejected ? (
                            <AdminPillBadge variant="danger">
                              Rejected
                            </AdminPillBadge>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-purple-50 px-2 py-0.5 text-2xs font-semibold text-purple-700 dark:bg-purple-950/50 dark:text-purple-300">
                              Partial Accepted
                            </span>
                          )}
                        </AdminTableCell>

                        <AdminTableCell className="text-right">
                          {isPending ? (
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 bg-blue-600 hover:bg-blue-700 text-white text-xs px-2.5 shadow-2xs font-medium"
                              onClick={() => openInspectionModal(item)}
                              disabled={!canInspect}
                            >
                              <ClipboardCheck className="mr-1 size-3.5" />
                              Inspect
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs px-2.5 font-medium"
                              onClick={() => openDetailDrawer(item)}
                            >
                              Details
                            </Button>
                          )}
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>
      </AdminPanel>

      {/* INSPECTION MODAL */}
      {isInspectModalOpen && selectedInspection ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-5 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-border/70 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-xs font-bold text-blue-600 dark:text-blue-400">
                    {selectedInspection.inspection_no}
                  </span>
                  <h3 className="text-base font-semibold text-foreground">
                    Perform Quality Inspection
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Record inspection outcome for received Goods Receipt line.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="size-8 p-0"
                onClick={() => setIsInspectModalOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Lot Summary Box */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/80 bg-muted/20 p-3.5 text-xs sm:grid-cols-4">
              <div>
                <span className="text-muted-foreground block">GR Number:</span>
                <span className="font-semibold text-foreground">
                  {selectedInspection.document_no}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">PO Number:</span>
                <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                  {selectedInspection.po_no || selectedInspection.reference_no || "—"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Material:</span>
                <span className="font-semibold text-foreground truncate block">
                  {selectedInspection.material_code}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Received Qty:</span>
                <span className="font-mono font-bold text-foreground">
                  {formatQuantityWithUom(selectedInspection.received_qty, selectedInspection.uom)}
                </span>
              </div>
            </div>

            {/* Quality Checklist */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground block">
                Quality Inspection Checkpoints:
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {checklist.map((c) => (
                  <label
                    key={c.id}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg border p-2.5 text-xs font-medium cursor-pointer transition-colors select-none",
                      c.passed
                        ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-950 dark:text-emerald-200"
                        : "border-rose-500/30 bg-rose-500/5 text-rose-950 dark:text-rose-200",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={c.passed}
                      onChange={() => toggleChecklistItem(c.id)}
                      className="size-4 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Quantity Split Inputs */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">
                  Quantity Disposition:
                </label>
                <span
                  className={cn(
                    "text-xs font-medium font-mono",
                    isBalanceValid ? "text-emerald-600" : "text-rose-600 font-bold",
                  )}
                >
                  Accepted ({accNum}) + Rejected ({rejNum}) = {accNum + rejNum} / {recvNum} {selectedInspection.uom}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Accepted Qty */}
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-xs">
                    <CheckCircle2 className="size-4" />
                    <span>Accepted Quantity ({selectedInspection.uom})</span>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    max={recvNum}
                    step="any"
                    value={acceptedQty}
                    onChange={(e) => handleAcceptedChange(e.target.value)}
                    className="h-9 border-emerald-500/30 bg-background font-mono font-bold text-sm text-emerald-700 dark:text-emerald-300"
                    placeholder="0"
                  />
                  <p className="text-2xs text-muted-foreground">
                    Enables label printing and routes to Putaway into available stock.
                  </p>
                </div>

                {/* Rejected Qty */}
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-semibold text-xs">
                    <XCircle className="size-4" />
                    <span>Rejected Quantity ({selectedInspection.uom})</span>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    max={recvNum}
                    step="any"
                    value={rejectedQty}
                    onChange={(e) => handleRejectedChange(e.target.value)}
                    className="h-9 border-rose-500/30 bg-background font-mono font-bold text-sm text-rose-700 dark:text-rose-300"
                    placeholder="0"
                  />
                  <p className="text-2xs text-muted-foreground">
                    Routes to Blocked Stock bin and triggers Return to Vendor.
                  </p>
                </div>
              </div>
            </div>

            {/* Rejection Details (Only if Rejected > 0) */}
            {rejNum > 0 ? (
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-300">
                  <ShieldAlert className="size-4" />
                  <span>Rejection & Vendor Return Settings</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-2xs font-semibold text-muted-foreground block mb-1">
                      Reason for Rejection:
                    </label>
                    <select
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-hidden"
                    >
                      {REJECTION_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-2xs font-semibold text-muted-foreground block mb-1">
                      Quarantine / Blocked Bin:
                    </label>
                    <Input
                      value={rejectionBinCode}
                      onChange={(e) => setRejectionBinCode(e.target.value.toUpperCase())}
                      className="h-9 text-xs font-mono"
                      placeholder="e.g. QA-REJECT"
                    />
                  </div>
                </div>

                {rejectionReason === "Other Quality Defect" ? (
                  <div>
                    <label className="text-2xs font-semibold text-muted-foreground block mb-1">
                      Specify Rejection Details:
                    </label>
                    <Input
                      value={customRejectionReason}
                      onChange={(e) => setCustomRejectionReason(e.target.value)}
                      placeholder="Describe specific defect or tolerance failure"
                      className="h-9 text-xs"
                    />
                  </div>
                ) : null}

                <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoCreateSupplierReturn}
                    onChange={(e) => setAutoCreateSupplierReturn(e.target.checked)}
                    className="size-4 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                  />
                  <span>
                    Automatically create <strong>Return to Vendor (Supplier Return)</strong> draft for {rejNum} {selectedInspection.uom}
                  </span>
                </label>
              </div>
            ) : null}

            {/* Remarks */}
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Inspector Remarks & Notes:
              </label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional inspection observations, lot notes, or QA certificate reference"
                className="w-full min-h-[60px] rounded-lg border border-input bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 border-t border-border/70 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsInspectModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-2xs"
                disabled={!isBalanceValid || working === "submit-quality-inspection"}
                onClick={() => void handleSubmit()}
              >
                {working === "submit-quality-inspection"
                  ? "Processing..."
                  : "Submit Inspection Decision"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* DETAIL DRAWER */}
      {isDetailDrawerOpen && selectedInspection ? (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-xs">
          <div className="h-full w-full max-w-lg bg-card p-6 shadow-2xl border-l border-border space-y-5 animate-in slide-in-from-right overflow-y-auto">
            <div className="flex items-start justify-between border-b border-border/70 pb-3">
              <div>
                <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-xs font-bold text-blue-600 dark:text-blue-400">
                  {selectedInspection.inspection_no}
                </span>
                <h3 className="text-base font-semibold text-foreground mt-1">
                  Inspection Details
                </h3>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="size-8 p-0"
                onClick={() => setIsDetailDrawerOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Status & Disposition Card */}
            <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Status
                </span>
                {selectedInspection.status === "ACCEPTED" ? (
                  <AdminPillBadge variant="success">Accepted</AdminPillBadge>
                ) : selectedInspection.status === "REJECTED" ? (
                  <AdminPillBadge variant="danger">Rejected</AdminPillBadge>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-purple-50 px-2 py-0.5 text-2xs font-semibold text-purple-700 dark:bg-purple-950/50 dark:text-purple-300">
                    Partial Accepted
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-center">
                <div>
                  <p className="text-2xs text-muted-foreground">Received</p>
                  <p className="text-sm font-bold font-mono text-foreground">
                    {formatQuantityWithUom(selectedInspection.received_qty, selectedInspection.uom)}
                  </p>
                </div>
                <div>
                  <p className="text-2xs text-emerald-600">Accepted</p>
                  <p className="text-sm font-bold font-mono text-emerald-600">
                    {formatQuantityWithUom(selectedInspection.accepted_qty, selectedInspection.uom)}
                  </p>
                </div>
                <div>
                  <p className="text-2xs text-rose-600">Rejected</p>
                  <p className="text-sm font-bold font-mono text-rose-600">
                    {formatQuantityWithUom(selectedInspection.rejected_qty, selectedInspection.uom)}
                  </p>
                </div>
              </div>
            </div>

            {/* Traceability */}
            <div className="space-y-2 text-xs">
              <h4 className="font-semibold text-foreground">Traceability</h4>
              <div className="space-y-1.5 rounded-xl border border-border/70 p-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">GR Document:</span>
                  <span className="font-medium text-foreground">{selectedInspection.document_no}</span>
                </div>
                {selectedInspection.po_no ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">PO Number:</span>
                    <span className="font-mono font-medium text-blue-600 dark:text-blue-400">
                      {selectedInspection.po_no}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Material:</span>
                  <span className="font-medium text-foreground">
                    {selectedInspection.material_code} - {selectedInspection.material_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Supplier:</span>
                  <span className="font-medium text-foreground">
                    {selectedInspection.supplier_name || selectedInspection.supplier_code || "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Inspected By:</span>
                  <span className="font-medium text-foreground">
                    {selectedInspection.inspected_by_name || "QA Operator"}
                  </span>
                </div>
                {selectedInspection.inspected_at ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Inspected At:</span>
                    <span className="font-medium text-foreground">
                      {formatDate(selectedInspection.inspected_at)}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* If Rejected: Supplier Return Link */}
            {Number(selectedInspection.rejected_qty) > 0 ? (
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 space-y-2 text-xs">
                <h4 className="font-semibold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                  <PackageX className="size-4 text-rose-600" />
                  Supplier Return Details
                </h4>
                <div className="space-y-1 text-muted-foreground">
                  <p>
                    <strong>Reason:</strong> {selectedInspection.rejection_reason || "Quality Rejection"}
                  </p>
                  <p>
                    <strong>Blocked Bin:</strong>{" "}
                    <span className="font-mono font-bold text-foreground">
                      {selectedInspection.rejection_bin_code || "QA-REJECT"}
                    </span>
                  </p>
                  {selectedInspection.supplier_return_document_no ? (
                    <div className="flex items-center justify-between pt-1">
                      <span>
                        <strong>Return Document:</strong>{" "}
                        <span className="font-mono text-rose-600 font-bold">
                          {selectedInspection.supplier_return_document_no}
                        </span>
                      </span>
                      {onNavigateToPage ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs text-blue-600"
                          onClick={() => {
                            setIsDetailDrawerOpen(false);
                            onNavigateToPage("supplier-return");
                          }}
                        >
                          View Return <ChevronRight className="size-3" />
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* If Accepted: Next Steps */}
            {Number(selectedInspection.accepted_qty) > 0 && onNavigateToPage ? (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 space-y-2 text-xs">
                <h4 className="font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <PackageCheck className="size-4 text-emerald-600" />
                  Accepted Stock Actions
                </h4>
                <p className="text-muted-foreground">
                  {formatQuantityWithUom(selectedInspection.accepted_qty, selectedInspection.uom)} passed quality inspection and is available for label printing and putaway.
                </p>
                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs flex-1"
                    onClick={() => {
                      setIsDetailDrawerOpen(false);
                      onNavigateToPage("label-print");
                    }}
                  >
                    Print Labels
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 text-xs flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => {
                      setIsDetailDrawerOpen(false);
                      onNavigateToPage("putaway");
                    }}
                  >
                    Go to Putaway
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
