import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Barcode,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  History,
  Info,
  Package,
  Play,
  Plus,
  RefreshCw,
  ScanLine,
  Send,
  ShieldCheck,
  User,
  Warehouse,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { renderError } from "@/pages/workspace/workspace-helpers";
import { formatDate, formatDateTime } from "@/pages/workspace/workspace-shared";
import { BinRecountScanner } from "./bin-recount-scanner";

const PIPELINE_STEPS = [
  { key: "DRAFT", label: "Draft" },
  { key: "COUNTING", label: "Counting" },
  { key: "RECOUNT_REQUIRED", label: "Recount" },
  { key: "PENDING_APPROVAL", label: "Approval" },
  { key: "APPROVED", label: "Approved" },
  { key: "COMPLETED", label: "Completed" },
];

function getStatusBadgeClass(status) {
  switch (status) {
    case "DRAFT":
      return "bg-slate-100 text-slate-700 border-slate-300";
    case "COUNTING":
      return "bg-blue-100 text-blue-800 border-blue-300";
    case "RECOUNT_REQUIRED":
      return "bg-amber-100 text-amber-800 border-amber-300 animate-pulse";
    case "PENDING_APPROVAL":
      return "bg-purple-100 text-purple-800 border-purple-300";
    case "APPROVED":
      return "bg-teal-100 text-teal-800 border-teal-300";
    case "POSTED":
    case "COMPLETED":
      return "bg-emerald-100 text-emerald-800 border-emerald-300";
    case "CANCELLED":
      return "bg-rose-100 text-rose-800 border-rose-300";
    default:
      return "bg-slate-100 text-slate-700 border-slate-300";
  }
}

