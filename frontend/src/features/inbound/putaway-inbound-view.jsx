import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  History,
  MapPin,
  Package,
  QrCode,
  ScanLine,
  ShieldCheck,
  X,
} from "lucide-react";
import { AuditLogTimeline } from "@/components/common/audit-log-timeline";
import { useAuth } from "@/context/auth-context";
import {
  InboundListToolbar,
  inboundCompactCellClass,
} from "@/features/inbound/inbound-list-toolbar";
import {
  downloadCsv,
  firstOpenPutawayTask,
  getPutawayDocumentKey,
  getPutawayRemainingQuantity,
  putawayManagementLabel,
  summarizePutawayDocumentStatus,
} from "@/features/inbound/inbound-shared";
import { parseScannedQrText } from "@/utils/qr-scan-parser";
import { ScanPillButton } from "@/components/ui/scan-button";
import { AdminPanel } from "@/components/layout/admin-ui";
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
import { cn, displayLineNo } from "@/lib/utils";
import {
  formatDate,
  formatDateTime,
  formatQuantityWithUom,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

function DetailRow({ label, value, labelWidth = "w-36 sm:w-44" }) {
  return (
    <div className="flex items-start text-xs sm:text-sm">
      <span className={cn("shrink-0 font-semibold text-foreground", labelWidth)}>
        {label}
      </span>
      <span className="mr-3 shrink-0 text-muted-foreground">:</span>
      <span className="min-w-0 flex-1 font-medium text-foreground break-words">
        {value || "—"}
      </span>
    </div>
  );
}

function buildPutawaySummaries(putawayTasks, goodsReceipts) {
  const goodsReceiptLookup = new Map();
  goodsReceipts.forEach((document) => {
    goodsReceiptLookup.set(document.id, document);
    goodsReceiptLookup.set(document.document_no, document);
  });

  const grouped = new Map();

  putawayTasks.forEach((task) => {
    const key = getPutawayDocumentKey(task);
    const receipt =
      (task.document_id ? goodsReceiptLookup.get(task.document_id) : null) ??
      (task.document_no ? goodsReceiptLookup.get(task.document_no) : null) ??
      null;
    const existing = grouped.get(key);
    const remainingQty = getPutawayRemainingQuantity(task);

    if (!existing) {
      grouped.set(key, {
        key,
        documentId: task.document_id,
        documentNo: task.document_no ?? task.task_no,
        postingDate: receipt?.posting_date ?? receipt?.document_date ?? receipt?.created_at ?? null,
        plantCode: receipt?.plant_code ?? task.plant_code ?? "",
        warehouseCode: receipt?.warehouse_code ?? task.warehouse_code ?? "",
        supplierCode: receipt?.supplier_code ?? "",
        supplierName: receipt?.supplier_name ?? "",
        poNumber:
          receipt?.po_number ??
          receipt?.purchase_order_number ??
          receipt?.external_reference_no ??
          receipt?.reference_no ??
          task.po_number ??
          "—",
        deliveryNote:
          receipt?.delivery_note ??
          receipt?.delivery_note_no ??
          receipt?.bill_of_lading ??
          receipt?.vendor_doc_no ??
          "—",
        totalLines: 1,
        pendingQuantity: remainingQty,
        pendingQuantityUom: task.uom,
        pendingQuantityDisplay: formatQuantityWithUom(
          String(remainingQty),
          task.uom,
        ),
        status: task.status,
        tasks: [task],
      });
      return;
    }

    existing.totalLines += 1;
    existing.pendingQuantity += remainingQty;
    existing.tasks.push(task);
    if (!existing.warehouseCode) {
      existing.warehouseCode =
        receipt?.warehouse_code ?? task.warehouse_code ?? "";
    }
    if (!existing.plantCode) {
      existing.plantCode = receipt?.plant_code ?? "";
    }
    if (
      existing.poNumber === "—" &&
      (receipt?.po_number ||
        receipt?.purchase_order_number ||
        receipt?.external_reference_no)
    ) {
      existing.poNumber =
        receipt.po_number ??
        receipt.purchase_order_number ??
        receipt.external_reference_no;
    }
    if (
      existing.deliveryNote === "—" &&
      (receipt?.delivery_note ||
        receipt?.delivery_note_no ||
        receipt?.bill_of_lading)
    ) {
      existing.deliveryNote =
        receipt.delivery_note ??
        receipt.delivery_note_no ??
        receipt.bill_of_lading;
    }
    if (existing.pendingQuantityUom !== task.uom) {
      existing.pendingQuantityUom = null;
    }
    existing.pendingQuantityDisplay = formatQuantityWithUom(
      String(existing.pendingQuantity),
      existing.pendingQuantityUom,
    );
  });

  return Array.from(grouped.values())
    .map((summary) => ({
      ...summary,
      status: summarizePutawayDocumentStatus(summary.tasks),
      tasks: [...summary.tasks].sort(
        (left, right) => (left.line_no ?? 0) - (right.line_no ?? 0),
      ),
    }))
    .sort((left, right) => {
      const leftDate = left.postingDate ?? "";
      const rightDate = right.postingDate ?? "";
      if (leftDate !== rightDate) return rightDate.localeCompare(leftDate);
      return left.documentNo.localeCompare(right.documentNo);
    });
}

function matchesPutawaySearch(summary, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    summary.documentNo,
    summary.supplierCode,
    summary.supplierName,
    summary.plantCode,
    summary.warehouseCode,
    summary.status,
    ...summary.tasks.map((task) => task.material_code ?? ""),
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

export function PutawayInboundView({
  goodsReceipts,
  putawayTasks,
  activePutawayTask,
  putawayConfirmQty,
  putawayDestinationBinCode,
  putawayDestinationBinId,
  putawayDestinationBinInput,
  putawayFeedback,
  putawayMaterialScanInput,
  putawayMaterialScanProgress,
  putawayRemainingQty,
  canConfirmTasks,
  canScanTasks,
  working,
  onSelectTask,
  onPutawayBinInputChange,
  onPutawayConfirmQtyChange,
  onPutawayMaterialInputChange,
  onOpenPutawayBinScanner,
  onOpenPutawayMaterialScanner,
  onValidatePutawayMaterial,
  onRemoveScannedSerial,
  onValidatePutawayBin,
  onConfirmPutawayTask,
  onSavePutawayDraft,
  onViewChange,
}) {
  const isBinValidated = Boolean(putawayDestinationBinCode && putawayDestinationBinCode.trim());
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("list");
  const [selectedDocumentKey, setSelectedDocumentKey] = useState(null);
  const [tabFilter, setTabFilter] = useState("all");

  const summaries = useMemo(
    () => buildPutawaySummaries(putawayTasks, goodsReceipts),
    [goodsReceipts, putawayTasks],
  );

  const statusFilteredSummaries = useMemo(() => {
    if (tabFilter === "open") return summaries.filter((s) => s.status === "OPEN");
    if (tabFilter === "in_progress") return summaries.filter((s) => s.status === "IN_PROGRESS");
    if (tabFilter === "closed") return summaries.filter((s) => s.status === "CLOSED");
    return summaries;
  }, [summaries, tabFilter]);

  const counts = useMemo(() => {
    const c = { all: summaries.length, open: 0, in_progress: 0, closed: 0 };
    summaries.forEach((s) => {
      if (s.status === "OPEN") c.open += 1;
      else if (s.status === "IN_PROGRESS") c.in_progress += 1;
      else if (s.status === "CLOSED") c.closed += 1;
    });
    return c;
  }, [summaries]);

  const filteredSummaries = useMemo(
    () => statusFilteredSummaries.filter((summary) => matchesPutawaySearch(summary, search)),
    [statusFilteredSummaries, search],
  );

  const selectedDocument = useMemo(
    () =>
      summaries.find((summary) => summary.key === selectedDocumentKey) ?? null,
    [selectedDocumentKey, summaries],
  );

  const selectedDocumentTasks = selectedDocument?.tasks ?? [];

  useEffect(() => {
    if (!activePutawayTask) {
      setStage("list");
      setSelectedDocumentKey(null);
    }
  }, [activePutawayTask]);

  useEffect(() => {
    if (stage !== "detail" || !selectedDocument || activePutawayTask) {
      return;
    }
    const fallbackTask = firstOpenPutawayTask(selectedDocument.tasks);
    if (fallbackTask) {
      onSelectTask(fallbackTask);
    }
  }, [activePutawayTask, onSelectTask, selectedDocument, stage]);

  function openDocument(summary) {
    setSelectedDocumentKey(summary.key);
    const nextTask = firstOpenPutawayTask(summary.tasks);
    if (nextTask) {
      onSelectTask(nextTask);
    }
    setStage("detail");
    onViewChange?.("detail", summary.documentNo);
  }

  function backToList() {
    setStage("list");
    setSelectedDocumentKey(null);
    onViewChange?.("list", null);
  }

  async function handleConfirmPutaway() {
    const result = await onConfirmPutawayTask?.();
    if (result === "complete") {
      backToList();
    }
  }

  function exportList() {
    downloadCsv(
      "putaway-gr-list.csv",
      ["GR no.", "GR date", "Supplier", "Warehouse", "Plant", "Lines", "Pending qty", "Status"],
      filteredSummaries.map((summary) => [
        summary.documentNo,
        formatDate(summary.postingDate),
        summary.supplierName || summary.supplierCode || "",
        summary.warehouseCode || "",
        summary.plantCode || "",
        summary.totalLines,
        summary.pendingQuantityDisplay,
        summary.status,
      ]),
    );
  }

  const auth = useAuth();
  const operatorName = auth?.user?.full_name || auth?.user?.username || "System User";

  const auditEvents = useMemo(() => {
    if (!selectedDocument) return [];
    const events = [];
    const docNo = selectedDocument.documentNo || "GR";
    const dateStr = formatDateTime(
      selectedDocument.createdAt ||
        selectedDocument.created_at ||
        selectedDocument.postingDate,
    );

    // 1. Goods Receipt Created Event
    events.push({
      id: "gr-created",
      title: "Goods Receipt Created & Awaiting Putaway",
      action: "CREATED",
      display_time: dateStr,
      actor_name: selectedDocument.created_by_name || operatorName,
      description: `Goods Receipt ${docNo} posted for supplier ${selectedDocument.supplierName || selectedDocument.supplierCode || 'Supplier'} at ${selectedDocument.plantCode || 'Plant'}. ${selectedDocument.totalLines} putaway ${selectedDocument.totalLines === 1 ? 'line' : 'lines'} generated.`,
      iconColor: "text-blue-600 bg-blue-500/10 border-blue-500/20",
    });

    // 2. Scan & Validation Events from Putaway Tasks
    (selectedDocumentTasks || []).forEach((task) => {
      const matCode = task.material_code || "Material";
      const matName = task.material_name || "";
      const isSerial = task.is_serial_managed;
      const scannedSerials = task.scanned_serials || [];
      const validScans = task.valid_material_scan_count || 0;

      const taskTime = formatDateTime(
        task.confirmed_at ||
          task.completed_at ||
          task.updated_at ||
          task.created_at ||
          selectedDocument.createdAt ||
          selectedDocument.postingDate,
      );

      if (validScans > 0 || scannedSerials.length > 0) {
        events.push({
          id: `mat-validated-${task.id}`,
          title: "Material & Serial QR Validated",
          action: "SCANNED",
          display_time: taskTime,
          actor_name: operatorName,
          description: `Material ${matCode} (${matName}) QR code validated.${isSerial && scannedSerials.length ? ` Scanned serial units: ${scannedSerials.join(', ')}.` : ''}`,
          iconColor: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
        });
      }

      if (putawayDestinationBinCode || task.to_bin_code) {
        const targetBin = putawayDestinationBinCode || task.to_bin_code;
        events.push({
          id: `bin-validated-${task.id}`,
          title: "Destination Bin Validated",
          action: "BIN_ASSIGNED",
          display_time: taskTime,
          actor_name: operatorName,
          description: `Destination bin ${targetBin} validated for putaway line ${displayLineNo(task.line_no ?? 1)} (${matCode}).`,
          iconColor: "text-purple-600 bg-purple-500/10 border-purple-500/20",
        });
      }

      if (
        task.status === "CONFIRMED" ||
        task.status === "COMPLETED" ||
        selectedDocument.status === "CLOSED" ||
        selectedDocument.status === "COMPLETED"
      ) {
        events.push({
          id: `putaway-confirmed-${task.id}`,
          title: "Putaway Confirmed & Inventory Posted",
          action: "COMPLETED",
          display_time: taskTime,
          actor_name: operatorName,
          description: `Putaway completed for ${matCode}. Quantity transferred from ${task.from_bin_code || 'GR receiving area'} to ${task.to_bin_code || putawayDestinationBinCode || 'Destination bin'}. Stock updated in ${selectedDocument.plantCode || 'Plant'}.`,
          iconColor: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
        });
      }
    });

    return events;
  }, [selectedDocument, selectedDocumentTasks, putawayDestinationBinCode, operatorName]);

  if (stage === "detail" && selectedDocument) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-lg hover:bg-muted"
              onClick={backToList}
              title="Back to putaway list"
            >
              <ArrowLeft className="size-5 text-foreground" />
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Putaway 
              </h1>
              {/* <p className="text-xs text-muted-foreground">
                Select material, scan bin and serial (if applicable) to complete putaway.
              </p> */}
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-blue-500/30 dark:bg-blue-950/40 dark:text-blue-300">
            <Package className="size-3.5" />
            {selectedDocument.status}
          </span>
        </div>

        {/* 1. GR Information Card */}
        <div className="rounded-xl border border-border/70 bg-card p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
              <FileText className="size-4" />
            </div>
            <h2 className="text-sm font-bold text-foreground">
              GR Information
            </h2>
          </div>

          <div className="grid gap-x-12 gap-y-2.5 sm:grid-cols-2">
            <div className="space-y-2">
              <DetailRow label="GR Number" value={selectedDocument.documentNo} />
              <DetailRow label="GR Date" value={formatDate(selectedDocument.postingDate)} />
              <DetailRow label="Supplier" value={selectedDocument.supplierName || selectedDocument.supplierCode || "—"} />
            </div>
            <div className="space-y-2">
              <DetailRow label="Plant" value={selectedDocument.plantCode || "—"} />
              <DetailRow label="Warehouse" value={selectedDocument.warehouseCode || "—"} />
              <DetailRow label="Total Lines" value={String(selectedDocument.totalLines)} />
            </div>
          </div>
        </div>

        {/* 2. Material Profile Card */}
        <div className="rounded-xl border border-border/70 bg-card p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
              <Package className="size-4" />
            </div>
            <h2 className="text-sm font-bold text-foreground">
              Material Profile
            </h2>
          </div>

          {activePutawayTask ? (
            <div className="grid gap-x-12 gap-y-2.5 sm:grid-cols-2">
              <div className="space-y-2">
                <DetailRow
                  label="Material"
                  value={
                    activePutawayTask.material_name
                      ? `${activePutawayTask.material_code} — ${activePutawayTask.material_name}`
                      : activePutawayTask.material_code ?? "—"
                  }
                />
                {activePutawayTask.is_batch_managed ? (
                  <>
                    <DetailRow
                      label="Batch"
                      value={activePutawayTask.batch_code ?? "—"}
                    />
                    {activePutawayTask.expiry_date ? (
                      <DetailRow
                        label="Expiry"
                        value={formatDate(activePutawayTask.expiry_date)}
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
              <div className="space-y-2">
                <DetailRow
                  label="Remaining Qty"
                  value={formatQuantityWithUom(
                    String(putawayRemainingQty),
                    activePutawayTask.uom,
                  )}
                />
                {activePutawayTask.is_batch_managed && activePutawayTask.manufacturing_date ? (
                  <DetailRow
                    label="MFG Date"
                    value={formatDate(activePutawayTask.manufacturing_date)}
                  />
                ) : null}
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No active material line selected.</p>
          )}
        </div>

        {/* 3. Putaway Scanning & Confirmation Card */}
        <div className="rounded-xl border border-border/70 bg-card p-5 shadow-2xs space-y-4">
          {/* Material Line Selector */}
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-foreground">
              Material Line
            </span>
            <select
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-2xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
              value={activePutawayTask?.id ?? ""}
              onChange={(event) => {
                const nextTask = selectedDocumentTasks.find(
                  (task) => task.id === event.target.value,
                );
                if (nextTask) onSelectTask(nextTask);
              }}
            >
              {selectedDocumentTasks.map((task) => (
                <option key={task.id} value={task.id}>
                  Line {task.line_no != null ? displayLineNo(task.line_no) : "—"} · {task.material_code ?? "—"} · {task.material_name ? `${task.material_name} · ` : ""}{formatQuantityWithUom(String(getPutawayRemainingQuantity(task)), task.uom)}
                </option>
              ))}
            </select>
          </div>

          {activePutawayTask ? (
            <>
              {putawayFeedback ? (
                <p
                  className={cn(
                    "text-sm font-medium",
                    putawayFeedback.type === "error"
                      ? "text-destructive"
                      : "text-emerald-700 dark:text-emerald-400",
                  )}
                >
                  {putawayFeedback.text}
                </p>
              ) : null}

              {!canScanTasks ? (
                <p className="text-sm text-muted-foreground">
                  QR and bin validation require scan permission.
                </p>
              ) : null}

              {(() => {
                const isPutawayTaskClosed =
                  selectedDocument?.status === "CLOSED" ||
                  selectedDocument?.status === "COMPLETED" ||
                  activePutawayTask?.status === "CONFIRMED" ||
                  activePutawayTask?.status === "COMPLETED" ||
                  activePutawayTask?.status === "CLOSED" ||
                  Number(putawayRemainingQty ?? 0) <= 0;

                return isPutawayTaskClosed ? (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center space-y-1 dark:bg-emerald-950/20">
                    <p className="text-base font-bold text-emerald-800 dark:text-emerald-300">
                      ✓ Putaway Process Closed
                    </p>
                    <p className="text-xs text-emerald-700/90 dark:text-emerald-400">
                      All quantities for this document line have been fully put away. Remaining quantity is 0.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      {/* Left: Receiving Bin Card */}
                      <div className="space-y-3 rounded-xl border border-border/70 bg-card p-4 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="flex size-6 items-center justify-center rounded-md bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                              <MapPin className="size-3.5" />
                            </div>
                            <span className="text-sm font-bold text-foreground">
                              Receiving Bin
                            </span>
                          </div>
                          {putawayDestinationBinCode ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                              ✓ Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              Required First
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <QrCode className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-blue-600 dark:text-blue-400" />
                            <Input
                              value={putawayDestinationBinInput}
                              onChange={(event) =>
                                onPutawayBinInputChange(event.target.value)
                              }
                              placeholder="Scan or Enter Bin Code"
                              className="pl-9 text-sm font-mono"
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  onValidatePutawayBin();
                                }
                              }}
                            />
                          </div>
                          <ScanPillButton onClick={onOpenPutawayBinScanner} />
                        </div>

                        <div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:border-blue-500/40 dark:text-blue-400 dark:hover:bg-blue-950/40 font-semibold"
                            onClick={onValidatePutawayBin}
                            disabled={working === "scan-putaway-bin"}
                          >
                            {working === "scan-putaway-bin"
                              ? "Validating..."
                              : "Validate Bin"}
                          </Button>
                        </div>

                        <p className="text-xs font-medium text-muted-foreground">
                          Selected Bin:{" "}
                          <span className="font-bold text-foreground">
                            {putawayDestinationBinCode || "—"}
                          </span>
                        </p>
                      </div>

                      {/* Right: Serial No. Scan / Material Scan Card */}
                      <div
                        className={cn(
                          "space-y-3 rounded-xl border border-border/70 bg-card p-4 shadow-2xs transition-all",
                          !isBinValidated && "opacity-80",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="flex size-6 items-center justify-center rounded-md bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                              <ScanLine className="size-3.5" />
                            </div>
                            <span className="text-sm font-bold text-foreground">
                              {activePutawayTask?.is_serial_managed
                                ? "Serial No. Scan"
                                : "Material Scan"}
                            </span>
                          </div>
                          {isBinValidated ? (
                            activePutawayTask?.is_serial_managed ? (
                              <span className="inline-flex items-center rounded-md bg-blue-500/10 px-2 py-0.5 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                                Serial Managed
                              </span>
                            ) : null
                          ) : (
                            <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              Validate Bin First
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <QrCode className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-blue-600 dark:text-blue-400" />
                            <Input
                              value={putawayMaterialScanInput}
                              disabled={!isBinValidated}
                              onChange={(event) =>
                                onPutawayMaterialInputChange(event.target.value)
                              }
                              placeholder={
                                !isBinValidated
                                  ? "Disabled — Validate Bin First"
                                  : activePutawayTask?.is_serial_managed
                                    ? "Scan or Enter Serial No."
                                    : "Scan or enter material code"
                              }
                              className="pl-9 text-sm font-mono"
                              onKeyDown={(event) => {
                                if (event.key === "Enter" && isBinValidated) {
                                  event.preventDefault();
                                  onValidatePutawayMaterial();
                                }
                              }}
                            />
                          </div>
                          <ScanPillButton
                            onClick={onOpenPutawayMaterialScanner}
                            disabled={!isBinValidated}
                          />
                        </div>

                        <div className="flex items-center gap-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:border-blue-500/40 dark:text-blue-400 dark:hover:bg-blue-950/40 font-semibold"
                            onClick={onValidatePutawayMaterial}
                            disabled={
                              !isBinValidated ||
                              !activePutawayTask ||
                              working === "scan-putaway-material"
                            }
                          >
                            {working === "scan-putaway-material"
                              ? "Validating..."
                              : activePutawayTask?.is_serial_managed
                                ? "Validate Serial"
                                : "Validate Material"}
                          </Button>
                          <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                            {putawayMaterialScanProgress.current} /{" "}
                            {putawayMaterialScanProgress.required} Scanned
                          </span>
                        </div>

                        {activePutawayTask?.is_serial_managed &&
                        (activePutawayTask.scanned_serials || []).length > 0 ? (
                          <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
                            <p className="text-[11px] font-semibold text-muted-foreground">
                              Scanned Serial Units:
                            </p>
                            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                              {(activePutawayTask.scanned_serials || []).map((sn, idx) => {
                                const cleanSn = parseScannedQrText(sn, "SERIAL");
                                return (
                                  <span
                                    key={`${cleanSn}-${idx}`}
                                    className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                                  >
                                    <span>✓ {cleanSn}</span>
                                    {onRemoveScannedSerial ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onRemoveScannedSerial(cleanSn);
                                        }}
                                        className="ml-0.5 rounded p-0.5 text-emerald-700/70 hover:bg-emerald-500/20 hover:text-red-600 dark:text-emerald-300/70 dark:hover:text-red-400 transition-colors"
                                        title={`Remove serial ${cleanSn}`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    ) : null}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Confirm Quantity Row */}
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-2xs">
                      <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                        <Package className="size-4" />
                      </div>
                      <span className="text-sm font-bold text-foreground">
                        Confirm Quantity
                      </span>
                      <div className="flex items-center gap-2 ml-auto sm:ml-4">
                        <Input
                          type="number"
                          min="0"
                          max={putawayRemainingQty}
                          value={putawayConfirmQty}
                          onChange={(event) =>
                            onPutawayConfirmQtyChange(event.target.value)
                          }
                          className="h-9 w-28 sm:w-36 text-center text-sm font-bold"
                        />
                        <span className="inline-flex h-9 items-center justify-center rounded-md border border-border/70 bg-muted/40 px-3 text-xs font-bold text-muted-foreground uppercase">
                          {activePutawayTask?.uom || "UNIT"}
                        </span>
                      </div>
                    </div>

                    {!canConfirmTasks ? (
                      <p className="text-sm text-muted-foreground">
                        This user does not have putaway confirm permission.
                      </p>
                    ) : null}

                    {/* Bottom Action Buttons */}
                    <div className="flex items-center justify-end gap-3 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="gap-2 border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:border-blue-500/40 dark:text-blue-400 dark:hover:bg-blue-950/40 font-semibold shadow-2xs"
                        onClick={onSavePutawayDraft}
                        disabled={!activePutawayTask}
                      >
                        <FileText className="size-4" />
                        Save to Draft
                      </Button>
                      <Button
                        type="button"
                        className="gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs"
                        onClick={handleConfirmPutaway}
                        disabled={
                          working === "confirm-putaway" ||
                          working === "scan-putaway-material" ||
                          working === "scan-putaway-bin" ||
                          !canConfirmTasks ||
                          !putawayDestinationBinId ||
                          !putawayConfirmQty ||
                          (!activePutawayTask.is_serial_managed &&
                            activePutawayTask.valid_material_scan_count < 1)
                        }
                      >
                        <Check className="size-4" />
                        {working === "confirm-putaway"
                          ? "Confirming..."
                          : "Confirm Putaway"}
                      </Button>
                    </div>
                  </>
                );
              })()}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              No putaway line is available for this GR.
            </p>
          )}
        </div>

        {/* Putaway Audit Log & Activity Trail Card */}
        <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <History className="size-5 text-primary" aria-hidden />
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Putaway Logs
              </h2>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              {auditEvents.length} {auditEvents.length === 1 ? "record" : "records"}
            </span>
          </div>

          <div className="pt-2">
            <AuditLogTimeline items={auditEvents} emptyText="No putaway audit logs recorded yet." />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex flex-wrap items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2">
          <div className="flex items-center gap-1">
            {[
              { id: "all", label: "All" },
              { id: "open", label: "Open" },
              { id: "in_progress", label: "In Progress" },
              { id: "closed", label: "Closed" },
            ].map((tab) => {
              const isActive = tabFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTabFilter(tab.id)}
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

        <InboundListToolbar
          search={search}
          onSearchChange={setSearch}
          filteredCount={filteredSummaries.length}
          totalCount={statusFilteredSummaries.length}
          placeholder="Search GR no., supplier, plant, warehouse, or material"
          onExport={exportList}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="text-[15px]">
                GR number
              </AdminTableHeadCell>

              <AdminTableHeadCell className="text-[15px]">
                GR date
              </AdminTableHeadCell>

              <AdminTableHeadCell className="text-[15px]">
                Supplier
              </AdminTableHeadCell>

              <AdminTableHeadCell className="text-[15px]">
                Warehouse
              </AdminTableHeadCell>

              <AdminTableHeadCell className="!text-left text-[15px]">
                Line Item
              </AdminTableHeadCell>

              {/* <AdminTableHeadCell className="!text-left text-[15px]">
                Pending qty
              </AdminTableHeadCell> */}

              <AdminTableHeadCell className="text-[15px]">
                Status
              </AdminTableHeadCell>

              <AdminTableHeadCell className="text-[15px] w-16 text-right">Action</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredSummaries.length ? (
              filteredSummaries.map((summary) => (
                <AdminTableBodyRow
                  key={summary.key}
                  onClick={() => openDocument(summary)}
                >
                  <AdminTableCell className={cn(inboundCompactCellClass, "font-mono text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.documentNo}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                    {formatDate(summary.postingDate)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                    {summary.supplierName || summary.supplierCode || "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300")}>
                    {summary.warehouseCode || "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "text-sm font-normal text-slate-700 dark:text-slate-300 tabular-nums")}>
                    {summary.totalLines}
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    <StatusBadge status={summary.status} />
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "w-16",
                    )}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenDocument(summary.documentNo);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={8}>
                {summaries.length
                  ? "No matching GR documents."
                  : "No printed GR documents are waiting for putaway."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
