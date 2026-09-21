import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FileDown,
  PackageCheck,
  PackageMinus,
  PackageX,
  RotateCcw,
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
import { InboundListToolbar } from "@/features/inbound/inbound-list-toolbar";
import { downloadCsv } from "@/features/inbound/inbound-shared";
import { issueReturnService } from "@/services/issueReturnService";
import { toast } from "sonner";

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

  // Status Filtered Inspections
  const statusFilteredInspections = useMemo(() => {
    return inspections.filter((item) => {
      if (statusFilter === "PENDING" && item.status !== "PENDING") return false;
      if (statusFilter === "ACCEPTED" && item.status !== "ACCEPTED") return false;
      if (
        statusFilter === "REJECTED" &&
        item.status !== "REJECTED" &&
        !(item.status === "PARTIAL_ACCEPTED" && Number(item.rejected_qty) > 0)
      )
        return false;
      if (statusFilter === "PARTIAL" && item.status !== "PARTIAL_ACCEPTED") return false;
      return true;
    });
  }, [inspections, statusFilter]);

  // Search Filtered Inspections
  const filteredInspections = useMemo(() => {
    if (!searchQuery.trim()) return statusFilteredInspections;
    const q = searchQuery.toLowerCase().trim();
    return statusFilteredInspections.filter((item) => {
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
  }, [statusFilteredInspections, searchQuery]);

  function exportList() {
    downloadCsv(
      "quality-inspections.csv",
      [
        "Inspection No",
        "GR Document",
        "PO No",
        "Material Code",
        "Material Name",
        "Supplier",
        "Received Qty",
        "Accepted Qty",
        "Rejected Qty",
        "UoM",
        "Status",
      ],
      filteredInspections.map((item) => [
        item.inspection_no,
        item.document_no,
        item.po_no || item.reference_no || "",
        item.material_code,
        item.material_name,
        item.supplier_name || item.supplier_code || "",
        item.received_qty,
        item.accepted_qty,
        item.rejected_qty,
        item.uom,
        item.status,
      ]),
    );
  }

  const [returnPdfLoading, setReturnPdfLoading] = useState(false);

  async function handleDownloadReturnPdf(documentNo) {
    if (!documentNo) return;
    try {
      setReturnPdfLoading(true);
      toast.info("Generating Return Order PDF...");
      await issueReturnService.downloadSupplierReturnPdfByNo(documentNo);
      toast.success("Return Order PDF downloaded successfully.");
    } catch (err) {
      toast.error(err?.message || "Failed to download Return Order PDF.");
    } finally {
      setReturnPdfLoading(false);
    }
  }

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
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        {/* Theme-matched segmented tabs without counts */}
        <div className="flex flex-wrap items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2">
          <div className="flex items-center gap-1">
            {[
              { id: "ALL", label: "All" },
              { id: "PENDING", label: "Pending" },
              { id: "ACCEPTED", label: "Accepted" },
              { id: "REJECTED", label: "Rejected" },
              { id: "PARTIAL", label: "Partial" },
            ].map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    "inline-flex items-center rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    isActive
                      ? "bg-background text-foreground shadow-sm border border-border/80"
                      : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Toolbar matching standard Inbound view */}
        <InboundListToolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          filteredCount={filteredInspections.length}
          totalCount={statusFilteredInspections.length}
          placeholder="Search GR no., supplier, plant, warehouse, or material"
          onExport={exportList}
        />

        {/* Table with single color and single font */}
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="!text-[13px]">
                Inspection No.
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px]">
                GR Number
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px]">
                Material
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] !text-left">
                Received
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] !text-left">
                Accepted
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] !text-left">
                Rejected
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] text-center">
                Status
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] w-16 text-right">
                Action
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredInspections.length === 0 ? (
              <AdminTableEmptyRow colSpan={8}>
                No quality inspection lots found.
              </AdminTableEmptyRow>
            ) : (
              filteredInspections.map((item) => {
                const isPending = item.status === "PENDING";
                const isAccepted = item.status === "ACCEPTED";
                const isRejected = item.status === "REJECTED";

                return (
                  <AdminTableBodyRow
                    key={item.id}
                    interactive={false}
                  >
                    <AdminTableCell className="font-medium text-foreground">
                      {item.inspection_no}
                    </AdminTableCell>

                    <AdminTableCell className="font-medium text-foreground">
                      {item.document_no}
                    </AdminTableCell>

                    <AdminTableCell className="font-medium text-foreground" title={item.material_name}>
                      {item.material_code}
                    </AdminTableCell>

                    <AdminTableCell className="text-left font-mono font-medium text-foreground">
                      {formatQuantityWithUom(item.received_qty, item.uom)}
                    </AdminTableCell>

                    <AdminTableCell className="text-left font-mono font-medium text-foreground">
                      {isPending
                        ? "—"
                        : formatQuantityWithUom(item.accepted_qty, item.uom)}
                    </AdminTableCell>

                    <AdminTableCell className="text-left font-mono font-medium text-foreground">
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
                        <AdminPillBadge variant="secondary">
                          Partial
                        </AdminPillBadge>
                      )}
                    </AdminTableCell>

                    <AdminTableCell className="text-left">
                      {isPending ? (
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 bg-blue-600 hover:bg-blue-700 text-white text-xs px-2.5 shadow-2xs font-medium"
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspectionModal(item);
                          }}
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
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetailDrawer(item);
                          }}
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
                    className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background p-2.5 text-xs font-medium text-foreground cursor-pointer transition-colors select-none hover:bg-muted/20"
                  >
                    <input
                      type="checkbox"
                      checked={c.passed}
                      onChange={() => toggleChecklistItem(c.id)}
                      className="size-4 rounded border-border text-primary focus:ring-primary"
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Quantity Split Inputs */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">
                  Quantity Disposition:
                </label>
                {!isBalanceValid ? (
                  <span className="text-xs font-medium text-destructive">
                    Accepted + Rejected must equal {recvNum} {selectedInspection.uom}
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Accepted Qty */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground block">
                    Accepted Quantity ({selectedInspection.uom})
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={recvNum}
                    step="any"
                    value={acceptedQty}
                    onChange={(e) => handleAcceptedChange(e.target.value)}
                    className="h-9 font-mono font-medium text-sm text-foreground bg-background"
                    placeholder="0"
                  />
                </div>

                {/* Rejected Qty */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground block">
                    Rejected Quantity ({selectedInspection.uom})
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={recvNum}
                    step="any"
                    value={rejectedQty}
                    onChange={(e) => handleRejectedChange(e.target.value)}
                    className="h-9 font-mono font-medium text-sm text-foreground bg-background"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            {/* Rejection Details (Only if Rejected > 0) */}
            {rejNum > 0 ? (
              <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <ShieldAlert className="size-4 text-muted-foreground" />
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
                    className="size-4 rounded border-border text-primary focus:ring-primary"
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
                  <AdminPillBadge variant="info">Partial Accepted</AdminPillBadge>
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
                  <p className="text-2xs text-muted-foreground">Accepted</p>
                  <p className="text-sm font-bold font-mono text-foreground">
                    {formatQuantityWithUom(selectedInspection.accepted_qty, selectedInspection.uom)}
                  </p>
                </div>
                <div>
                  <p className="text-2xs text-muted-foreground">Rejected</p>
                  <p className="text-sm font-bold font-mono text-foreground">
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
              <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-2 text-xs">
                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                  <PackageX className="size-4 text-muted-foreground" />
                  Supplier Return Details
                </h4>
                <div className="space-y-1 text-muted-foreground">
                  <p>
                    <strong className="text-foreground">Reason:</strong> {selectedInspection.rejection_reason || "Quality Rejection"}
                  </p>
                  <p>
                    <strong className="text-foreground">Blocked Bin:</strong>{" "}
                    <span className="font-mono font-bold text-foreground">
                      {selectedInspection.rejection_bin_code || "QA-REJECT"}
                    </span>
                  </p>
                  {selectedInspection.supplier_return_document_no ? (
                    <div className="flex items-center justify-between pt-1 gap-2">
                      <span className="truncate">
                        <strong className="text-foreground">Return Document:</strong>{" "}
                        <span className="font-mono text-foreground font-semibold">
                          {selectedInspection.supplier_return_document_no}
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="h-6 px-2 text-xs font-semibold gap-1 text-primary hover:text-primary shadow-2xs"
                          onClick={() => handleDownloadReturnPdf(selectedInspection.supplier_return_document_no)}
                          disabled={returnPdfLoading}
                          title="Download Return Order (PDF)"
                        >
                          <FileDown className="size-3" />
                          PDF
                        </Button>
                        {onNavigateToPage ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 px-2 text-xs text-blue-600 hover:text-blue-700"
                            onClick={() => {
                              setIsDetailDrawerOpen(false);
                              onNavigateToPage("supplier-return");
                            }}
                          >
                            View Return <ChevronRight className="size-3" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* If Accepted: Next Steps */}
            {Number(selectedInspection.accepted_qty) > 0 && onNavigateToPage ? (
              <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-2 text-xs">
                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                  <PackageCheck className="size-4 text-primary" />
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
                    className="h-7 text-xs flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-2xs"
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
