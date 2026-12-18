import { inspectionExportRows } from "./inspection-export-rows";
import { AppSelect } from "@/components/ui/select";
import { useDetailUrlParam } from "@/hooks/use-detail-url-param";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  ClipboardCheck,
  Eye,
  FileDown,
  PackageX,
  ShieldAlert,
  X,
} from "lucide-react";
import { PdfPreviewDialog } from "@/components/reports/pdf-preview-dialog";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailPageHeader,
} from "@/components/layout/admin-ui";
import { TransferInfoGrid } from "@/features/transfer/transfer-document-detail";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
  StatusFilterTabs,
} from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn, displayLineNo } from "@/lib/utils";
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
  { id: "c1", label: "Visual Appearance & Surface Cleanliness", passed: false },
  { id: "c2", label: "Packaging Integrity & Security Seal", passed: false },
  { id: "c3", label: "Dimensional, Label & Weight Verification", passed: false },
  { id: "c4", label: "Certificate of Analysis (CoA) Verification", passed: false },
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

    const latestTime = Math.max(
      ...items.map((i) => (i.created_at ? new Date(i.created_at).getTime() : 0)),
      0,
    );
    const inspectedItemsWithTime = completedItems.filter((i) => i.inspected_at);
    const latestInspectedItem = inspectedItemsWithTime.sort(
      (a, b) => new Date(b.inspected_at).getTime() - new Date(a.inspected_at).getTime(),
    )[0] || completedItems[0] || lead;

    const uniqueInspectionNos = Array.from(
      new Set(items.map((i) => i.inspection_no).filter(Boolean)),
    );

    groups.push({
      id: key,
      document_id: lead.document_id,
      document_no: lead.document_no,
      po_no: lead.po_no || lead.reference_no || "",
      supplier_name: lead.supplier_name || lead.supplier_code || "",
      supplier_code: lead.supplier_code || "",
      warehouse_code: lead.warehouse_code || "",
      plant_code: lead.plant_code || "",
      inspection_no: uniqueInspectionNos[0] || lead.inspection_no,
      inspectionNoSummary:
        uniqueInspectionNos.length <= 1
          ? uniqueInspectionNos[0] || lead.inspection_no
          : `${uniqueInspectionNos[0]} (+${uniqueInspectionNos.length - 1})`,
      items,
      pendingItems,
      completedItems,
      status: groupStatus,
      allPending,
      hasAnyRejection,
      returnDocs,
      uniqueMaterialCodes,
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
  if (status === "PENDING") return <AdminPillBadge tone="warning">Pending</AdminPillBadge>;
  if (status === "ACCEPTED") return <AdminPillBadge tone="success">Accepted</AdminPillBadge>;
  if (status === "REJECTED") return <AdminPillBadge tone="danger">Rejected</AdminPillBadge>;
  return <AdminPillBadge tone="neutral">Partial</AdminPillBadge>;
}

export function QualityInspectionSection({
  inspections = [],
  loading = false,
  working = null,
  canInspect = true,
  navResetKey,
  listPage,
  listTotal,
  listPageSize = 20,
  listStatus = "ALL",
  listSearch = "",
  onListPageChange,
  onListFilterChange,
  onLoadDocumentInspections,
  onSubmitInspection,
  onSubmitBatchInspection,
  onViewChange,
  onNavigateToPage,
}) {
  const serverPaged = typeof onListPageChange === "function";
  const [searchQuery, setSearchQuery] = useState(listSearch || "");
  const [statusFilter, setStatusFilter] = useState(listStatus || "ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const activePage = serverPaged ? Math.max(1, Number(listPage) || 1) : page;
  const activePageSize = serverPaged ? (listPageSize || 20) : pageSize;

  useEffect(() => {
    if (!serverPaged) setPage(1);
  }, [searchQuery, statusFilter, serverPaged]);

  const lastFilterRef = useRef({ status: listStatus || "ALL", search: listSearch || "" });
  useEffect(() => {
    if (!serverPaged || typeof onListFilterChange !== "function") return;
    const normalizedSearch = searchQuery.trim();
    const delayMs = normalizedSearch !== (lastFilterRef.current.search || "") ? 250 : 0;
    const timer = setTimeout(() => {
      if (
        lastFilterRef.current.status === statusFilter &&
        lastFilterRef.current.search === normalizedSearch
      ) {
        return;
      }
      lastFilterRef.current = { status: statusFilter, search: normalizedSearch };
      onListFilterChange({ status: statusFilter, search: normalizedSearch });
    }, delayMs);
    return () => clearTimeout(timer);
  }, [serverPaged, statusFilter, searchQuery, onListFilterChange]);

  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState(false);
  const [view, setView] = useState("list");
  const [detailDocumentLines, setDetailDocumentLines] = useState(null);

  useEffect(() => {
    setView("list");
    setSelectedGroupId(null);
    setDetailDocumentLines(null);
    onViewChange?.("list", null);
  }, [navResetKey]);

  // Per-GR Multi-Line Inspection Form State: { [inspectionId]: { acceptedQty, rejectedQty, rejectionReason, customRejectionReason } }
  const [lineFormMap, setLineFormMap] = useState({});
  const [autoCreateSupplierReturn, setAutoCreateSupplierReturn] = useState(true);
  const [remarks, setRemarks] = useState("");
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);
  const [coaVerified, setCoaVerified] = useState(true);
  const [returnPdfLoading, setReturnPdfLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState({ open: false, title: "", docNo: "", blob: null });

  // Group all inspections by GR document
  const grGroups = useMemo(() => groupInspectionsByGr(inspections), [inspections]);

  const selectedGroup = useMemo(() => {
    if (!selectedGroupId) return null;
    if (detailDocumentLines?.length) {
      const detailGroups = groupInspectionsByGr(detailDocumentLines);
      return (
        detailGroups.find(
          (g) =>
            String(g.id) === String(selectedGroupId) ||
            String(g.document_id) === String(selectedGroupId),
        ) ||
        detailGroups[0] ||
        null
      );
    }
    return grGroups.find((g) => g.id === selectedGroupId) || null;
  }, [grGroups, selectedGroupId, detailDocumentLines]);

  // Status Filtered GR Groups (client-side only when not server-paged)
  const statusFilteredGroups = useMemo(() => {
    if (serverPaged) return grGroups;
    return grGroups.filter((group) => {
      if (statusFilter === "ACCEPTED") return group.status === "ACCEPTED";
      if (statusFilter === "REJECTED") return group.status === "REJECTED";
      if (statusFilter === "PARTIAL") return group.status === "PARTIAL_ACCEPTED";
      return true;
    });
  }, [grGroups, statusFilter, serverPaged]);

  // Search Filtered GR Groups
  const filteredGroups = useMemo(() => {
    if (serverPaged) return statusFilteredGroups;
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
  }, [statusFilteredGroups, searchQuery, serverPaged]);

  const serverTotal = Number.isFinite(listTotal) ? listTotal : filteredGroups.length;
  const totalPages = Math.max(
    1,
    Math.ceil((serverPaged ? serverTotal : filteredGroups.length) / activePageSize),
  );
  const paginatedGroups = useMemo(() => {
    if (serverPaged) return filteredGroups;
    return filteredGroups.slice((activePage - 1) * activePageSize, activePage * activePageSize);
  }, [filteredGroups, activePage, activePageSize, serverPaged]);

  function exportList() {
    downloadXlsx(
      "quality-inspections.xlsx",
      ["Sr. No.", "Inspection No", "GR No.", "PO No", "Material Code", "Material Name", "Supplier", "Received Qty.", "Accepted Qty.", "Rejected Qty.", "UOM", "Return Order", "Status"],
      inspectionExportRows(filteredGroups),
      "Quality Inspections",
    );
  }

  async function handleViewReturnPdf(documentNo) {
    if (!documentNo) return;
    try {
      setReturnPdfLoading(true);
      const blob = await issueReturnService.getSupplierReturnPdfBlobByNo(documentNo);
      setPdfPreview({
        open: true,
        title: `Return Order — ${documentNo}`,
        docNo: documentNo,
        blob,
      });
    } catch (err) {
      toast.error(err?.message || "Failed to load Return Order PDF preview.");
    } finally {
      setReturnPdfLoading(false);
    }
  }

  async function handleDownloadReturnPdf(documentNo) {
    if (!documentNo) return;
    try {
      setReturnPdfLoading(true);
      toast.info("Generating Return Order PDF...");
      await issueReturnService.downloadSupplierReturnPdfByNo(documentNo);
      toast.success("Return Order PDF Downloaded Successfully.");
    } catch (err) {
      toast.error(err?.message || "Failed to download Return Order PDF.");
    } finally {
      setReturnPdfLoading(false);
    }
  }

  async function openInspectionModal(group) {
    let workingGroup = group;
    if (typeof onLoadDocumentInspections === "function" && group.document_id) {
      try {
        const lines = await onLoadDocumentInspections(group.document_id);
        if (Array.isArray(lines) && lines.length) {
          setDetailDocumentLines(lines);
          const refreshed = groupInspectionsByGr(lines);
          workingGroup = refreshed.find((g) => String(g.document_id) === String(group.document_id)) || refreshed[0] || group;
        }
      } catch (err) {
        toast.error(err?.message || "Failed to load inspection lines.");
        return;
      }
    }
    setSelectedGroupId(workingGroup.id);
    const initialMap = {};
    for (const item of workingGroup.pendingItems) {
      const recv = Number(item.received_qty) || 0;
      initialMap[item.id] = {
        acceptedQty: String(recv),
        rejectedQty: "0",
        rejectionReason: "",
        customRejectionReason: "",
      };
    }
    setLineFormMap(initialMap);
    setAutoCreateSupplierReturn(true);
    setRemarks("");
    setChecklist(DEFAULT_CHECKLIST.map((item) => ({ ...item })));
    setCoaVerified(true);
    setIsInspectModalOpen(true);
  }

  const { detailId, setDetailId, clearDetailId } = useDetailUrlParam("detail");

  async function openDetailView(group) {
    let workingGroup = group;
    if (typeof onLoadDocumentInspections === "function" && group.document_id) {
      try {
        const lines = await onLoadDocumentInspections(group.document_id);
        if (Array.isArray(lines) && lines.length) {
          const refreshed = groupInspectionsByGr(lines);
          workingGroup = refreshed.find((g) => String(g.document_id) === String(group.document_id)) || refreshed[0] || group;
          setDetailDocumentLines(lines);
        }
      } catch (err) {
        toast.error(err?.message || "Failed to load inspection details.");
        return;
      }
    }
    setSelectedGroupId(workingGroup.id);
    setDetailId(workingGroup.id);
    setView("detail");
    onViewChange?.("detail", workingGroup.document_no);
  }

  function backToList() {
    clearDetailId();
    setDetailDocumentLines(null);
    setView("list");
    onViewChange?.("list", null);
  }

  useEffect(() => {
    if (!detailId) {
      if (view === "detail") {
        setView("list");
        onViewChange?.("list", null);
      }
      return;
    }
    if (view === "detail" && String(selectedGroupId) === detailId) return;
    const match = grGroups.find(
      (g) => String(g.id) === detailId || g.document_no === detailId,
    );
    if (match) {
      setSelectedGroupId(match.id);
      setView("detail");
      onViewChange?.("detail", match.document_no);
    }
  }, [detailId, grGroups]);

  function updateLineField(item, updates) {
    setLineFormMap((prev) => ({
      ...prev,
      [item.id]: {
        ...(prev[item.id] || {
          acceptedQty: String(item.received_qty || 0),
          rejectedQty: "0",
          rejectionReason: "",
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
  const hasCheckedCheckpoint = useMemo(
    () => checklist.some((c) => Boolean(c.passed)),
    [checklist],
  );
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
    if (!selectedGroup || !pendingLines.length || !lineValidation.allValid || !hasCheckedCheckpoint) return;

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
    setDetailDocumentLines(null);
  }

  const pdfDialog = (
    <PdfPreviewDialog
      open={pdfPreview.open}
      title={pdfPreview.title || "Return Order PDF"}
      blob={pdfPreview.blob}
      onClose={() => setPdfPreview({ open: false, title: "", docNo: "", blob: null })}
    />
  );

  if (view === "detail" && selectedGroup) {
    const summaryCells = [
      {
        key: "gr_no",
        label: "GR No.",
        content: selectedGroup.document_no || "—",
      },
      {
        key: "inspection_no",
        label: "Inspection No.",
        content: selectedGroup.inspection_no || "—",
      },
      {
        key: "po_no",
        label: "PO No.",
        content: selectedGroup.po_no || "—",
      },
      {
        key: "inspected_on",
        label: "Inspected Date",
        content: selectedGroup.inspected_at ? formatDate(selectedGroup.inspected_at) : "—",
      },
      {
        key: "status",
        label: "Status",
        content: <LineStatusBadge status={selectedGroup.status} />,
      },
      {
        key: "warehouse",
        label: "Warehouse",
        content: selectedGroup.warehouse_code || "—",
      },
      {
        key: "plant",
        label: "Plant",
        content: selectedGroup.plant_code || "—",
      },
      {
        key: "line_items",
        label: "Line Item",
        content: <span className="tabular-nums">{selectedGroup.items.length}</span>,
      },
      {
        key: "supplier",
        label: "Supplier",
        content: selectedGroup.supplier_name || "—",
      },
      {
        key: "remarks",
        label: "Remark",
        content: selectedGroup.remarks?.length > 60 ? (
          <details className="group/remark min-w-0 text-sm font-normal">
            <summary className="cursor-pointer list-none break-words [&::-webkit-details-marker]:hidden">
              <span className="group-open/remark:hidden">{selectedGroup.remarks.slice(0, 60).trimEnd()} </span>
              <span className="text-primary hover:underline"><span className="group-open/remark:hidden">…More</span><span className="hidden group-open/remark:inline">Less</span></span>
            </summary>
            <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap break-words">{selectedGroup.remarks}</p>
          </details>
        ) : selectedGroup.remarks || "—",
      },
    ];

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <DetailPageHeader
          title={selectedGroup.document_no || "Quality Inspection Detail"}
          onBack={backToList}
        />
        <AdminPanel className="p-4" contentClassName="space-y-5">
          <h2 className="text-base font-bold tracking-tight text-foreground">
            Quality Inspection Detail
          </h2>

          <TransferInfoGrid cells={summaryCells} />

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">
              Material Line Item
            </h3>
            <div className="overflow-hidden rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell className="w-16">Sr. No.</AdminTableHeadCell>
                    <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                    <AdminTableHeadCell>Material Name</AdminTableHeadCell>
                    <AdminTableHeadCell className="!text-left">Received Qty.</AdminTableHeadCell>
                    <AdminTableHeadCell className="!text-left">Accepted Qty.</AdminTableHeadCell>
                    <AdminTableHeadCell className="!text-left">Rejected Qty.</AdminTableHeadCell>
                    <AdminTableHeadCell>Status</AdminTableHeadCell>
                    <AdminTableHeadCell>Reason</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {selectedGroup.items.length ? (
                    selectedGroup.items.map((item, idx) => (
                      <AdminTableBodyRow key={item.id} interactive={false}>
                        <AdminTableCell className="w-16 font-mono text-xs text-muted-foreground">
                          {idx + 1}
                        </AdminTableCell>
                        <AdminTableCell className="font-mono font-semibold text-foreground">
                          {item.material_code || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="text-foreground">
                          {item.material_name || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="text-left font-medium text-foreground tabular-nums">
                          {formatQuantityWithUom(item.received_qty, item.uom)}
                        </AdminTableCell>
                        <AdminTableCell className="text-left font-medium text-foreground tabular-nums">
                          {formatQuantityWithUom(item.accepted_qty, item.uom)}
                        </AdminTableCell>
                        <AdminTableCell className="text-left font-medium text-foreground tabular-nums">
                          {formatQuantityWithUom(item.rejected_qty, item.uom)}
                        </AdminTableCell>
                        <AdminTableCell>
                          <LineStatusBadge status={item.status} />
                        </AdminTableCell>
                        <AdminTableCell className="text-foreground">
                          <div className="w-60 whitespace-normal break-words text-xs">
                            {Number(item.rejected_qty) > 0 && item.rejection_reason ? (
                              item.rejection_reason.length > 60 ? (
                                <details className="group/reason" onClick={(event) => event.stopPropagation()}>
                                  <summary className="cursor-pointer list-none group-open/reason:hidden [&::-webkit-details-marker]:hidden">
                                    <span className="group-open/reason:hidden">{item.rejection_reason.slice(0, 60).trimEnd()} </span>
                                    <span className="text-primary hover:underline"><span className="group-open/reason:hidden">…more</span><span className="hidden group-open/reason:inline">Hide</span></span>
                                  </summary>
                                  <p className="max-h-32 overflow-y-auto whitespace-pre-wrap break-words">{item.rejection_reason}{" "}<button type="button" className="text-primary hover:underline" onClick={(event) => { event.stopPropagation(); event.currentTarget.closest("details")?.removeAttribute("open"); }}>Hide</button></p>
                                </details>
                              ) : item.rejection_reason
                            ) : "—"}
                          </div>
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    ))
                  ) : (
                    <AdminTableEmptyRow colSpan={8}>
                      No line items found for this Goods Receipt.
                    </AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {selectedGroup.hasAnyRejection ? (
                selectedGroup.returnDocs.length > 0 ? (
                  selectedGroup.returnDocs.map((docNo) => (
                    <span
                      key={docNo}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5 text-xs"
                    >
                      <PackageX className="size-3.5 text-muted-foreground" />
                      <span>Return Document:</span>
                      <span className="font-mono font-semibold text-foreground">{docNo}</span>
                    </span>
                  ))
                ) : (
                  <span>No Supplier Return Document Was Auto-Created for This GR.</span>
                )
              ) : (
                <span>No Rejected Quantities on This Goods Receipt.</span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {selectedGroup.hasAnyRejection && selectedGroup.returnDocs.length > 0
                ? selectedGroup.returnDocs.map((docNo) => (
                    <div key={docNo} className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-xs font-semibold text-primary hover:text-primary shadow-2xs"
                        onClick={() => void handleViewReturnPdf(docNo)}
                        disabled={returnPdfLoading}
                        title="View Return Order (PDF)"
                      >
                        <Eye className="size-3.5" />
                        View PDF
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 px-2.5 text-xs font-semibold shadow-2xs"
                        onClick={() => void handleDownloadReturnPdf(docNo)}
                        disabled={returnPdfLoading}
                        title="Download Return Order (PDF)"
                        aria-label="Download Return Order PDF"
                      >
                        <FileDown className="size-3.5" />
                        PDF
                      </Button>
                    </div>
                  ))
                : null}
            </div>
          </div>
        </AdminPanel>

        {pdfDialog}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        {/* Status tabs */}
        <StatusFilterTabs
          value={statusFilter}
          onValueChange={setStatusFilter}
          items={[
            { id: "ALL", label: "All" },
            { id: "ACCEPTED", label: "Accepted" },
            { id: "PARTIAL", label: "Partial" },
            { id: "REJECTED", label: "Rejected" },
          ]}
        />

        {/* Toolbar */}
        <InboundListToolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          filteredCount={serverPaged ? paginatedGroups.length : filteredGroups.length}
          totalCount={serverPaged ? serverTotal : statusFilteredGroups.length}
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
              {/* <AdminTableHeadCell className="!text-[13px]">
                Material Code
              </AdminTableHeadCell> */}
              <AdminTableHeadCell className="!text-[13px] text-center">
                Status
              </AdminTableHeadCell>
              <AdminTableHeadCell className="!text-[13px]">Action</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={5}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : filteredGroups.length === 0 ? (
              <AdminTableEmptyRow colSpan={5}>
                No quality inspection lots found.
              </AdminTableEmptyRow>
            ) : (
              paginatedGroups.map((group, idx) => {
                const hasPending = group.pendingItems.length > 0;
                return (
                  <AdminTableBodyRow
                    key={group.id}
                    interactive={false}
                    className="quality-material-list-row"
                  >
                    <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                      {(activePage - 1) * activePageSize + idx + 1}
                    </AdminTableCell>
                    <AdminTableCell className="font-medium text-foreground">
                      {group.document_no}
                    </AdminTableCell>
                    <AdminTableCell className="font-normal text-foreground">
                      {group.inspectionNoSummary}
                    </AdminTableCell>
                    {/* Material column hidden.
<AdminTableCell
                      className="font-normal text-foreground"
                      title={group.uniqueMaterialCodes.join(", ")}
                    >
                      {group.uniqueMaterialCodes.length === 0 ? (
                        "—"
                      ) : group.uniqueMaterialCodes.length === 1 ? (
                        group.uniqueMaterialCodes.join(", ")
                      ) : (
                        <details className="group/materials" onClick={(event) => event.stopPropagation()}>
                          <summary className="flex cursor-pointer list-none items-center gap-2 text-xs [&::-webkit-details-marker]:hidden">
                            <span>{group.uniqueMaterialCodes[0]}</span>
                            <span className="text-primary hover:underline">
                              <span className="group-open/materials:hidden">+{group.uniqueMaterialCodes.length - 1} View</span>
                              <span className="hidden group-open/materials:inline">Hide</span>
                            </span>
                          </summary>
                          <ol aria-label="Material codes" className="mt-2 max-h-[calc(4.5rem+1px)] list-inside list-decimal overflow-y-auto overscroll-contain border-t border-dashed border-border text-xs font-normal [&>li]:h-6 [&>li]:leading-6">
                            {group.uniqueMaterialCodes.map((code) => <li key={code}>{code}</li>)}
                          </ol>
                        </details>
                      )}
                    </AdminTableCell>
*/}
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
                              openDetailView(group);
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
          page={activePage}
          totalPages={totalPages}
          total={serverPaged ? serverTotal : filteredGroups.length}
          pageSize={activePageSize}
          itemLabel="Goods Receipt"
          loading={loading}
          onPageChange={(nextPage) => {
            if (serverPaged) onListPageChange?.(nextPage);
            else setPage(nextPage);
          }}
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
                  {/* <span className="rounded-md border border-border/70 bg-muted/60 px-2 py-0.5 text-xs font-bold text-foreground">
                    {selectedGroup.document_no}
                  </span> */}
                  <h3 className="text-base font-semibold text-foreground">
                     Quality Inspection 
                  </h3>
                </div>
                {/* <p className="text-xs text-muted-foreground mt-0.5">
                  Inspect each material line item received under {selectedGroup.document_no} and record accepted / rejected quantities.
                </p> */}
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
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border/80 bg-muted/20 px-5 py-3.5 text-xs">
              <div className="min-w-0">
                <span className="text-muted-foreground block">GR No.:</span>
                <span className="font-semibold text-foreground">{selectedGroup.document_no}</span>
              </div>
              <div className="min-w-0">
                <span className="text-muted-foreground block">PO No.:</span>
                <span className="font-semibold text-foreground">{selectedGroup.po_no || "—"}</span>
              </div>
              <div className="min-w-0 max-w-full sm:max-w-[260px]">
                <span className="text-muted-foreground block">Supplier:</span>
                <span className="font-semibold text-foreground truncate block">
                  {selectedGroup.supplier_name || "—"}
                </span>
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
                  rejectionReason: "",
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
                            Line {displayLineNo(item.line_no)}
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
                          Received: {formatQuantityWithUom(item.received_qty, item.uom)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-foreground block">
                          Accepted Qty.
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
                          Rejected Qty.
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
                          <AppSelect
                            value={entry.rejectionReason || ""}
                            onChange={(e) =>
                              updateLineField(item, { rejectionReason: e.target.value })
                            }
                            className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-hidden"
                          >
                            <option value="" disabled>
                              Select Reason
                            </option>
                            {REJECTION_REASONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </AppSelect>
                        </div>

                        {entry.rejectionReason === "Other Quality Defect" ? (
                          <Input
                            value={entry.customRejectionReason}
                            onChange={(e) =>
                              updateLineField(item, { customRejectionReason: e.target.value })
                            }
                            placeholder="Describe Specific Defect or Tolerance Failure"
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Quality Inspection Checkpoint <span className="text-destructive font-bold">*</span>:
                </span>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={checklist.length > 0 && checklist.every((item) => item.passed)}
                    ref={(element) => { if (element) element.indeterminate = checklist.some((item) => item.passed) && !checklist.every((item) => item.passed); }}
                    onChange={(event) => {
                      const passed = event.target.checked;
                      setChecklist((current) => current.map((item) => ({ ...item, passed })));
                    }}
                    className="size-4 rounded border-border text-primary focus:ring-primary"
                  />
                  Select All
                </label>
              </div>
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
              {!hasCheckedCheckpoint ? (
                <p className="text-xs font-medium text-muted-foreground">
                </p>
              ) : null}
            </div>

            {/* Consolidated Supplier Return Checkbox */}
            {lineValidation.totalRejectedLines > 0 ? (
              <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <ShieldAlert className="size-4 text-muted-foreground" />
                  <span>Vendor Return Order </span>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoCreateSupplierReturn}
                    onChange={(e) => setAutoCreateSupplierReturn(e.target.checked)}
                    className="size-4 rounded border-border text-primary focus:ring-primary"
                  />
                  <span>
                    Automatically create Supplier Return order covering{" "}
                    {lineValidation.totalRejectedLines} rejected line ({lineValidation.rejectedSummaryText})
                  </span>
                </label>
              </div>
            ) : null}

            {/* Remarks */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground block">
                Remark
              </label>
              <textarea
                maxLength={200}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value.slice(0, 200))}
                placeholder="Optional Inspection Observations, Lot Note, or QA Certificate Reference"
                className="w-full min-h-[60px] rounded-lg border border-input bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden"
              />
              <div className="flex justify-end text-[11px] text-muted-foreground tabular-nums">
                {(remarks || "").length} / 200 characters
              </div>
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
                disabled={!lineValidation.allValid || !hasCheckedCheckpoint || working === "submit-quality-inspection"}
                onClick={() => void handleSubmit()}
              >
                {working === "submit-quality-inspection"
                  ? "Submitting..."
                  : "Submit"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {pdfDialog}
    </div>
  );
}
