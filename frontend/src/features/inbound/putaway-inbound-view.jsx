import { useEffect, useMemo, useRef, useState } from"react";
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
} from"lucide-react";
import { AuditLogTimeline } from"@/components/common/audit-log-timeline";
import { useAuth } from"@/context/auth-context";
import {
  InboundListToolbar,
  inboundCompactCellClass,
} from"@/features/inbound/inbound-list-toolbar";
import {
  downloadXlsx,
  downloadCsv,
  firstOpenPutawayTask,
  getPutawayDocumentKey,
  getPutawayRemainingQuantity,
  putawayManagementLabel,
  summarizePutawayDocumentStatus,
} from "@/features/inbound/inbound-shared";
import { parseScannedQrText } from"@/utils/qr-scan-parser";
import { ScanPillButton } from"@/components/ui/scan-button";
import { AdminPanel } from"@/components/layout/admin-ui";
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
} from"@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { api } from "@/lib/api";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { cn, displayLineNo } from"@/lib/utils";
import {
  formatDate,
  formatDateTime,
  formatQuantityWithUom,
  StatusBadge,
} from"@/pages/workspace/workspace-shared";

function isoDay(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function DetailRow({ label, value, labelWidth ="w-36 sm:w-44" }) {
  return (
    <div className="flex items-start text-xs sm:text-sm">
      <span className={cn("shrink-0 font-semibold text-foreground", labelWidth)}>
        {label}
      </span>
      <span className="mr-3 shrink-0 text-muted-foreground">:</span>
      <span className="min-w-0 flex-1 font-medium text-foreground break-words">
        {value ||"—"}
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
        postingDate: receipt?.posting_date ?? receipt?.document_date ?? receipt?.created_at ?? task.posting_date ?? task.document_date ?? task.completed_at ?? task.created_at ?? null,
        plantCode: receipt?.plant_code ?? task.plant_code ??"",
        warehouseCode: receipt?.warehouse_code ?? task.warehouse_code ??"",
        supplierCode: receipt?.supplier_code ??"",
        supplierName: receipt?.supplier_name ??"",
        poNumber:
          receipt?.po_number ??
          receipt?.purchase_order_number ??
          receipt?.external_reference_no ??
          receipt?.reference_no ??
          task.po_number ??"—",
        deliveryNote:
          receipt?.delivery_note ??
          receipt?.delivery_note_no ??
          receipt?.bill_of_lading ??
          receipt?.vendor_doc_no ??"—",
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
        receipt?.warehouse_code ?? task.warehouse_code ??"";
    }
    if (!existing.plantCode) {
      existing.plantCode = receipt?.plant_code ??"";
    }
    if (
      existing.poNumber ==="—" &&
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
      existing.deliveryNote ==="—" &&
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
      const leftDate = left.postingDate ??"";
      const rightDate = right.postingDate ??"";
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
    ...summary.tasks.map((task) => task.material_code ??""),
  ]
    .join("")
    .toLowerCase()
    .includes(normalized);
}

export function PutawayInboundView({
  goodsReceipts,
  putawayTasks,
  emptyBins = [],
  inventoryQuants = [],
  initialFromDate = "",
  initialToDate = "",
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
  const isMaterialValidated = Boolean(
    activePutawayTask?.is_serial_managed
      ? putawayMaterialScanProgress?.current >= (putawayMaterialScanProgress?.required || 1) &&
          (putawayMaterialScanProgress?.required || 0) > 0
      : (activePutawayTask?.valid_material_scan_count || 0) >= 1 &&
          (!putawayMaterialScanInput.trim() ||
            putawayMaterialScanInput.trim().toUpperCase() ===
              (activePutawayTask?.material_code || "").trim().toUpperCase()),
  );
  const effectiveMaterialScanCount = activePutawayTask?.is_serial_managed
    ? (putawayMaterialScanProgress?.current || 0)
    : isMaterialValidated
      ? 1
      : 0;
  const isMaterialReadyForBin = Boolean(
    activePutawayTask?.is_serial_managed
      ? (putawayMaterialScanProgress?.current || 0) > 0
      : isMaterialValidated,
  );
  const isMaterialReadyForConfirm = Boolean(
    activePutawayTask?.is_serial_managed
      ? (putawayMaterialScanProgress?.current || 0) > 0 &&
          Number(putawayConfirmQty || 0) <= (putawayMaterialScanProgress?.current || 0)
      : isMaterialValidated,
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [stage, setStage] = useState("list");
  const [selectedDocumentKey, setSelectedDocumentKey] = useState(null);
  const [tabFilter, setTabFilter] = useState("all");
  const [fromDate, setFromDate] = useState(initialFromDate || "");
  const [toDate, setToDate] = useState(initialToDate || "");

  const lastAutoMatAttemptRef = useRef("");
  const lastAutoBinAttemptRef = useRef("");
  const matAutoTimerRef = useRef(null);
  const binAutoTimerRef = useRef(null);
  const onValidateMaterialRef = useRef(onValidatePutawayMaterial);
  const onValidateBinRef = useRef(onValidatePutawayBin);

  useEffect(() => {
    onValidateMaterialRef.current = onValidatePutawayMaterial;
  }, [onValidatePutawayMaterial]);

  useEffect(() => {
    onValidateBinRef.current = onValidatePutawayBin;
  }, [onValidatePutawayBin]);

  useEffect(() => {
    lastAutoMatAttemptRef.current = "";
    lastAutoBinAttemptRef.current = "";
  }, [activePutawayTask?.id]);

  useEffect(() => {
    if (!putawayMaterialScanInput.trim()) {
      lastAutoMatAttemptRef.current = "";
    }
  }, [putawayMaterialScanInput]);

  useEffect(() => {
    if (!putawayDestinationBinInput.trim()) {
      lastAutoBinAttemptRef.current = "";
    }
  }, [putawayDestinationBinInput]);

  useEffect(() => {
    if (stage !== "detail" || !activePutawayTask || !canScanTasks) return;
    const trimmed = (putawayMaterialScanInput || "").trim();
    if (!trimmed || working === "scan-putaway-material") return;
    if (!activePutawayTask.is_serial_managed && isMaterialValidated) return;
    if (activePutawayTask.is_serial_managed && trimmed.length < 2) return;

    const attemptKey = `${activePutawayTask.id}:${trimmed.toUpperCase()}`;
    if (lastAutoMatAttemptRef.current === attemptKey) return;

    if (activePutawayTask.is_serial_managed) {
      const cleanSerial = parseScannedQrText(trimmed, "SERIAL").toUpperCase();
      const alreadyScanned = (activePutawayTask.scanned_serials || []).some(
        (sn) => parseScannedQrText(sn, "SERIAL").toUpperCase() === cleanSerial,
      );
      if (alreadyScanned) return;
    }

    const timerId = window.setTimeout(() => {
      lastAutoMatAttemptRef.current = attemptKey;
      onValidateMaterialRef.current?.(trimmed);
    }, 400);
    matAutoTimerRef.current = timerId;

    return () => {
      window.clearTimeout(timerId);
    };
  }, [
    stage,
    activePutawayTask,
    canScanTasks,
    putawayMaterialScanInput,
    isMaterialValidated,
    working,
  ]);

  useEffect(() => {
    if (stage !== "detail" || !activePutawayTask || !isMaterialReadyForBin) return;
    const trimmed = (putawayDestinationBinInput || "").trim();
    if (!trimmed || working === "scan-putaway-bin") return;
    if (
      isBinValidated &&
      trimmed.toUpperCase() === (putawayDestinationBinCode || "").trim().toUpperCase()
    ) {
      return;
    }

    const attemptKey = `${activePutawayTask.id}:${trimmed.toUpperCase()}`;
    if (lastAutoBinAttemptRef.current === attemptKey) return;

    const timerId = window.setTimeout(() => {
      lastAutoBinAttemptRef.current = attemptKey;
      onValidateBinRef.current?.(trimmed);
    }, 400);
    binAutoTimerRef.current = timerId;

    return () => {
      window.clearTimeout(timerId);
    };
  }, [
    stage,
    activePutawayTask,
    isMaterialReadyForBin,
    putawayDestinationBinInput,
    isBinValidated,
    putawayDestinationBinCode,
    working,
  ]);

  useEffect(() => {
    setPage(1);
  }, [search, tabFilter, fromDate, toDate]);

  useEffect(() => {
    if (initialFromDate !== undefined) setFromDate(initialFromDate || "");
    if (initialToDate !== undefined) setToDate(initialToDate || "");
  }, [initialFromDate, initialToDate]);

  const [internalQuants, setInternalQuants] = useState([]);
  const [internalEmptyBins, setInternalEmptyBins] = useState([]);

  useEffect(() => {
    api
      .get("/warehouse/inventory/quants?only_positive=true&limit=2000", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalQuants(list);
      })
      .catch(() => {});

    api
      .get("/warehouse/inventory/empty-bins?limit=2000", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalEmptyBins(list);
      })
      .catch(() => {});
  }, []);

  const allQuants = useMemo(() => {
    return inventoryQuants && inventoryQuants.length > 0 ? inventoryQuants : internalQuants;
  }, [inventoryQuants, internalQuants]);

  const allEmptyBins = useMemo(() => {
    return emptyBins && emptyBins.length > 0 ? emptyBins : internalEmptyBins;
  }, [emptyBins, internalEmptyBins]);

  const targetMatCode = String(activePutawayTask?.material_code || "").trim().toUpperCase();
  const targetWh = String(activePutawayTask?.warehouse_code || "").trim().toUpperCase();

  const { existingMaterialBins, emptyBinOptions, suggestedBinOptions, isNewMaterial } = useMemo(() => {
    if (!targetMatCode) {
      return { existingMaterialBins: [], emptyBinOptions: [], suggestedBinOptions: [], isNewMaterial: false };
    }

    const occupiedMap = new Map();
    (allQuants || []).forEach((q) => {
      const qMat = String(q.material_code || "").trim().toUpperCase();
      const qWh = String(q.warehouse_code || "").trim().toUpperCase();
      const qBin = String(q.bin_code || "").trim().toUpperCase();
      const qty = Number(q.available_qty ?? q.quantity ?? 0);

      if (!qBin || qBin.startsWith("QA-REJECT") || qBin.startsWith("SCRAP") || qBin.startsWith("LOST") || qBin.startsWith("DAMAGE")) {
        return;
      }

      if (targetWh && qWh && qWh !== targetWh) return;

      if (qMat === targetMatCode && qty > 0) {
        const existing = occupiedMap.get(qBin) || {
          bin_code: qBin,
          warehouse_code: qWh,
          storage_location_code: q.storage_location_code || "",
          total_qty: 0,
          uom: q.uom || activePutawayTask?.uom || "Unit",
        };
        existing.total_qty += qty;
        occupiedMap.set(qBin, existing);
      }
    });

    const existingBins = Array.from(occupiedMap.values()).map((b) => ({
      value: b.bin_code,
      label: `📦 ${b.bin_code} · Current Stock: ${b.total_qty} ${b.uom} (Existing Material Bin)`,
      searchText: `${b.bin_code} ${targetMatCode} existing stock current ${b.storage_location_code}`,
      isExisting: true,
      stockQty: b.total_qty,
      binCode: b.bin_code,
    }));

    const emptyMap = new Map();
    (allEmptyBins || []).forEach((b) => {
      const binCode = String(b.bin_code || "").trim().toUpperCase();
      const bWh = String(b.warehouse_code || "").trim().toUpperCase();
      if (!binCode || binCode.startsWith("QA-REJECT") || binCode.startsWith("SCRAP") || binCode.startsWith("LOST") || binCode.startsWith("DAMAGE")) {
        return;
      }
      if (targetWh && bWh && bWh !== targetWh) return;
      if (!occupiedMap.has(binCode) && !emptyMap.has(binCode)) {
        emptyMap.set(binCode, {
          value: binCode,
          label: `🟢 ${binCode} · Empty Bin${b.storage_location_code ? ` (${b.storage_location_code})` : ""}`,
          searchText: `${binCode} empty bin available ${b.storage_location_code || ""} ${bWh}`,
          isEmpty: true,
          binCode: binCode,
        });
      }
    });

    const emptyList = Array.from(emptyMap.values());
    const isNew = existingBins.length === 0;

    const combined = [...existingBins, ...emptyList];

    return {
      existingMaterialBins: existingBins,
      emptyBinOptions: emptyList,
      suggestedBinOptions: combined,
      isNewMaterial: isNew,
    };
  }, [allQuants, allEmptyBins, targetMatCode, targetWh, activePutawayTask?.uom]);

  const summaries = useMemo(
    () => buildPutawaySummaries(putawayTasks, goodsReceipts),
    [goodsReceipts, putawayTasks],
  );

  const dateFilteredSummaries = useMemo(() => {
    return summaries.filter((summary) => {
      if (!fromDate && !toDate) return true;
      const day = isoDay(summary.postingDate);
      if (!day) return true;
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });
  }, [summaries, fromDate, toDate]);

  const statusFilteredSummaries = useMemo(() => {
    if (tabFilter ==="open") return dateFilteredSummaries.filter((s) => s.status ==="OPEN");
    if (tabFilter ==="in_progress") return dateFilteredSummaries.filter((s) => s.status ==="IN_PROGRESS");
    if (tabFilter ==="closed") return dateFilteredSummaries.filter((s) => s.status ==="CLOSED");
    return dateFilteredSummaries;
  }, [dateFilteredSummaries, tabFilter]);

  const counts = useMemo(() => {
    const c = { all: dateFilteredSummaries.length, open: 0, in_progress: 0, closed: 0 };
    dateFilteredSummaries.forEach((s) => {
      if (s.status ==="OPEN") c.open += 1;
      else if (s.status ==="IN_PROGRESS") c.in_progress += 1;
      else if (s.status ==="CLOSED") c.closed += 1;
    });
    return c;
  }, [dateFilteredSummaries]);

  const filteredSummaries = useMemo(
    () => statusFilteredSummaries.filter((summary) => matchesPutawaySearch(summary, search)),
    [statusFilteredSummaries, search],
  );

  const totalPages = Math.max(1, Math.ceil(filteredSummaries.length / pageSize));
  const paginatedSummaries = useMemo(() => {
    return filteredSummaries.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredSummaries, page, pageSize]);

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
    if (stage !=="detail" || !selectedDocument || activePutawayTask) {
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
    if (result ==="complete") {
      backToList();
    }
  }

  function exportList() {
    downloadXlsx(
      "putaway-gr-list.xlsx",
      ["GR No.", "Posting Date", "Supplier", "Warehouse", "Plant", "Lines", "Pending qty", "Status"],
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
      "Putaway Receipts",
    );
  }

  const auth = useAuth();
  const operatorName = auth?.user?.full_name || auth?.user?.username ||"System User";

  const auditEvents = useMemo(() => {
    if (!selectedDocument) return [];
    const events = [];
    const docNo = selectedDocument.documentNo ||"GR";
    const dateStr = formatDateTime(
      selectedDocument.createdAt ||
        selectedDocument.created_at ||
        selectedDocument.postingDate,
    );

    // 1. Goods Receipt Created Event
    events.push({
      id:"gr-created",
      title:"Goods Receipt Created & Awaiting Putaway",
      action:"CREATED",
      display_time: dateStr,
      actor_name: selectedDocument.created_by_name || operatorName,
      description: `Goods Receipt ${docNo} posted for supplier ${selectedDocument.supplierName || selectedDocument.supplierCode || 'Supplier'} at ${selectedDocument.plantCode || 'Plant'}. ${selectedDocument.totalLines} putaway ${selectedDocument.totalLines === 1 ? 'line' : 'lines'} generated.`,
      iconColor:"text-blue-600 bg-blue-500/10 border-blue-500/20",
    });

    // 2. Scan & Validation Events from Putaway Tasks
    (selectedDocumentTasks || []).forEach((task) => {
      const matCode = task.material_code ||"Material";
      const matName = task.material_name ||"";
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
          title:"Material & Serial QR Validated",
          action:"SCANNED",
          display_time: taskTime,
          actor_name: operatorName,
          description: `Material ${matCode} (${matName}) QR code validated.${isSerial && scannedSerials.length ? ` Scanned serial units: ${scannedSerials.join(', ')}.` : ''}`,
          iconColor:"text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
        });
      }

      if (putawayDestinationBinCode || task.to_bin_code) {
        const targetBin = putawayDestinationBinCode || task.to_bin_code;
        events.push({
          id: `bin-validated-${task.id}`,
          title:"Destination Bin Validated",
          action:"BIN_ASSIGNED",
          display_time: taskTime,
          actor_name: operatorName,
          description: `Destination bin ${targetBin} validated for putaway line ${displayLineNo(task.line_no ?? 1)} (${matCode}).`,
          iconColor:"text-purple-600 bg-purple-500/10 border-purple-500/20",
        });
      }

      if (
        task.status ==="CONFIRMED" ||
        task.status ==="COMPLETED" ||
        selectedDocument.status ==="CLOSED" ||
        selectedDocument.status ==="COMPLETED"
      ) {
        events.push({
          id: `putaway-confirmed-${task.id}`,
          title:"Putaway Confirmed & Inventory Posted",
          action:"COMPLETED",
          display_time: taskTime,
          actor_name: operatorName,
          description: `Putaway completed for ${matCode}. Quantity transferred from ${task.from_bin_code || 'GR receiving area'} to ${task.to_bin_code || putawayDestinationBinCode || 'Destination bin'}. Stock updated in ${selectedDocument.plantCode || 'Plant'}.`,
          iconColor:"text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
        });
      }
    });

    return events;
  }, [selectedDocument, selectedDocumentTasks, putawayDestinationBinCode, operatorName]);

  if (stage ==="detail" && selectedDocument) {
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
              <DetailRow label="GR No." value={selectedDocument.documentNo} />
              <DetailRow label="Posting Date" value={formatDate(selectedDocument.postingDate)} />
              <DetailRow label="Supplier" value={selectedDocument.supplierName || selectedDocument.supplierCode ||"—"} />
            </div>
            <div className="space-y-2">
              <DetailRow label="Plant" value={selectedDocument.plantCode ||"—"} />
              <DetailRow label="Warehouse" value={selectedDocument.warehouseCode ||"—"} />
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
                  label="Material Code"
                  value={activePutawayTask.material_code ??"—"}
                />
                <DetailRow
                  label="Material Description"
                  value={activePutawayTask.material_name ||"—"}
                />
                {activePutawayTask.is_batch_managed ? (
                  <>
                    <DetailRow
                      label="Batch"
                      value={activePutawayTask.batch_code ??"—"}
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
              value={activePutawayTask?.id ??""}
              onChange={(event) => {
                const nextTask = selectedDocumentTasks.find(
                  (task) => task.id === event.target.value,
                );
                if (nextTask) onSelectTask(nextTask);
              }}
            >
              {selectedDocumentTasks.map((task, idx) => (
                <option key={task.id} value={task.id}>
                  Line {idx + 1} · {task.material_code ??"—"} · {task.material_name ? `${task.material_name} · ` :""}{formatQuantityWithUom(String(getPutawayRemainingQuantity(task)), task.uom)}
                </option>
              ))}
            </select>
          </div>

          {activePutawayTask ? (
            <>
              {putawayFeedback?.type === "error" ? (
                <p className="text-sm font-medium text-destructive">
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
                  selectedDocument?.status ==="CLOSED" ||
                  selectedDocument?.status ==="COMPLETED" ||
                  activePutawayTask?.status ==="CONFIRMED" ||
                  activePutawayTask?.status ==="COMPLETED" ||
                  activePutawayTask?.status ==="CLOSED" ||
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
                      {/* Step 1 (Left): Material Scan / Serial No. Scan Card */}
                      <div className="space-y-3 rounded-xl border border-border/70 bg-card p-4 shadow-2xs transition-all">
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
                          {activePutawayTask?.is_serial_managed ? (
                            <span className="inline-flex items-center rounded-md bg-blue-500/10 px-2 py-0.5 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                              Serial Managed
                            </span>
                          ) : null}
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-foreground">
                            {activePutawayTask?.is_serial_managed
                              ? "Scan / Enter Serial No."
                              : "Scan / Enter Material Code"}
                          </label>
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <Input
                                value={putawayMaterialScanInput}
                                onChange={(event) =>
                                  onPutawayMaterialInputChange(event.target.value)
                                }
                                placeholder={
                                  activePutawayTask?.is_serial_managed
                                    ? "Scan or enter serial no."
                                    : "Scan or enter material code"
                                }
                                className={cn(
                                  "text-sm font-mono",
                                  isMaterialValidated &&
                                    "border-emerald-500 pr-9 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20",
                                )}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter") {
                                    event.preventDefault();
                                    if (matAutoTimerRef.current) {
                                      window.clearTimeout(matAutoTimerRef.current);
                                    }
                                    const trimmed = (putawayMaterialScanInput || "").trim();
                                    if (trimmed && activePutawayTask) {
                                      lastAutoMatAttemptRef.current = `${activePutawayTask.id}:${trimmed.toUpperCase()}`;
                                    }
                                    onValidatePutawayMaterial(trimmed);
                                  }
                                }}
                              />
                              {isMaterialValidated ? (
                                <CheckCircle2
                                  className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-emerald-600"
                                  aria-hidden
                                />
                              ) : null}
                            </div>
                            <ScanPillButton onClick={onOpenPutawayMaterialScanner} />
                          </div>

                          {working === "scan-putaway-material" ? (
                            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                              <Clock className="size-3.5" aria-hidden />
                              Verifying...
                            </p>
                          ) : isMaterialValidated ? (
                            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
                              {activePutawayTask?.is_serial_managed
                                ? "All serials successfully verified"
                                : "Material successfully verified"}
                            </p>
                          ) : activePutawayTask?.is_serial_managed &&
                            (putawayMaterialScanProgress?.current || 0) > 0 ? (
                            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
                              {putawayMaterialScanProgress.current} of{" "}
                              {putawayMaterialScanProgress.required} serial(s) verified
                            </p>
                          ) : null}
                        </div>

                        <div className="space-y-2 border-t border-border/60 pt-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-muted-foreground">
                              Verified Material
                            </span>
                            <span className="font-bold text-foreground">
                              {isMaterialValidated ? (activePutawayTask?.material_code || "—") : "—"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-muted-foreground">
                              Scan Status
                            </span>
                            <span className="font-semibold tabular-nums text-foreground">
                              {effectiveMaterialScanCount} /{" "}
                              {putawayMaterialScanProgress.required} Scanned
                            </span>
                          </div>
                        </div>

                        {activePutawayTask?.is_serial_managed &&
                        (activePutawayTask.scanned_serials || []).length > 0 ? (
                          <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
                            <p className="text-[11px] font-semibold text-muted-foreground">
                              Scanned Serial Units:
                            </p>
                            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                              {(activePutawayTask.scanned_serials || []).map((sn, idx) => {
                                const cleanSn = parseScannedQrText(sn,"SERIAL");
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

                      {/* Step 2 (Right): Bin Scan / Receiving Bin Card */}
                      <div
                        className={cn(
                          "space-y-3 rounded-xl border border-border/70 bg-card p-4 shadow-2xs transition-all",
                          !isMaterialReadyForBin && "opacity-80",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="flex size-6 items-center justify-center rounded-md bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                              <MapPin className="size-3.5" />
                            </div>
                            <span className="text-sm font-bold text-foreground">
                              Receiving Bin
                            </span>
                          </div>
                          {!isMaterialReadyForBin ? (
                            <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              {activePutawayTask?.is_serial_managed
                                ? "Scan Serial First"
                                : "Scan Material First"}
                            </span>
                          ) : null}
                        </div>

                        {/* 1. Suggested / Empty Bin Selection with Fuzzy Search */}
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-foreground">
                            Select Bin (Suggested / Empty)
                          </label>
                          <SearchableSelect
                            value={putawayDestinationBinCode || ""}
                            disabled={!isMaterialReadyForBin}
                            placeholder={
                              existingMaterialBins.length > 0
                                ? `-- Choose Bin (${existingMaterialBins.length} existing, ${emptyBinOptions.length} empty) --`
                                : `-- Choose Empty Bin (${emptyBinOptions.length} available) --`
                            }
                            searchPlaceholder="Fuzzy search bin code, location, or stock…"
                            options={suggestedBinOptions}
                            onChange={(nextBin) => {
                              if (binAutoTimerRef.current) {
                                window.clearTimeout(binAutoTimerRef.current);
                              }
                              onPutawayBinInputChange(nextBin || "");
                              if (nextBin && isMaterialReadyForBin) {
                                if (activePutawayTask) {
                                  lastAutoBinAttemptRef.current = `${activePutawayTask.id}:${nextBin.trim().toUpperCase()}`;
                                }
                                onValidatePutawayBin(nextBin);
                              }
                            }}
                          />
                        </div>

                        {/* 2. Or Manual Input / Scan Barcode */}
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-foreground">
                            Or Scan / Enter Bin Code
                          </label>
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <Input
                                value={putawayDestinationBinInput}
                                disabled={!isMaterialReadyForBin}
                                onChange={(event) =>
                                  onPutawayBinInputChange(event.target.value)
                                }
                                placeholder={
                                  !isMaterialReadyForBin
                                    ? activePutawayTask?.is_serial_managed
                                      ? "Scan Serial First"
                                      : "Scan Material First"
                                    : "Scan or enter bin code"
                                }
                                className={cn(
                                  "text-sm font-mono",
                                  isBinValidated &&
                                    "border-emerald-500 pr-9 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20",
                                )}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" && isMaterialReadyForBin) {
                                    event.preventDefault();
                                    if (binAutoTimerRef.current) {
                                      window.clearTimeout(binAutoTimerRef.current);
                                    }
                                    const trimmed = (putawayDestinationBinInput || "").trim();
                                    if (trimmed && activePutawayTask) {
                                      lastAutoBinAttemptRef.current = `${activePutawayTask.id}:${trimmed.toUpperCase()}`;
                                    }
                                    onValidatePutawayBin(trimmed);
                                  }
                                }}
                              />
                              {isBinValidated ? (
                                <CheckCircle2
                                  className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-emerald-600"
                                  aria-hidden
                                />
                              ) : null}
                            </div>
                            <ScanPillButton
                              onClick={onOpenPutawayBinScanner}
                              disabled={!isMaterialReadyForBin}
                            />
                          </div>

                          {working === "scan-putaway-bin" ? (
                            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                              <Clock className="size-3.5" aria-hidden />
                              Validating bin...
                            </p>
                          ) : isBinValidated ? (
                            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
                              Bin successfully verified
                            </p>
                          ) : null}
                        </div>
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
                          placeholder="Enter Qty"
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
                          Number(putawayConfirmQty) <= 0 ||
                          Number(putawayConfirmQty) > putawayRemainingQty ||
                          !isMaterialReadyForConfirm
                        }
                      >
                        <Check className="size-4" />
                        {working ==="confirm-putaway"
                          ?"Confirming..."
                          :"Confirm Putaway"}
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
              {auditEvents.length} {auditEvents.length === 1 ?"record" :"records"}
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
              { id:"all", label:"All" },
              { id:"open", label:"Open" },
              { id:"in_progress", label:"In Progress" },
              { id:"closed", label:"Closed" },
            ].map((tab) => {
              const isActive = tabFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTabFilter(tab.id)}
                  className={cn("inline-flex items-center rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    isActive
                      ?"bg-background text-foreground shadow-sm border border-border/80"
                      :"text-muted-foreground hover:bg-background/50 hover:text-foreground",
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
          placeholder="Search by GR No., Supplier, Warehouse, Line Item..."
          onExport={exportList}
          fromDate={fromDate}
          toDate={toDate}
          onFromDateChange={setFromDate}
          onToDateChange={setToDate}
          onClearDateFilter={() => {
            setFromDate("");
            setToDate("");
          }}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="text-[15px] w-14">
                Sr. No.
              </AdminTableHeadCell>

              <AdminTableHeadCell className="text-[15px]">
                GR No.
              </AdminTableHeadCell>

              <AdminTableHeadCell className="text-[15px]">
                Posting Date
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

              <AdminTableHeadCell className="text-[15px]">Action</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredSummaries.length ? (
              paginatedSummaries.map((summary, idx) => (
                <AdminTableBodyRow
                  key={summary.key}
                  interactive={false}
                >
                  <AdminTableCell className={cn(inboundCompactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.documentNo}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {formatDate(summary.postingDate)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.supplierName || summary.supplierCode ||"—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.warehouseCode ||"—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}>
                    {summary.totalLines}
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    <StatusBadge status={summary.status} />
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,"w-16",
                    )}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDocument(summary);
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
                  ?"No matching GR documents."
                  :"No printed GR documents are waiting for putaway."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
        <AdminTablePagination
          page={page}
          totalPages={totalPages}
          total={filteredSummaries.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </AdminDataTable>
    </div>
  );
}
