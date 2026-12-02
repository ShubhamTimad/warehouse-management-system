import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  ClipboardCheck,
  FileDown,
  PackageX,
  ShieldAlert,
  X,
} from "lucide-react";
import { AdminPillBadge } from "@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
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
import { downloadXlsx } from "@/features/inbound/inbound-shared";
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

function summarizeQtyByUom(items, qtyKey) {
  const map = new Map();
  for (const item of items) {
    const val = Number(item?.[qtyKey]) || 0;
    const uom = String(item?.uom || "EA").trim() || "EA";
    map.set(uom, Number(((map.get(uom) || 0) + val).toFixed(3)));
  }
  return Array.from(map.entries()).map(([uom, qty]) => formatQuantityWithUom(qty, uom));
}

function computeGrInspectionStatus(items) {
  if (!items.length) return "PENDING";
  const allPending = items.every((i) => i.status === "PENDING");
  if (allPending) return "PENDING";

  const allAccepted = items.every((i) => i.status === "ACCEPTED");
  if (allAccepted) return "ACCEPTED";

  const allRejected = items.every((i) => i.status === "REJECTED");
  if (allRejected) return "REJECTED";

  // Mixed acceptances/rejections, partial lines, or partial line completion => Partial
  return "PARTIAL_ACCEPTED";
}

