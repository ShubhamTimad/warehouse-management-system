import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, Clock, History, ShieldCheck, X } from "lucide-react";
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
        postingDate: receipt?.posting_date ?? null,
        plantCode: receipt?.plant_code ?? "",
        warehouseCode: receipt?.warehouse_code ?? task.warehouse_code ?? "",
        supplierCode: receipt?.supplier_code ?? "",
        supplierName: receipt?.supplier_name ?? "",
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
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <AdminPanel
            title="GR Summary"
            description=""
            onBack={backToList}
          >
            <dl className="divide-y divide-border/50">
              {[
                ["GR Number", selectedDocument.documentNo],
                ["GR Date", formatDate(selectedDocument.postingDate)],
                [
                  "Supplier",
                  selectedDocument.supplierName ||
                  selectedDocument.supplierCode ||
                  "—",
                ],
                ["Plant", selectedDocument.plantCode || "—"],
                ["Warehouse", selectedDocument.warehouseCode || "—"],
                ["Total Lines", String(selectedDocument.totalLines)],
                ["Remaining Qty", selectedDocument.pendingQuantityDisplay],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-start justify-between gap-4 px-4 py-3"
                >
                  <dt className="text-xs font-bold text-foreground">
                    {label}
                  </dt>
                  <dd className="text-right text-sm font-normal text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-border/50 px-4 py-3">
              <StatusBadge status={selectedDocument.status} />
            </div>
          </AdminPanel>

          <AdminPanel
            title="Putaway Action"
            description=""
          >
            <div className="space-y-4 p-4">
              {selectedDocumentTasks.length > 1 ? (
                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-bold text-foreground">
                    Material Line
                  </span>
                  <select
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm"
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
                        Line {task.line_no != null ? displayLineNo(task.line_no) : "—"} · {task.material_code ?? "—"}{" "}
                        ·{" "}
                        {formatQuantityWithUom(
                          String(getPutawayRemainingQuantity(task)),
                          task.uom,
                        )}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {activePutawayTask ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-bold text-foreground">Material</p>
                      <p className="font-mono text-sm font-normal text-foreground">
                        {activePutawayTask.material_code ?? "—"}
                      </p>
                      <p className="text-xs font-normal">
                        {activePutawayTask.material_name}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        Management
                      </p>
                      <p className="text-sm font-normal text-foreground">
                        {putawayManagementLabel(activePutawayTask)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        Receiving Bin
                      </p>
                      <p className="text-sm font-normal text-foreground">
                        {activePutawayTask.from_bin_code ?? "GR receiving area"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        Remaining Qty
                      </p>
                      <p className="text-sm font-normal text-foreground">
                        {formatQuantityWithUom(
                          String(putawayRemainingQty),
                          activePutawayTask.uom,
                        )}
                      </p>
                    </div>
                    {activePutawayTask.is_batch_managed ? (
                      <>
                        <div>
                          <p className="text-xs font-bold text-foreground">
                            Batch
                          </p>
                          <p className="font-mono text-sm font-normal text-foreground">
                            {activePutawayTask.batch_code ?? "—"}
                          </p>
                        </div>
                        {activePutawayTask.manufacturing_date ? (
                          <div>
                            <p className="text-xs font-bold text-foreground">
                              MFG Date
                            </p>
                            <p className="text-sm font-normal text-foreground">
                              {formatDate(activePutawayTask.manufacturing_date)}
                            </p>
                          </div>
                        ) : null}
                        {activePutawayTask.expiry_date ? (
                          <div>
                            <p className="text-xs font-bold text-foreground">
                              Expiry
                            </p>
                            <p className="text-sm font-normal text-foreground">
                              {formatDate(activePutawayTask.expiry_date)}
                            </p>
                          </div>
                        ) : null}
                      </>
                    ) : null}
                  </div>

                  {putawayFeedback ? (
                    <p
                      className={cn(
                        "text-sm",
                        putawayFeedback.type === "error"
                          ? "text-destructive"
                          : "text-emerald-700",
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
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-center space-y-1.5 dark:bg-emerald-950/20">
                        <p className="text-base font-bold text-emerald-800 dark:text-emerald-300">
                          ✓ Putaway Process Closed
                        </p>
                        {/* <p className="text-xs text-emerald-700/90 dark:text-emerald-400">
                          All quantities for this document line have been fully put away. Remaining quantity is 0.
                        </p> */}
                      </div>
                    ) : (
                      <>
                        <div className="grid gap-4 md:grid-cols-2">
                          {/* STEP 1: Destination Bin Card */}
                          <div className="space-y-2 rounded-lg border border-border/60 bg-white p-3">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold text-foreground">
                                Bin Scan
                              </span>
                              {putawayDestinationBinCode ? (
                                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                  ✓ Bin Verified
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                  Required First
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <Input
                                value={putawayDestinationBinInput}
                                onChange={(event) =>
                                  onPutawayBinInputChange(event.target.value)
                                }
                                placeholder="Scan or Enter Bin Code"
                                onKeyDown={(event) => {
                                  if (event.key === "Enter") {
                                    event.preventDefault();
                                    onValidatePutawayBin();
                                  }
                                }}
                              />
                              <ScanPillButton onClick={onOpenPutawayBinScanner} />
                            </div>

                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                className="w-full"
                                onClick={onValidatePutawayBin}
                                disabled={working === "scan-putaway-bin"}
                              >
                                {working === "scan-putaway-bin"
                                  ? "Validating..."
                                  : "Validate Bin"}
                              </Button>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Selected Bin: <span className="font-semibold text-foreground">{putawayDestinationBinCode || "—"}</span>
                            </p>
                          </div>

                          {/* STEP 2: Material / Serial QR Scan Card */}
                          <div className={`space-y-2 rounded-lg border border-border/60 bg-white p-3 transition-colors ${isBinValidated ? "" : "opacity-80"}`}>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold text-foreground">
                                {activePutawayTask?.is_serial_managed ? "Serial No. Scan" : "Material Scan"}
                              </span>
                              {isBinValidated ? (
                                activePutawayTask?.is_serial_managed ? (
                                  <span className="inline-flex items-center rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                    Serial Managed
                                  </span>
                                ) : null
                              ) : (
                                <span className="inline-flex items-center rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                  🔒 Validate Bin First
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-semibold tabular-nums text-foreground">
                              {putawayMaterialScanProgress.current} /{" "}
                              {putawayMaterialScanProgress.required} Scanned
                            </p>

                            <div className="flex items-center gap-2">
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
                                      ? "Enter or scan serial no."
                                      : "Scan or enter material code"
                                }
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" && isBinValidated) {
                                    event.preventDefault();
                                    onValidatePutawayMaterial();
                                  }
                                }}
                              />
                              <ScanPillButton
                                onClick={onOpenPutawayMaterialScanner}
                                disabled={!isBinValidated}
                              />
                            </div>

                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                className="w-full"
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
                            </div>

                            {activePutawayTask?.is_serial_managed &&
                              (activePutawayTask.scanned_serials || []).length > 0 ? (
                              <div className="mt-2.5 space-y-1.5 border-t border-border/40 pt-2">
                                <div className="flex items-center justify-between">
                                  <p className="text-[11px] font-semibold text-muted-foreground">
                                    Scanned Serial Units:
                                  </p>
                                  {(putawayDestinationBinCode || activePutawayTask.to_bin_code) ? (
                                    <span className="inline-flex items-center gap-1 rounded border border-purple-500/30 bg-purple-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-purple-700 dark:text-purple-300">
                                      Validated Bin: {putawayDestinationBinCode || activePutawayTask.to_bin_code}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                                  {(activePutawayTask.scanned_serials || []).map((sn, idx) => {
                                    const cleanSn = parseScannedQrText(sn, "SERIAL");
                                    return (
                                      <span
                                        key={`${cleanSn}-${idx}`}
                                        className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                                      >
                                        <span>✓ {cleanSn}</span>
                                        {(putawayDestinationBinCode || activePutawayTask.to_bin_code) ? (
                                          <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-800 dark:text-purple-200">
                                            → {putawayDestinationBinCode || activePutawayTask.to_bin_code}
                                          </span>
                                        ) : (
                                          <span className="rounded bg-amber-500/20 px-1 text-[10px] font-medium text-amber-800 dark:text-amber-200">
                                            Pending Bin
                                          </span>
                                        )}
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

                        <div className="space-y-1.5 rounded-lg border border-border/60 bg-white p-3">
                          <label className="block space-y-1.5 text-sm">
                            <span className="text-xs font-bold text-foreground">
                              Confirm Quantity
                            </span>
                            <Input
                              value={putawayConfirmQty}
                              onChange={(event) =>
                                onPutawayConfirmQtyChange(event.target.value)
                              }
                            />
                          </label>
                        </div>

                        {!canConfirmTasks ? (
                          <p className="text-sm text-muted-foreground">
                            This user does not have putaway confirm permission.
                          </p>
                        ) : null}

                        <div className="flex gap-2.5 pt-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="flex-1 font-medium border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            onClick={onSavePutawayDraft}
                            disabled={!activePutawayTask}
                          >
                            Save to Draft
                          </Button>
                          <Button
                            type="button"
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium"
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
          </AdminPanel>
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

          <div className="relative space-y-3 pt-2">
            {auditEvents.map((evt) => (
              <div
                key={evt.id}
                className="flex items-start gap-4 rounded-lg border border-border/50 bg-muted/20 p-4 transition-colors hover:bg-muted/30"
              >
                <div className={`flex size-8 shrink-0 items-center justify-center rounded-full border ${evt.iconColor}`}>
                  <History className="size-4" aria-hidden />
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {evt.title}{" "}
                      <span className="font-normal text-xs text-muted-foreground">
                        by <strong className="font-semibold text-foreground">{evt.actor_name}</strong>
                      </span>
                    </p>
                    <span className="text-xs font-medium text-muted-foreground">
                      {evt.display_time}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {evt.description}
                  </p>
                </div>
              </div>
            ))}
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

              <AdminTableHeadCell className="text-right text-[15px]">
                Line Item
              </AdminTableHeadCell>

              {/* <AdminTableHeadCell className="text-right text-[15px]">
                Pending qty
              </AdminTableHeadCell> */}

              <AdminTableHeadCell className="text-[15px]">
                Status
              </AdminTableHeadCell>

              <AdminTableHeadCell className="w-10 text-[15px]">
                <span className="sr-only">Open</span>
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredSummaries.length ? (
              filteredSummaries.map((summary) => (
                <AdminTableBodyRow
                  key={summary.key}
                  onClick={() => openDocument(summary)}
                >
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "font-mono text-sm font-normal",
                    )}
                  >
                    {summary.documentNo}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "font-normal",
                    )}
                  >
                    {formatDate(summary.postingDate)}
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    {summary.supplierName || summary.supplierCode || "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "font-mono text-sm font-semibold",
                    )}
                  >
                    {summary.warehouseCode || "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-right tabular-nums",
                    )}
                  >
                    {summary.totalLines}
                  </AdminTableCell>
                  {/* <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-right tabular-nums",
                    )}
                  >
                    {summary.pendingQuantityDisplay}
                  </AdminTableCell> */}
                  <AdminTableCell className={inboundCompactCellClass}>
                    <StatusBadge status={summary.status} />
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "w-10 text-muted-foreground/50",
                    )}
                  >
                    <ChevronRight className="ml-auto size-4" aria-hidden />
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