export function PhysicalInventoryDetail({
  document: initialDoc,
  onBack,
  onDocUpdated,
}) {
  const auth = useAuth();
  const permissions = auth.permissions || [];
  const isSuperuser = auth.user?.is_superuser;

  const [document, setDocument] = useState(initialDoc);
  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);

  // Modals
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isFirstCountModalOpen, setIsFirstCountModalOpen] = useState(false);
  const [firstCountInputs, setFirstCountInputs] = useState({});
  const [countModalSearch, setCountModalSearch] = useState("");
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [approvalRemarks, setApprovalRemarks] = useState("");
  const [selectedAuditItem, setSelectedAuditItem] = useState(null);

  // Permissions
  const canCount =
    isSuperuser ||
    permissions.includes("warehouse_ops.physical_inventory.count") ||
    permissions.includes("warehouse_ops.physical_inventory.create");
  const canVerify =
    isSuperuser ||
    permissions.includes("warehouse_ops.physical_inventory.verify") ||
    permissions.includes("warehouse_ops.physical_inventory.approve");

  async function loadItems() {
    setLoadingItems(true);
    try {
      const response = await api.get(
        `/warehouse/physical-inventory/${document.id}/items`,
        { auth: true }
      );
      setItems(response);
    } catch (err) {
      toast.error(renderError(err, "Failed to load document items"));
    } finally {
      setLoadingItems(false);
    }
  }

  useState(() => {
    void loadItems();
  }, [document.id]);

  async function refreshDoc() {
    try {
      const updated = await api.get(
        `/warehouse/physical-inventory/${document.id}`,
        { auth: true }
      );
      setDocument(updated);
      onDocUpdated?.(updated);
      await loadItems();
    } catch (err) {
      console.error(err);
    }
  }

  async function handleStartCounting() {
    setActionLoading("start-counting");
    try {
      const updated = await api.post(
        `/warehouse/physical-inventory/${document.id}/start-counting`,
        {},
        { auth: true }
      );
      toast.success("Counting started! System stock snapshot has been frozen.");
      setDocument(updated);
      onDocUpdated?.(updated);
      await loadItems();
    } catch (err) {
      toast.error(renderError(err, "Failed to start counting"));
    } finally {
      setActionLoading(null);
    }
  }

  function openFirstCountEditor() {
    const initialInputs = {};
    items.forEach((item) => {
      const existingSerials =
        item.counted_serials && item.counted_serials.length > 0
          ? item.counted_serials
          : [];
      initialInputs[item.id] = {
        qty:
          item.is_serial_managed && existingSerials.length > 0
            ? existingSerials.length
            : item.first_physical_quantity ?? item.counted_qty ?? "",
        remarks: item.remarks ?? "",
        countedSerials: existingSerials,
        serialInput: "",
      };
    });
    setFirstCountInputs(initialInputs);
    setIsFirstCountModalOpen(true);
  }

  function handleAddScannedSerial(itemId, rawSerial) {
    const cleanSerial = rawSerial.trim().toUpperCase();
    if (!cleanSerial) return;
    const targetItem = items.find((i) => i.id === itemId);
    const systemSerials = targetItem?.system_serials || [];
    if (systemSerials.length > 0 && !systemSerials.includes(cleanSerial)) {
      toast.error(
        `Invalid Serial: ${cleanSerial} does not belong to ${targetItem?.material_code || "this material"} in bin ${targetItem?.bin_code || ""}.`
      );
      setFirstCountInputs((prev) => ({
        ...prev,
        [itemId]: { ...(prev[itemId] || {}), serialInput: "" },
      }));
      return;
    }
    setFirstCountInputs((prev) => {
      const current = prev[itemId] || { qty: 0, countedSerials: [], remarks: "", serialInput: "" };
      const currentSerials = current.countedSerials || [];
      if (currentSerials.includes(cleanSerial)) {
        toast.info(`Serial ${cleanSerial} is already scanned.`);
        return {
          ...prev,
          [itemId]: { ...current, serialInput: "" },
        };
      }
      const updatedSerials = [...currentSerials, cleanSerial];
      toast.success(`Scanned serial: ${cleanSerial} (Count: ${updatedSerials.length} / ${systemSerials.length})`);
      return {
        ...prev,
        [itemId]: {
          ...current,
          countedSerials: updatedSerials,
          qty: updatedSerials.length,
          serialInput: "",
        },
      };
    });
  }

  function handleToggleSerial(itemId, serialCode) {
    setFirstCountInputs((prev) => {
      const current = prev[itemId] || { qty: 0, countedSerials: [], remarks: "", serialInput: "" };
      const currentSerials = current.countedSerials || [];
      let updatedSerials;
      if (currentSerials.includes(serialCode)) {
        updatedSerials = currentSerials.filter((s) => s !== serialCode);
      } else {
        updatedSerials = [...currentSerials, serialCode];
      }
      return {
        ...prev,
        [itemId]: {
          ...current,
          countedSerials: updatedSerials,
          qty: updatedSerials.length,
        },
      };
    });
  }

  function handleQuickMarkAllSerials(itemId, systemSerials, markAll) {
    setFirstCountInputs((prev) => {
      const current = prev[itemId] || { qty: 0, countedSerials: [], remarks: "", serialInput: "" };
      const updatedSerials = markAll ? [...systemSerials] : [];
      return {
        ...prev,
        [itemId]: {
          ...current,
          countedSerials: updatedSerials,
          qty: updatedSerials.length,
        },
      };
    });
  }

  async function handleSaveFirstCounts() {
    const payloadItems = Object.entries(firstCountInputs)
      .filter(([_, val]) => val.qty !== "" && !isNaN(Number(val.qty)))
      .map(([itemId, val]) => ({
        item_id: itemId,
        first_physical_quantity: Number(val.qty),
        counted_serials: val.countedSerials && val.countedSerials.length > 0 ? val.countedSerials : undefined,
        remarks: val.remarks || undefined,
      }));

    if (payloadItems.length === 0) {
      toast.error("Please enter at least one counted quantity.");
      return;
    }

    setActionLoading("save-first-counts");
    try {
      const updated = await api.post(
        `/warehouse/physical-inventory/${document.id}/save-counts`,
        { items: payloadItems },
        { auth: true }
      );
      toast.success("Physical counts saved.");
      setDocument(updated);
      onDocUpdated?.(updated);
      setIsFirstCountModalOpen(false);
      await loadItems();
    } catch (err) {
      toast.error(renderError(err, "Failed to save counts"));
    } finally {
      setActionLoading(null);
    }
  }

  async function handleSubmitForApproval() {
    setActionLoading("submit-approval");
    try {
      const updated = await api.post(
        `/warehouse/physical-inventory/${document.id}/submit-approval`,
        {},
        { auth: true }
      );
      toast.success("Submitted for supervisor approval.");
      setDocument(updated);
      onDocUpdated?.(updated);
      await loadItems();
    } catch (err) {
      toast.error(renderError(err, "Failed to submit for approval"));
    } finally {
      setActionLoading(null);
    }
  }

  async function handleApprove() {
    setActionLoading("approve");
    try {
      const updated = await api.post(
        `/warehouse/physical-inventory/${document.id}/approve`,
        { remarks: approvalRemarks || undefined },
        { auth: true }
      );
      toast.success("Physical inventory approved by supervisor!");
      setIsApproveModalOpen(false);
      setDocument(updated);
      onDocUpdated?.(updated);
      await loadItems();
    } catch (err) {
      toast.error(renderError(err, "Failed to approve inventory"));
    } finally {
      setActionLoading(null);
    }
  }

  async function handleReject() {
    if (!rejectionReason.trim()) {
      toast.error("Rejection reason is required.");
      return;
    }
    setActionLoading("reject");
    try {
      const updated = await api.post(
        `/warehouse/physical-inventory/${document.id}/reject`,
        { rejection_reason: rejectionReason.trim() },
        { auth: true }
      );
      toast.success("Inventory rejected. Sent back for recount.");
      setIsRejectModalOpen(false);
      setRejectionReason("");
      setDocument(updated);
      onDocUpdated?.(updated);
      await loadItems();
    } catch (err) {
      toast.error(renderError(err, "Failed to reject inventory"));
    } finally {
      setActionLoading(null);
    }
  }

  async function handlePostAdjustment() {
    setActionLoading("post-adjustment");
    try {
      const updated = await api.post(
        `/warehouse/physical-inventory/${document.id}/post-adjustment`,
        {},
        { auth: true }
      );
      toast.success("Stock adjustments posted successfully! Inventory updated.");
      setDocument(updated);
      onDocUpdated?.(updated);
      await loadItems();
    } catch (err) {
      toast.error(renderError(err, "Failed to post stock adjustments"));
    } finally {
      setActionLoading(null);
    }
  }

  const isCompleted = document.status === "COMPLETED" || document.status === "POSTED";
  const isCancelled = document.status === "CANCELLED";

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <button
              type="button"
              onClick={onBack}
              className="mt-1 rounded-lg p-2 text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold font-mono text-slate-900">{document.pi_no}</h1>
                <span className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold tracking-wide uppercase ${getStatusBadgeClass(document.status)}`}>
                  {document.status.replace(/_/g, " ")}
                </span>
                {isCompleted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Read-Only
                  </span>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1.5 font-medium text-slate-700">
                  <Warehouse className="size-3.5 text-slate-400" />
                  {document.warehouse_name || document.warehouse_code} ({document.plant_code})
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="size-3.5 text-slate-400" />
                  Created: {formatDate(document.created_at)}
                </span>
                {document.created_by_name ? (
                  <span className="flex items-center gap-1.5">
                    <User className="size-3.5 text-slate-400" />
                    By: {document.created_by_name}
                  </span>
                ) : null}
                {document.approved_by_name ? (
                  <span className="flex items-center gap-1.5 text-teal-700 font-medium">
                    <ShieldCheck className="size-3.5 text-teal-600" />
                    Approved By: {document.approved_by_name}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {document.status === "DRAFT" && canCount ? (
              <Button
                onClick={handleStartCounting}
                disabled={actionLoading === "start-counting"}
                className="bg-blue-600 hover:bg-blue-700 font-semibold gap-2 shadow-xs"
              >
                {actionLoading === "start-counting" ? <RefreshCw className="size-4 animate-spin" /> : <Play className="size-4" />}
                Start Counting
              </Button>
            ) : null}

            {document.status === "COUNTING" && canCount ? (
              <>
                <Button
                  onClick={() => setIsScannerOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 font-semibold gap-2 shadow-xs text-white"
                >
                  <ScanLine className="size-4" />
                  Guided Barcode Scanner
                </Button>
                <Button
                  onClick={openFirstCountEditor}
                  variant="outline"
                  className="font-semibold gap-2 border-slate-300 bg-white hover:bg-slate-50"
                >
                  <FileCheck2 className="size-4" />
                  Bulk Count Entry
                </Button>
              </>
            ) : null}

            {document.status === "RECOUNT_REQUIRED" && canCount ? (
              <>
                <Button
                  onClick={() => setIsScannerOpen(true)}
                  className="bg-amber-600 hover:bg-amber-700 font-semibold gap-2 shadow-xs text-white"
                >
                  <ScanLine className="size-4" />
                  Launch Recount Scanner
                </Button>
                <Button
                  onClick={handleSubmitForApproval}
                  variant="outline"
                  className="font-semibold gap-2 border-slate-300"
                >
                  <Send className="size-4" />
                  Submit Approval
                </Button>
              </>
            ) : null}

            {document.status === "PENDING_APPROVAL" && canVerify ? (
              <>
                <Button
                  onClick={() => setIsRejectModalOpen(true)}
                  variant="outline"
                  className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 font-semibold gap-1.5"
                >
                  <XCircle className="size-4" />
                  Reject
                </Button>
                <Button
                  onClick={() => setIsApproveModalOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 shadow-xs"
                >
                  <ShieldCheck className="size-4" />
                  Approve Inventory
                </Button>
              </>
            ) : null}

            {document.status === "APPROVED" && canVerify ? (
              <Button
                onClick={handlePostAdjustment}
                disabled={actionLoading === "post-adjustment"}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold gap-2 shadow-md"
              >
                {actionLoading === "post-adjustment" ? <RefreshCw className="size-4 animate-spin" /> : <FileSpreadsheet className="size-4" />}
                Post Stock Adjustment
              </Button>
            ) : null}

            <Button variant="outline" size="icon" onClick={refreshDoc} title="Refresh">
              <RefreshCw className="size-4 text-slate-600" />
            </Button>
          </div>
        </div>

        {/* Rejection Alert if present */}
        {document.rejection_reason ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
            <AlertCircle className="size-4 shrink-0 text-red-600 mt-0.5" />
            <div>
              <span className="font-bold">Supervisor Rejection Reason:</span>
              <p className="mt-0.5">{document.rejection_reason}</p>
            </div>
          </div>
        ) : null}

        {/* Workflow Progress Bar */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <div className="grid grid-cols-6 gap-2">
            {PIPELINE_STEPS.map((step, idx) => {
              const currentIdx = PIPELINE_STEPS.findIndex((s) => s.key === document.status);
              const isPast = currentIdx >= idx;
              const isCurrent = document.status === step.key;

              return (
                <div key={step.key} className="flex flex-col items-center text-center">
                  <div
                    className={`h-2 w-full rounded-full transition-all ${
                      isCurrent
                        ? "bg-blue-600 shadow-xs ring-2 ring-blue-300"
                        : isPast
                        ? "bg-emerald-500"
                        : "bg-slate-200"
                    }`}
                  />
                  <span
                    className={`mt-2 text-[11px] font-semibold tracking-tight ${
                      isCurrent
                        ? "text-blue-600 font-bold"
                        : isPast
                        ? "text-slate-800"
                        : "text-slate-400"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Items</span>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">{document.item_count}</div>
          <span className="text-[11px] text-slate-400">Lines in stock snapshot</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Counted Progress</span>
          <div className="mt-1 text-2xl font-bold font-mono text-blue-600">
            {document.counted_item_count} / {document.item_count}
          </div>
          <span className="text-[11px] text-slate-400">
            {document.item_count > 0 ? Math.round((document.counted_item_count / document.item_count) * 100) : 0}% completed
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Differences</span>
          <div className={`mt-1 text-2xl font-bold font-mono ${document.difference_item_count > 0 ? "text-amber-600" : "text-emerald-600"}`}>
            {document.difference_item_count}
          </div>
          <span className="text-[11px] text-slate-400">Lines with stock variance</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Recount Items</span>
          <div className={`mt-1 text-2xl font-bold font-mono ${document.recount_required_item_count > 0 ? "text-red-600" : "text-slate-700"}`}>
            {document.recount_required_item_count}
          </div>
          <span className="text-[11px] text-slate-400">
            {document.recounted_item_count} recounted
          </span>
        </div>
      </div>

      {/* Materials / Items Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Counted Materials & Live Snapshot</h3>
            <p className="text-xs text-slate-500">
              System quantity is permanently saved as a frozen snapshot and will never be overwritten with live stock.
            </p>
          </div>
          {document.status === "COUNTING" && canCount ? (
            <Button
              size="sm"
              onClick={() => setIsScannerOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold gap-1.5"
            >
              <ScanLine className="size-3.5" />
              Scan Bin to Count
            </Button>
          ) : document.status === "RECOUNT_REQUIRED" && canCount ? (
            <Button
              size="sm"
              onClick={() => setIsScannerOpen(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-1.5"
            >
              <ScanLine className="size-3.5" />
              Scan Bin for Recount
            </Button>
          ) : null}
        </div>

        {loadingItems ? (
          <div className="flex h-60 items-center justify-center">
            <RefreshCw className="size-6 animate-spin text-blue-600" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Package className="size-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium">No items found for this physical inventory.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100/70 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3">Material</th>
                  <th className="px-4 py-3">Bin</th>
                  <th className="px-4 py-3 text-right">System Qty</th>
                  <th className="px-4 py-3 text-right">1st Count</th>
                  <th className="px-4 py-3 text-right">Recount</th>
                  <th className="px-4 py-3 text-right">Final Qty</th>
                  <th className="px-4 py-3 text-right">Difference</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {items.map((item) => {
                  const diff = item.difference !== null && item.difference !== undefined ? Number(item.difference) : null;
                  const isGain = diff !== null && diff > 0;
                  const isLoss = diff !== null && diff < 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-mono font-bold text-slate-900">{item.material_code}</div>
                        <div className="text-xs text-slate-500 line-clamp-1">{item.material_name}</div>
                        {item.batch_code ? (
                          <span className="inline-block mt-0.5 rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-mono text-slate-600">
                            Batch: {item.batch_code}
                          </span>
                        ) : null}
                        {item.is_discrepancy ? (
                          <span className="inline-block mt-0.5 rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-semibold text-amber-800">
                            Discrepancy
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-medium text-slate-800">{item.bin_code}</td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-700">
                        {Number(item.system_quantity)} {item.uom}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700">
                        {item.first_physical_quantity !== null && item.first_physical_quantity !== undefined
                          ? Number(item.first_physical_quantity)
                          : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-blue-700 font-semibold">
                        {item.recount_quantity !== null && item.recount_quantity !== undefined
                          ? Number(item.recount_quantity)
                          : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                        {item.final_physical_quantity !== null && item.final_physical_quantity !== undefined
                          ? Number(item.final_physical_quantity)
                          : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold">
                        {diff !== null ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${
                              isGain
                                ? "bg-emerald-100 text-emerald-800"
                                : isLoss
                                ? "bg-red-100 text-red-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {isGain ? `+${diff}` : diff} {item.uom}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {item.recount_required && item.recount_status !== "COMPLETED" ? (
                          <span className="inline-flex items-center rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[11px] font-bold text-red-700 animate-pulse">
                            Recount Needed
                          </span>
                        ) : item.recount_status === "COMPLETED" ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            Recounted
                          </span>
                        ) : item.first_physical_quantity !== null ? (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            Counted
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Open</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() => setSelectedAuditItem(item)}
                          title="View Count History"
                        >
                          <History className="size-4 text-slate-500" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bin Recount & Counting Scanner Modal */}
      {isScannerOpen ? (
        <BinRecountScanner
          documentId={document.id}
          documentNo={document.pi_no}
          isFirstCount={document.status === "COUNTING"}
          onClose={() => setIsScannerOpen(false)}
          onRecountComplete={(updatedDoc) => {
            setDocument(updatedDoc);
            onDocUpdated?.(updatedDoc);
            void loadItems();
          }}
        />
      ) : null}

      {/* First Count Entry Dialog */}
      {isFirstCountModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">Enter First Physical Counts</h3>
              <Button variant="ghost" size="icon" onClick={() => setIsFirstCountModalOpen(false)}>
                <X className="size-5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Enter or scan physically counted stock for each material line in the document.
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    setIsFirstCountModalOpen(false);
                    setIsScannerOpen(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs gap-1.5 shrink-0"
                >
                  <ScanLine className="size-3.5" />
                  Switch to Guided Scanner
                </Button>
              </div>

              <div className="relative">
                <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
                <Input
                  value={countModalSearch}
                  onChange={(e) => setCountModalSearch(e.target.value)}
                  placeholder="Scan or type Bin code or Material code to filter..."
                  className="pl-9 h-10 text-xs font-mono uppercase bg-slate-50 border-slate-300"
                />
              </div>

              <div className="divide-y divide-slate-100 border rounded-xl overflow-hidden">
                {items
                  .filter((item) => {
                    if (!countModalSearch.trim()) return true;
                    const q = countModalSearch.trim().toUpperCase();
                    return (
                      item.bin_code?.toUpperCase().includes(q) ||
                      item.material_code?.toUpperCase().includes(q) ||
                      item.material_name?.toUpperCase().includes(q) ||
                      item.batch_code?.toUpperCase().includes(q)
                    );
                  })
                  .map((item) => {
                  const inputState = firstCountInputs[item.id] || { qty: "", countedSerials: [], serialInput: "" };
                  const systemSerials = item.system_serials || [];
                  const countedSerials = inputState.countedSerials || [];
                  const missingSerials = systemSerials.filter((s) => !countedSerials.includes(s));
                  const extraSerials = countedSerials.filter((s) => !systemSerials.includes(s));

                  return (
                    <div key={item.id} className="p-4 bg-white hover:bg-slate-50/70 transition-colors space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-slate-900 text-sm">{item.material_code}</span>
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono font-semibold text-slate-700">
                              Bin: {item.bin_code}
                            </span>
                            {item.is_serial_managed ? (
                              <span className="rounded-full bg-purple-100 border border-purple-200 px-2.5 py-0.5 text-[11px] font-bold text-purple-800">
                                Serial Managed
                              </span>
                            ) : null}
                            {item.batch_code ? (
                              <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-mono font-semibold text-blue-800">
                                Batch: {item.batch_code}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{item.material_name}</p>
                          <span className="text-xs font-mono text-slate-600 font-semibold mt-1 inline-block">
                            System Snapshot: {Number(item.system_quantity)} {item.uom}
                          </span>
                        </div>

                        {!item.is_serial_managed ? (
                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <Input
                              type="number"
                              step="0.001"
                              min="0"
                              placeholder="Counted Qty"
                              value={inputState.qty}
                              onChange={(e) =>
                                setFirstCountInputs({
                                  ...firstCountInputs,
                                  [item.id]: { ...inputState, qty: e.target.value },
                                })
                              }
                              className="w-32 font-mono font-bold text-right"
                            />
                            <span className="text-xs font-mono text-slate-500">{item.uom}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <div className="text-right">
                              <span className="text-[10px] text-slate-400 block uppercase font-semibold">Counted</span>
                              <div className="font-mono font-bold text-base text-blue-700">
                                {countedSerials.length} / {Number(item.system_quantity)} {item.uom}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* SERIAL-MANAGED SCANNING PANEL */}
                      {item.is_serial_managed ? (
                        <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-3.5 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-900">
                              <Barcode className="size-4 text-purple-600" />
                              Scan Serial Numbers One-by-One
                            </div>
                            <div className="flex items-center gap-2">
                              {systemSerials.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => handleQuickMarkAllSerials(item.id, systemSerials, true)}
                                  className="text-[11px] font-semibold text-purple-700 hover:text-purple-900 underline"
                                >
                                  Mark All Present
                                </button>
                              ) : null}
                              {countedSerials.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => handleQuickMarkAllSerials(item.id, systemSerials, false)}
                                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 underline"
                                >
                                  Clear
                                </button>
                              ) : null}
                            </div>
                          </div>

                          {/* Scan Serial Input */}
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleAddScannedSerial(item.id, inputState.serialInput || "");
                            }}
                            className="flex gap-2"
                          >
                            <Input
                              value={inputState.serialInput || ""}
                              onChange={(e) =>
                                setFirstCountInputs({
                                  ...firstCountInputs,
                                  [item.id]: { ...inputState, serialInput: e.target.value.toUpperCase() },
                                })
                              }
                              placeholder="Scan or type serial number (e.g. SN-001)..."
                              className="h-9 text-xs font-mono uppercase bg-white"
                            />
                            <Button type="submit" size="sm" className="h-9 px-3 bg-purple-700 hover:bg-purple-800 text-white font-semibold text-xs">
                              Scan Serial
                            </Button>
                          </form>

                          {/* Visual Serial Badges: Counted vs Missing */}
                          <div className="space-y-1.5 text-xs">
                            <div className="flex flex-wrap gap-1.5 items-center">
                              {/* Scanned Serials */}
                              {countedSerials.map((sn) => (
                                <span
                                  key={sn}
                                  onClick={() => handleToggleSerial(item.id, sn)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-xs font-mono font-semibold text-emerald-800 hover:bg-emerald-200 transition-colors"
                                  title="Click to remove from count"
                                >
                                  ✓ {sn}
                                  <X className="size-3 text-emerald-600 hover:text-emerald-900" />
                                </span>
                              ))}

                              {/* Missing Serials */}
                              {missingSerials.map((sn) => (
                                <span
                                  key={sn}
                                  className="inline-flex items-center gap-1 rounded-md bg-red-100/80 border border-red-300 px-2 py-0.5 text-xs font-mono font-medium text-red-800 cursor-default"
                                >
                                  ✗ {sn} (Missing)
                                </span>
                              ))}

                              {/* Extra / Discrepancy Serials */}
                              {extraSerials.map((sn) => (
                                <span
                                  key={sn}
                                  onClick={() => handleToggleSerial(item.id, sn)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-amber-100 border border-amber-300 px-2 py-0.5 text-xs font-mono font-semibold text-amber-800 hover:bg-amber-200 transition-colors"
                                  title="Extra serial not in snapshot"
                                >
                                  + {sn} (Unlisted)
                                  <X className="size-3 text-amber-600" />
                                </span>
                              ))}
                            </div>

                            {missingSerials.length > 0 ? (
                              <p className="text-[11px] text-red-700 font-medium">
                                ⚠ Missing {missingSerials.length} serial(s): {missingSerials.join(", ")}
                              </p>
                            ) : countedSerials.length > 0 ? (
                              <p className="text-[11px] text-emerald-700 font-medium">
                                ✓ All {countedSerials.length} serials verified.
                              </p>
                            ) : null}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <Button variant="outline" onClick={() => setIsFirstCountModalOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleSaveFirstCounts}
                disabled={actionLoading === "save-first-counts"}
                className="bg-blue-600 hover:bg-blue-700 font-semibold"
              >
                {actionLoading === "save-first-counts" ? <RefreshCw className="size-4 animate-spin mr-1" /> : null}
                Save Physical Counts
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject Approval Dialog */}
      {isRejectModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Reject Physical Inventory</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Please specify the reason for rejection. The document will be sent back to recount status for warehouse
              operators to re-verify.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rejection Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={4}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Describe reason for rejection (mandatory)..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsRejectModalOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleReject}
                disabled={!rejectionReason.trim() || actionLoading === "reject"}
                className="bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                {actionLoading === "reject" ? <RefreshCw className="size-4 animate-spin mr-1" /> : null}
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Approve Dialog */}
      {isApproveModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Approve Physical Inventory</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Confirm supervisor approval for inventory document <strong>{document.pi_no}</strong>. Once approved, stock
              adjustments can be posted to live warehouse stock.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Approval Notes (Optional)</label>
              <Input
                value={approvalRemarks}
                onChange={(e) => setApprovalRemarks(e.target.value)}
                placeholder="Add supervisor notes..."
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsApproveModalOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleApprove}
                disabled={actionLoading === "approve"}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {actionLoading === "approve" ? <RefreshCw className="size-4 animate-spin mr-1" /> : null}
                Approve Inventory
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Audit History Timeline Modal */}
      {selectedAuditItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Count History & Audit Trail</h3>
                <p className="text-xs text-slate-500 font-mono">
                  {selectedAuditItem.material_code} in {selectedAuditItem.bin_code}
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedAuditItem(null)}>
                <X className="size-4" />
              </Button>
            </div>

            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200 text-xs">
                <span className="text-slate-400 font-semibold uppercase">System Snapshot</span>
                <div className="text-sm font-bold font-mono text-slate-800">
                  {Number(selectedAuditItem.system_quantity)} {selectedAuditItem.uom}
                </div>
              </div>

              {selectedAuditItem.count_history && selectedAuditItem.count_history.length > 0 ? (
                selectedAuditItem.count_history.map((event, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 p-3 text-xs bg-white space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-blue-600">{event.type}</span>
                      <span className="text-slate-400 font-mono">
                        {event.timestamp ? formatDateTime(event.timestamp) : ""}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-700 font-mono">
                      <span>Entered Qty: <strong>{event.quantity}</strong></span>
                      <span>Diff: <strong className={event.difference < 0 ? "text-red-600" : event.difference > 0 ? "text-emerald-600" : "text-slate-600"}>{event.difference > 0 ? `+${event.difference}` : event.difference}</strong></span>
                    </div>
                    {event.remarks ? (
                      <p className="text-slate-500 italic mt-1">"{event.remarks}"</p>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">No audit events recorded yet.</p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