function groupInspectionsByGr(inspections = []) {
  const groupsMap = new Map();
  for (const item of inspections) {
    const key = String(item.document_id || item.document_no || item.id);
    if (!groupsMap.has(key)) {
      groupsMap.set(key, []);
    }
    groupsMap.get(key).push(item);
  }

  const groups = [];
  for (const [key, rawItems] of groupsMap.entries()) {
    const items = [...rawItems].sort((a, b) => {
      const lineDiff = (Number(a.line_no) || 0) - (Number(b.line_no) || 0);
      if (lineDiff !== 0) return lineDiff;
      return String(a.inspection_no || "").localeCompare(String(b.inspection_no || ""), undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });

    const lead = items[0];
    const pendingItems = items.filter((i) => i.status === "PENDING");
    const completedItems = items.filter((i) => i.status !== "PENDING");
    const groupStatus = computeGrInspectionStatus(items);
    const allPending = pendingItems.length === items.length;
    const hasAnyRejection = items.some((i) => Number(i.rejected_qty) > 0);
    const returnDocs = Array.from(
      new Set(items.map((i) => i.supplier_return_document_no).filter(Boolean)),
    );
    const uniqueMaterialCodes = Array.from(
      new Set(items.map((i) => i.material_code).filter(Boolean)),
    );
    const materialSummary =
      items.length === 1
        ? uniqueMaterialCodes[0] || "—"
        : `${items.length} Items (${uniqueMaterialCodes.slice(0, 2).join(", ")}${uniqueMaterialCodes.length > 2 ? ", …" : ""})`;

    const latestTime = Math.max(
      ...items.map((i) => (i.created_at ? new Date(i.created_at).getTime() : 0)),
      0,
    );
    const inspectedItemsWithTime = completedItems.filter((i) => i.inspected_at);
    const latestInspectedItem = inspectedItemsWithTime.sort(
      (a, b) => new Date(b.inspected_at).getTime() - new Date(a.inspected_at).getTime(),
    )[0] || completedItems[0] || lead;

    groups.push({
      id: key,
      document_id: lead.document_id,
      document_no: lead.document_no,
      po_no: lead.po_no || lead.reference_no || "",
      supplier_name: lead.supplier_name || lead.supplier_code || "",
      supplier_code: lead.supplier_code || "",
      warehouse_code: lead.warehouse_code || "",
      plant_code: lead.plant_code || "",
      inspection_no: lead.inspection_no,
      inspectionNoSummary:
        items.length === 1 ? lead.inspection_no : `${lead.inspection_no} (+${items.length - 1})`,
      items,
      pendingItems,
      completedItems,
      status: groupStatus,
      allPending,
      hasAnyRejection,
      returnDocs,
      uniqueMaterialCodes,
      materialSummary,
      materialTooltip: items.map((i) => `${i.material_code} (${i.received_qty} ${i.uom})`).join(", "),
      receivedSummary: summarizeQtyByUom(items, "received_qty").join(", "),
      acceptedSummary: allPending ? "—" : summarizeQtyByUom(completedItems.length ? completedItems : items, "accepted_qty").join(", "),
      rejectedSummary: allPending ? "—" : summarizeQtyByUom(completedItems.length ? completedItems : items, "rejected_qty").join(", "),
      inspected_by_name: latestInspectedItem?.inspected_by_name || null,
      inspected_at: latestInspectedItem?.inspected_at || null,
      remarks: completedItems.find((i) => i.remarks)?.remarks || "",
      latestTime,
    });
  }

  return groups.sort((a, b) => {
    if (b.latestTime !== a.latestTime) return b.latestTime - a.latestTime;
    return String(b.document_no || "").localeCompare(String(a.document_no || ""), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });
}

function LineStatusBadge({ status }) {
  if (status === "PENDING") return <AdminPillBadge variant="warning">Pending</AdminPillBadge>;
  if (status === "ACCEPTED") return <AdminPillBadge variant="success">Accepted</AdminPillBadge>;
  if (status === "REJECTED") return <AdminPillBadge variant="danger">Rejected</AdminPillBadge>;
  return <AdminPillBadge variant="secondary">Partial</AdminPillBadge>;
}

export function QualityInspectionSection({
  inspections = [],
  working = null,
  canInspect = true,
  onSubmitInspection,
  onSubmitBatchInspection,
  onNavigateToPage,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState(false);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  // Per-GR Multi-Line Inspection Form State: { [inspectionId]: { acceptedQty, rejectedQty, rejectionReason, customRejectionReason } }
  const [lineFormMap, setLineFormMap] = useState({});
  const [autoCreateSupplierReturn, setAutoCreateSupplierReturn] = useState(true);
  const [remarks, setRemarks] = useState("");
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);
  const [coaVerified, setCoaVerified] = useState(true);
  const [returnPdfLoading, setReturnPdfLoading] = useState(false);

  // Group all inspections by GR document
  const grGroups = useMemo(() => groupInspectionsByGr(inspections), [inspections]);

  const selectedGroup = useMemo(() => {
    if (!selectedGroupId) return null;
    return grGroups.find((g) => g.id === selectedGroupId) || null;
  }, [grGroups, selectedGroupId]);

  // Status Filtered GR Groups
  const statusFilteredGroups = useMemo(() => {
    return grGroups.filter((group) => {
      if (statusFilter === "PENDING") return group.pendingItems.length > 0;
      if (statusFilter === "ACCEPTED") return group.status === "ACCEPTED";
      if (statusFilter === "REJECTED") return group.status === "REJECTED" || group.hasAnyRejection;
      if (statusFilter === "PARTIAL") return group.status === "PARTIAL_ACCEPTED";
      return true;
    });
  }, [grGroups, statusFilter]);

  // Search Filtered GR Groups
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return statusFilteredGroups;
    const q = searchQuery.toLowerCase().trim();
    return statusFilteredGroups.filter((group) => {
      return (
        group.document_no?.toLowerCase().includes(q) ||
        group.po_no?.toLowerCase().includes(q) ||
        group.supplier_name?.toLowerCase().includes(q) ||
        group.supplier_code?.toLowerCase().includes(q) ||
        group.items.some(
          (item) =>
            item.inspection_no?.toLowerCase().includes(q) ||
            item.material_code?.toLowerCase().includes(q) ||
            item.material_name?.toLowerCase().includes(q) ||
            item.supplier_return_document_no?.toLowerCase().includes(q),
        )
      );
    });
  }, [statusFilteredGroups, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  const paginatedGroups = useMemo(() => {
    return filteredGroups.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredGroups, page, pageSize]);

  function exportList() {
    downloadXlsx(
      "quality-inspections.xlsx",
      [
        "Sr. No.",
        "Inspection No",
        "GR No.",
        "PO No",
        "Materials",
        "Line Count",
        "Supplier",
        "Received Qty",
        "Accepted Qty",
        "Rejected Qty",
        "Return Order(s)",
        "Status",
      ],
      filteredGroups.map((group, idx) => [
        idx + 1,
        group.inspectionNoSummary,
        group.document_no,
        group.po_no,
        group.uniqueMaterialCodes.join(", "),
        group.items.length,
        group.supplier_name,
        group.receivedSummary,
        group.acceptedSummary,
        group.rejectedSummary,
        group.returnDocs.join(", "),
        group.status,
      ]),
      "Quality Inspections",
    );
  }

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

  function openInspectionModal(group) {
    setSelectedGroupId(group.id);
    const initialMap = {};
    for (const item of group.pendingItems) {
      const recv = Number(item.received_qty) || 0;
      initialMap[item.id] = {
        acceptedQty: String(recv),
        rejectedQty: "0",
        rejectionReason: REJECTION_REASONS[0],
        customRejectionReason: "",
      };
    }
    setLineFormMap(initialMap);
    setAutoCreateSupplierReturn(true);
    setRemarks("");
    setChecklist(DEFAULT_CHECKLIST);
    setCoaVerified(true);
    setIsInspectModalOpen(true);
  }

  function openDetailDrawer(group) {
    setSelectedGroupId(group.id);
    setIsDetailDrawerOpen(true);
  }

  function updateLineField(item, updates) {
    setLineFormMap((prev) => ({
      ...prev,
      [item.id]: {
        ...(prev[item.id] || {
          acceptedQty: String(item.received_qty || 0),
          rejectedQty: "0",
          rejectionReason: REJECTION_REASONS[0],
          customRejectionReason: "",
        }),
        ...updates,
      },
    }));
  }

  function handleLineAcceptedChange(item, val) {
    const recv = Number(item.received_qty) || 0;
    const acc = Number(val);
    const next = { acceptedQty: val };
    if (val !== "" && !isNaN(acc) && acc >= 0 && acc <= recv) {
      next.rejectedQty = String(Number((recv - acc).toFixed(3)));
    }
    updateLineField(item, next);
  }

  function handleLineRejectedChange(item, val) {
    const recv = Number(item.received_qty) || 0;
    const rej = Number(val);
    const next = { rejectedQty: val };
    if (val !== "" && !isNaN(rej) && rej >= 0 && rej <= recv) {
      next.acceptedQty = String(Number((recv - rej).toFixed(3)));
    }
    updateLineField(item, next);
  }

  function toggleChecklistItem(id) {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, passed: !item.passed } : item,
      ),
    );
  }

  const pendingLines = selectedGroup?.pendingItems || [];
  const lineValidation = useMemo(() => {
    let allValid = pendingLines.length > 0;
    let totalRejectedLines = 0;
    const rejectedByUom = new Map();

    for (const item of pendingLines) {
      const entry = lineFormMap[item.id] || {};
      const recvNum = Number(item.received_qty) || 0;
      const accNum = Number(entry.acceptedQty);
      const rejNum = Number(entry.rejectedQty);
      const numbersValid =
        entry.acceptedQty !== "" &&
        entry.rejectedQty !== "" &&
        !isNaN(accNum) &&
        !isNaN(rejNum) &&
        accNum >= 0 &&
        rejNum >= 0 &&
        Math.abs(accNum + rejNum - recvNum) < 0.0001;
      const reasonValid =
        !(rejNum > 0) ||
        (entry.rejectionReason !== "Other Quality Defect"
          ? Boolean(entry.rejectionReason)
          : Boolean((entry.customRejectionReason || "").trim()));

      if (!numbersValid || !reasonValid) {
        allValid = false;
      }
      if (!isNaN(rejNum) && rejNum > 0) {
        totalRejectedLines += 1;
        const uom = String(item.uom || "EA").trim() || "EA";
        rejectedByUom.set(uom, Number(((rejectedByUom.get(uom) || 0) + rejNum).toFixed(3)));
      }
    }

    const rejectedSummaryText = Array.from(rejectedByUom.entries())
      .map(([uom, qty]) => formatQuantityWithUom(qty, uom))
      .join(", ");

    return {
      allValid,
      totalRejectedLines,
      rejectedSummaryText,
    };
  }, [pendingLines, lineFormMap]);

  async function handleSubmit() {
    if (!selectedGroup || !pendingLines.length || !lineValidation.allValid) return;

    const batchItems = pendingLines.map((item) => {
      const entry = lineFormMap[item.id] || {};
      const acc = Number(entry.acceptedQty) || 0;
      const rej = Number(entry.rejectedQty) || 0;
      const reason =
        entry.rejectionReason === "Other Quality Defect"
          ? (entry.customRejectionReason || "").trim()
          : entry.rejectionReason;
      return {
        inspection_id: item.id,
        accepted_qty: acc,
        rejected_qty: rej,
        rejection_reason: rej > 0 ? reason || "Quality Inspection Rejection" : null,
        rejection_bin_code: null,
      };
    });

    if (onSubmitBatchInspection) {
      await onSubmitBatchInspection({
        items: batchItems,
        auto_create_supplier_return: autoCreateSupplierReturn,
        remarks: remarks.trim() || null,
        checklist,
        certificate_of_analysis: coaVerified,
      });
    } else if (onSubmitInspection && batchItems.length === 1) {
      const single = batchItems[0];
      await onSubmitInspection(single.inspection_id, {
        accepted_qty: single.accepted_qty,
        rejected_qty: single.rejected_qty,
        rejection_reason: single.rejection_reason,
        rejection_bin_code: null,
        auto_create_supplier_return: autoCreateSupplierReturn,
        remarks: remarks.trim() || null,
        checklist,
        certificate_of_analysis: coaVerified,
      });
    }
    setIsInspectModalOpen(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        {/* Status tabs */}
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

        {/* Toolbar */}
        <InboundListToolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          filteredCount={filteredGroups.length}
          totalCount={statusFilteredGroups.length}
          placeholder="Search by GR No., Inspection No., Material Code ..."
          onExport={exportList}
        />

        {/* Per-GR Table */}
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="!text-[13px] w-14">
                Sr. No.
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px]">
                GR No.
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px]">
                Inspection No.
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px]">
                Materials
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] !text-left">
                Received Qty
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] !text-left">
                Accepted Qty
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] !text-left">
                Rejected Qty
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px] text-center">
                Status
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px]">Action</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredGroups.length === 0 ? (
              <AdminTableEmptyRow colSpan={9}>
                No quality inspection lots found.
              </AdminTableEmptyRow>
            ) : (
              paginatedGroups.map((group, idx) => {
                const hasPending = group.pendingItems.length > 0;
                return (
                  <AdminTableBodyRow
                    key={group.id}
                    interactive={false}
                  >
                    <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                      {(page - 1) * pageSize + idx + 1}
                    </AdminTableCell>
                    <AdminTableCell className="font-medium text-foreground">
                      {group.document_no}
                    </AdminTableCell>
                    <AdminTableCell className="font-normal text-foreground">
                      {group.inspectionNoSummary}
                    </AdminTableCell>
                    <AdminTableCell
                      className="font-normal text-foreground max-w-[240px] truncate"
                      title={group.materialTooltip}
                    >
                      {group.materialSummary}
                    </AdminTableCell>
                    <AdminTableCell className="text-left font-normal text-foreground">
                      {group.receivedSummary}
                    </AdminTableCell>
                    <AdminTableCell className="text-left font-normal text-foreground">
                      {group.acceptedSummary}
                    </AdminTableCell>
                    <AdminTableCell className="text-left font-normal text-foreground">
                      {group.rejectedSummary}
                    </AdminTableCell>
                    <AdminTableCell className="text-center">
                      <LineStatusBadge status={group.status} />
                    </AdminTableCell>
                    <AdminTableCell className="text-left">
                      <div className="flex items-center gap-1.5">
                        {hasPending ? (
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 bg-blue-600 hover:bg-blue-700 text-white text-xs px-2.5 shadow-2xs font-medium"
                            onClick={(e) => {
                              e.stopPropagation();
                              openInspectionModal(group);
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
                              openDetailDrawer(group);
                            }}
                          >
                            Details
                          </Button>
                        )}
                      </div>
                    </AdminTableCell>
                  </AdminTableBodyRow>
                );
              })
            )}
          </TableBody>
        </Table>
        <AdminTablePagination
          page={page}
          totalPages={totalPages}
          total={filteredGroups.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </AdminDataTable>

      {/* PER-GR MULTI-LINE INSPECTION MODAL */}
      {isInspectModalOpen && selectedGroup ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-5 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-border/70 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-border/70 bg-muted/60 px-2 py-0.5 text-xs font-bold text-foreground">
                    {selectedGroup.document_no}
                  </span>
                  <h3 className="text-base font-semibold text-foreground">
                    Perform GR Quality Inspection ({pendingLines.length} Line Item{pendingLines.length === 1 ? "" : "s"})
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Inspect each material line item received under {selectedGroup.document_no} and record accepted / rejected quantities.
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

            {/* GR Summary Box */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/80 bg-muted/20 p-3.5 text-xs sm:grid-cols-4">
              <div>
                <span className="text-muted-foreground block">GR No.:</span>
                <span className="font-semibold text-foreground">{selectedGroup.document_no}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">PO No.:</span>
                <span className="font-semibold text-foreground">{selectedGroup.po_no || "—"}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Supplier:</span>
                <span className="font-semibold text-foreground truncate block">
                  {selectedGroup.supplier_name || "—"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Total Received:</span>
                <span className="font-bold text-foreground">{selectedGroup.receivedSummary}</span>
              </div>
            </div>

            {/* Line-by-line inspection rows */}
            <div className="space-y-3">
              <label className="text-xs font-semibold text-foreground block">
                Line Items Quantity Disposition:
              </label>

              {pendingLines.map((item) => {
                const entry = lineFormMap[item.id] || {
                  acceptedQty: String(item.received_qty || 0),
                  rejectedQty: "0",
                  rejectionReason: REJECTION_REASONS[0],
                  customRejectionReason: "",
                };
                const recvNum = Number(item.received_qty) || 0;
                const accNum = Number(entry.acceptedQty);
                const rejNum = Number(entry.rejectedQty);
                const isBalanced =
                  entry.acceptedQty !== "" &&
                  entry.rejectedQty !== "" &&
                  !isNaN(accNum) &&
                  !isNaN(rejNum) &&
                  accNum >= 0 &&
                  rejNum >= 0 &&
                  Math.abs(accNum + rejNum - recvNum) < 0.0001;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/80 bg-background p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-bold text-muted-foreground">
                            Line {item.line_no}
                          </span>
                          <span className="font-mono text-sm font-bold text-foreground">
                            {item.material_code}
                          </span>
                          {item.batch_code ? (
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              Batch: {item.batch_code}
                            </span>
                          ) : null}
                        </div>
                        {item.material_name ? (
                          <p className="text-xs text-muted-foreground mt-0.5">{item.material_name}</p>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          Recv: {formatQuantityWithUom(item.received_qty, item.uom)}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="h-6 px-2 text-[11px]"
                          onClick={() =>
                            updateLineField(item, {
                              acceptedQty: String(recvNum),
                              rejectedQty: "0",
                            })
                          }
                        >
                          Accept All
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="h-6 px-2 text-[11px] text-destructive hover:text-destructive"
                          onClick={() =>
                            updateLineField(item, {
                              acceptedQty: "0",
                              rejectedQty: String(recvNum),
                            })
                          }
                        >
                          Reject All
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-foreground block">
                          Accepted Qty ({item.uom})
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={recvNum}
                          step="any"
                          value={entry.acceptedQty}
                          onChange={(e) => handleLineAcceptedChange(item, e.target.value)}
                          className="h-9 font-mono font-medium text-sm text-foreground bg-background"
                          placeholder="0"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-foreground block">
                          Rejected Qty ({item.uom})
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={recvNum}
                          step="any"
                          value={entry.rejectedQty}
                          onChange={(e) => handleLineRejectedChange(item, e.target.value)}
                          className="h-9 font-mono font-medium text-sm text-foreground bg-background"
                          placeholder="0"
                        />
                      </div>
                    </div>

                    {!isBalanced ? (
                      <p className="text-xs font-medium text-destructive">
                        Accepted + Rejected must equal {recvNum} {item.uom}.
                      </p>
                    ) : null}

                    {!isNaN(rejNum) && rejNum > 0 ? (
                      <div className="rounded-lg border border-border/70 bg-muted/20 p-3 space-y-2">
                        <div>
                          <label className="text-2xs font-semibold text-muted-foreground block mb-1">
                            Reason for Rejection <span className="text-destructive font-bold">*</span>:
                          </label>
                          <select
                            value={entry.rejectionReason}
                            onChange={(e) =>
                              updateLineField(item, { rejectionReason: e.target.value })
                            }
                            className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-hidden"
                          >
                            {REJECTION_REASONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>

                        {entry.rejectionReason === "Other Quality Defect" ? (
                          <Input
                            value={entry.customRejectionReason}
                            onChange={(e) =>
                              updateLineField(item, { customRejectionReason: e.target.value })
                            }
                            placeholder="Describe specific defect or tolerance failure"
                            className="h-9 text-xs"
                          />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {selectedGroup.completedItems.length > 0 ? (
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-1.5 text-xs">
                  <p className="font-semibold text-muted-foreground">
                    Already Inspected Lines ({selectedGroup.completedItems.length}):
                  </p>
                  {selectedGroup.completedItems.map((done) => (
                    <div
                      key={done.id}
                      className="flex items-center justify-between gap-2 text-foreground"
                    >
                      <span className="font-mono">
                        Line {done.line_no} • {done.material_code}
                      </span>
                      <span>
                        Acc: {formatQuantityWithUom(done.accepted_qty, done.uom)} | Rej:{" "}
                        {formatQuantityWithUom(done.rejected_qty, done.uom)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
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

            {/* Consolidated Supplier Return Checkbox */}
            {lineValidation.totalRejectedLines > 0 ? (
              <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <ShieldAlert className="size-4 text-muted-foreground" />
                  <span>Vendor Return Order Settings</span>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoCreateSupplierReturn}
                    onChange={(e) => setAutoCreateSupplierReturn(e.target.checked)}
                    className="size-4 rounded border-border text-primary focus:ring-primary"
                  />
                  <span>
                    Automatically create <strong>Return to Vendor (Supplier Return)</strong> order covering{" "}
                    {lineValidation.totalRejectedLines} rejected line(s) ({lineValidation.rejectedSummaryText})
                  </span>
                </label>
              </div>
            ) : null}

            {/* Remarks */}
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Remark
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
                disabled={!lineValidation.allValid || working === "submit-quality-inspection"}
                onClick={() => void handleSubmit()}
              >
                {working === "submit-quality-inspection"
                  ? "Submitting..."
                  : `Submit (${pendingLines.length} Line${pendingLines.length === 1 ? "" : "s"})`}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* PER-GR DETAIL DRAWER */}
      {isDetailDrawerOpen && selectedGroup ? (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-xs">
          <div className="h-full w-full max-w-xl bg-card p-6 shadow-2xl border-l border-border space-y-5 animate-in slide-in-from-right overflow-y-auto">
            <div className="flex items-start justify-between border-b border-border/70 pb-3">
              <div>
                <span className="rounded-md border border-border/70 bg-muted/60 px-2 py-0.5 text-xs font-bold text-foreground">
                  {selectedGroup.document_no}
                </span>
                <h3 className="text-base font-semibold text-foreground mt-1">
                  GR Quality Inspection Details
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
                  Overall GR Status
                </span>
                {selectedGroup.status === "ACCEPTED" ? (
                  <AdminPillBadge variant="success">Accepted</AdminPillBadge>
                ) : selectedGroup.status === "REJECTED" ? (
                  <AdminPillBadge variant="danger">Rejected</AdminPillBadge>
                ) : selectedGroup.status === "PENDING" ? (
                  <AdminPillBadge variant="warning">Pending</AdminPillBadge>
                ) : (
                  <AdminPillBadge variant="secondary">Partial</AdminPillBadge>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-center">
                <div>
                  <p className="text-2xs text-muted-foreground">Received Qty</p>
                  <p className="text-sm font-bold text-foreground">{selectedGroup.receivedSummary}</p>
                </div>
                <div>
                  <p className="text-2xs text-muted-foreground">Accepted Qty</p>
                  <p className="text-sm font-bold text-foreground">{selectedGroup.acceptedSummary}</p>
                </div>
                <div>
                  <p className="text-2xs text-muted-foreground">Rejected Qty</p>
                  <p className="text-sm font-bold text-foreground">{selectedGroup.rejectedSummary}</p>
                </div>
              </div>
            </div>

            {/* Traceability */}
            <div className="space-y-2 text-xs">
              <h4 className="font-semibold text-foreground">Traceability</h4>
              <div className="space-y-1.5 rounded-xl border border-border/70 p-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">GR No.:</span>
                  <span className="font-medium text-foreground">{selectedGroup.document_no}</span>
                </div>
                {selectedGroup.po_no ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">PO No.:</span>
                    <span className="font-medium text-foreground">{selectedGroup.po_no}</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Line Items:</span>
                  <span className="font-medium text-foreground">{selectedGroup.items.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Supplier:</span>
                  <span className="font-medium text-foreground">{selectedGroup.supplier_name || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Inspected By:</span>
                  <span className="font-medium text-foreground">
                    {selectedGroup.inspected_by_name || "QA Operator"}
                  </span>
                </div>
                {selectedGroup.inspected_at ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Inspected At:</span>
                    <span className="font-medium text-foreground">
                      {formatDate(selectedGroup.inspected_at)}
                    </span>
                  </div>
                ) : null}
                {selectedGroup.remarks ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground shrink-0">Remark:</span>
                    <span className="font-medium text-foreground text-right">
                      {selectedGroup.remarks}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Line Items Breakdown */}
            <div className="space-y-2 text-xs">
              <h4 className="font-semibold text-foreground">
                Material Line Items ({selectedGroup.items.length})
              </h4>
              <div className="space-y-2">
                {selectedGroup.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/70 bg-background p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-bold text-muted-foreground">
                          Line {item.line_no}
                        </span>
                        <span className="font-mono font-bold text-foreground truncate">
                          {item.material_code}
                        </span>
                      </div>
                      <LineStatusBadge status={item.status} />
                    </div>
                    {item.material_name ? (
                      <p className="text-2xs text-muted-foreground truncate">{item.material_name}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground border-t border-border/50">
                      <span>Recv: <strong className="text-foreground">{formatQuantityWithUom(item.received_qty, item.uom)}</strong></span>
                      <span>Acc: <strong className="text-foreground">{formatQuantityWithUom(item.accepted_qty, item.uom)}</strong></span>
                      <span>Rej: <strong className="text-foreground">{formatQuantityWithUom(item.rejected_qty, item.uom)}</strong></span>
                    </div>
                    {Number(item.rejected_qty) > 0 && item.rejection_reason ? (
                      <p className="text-[11px] text-destructive font-medium">
                        Reason: {item.rejection_reason}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            {/* Supplier Return Details */}
            {selectedGroup.hasAnyRejection ? (
              <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-2 text-xs">
                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                  <PackageX className="size-4 text-muted-foreground" />
                  Supplier Return Details
                </h4>
                {selectedGroup.returnDocs.length > 0 ? (
                  <div className="space-y-1.5">
                    {selectedGroup.returnDocs.map((docNo) => (
                      <div key={docNo} className="flex items-center justify-between pt-1 gap-2">
                        <span className="truncate">
                          <strong className="text-foreground">Return Document:</strong>{" "}
                          <span className="text-foreground font-semibold">{docNo}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            className="h-6 px-2 text-xs font-semibold gap-1 text-primary hover:text-primary shadow-2xs"
                            onClick={() => handleDownloadReturnPdf(docNo)}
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
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No supplier return document was auto-created for this GR.</p>
                )}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
