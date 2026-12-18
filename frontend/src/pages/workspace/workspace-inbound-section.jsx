import { loadLabelQueueData } from "@/features/inbound/label-queue-loading";
import { mergePutawayQueuePage } from "@/features/inbound/putaway-queue-state";
import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import { hasPermission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { clearWorkspaceDraft, getWorkspaceDraft, saveWorkspaceDraft } from "@/lib/workspace-drafts";
import { LabelPrintInboundView } from "@/features/inbound/label-print-inbound-view";
import { LabelReprintInboundView } from "@/features/inbound/label-reprint-inbound-view";
import { PutawayInboundView } from "@/features/inbound/putaway-inbound-view";
import { QualityInspectionSection } from "@/features/quality/quality-inspection-section";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import { LabelPreviewModal } from "@/components/labels/label-preview-modal";
import { parseScannedQrText } from "@/utils/qr-scan-parser";
import {
  goodsReceiptService,
  labelService,
  inventoryService,
  draftService,
} from "@/services";
import {
  resolveLabelPrintLineItems,
  resolveAutoPrintCopies,
  buildLabelPrintTarget,
  buildLabelPrintTargetFromLabel,
  buildMaterialLabelQrPayload,
  getPutawayRemainingQuantity,
  nextOpenPutawayTask,
} from "@/features/inbound/inbound-shared";
import {
  getSuggestedPutawayConfirmQty,
  getTaskRemainingQuantity,
  buildNextSerialQrPayload,
  renderError,
} from "./workspace-helpers";

export function WorkspaceInboundSection({
  activePage,
  onViewChange,
  onCloseDocument,
  draftId,
  onDraftsChange,
  onOperationsChanged,
  navResetKey,
  onNavigateToBinStock: _onNavigateToBinStock,
  onNavigateToPage,
  activeWarehouseCode = "",
  warehouseReady = true,
  isQiEnabled = false,
}) {
  const auth = useAuth();
  const permissions = auth.permissions;
  const draftUserId = auth.user?.id ?? auth.user?.username ?? auth.user?.email ?? "anonymous";

  const allowedWarehouseCodes = useMemo(() => {
    const profile = auth.user;
    if (!profile) return null;
    if (profile.warehouse_scope_all === false && Array.isArray(profile.warehouses)) {
      return profile.warehouses
        .map((warehouse) => String(warehouse.warehouse_code || "").trim().toUpperCase())
        .filter(Boolean);
    }
    return null;
  }, [auth.user]);

  function isWarehouseInUserScope(warehouseCode) {
    const code = String(warehouseCode || "").trim().toUpperCase();
    const active = String(activeWarehouseCode || "").trim().toUpperCase();
    const allowed = Array.isArray(allowedWarehouseCodes)
      ? new Set(allowedWarehouseCodes)
      : null;
    // No scope restriction configured
    if (!active && !(allowed && allowed.size > 0)) return true;
    if (!code) return false;
    if (active) return code === active;
    return allowed.has(code);
  }

  // Permissions
  const canViewLabels = hasPermission(permissions, "warehouse_ops.labels.view");
  const canPrintLabels = hasPermission(permissions, "warehouse_ops.labels.print");
  const canReprintLabels = hasPermission(permissions, "warehouse_ops.labels.reprint");
  const canViewTasks = hasPermission(permissions, "warehouse_ops.tasks.view");
  const canScanTasks = hasPermission(permissions, "warehouse_ops.tasks.scan");
  const canConfirmTasks = hasPermission(permissions, "warehouse_ops.tasks.confirm");

  // State
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);
  const [goodsReceipts, setGoodsReceipts] = useState([]);
  const [goodsReceiptItems, setGoodsReceiptItems] = useState([]);
  const [selectedGoodsReceipt, setSelectedGoodsReceipt] = useState(null);
  const [selectedGoodsReceiptItem, setSelectedGoodsReceiptItem] = useState(null);
  const [qualityInspections, setQualityInspections] = useState([]);
  const [qualityInspectionsPage, setQualityInspectionsPage] = useState(1);
  const [qualityInspectionsTotal, setQualityInspectionsTotal] = useState(0);
  const [qualityInspectionsStatus, setQualityInspectionsStatus] = useState("ALL");
  const [qualityInspectionsSearch, setQualityInspectionsSearch] = useState("");
  const qualityInspectionsPageSize = 20;
  const qualityEnsureMissingRef = useRef(true);
  const [pendingPrintItems, setPendingPrintItems] = useState([]);
  const [labels, setLabels] = useState([]);
  const [selectedLabel, setSelectedLabel] = useState(null);
  const [materials, setMaterials] = useState([]);

  const scopedLabels = useMemo(() => {
    const active = String(activeWarehouseCode || "").trim().toUpperCase();
    const allowed = Array.isArray(allowedWarehouseCodes)
      ? new Set(allowedWarehouseCodes)
      : null;
    if (!active && !(allowed && allowed.size > 0)) return labels;

    const receiptWhById = new Map(
      (goodsReceipts || []).map((doc) => [
        String(doc.id),
        String(doc.warehouse_code || "").trim().toUpperCase(),
      ]),
    );

    return (labels || []).filter((label) => {
      const fromLabel = String(label.warehouse_code || "").trim().toUpperCase();
      const fromDoc = receiptWhById.get(String(label.document_id)) || "";
      const code = fromLabel || fromDoc;
      // Keep labels when warehouse cannot be resolved — dropping them hid
      // valid reprint rows on the server after putaway / GR paging.
      if (!code) return true;
      return isWarehouseInUserScope(code);
    });
  }, [activeWarehouseCode, allowedWarehouseCodes, goodsReceipts, labels]);

  const scopedGoodsReceipts = useMemo(() => {
    const active = String(activeWarehouseCode || "").trim().toUpperCase();
    const allowed = Array.isArray(allowedWarehouseCodes)
      ? new Set(allowedWarehouseCodes)
      : null;
    if (!active && !(allowed && allowed.size > 0)) return goodsReceipts;
    return (goodsReceipts || []).filter((doc) =>
      isWarehouseInUserScope(doc.warehouse_code),
    );
  }, [activeWarehouseCode, allowedWarehouseCodes, goodsReceipts]);

  const scopedQualityInspections = useMemo(() => {
    const active = String(activeWarehouseCode || "").trim().toUpperCase();
    const allowed = Array.isArray(allowedWarehouseCodes)
      ? new Set(allowedWarehouseCodes)
      : null;
    let list = qualityInspections || [];
    if (active || (allowed && allowed.size > 0)) {
      list = list.filter((item) => isWarehouseInUserScope(item.warehouse_code));
    }
    const printedItemIds = new Set(
      (labels || [])
        .filter((l) => (l.status === "ACTIVE" || l.print_count > 0) && l.document_item_id)
        .map((l) => String(l.document_item_id))
    );
    if (printedItemIds.size > 0) {
      list = list.filter((item) => !printedItemIds.has(String(item.document_item_id)));
    }
    return list;
  }, [activeWarehouseCode, allowedWarehouseCodes, qualityInspections, labels]);

  const [lineItemPrinters, setLineItemPrinters] = useState({});
  const [lineItemCopies, setLineItemCopies] = useState({});
  const [reprintPrinterName, setReprintPrinterName] = useState("");

  const activeLineItemId = selectedGoodsReceiptItem?.id ?? pendingPrintItems?.[0]?.id ?? null;

  const currentPrinterName = activeLineItemId
    ? (lineItemPrinters[activeLineItemId] ?? "")
    : "";

  const currentPrintCopies = activeLineItemId
    ? (lineItemCopies[activeLineItemId] ?? 1)
    : 1;

  function handleSelectPrinterName(name) {
    if (activeLineItemId) {
      setLineItemPrinters((prev) => ({
        ...prev,
        [activeLineItemId]: name,
      }));
    }
  }

  function handleSelectPrintCopies(copies) {
    if (activeLineItemId) {
      setLineItemCopies((prev) => ({
        ...prev,
        [activeLineItemId]: copies,
      }));
    }
  }

  const [labelSize, setLabelSize] = useState(() => {
    return localStorage.getItem("wms_label_size") || "large";
  });
  const [codeType, setCodeType] = useState(() => {
    return localStorage.getItem("wms_label_code_type") || "qr";
  });

  function handleLabelSizeChange(size) {
    setLabelSize(size);
    localStorage.setItem("wms_label_size", size);
  }

  function handleCodeTypeChange(type) {
    setCodeType(type);
    localStorage.setItem("wms_label_code_type", type);
  }

  const [isLabelPreviewOpen, setIsLabelPreviewOpen] = useState(false);
  const [labelPreviewAction, setLabelPreviewAction] = useState("print");

  const [reprintCopies, setReprintCopies] = useState(1);
  const [reprintReason, setReprintReason] = useState("");

  const [tasks, setTasks] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);

  const activePutawayTask = useMemo(() => {
    if (selectedTask?.task_type === "PUTAWAY") return selectedTask;
    return null;
  }, [selectedTask]);

  const [backendDrafts, setBackendDrafts] = useState([]);
  const lastRestoredTaskIdRef = useRef(null);
  const [putawayTaskFormState, setPutawayTaskFormState] = useState({});
  const [putawayConfirmQty, setPutawayConfirmQty] = useState("");
  const [putawayDestinationBinId, setPutawayDestinationBinId] = useState("");
  const [putawayDestinationBinCode, setPutawayDestinationBinCode] = useState("");
  const [putawayDestinationBinInput, setPutawayDestinationBinInput] = useState("");
  const [putawayMaterialScanInput, setPutawayMaterialScanInput] = useState("");
  const [putawayFeedback, setPutawayFeedback] = useState(null);

  function handlePutawayBinInputChange(val) {
    const rawVal = val ?? "";
    setPutawayDestinationBinInput(rawVal);
    const normalizedInput = rawVal.trim().toUpperCase();
    const normalizedValidated = (putawayDestinationBinCode || "").trim().toUpperCase();

    // If the input doesn't match the currently validated bin, invalidate the verified state
    if (normalizedValidated && normalizedInput !== normalizedValidated) {
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinId(null);
    }

    if (activePutawayTask) {
      setPutawayTaskFormState((prev) => {
        const existing = prev[activePutawayTask.id] || {};
        const isMismatched =
          Boolean(existing.destinationBinCode) &&
          normalizedInput !== (existing.destinationBinCode || "").trim().toUpperCase();
        return {
          ...prev,
          [activePutawayTask.id]: {
            ...existing,
            destinationBinInput: rawVal,
            ...(isMismatched
              ? {
                  destinationBinCode: "",
                  destinationBinId: null,
                }
              : {}),
          },
        };
      });
    }
  }

  function handlePutawayConfirmQtyChange(val) {
    let nextVal = val;
    if (nextVal !== "" && putawayRemainingQty > 0) {
      const num = Number(nextVal);
      if (num > putawayRemainingQty) {
        nextVal = String(putawayRemainingQty);
      } else if (num < 0) {
        nextVal = "0";
      }
    }
    setPutawayConfirmQty(nextVal);
    if (activePutawayTask) {
      setPutawayTaskFormState((prev) => ({
        ...prev,
        [activePutawayTask.id]: {
          ...(prev[activePutawayTask.id] || {}),
          confirmQty: nextVal,
        },
      }));
    }
  }

  function handlePutawayMaterialInputChange(val) {
    const rawVal = val ?? "";
    setPutawayMaterialScanInput(rawVal);
    if (activePutawayTask && !activePutawayTask.is_serial_managed) {
      const normalizedInput = rawVal.trim().toUpperCase();
      const expectedMaterial = (activePutawayTask.material_code || "").trim().toUpperCase();
      if (normalizedInput !== expectedMaterial && (activePutawayTask.valid_material_scan_count || 0) > 0) {
        applyTaskUpdate({
          ...activePutawayTask,
          valid_material_scan_count: 0,
        });
        setPutawayDestinationBinCode("");
        setPutawayDestinationBinId("");
        setPutawayDestinationBinInput("");
        setPutawayTaskFormState((prev) => ({
          ...prev,
          [activePutawayTask.id]: {
            ...(prev[activePutawayTask.id] || {}),
            materialScanInput: rawVal,
            destinationBinId: "",
            destinationBinCode: "",
            destinationBinInput: "",
          },
        }));
        return;
      }
    }
    if (activePutawayTask) {
      setPutawayTaskFormState((prev) => ({
        ...prev,
        [activePutawayTask.id]: {
          ...(prev[activePutawayTask.id] || {}),
          materialScanInput: rawVal,
        },
      }));
    }
  }

  const [emptyBins, setEmptyBins] = useState([]);
  const [cameraScanTarget, setCameraScanTarget] = useState(null);

  const scopedEmptyBins = useMemo(() => {
    const active = String(activeWarehouseCode || "").trim().toUpperCase();
    const allowed = Array.isArray(allowedWarehouseCodes)
      ? new Set(allowedWarehouseCodes)
      : null;
    if (!active && !(allowed && allowed.size > 0)) return emptyBins;
    return (emptyBins || []).filter((bin) =>
      isWarehouseInUserScope(bin.warehouse_code),
    );
  }, [activeWarehouseCode, allowedWarehouseCodes, emptyBins]);

  function getPutawayDraftReference(task) {
    return String(task?.id ?? task?.task_no ?? "");
  }

  function findPutawayBackendDraft(task, explicitDraftId = draftId) {
    if (explicitDraftId) {
      const exact = backendDrafts.find(
        (draft) =>
          draft.transaction_type === "PUTAWAY" &&
          String(draft.id) === String(explicitDraftId),
      );
      if (exact) return exact;
    }

    if (!task) return null;

    return (
      backendDrafts.find(
        (draft) =>
          draft.transaction_type === "PUTAWAY" &&
          ((draft.gr_number && draft.gr_number === task.document_no) ||
            (draft.material_code && draft.material_code === task.material_code)),
      ) ?? null
    );
  }

  function upsertBackendDraftState(savedDraft) {
    setBackendDrafts((current) => {
      const filtered = current.filter((draft) => String(draft.id) !== String(savedDraft.id));
      return [savedDraft, ...filtered];
    });
  }

  async function savePutawayDraft(taskOverride, overrides = {}) {
    const task = taskOverride ?? activePutawayTask;
    const referenceNumber = getPutawayDraftReference(task);
    if (!task || !referenceNumber) return;

    const currentMaterialInput = overrides.putawayMaterialScanInput ?? putawayMaterialScanInput;
    const currentDestBinInput = overrides.putawayDestinationBinInput ?? putawayDestinationBinInput;
    const quantityValue = Number(overrides.putawayConfirmQty ?? putawayConfirmQty);

    const savedDraft = await draftService.saveDraft({
      transaction_type: "PUTAWAY",
      status: String(overrides.status ?? "Process Saved").replace(/\s+/g, "_").toUpperCase(),
      gr_number: task.document_no || undefined,
      material_code: currentMaterialInput || task.material_code || undefined,
      quantity: Number.isFinite(quantityValue) && quantityValue > 0 ? quantityValue : undefined,
      source_bin_code: task.from_bin_code || undefined,
      destination_bin_code: overrides.putawayDestinationBinCode || putawayDestinationBinCode || currentDestBinInput || undefined,
      current_step: overrides.currentStep || "Material scanned",
      warehouse_id: task.warehouse_id || undefined,
    });

    upsertBackendDraftState(savedDraft);
    onDraftsChange?.();
    return savedDraft;
  }

  async function clearPutawayDraft(taskOverride) {
    const task = taskOverride ?? activePutawayTask;
    const referenceNumber = getPutawayDraftReference(task);
    if (!task || !referenceNumber) return;

    const backendMatch = findPutawayBackendDraft(task, null);
    if (backendMatch) {
      await draftService.deleteDraft(backendMatch.id);
      setBackendDrafts((current) =>
        current.filter((draft) => String(draft.id) !== String(backendMatch.id)),
      );
    }

    onDraftsChange?.();
  }

  async function handleManualSaveDraft() {
    if (!activePutawayTask) {
      toast.error("No Active Putaway Task Selected.");
      return;
    }
    try {
      await savePutawayDraft(activePutawayTask, {
        currentStep: putawayDestinationBinCode ? "Ready to confirm" : "Material scanned",
        status: "Process Saved",
      });
      toast.success("Form Progress Saved to Draft Successfully.");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to save draft."));
    }
  }


  // Loaders — keep page-scoped so reprint does not wait on putaway/QI/inventory.
  async function loadLabelData({ includePending = true, includeReceipts = true, includeHistory = true, includeMaterials = true } = {}) {
    if (!canViewLabels) return;
    try {
      const warehouseCode = String(activeWarehouseCode || "").trim().toUpperCase() || undefined;
      const result = await loadLabelQueueData({ labelService, goodsReceiptService }, {
        includePending, includeReceipts, includeHistory, includeMaterials, warehouseCode,
      });
      if (includeHistory) {
        const labelRows = result.labels || [];
        setLabels(labelRows);
        setSelectedLabel(current => current
          ? labelRows.find(label => label.id === current.id) ?? labelRows.find(label => label.label_no === current.label_no) ?? labelRows[0] ?? null
          : labelRows[0] ?? null);
      }
      if (includePending) setPendingPrintItems(result.pendingItems || []);
      if (includeReceipts) {
        setGoodsReceipts(result.receipts || []);
        if (includeMaterials) setMaterials(Array.isArray(result.materials) ? result.materials : []);
      }
    } catch (err) {
      toast.error(renderError(err, "Failed to load label print queues"));
    }
  }

  async function loadTaskData() {
    if (!canViewTasks) return;
    try {
      const [taskRes, draftRes] = await Promise.all([
        api.get("/warehouse/tasks?limit=100", { auth: true }),
        draftService.getDrafts("PUTAWAY").catch(() => []),
      ]);
      setTasks(Array.isArray(taskRes) ? taskRes : taskRes?.items ?? []);
      setBackendDrafts(draftRes || []);
    } catch (err) {
      toast.error(renderError(err, "Failed to load tasks"));
    }
  }

  const [queueQuery, setQueueQuery] = useState({ page: 1, page_size: 20, status: "all", search: "" });
  const [queueInfo, setQueueInfo] = useState({ total: 0, counts: { all: 0, open: 0, in_progress: 0, closed: 0 } });
  const queueLoadSeq = useRef(0);
  async function loadPutawayData(query = queueQuery) {
    if (!canViewTasks) return;
    const seq = ++queueLoadSeq.current;
    try {
      const params = new URLSearchParams();
      Object.entries({ ...query, warehouse_code: activeWarehouseCode, draft_id: /^[0-9a-f-]{36}$/i.test(draftId || "") ? draftId : undefined }).forEach(([key, value]) => {
        if (value !== "" && value != null) params.set(key, String(value));
      });
      const result = await api.get(`/warehouse/putaway/queue?${params}`, { auth: true, dedupe: true });
      if (seq !== queueLoadSeq.current) return;
      const merged = mergePutawayQueuePage(tasks, goodsReceipts, selectedTask?.document_id, result);
      setTasks(merged.tasks);
      setGoodsReceipts(merged.goodsReceipts);
      setQueueInfo({ total: result.total, counts: result.counts, document_ids: merged.pageDocumentIds });
      return merged.tasks;
    } catch (err) {
      if (seq === queueLoadSeq.current) toast.error(renderError(err, "Failed to load putaway queue"));
      return [];
    }
  }

  async function loadInventoryData() {
    try {
      const warehouseCode =
        String(activeWarehouseCode || "").trim().toUpperCase() || undefined;
      const empty = await inventoryService.getEmptyBins({
        limit: 100,
        warehouse_code: warehouseCode,
      });
      setEmptyBins(empty);
    } catch (err) {
      toast.error(renderError(err, "Failed to load empty bins"));
    }
  }

  async function loadQualityInspectionData({
    page = 1,
    status = qualityInspectionsStatus,
    search = qualityInspectionsSearch,
    ensureMissing = false,
  } = {}) {
    try {
      const warehouseCode =
        String(activeWarehouseCode || "").trim().toUpperCase() || undefined;
      const nextPage = Math.max(1, Number(page) || 1);
      const query = new URLSearchParams({
        page: String(nextPage),
        page_size: String(qualityInspectionsPageSize),
      });
      if (warehouseCode) query.set("warehouse_code", warehouseCode);
      if (status && status !== "ALL") query.set("status", status);
      if (search?.trim()) query.set("search", search.trim());
      if (ensureMissing) query.set("ensure_missing", "true");

      const result = await api.getPage(`/warehouse/quality-inspections?${query.toString()}`, {
        auth: true,
      });
      const rows = Array.isArray(result?.items) ? result.items : [];
      setQualityInspections(rows);
      setQualityInspectionsTotal(
        Number.isFinite(result?.total) ? result.total : rows.length,
      );
      setQualityInspectionsPage(nextPage);
      if (ensureMissing) qualityEnsureMissingRef.current = false;
    } catch (err) {
      console.error("Failed to load quality inspections", err);
    }
  }

  const loadQualityInspectionsForDocument = useCallback(async (documentId) => {
    if (!documentId) return [];
    const query = new URLSearchParams({
      document_id: String(documentId),
      limit: "500",
    });
    const warehouseCode =
      String(activeWarehouseCode || "").trim().toUpperCase() || undefined;
    if (warehouseCode) query.set("warehouse_code", warehouseCode);
    const result = await api.getPage(`/warehouse/quality-inspections?${query.toString()}`, {
      auth: true,
    });
    return Array.isArray(result?.items) ? result.items : [];
  }, [activeWarehouseCode]);

  const handleQiListFilterChange = useCallback(({ status, search }) => {
    setQualityInspectionsStatus(status ?? "ALL");
    setQualityInspectionsSearch(search ?? "");
    void loadQualityInspectionData({
      page: 1,
      status: status ?? "ALL",
      search: search ?? "",
      ensureMissing: false,
    });
  }, [activeWarehouseCode, qualityInspectionsPageSize]);

  async function hydrateActivePage(page = activePage) {
    setLoading(true);
    try {
      if (page === "reprint") {
        // Receipt summary list loads its own server page; labels load on opening a GR.
      } else if (page === "label-print") {
        // Pending summary list loads its own server page.
      } else if (page === "putaway") {
        await loadPutawayData();
      } else if (page === "quality-inspection") {
        qualityEnsureMissingRef.current = true;
        await loadQualityInspectionData({
          page: 1,
          ensureMissing: true,
        });
      } else {
        await Promise.all([
          loadLabelData({ includePending: true, includeReceipts: true }),
          loadTaskData(),
        ]);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitQualityInspection(inspectionId, payload) {
    setWorking("submit-quality-inspection");
    try {
      await api.post(
        `/warehouse/quality-inspections/${inspectionId}/submit`,
        payload,
        { auth: true },
      );
      toast.success("Quality Inspection Decision Recorded Successfully.");
      await loadQualityInspectionData({ page: qualityInspectionsPage });
      onOperationsChanged?.();
    } catch (caught) {
      toast.error(renderError(caught, "Failed to submit quality inspection."));
    } finally {
      setWorking(null);
    }
  }

  async function handleSubmitQualityInspectionBatch(payload) {
    setWorking("submit-quality-inspection");
    try {
      await api.post("/warehouse/quality-inspections/submit-batch", payload, {
        auth: true,
      });
      toast.success("Goods Receipt Quality Inspection Recorded Successfully.");
      await loadQualityInspectionData({ page: qualityInspectionsPage });
      onOperationsChanged?.();
    } catch (caught) {
      toast.error(renderError(caught, "Failed to submit quality inspection."));
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  useEffect(() => {
    if (!warehouseReady) return;
    setSelectedGoodsReceipt(null);
    setSelectedGoodsReceiptItem(null);
    setSelectedTask(null);
    setSelectedLabel(null);
    setPutawayFeedback(null);
    setPutawayMaterialScanInput("");
    setPutawayDestinationBinInput("");
    setPutawayDestinationBinCode("");
    setPutawayDestinationBinId("");
    setPutawayConfirmQty("");
    setPutawayTaskFormState({});
    onViewChange?.("list", null);
    if (activePage !== "putaway") void hydrateActivePage(activePage);
    else {
      draftService.getDrafts("PUTAWAY").then(setBackendDrafts).catch(() => {});
    }
    return () => { queueLoadSeq.current += 1; };
  }, [activePage, activeWarehouseCode, navResetKey, warehouseReady]);

  useEffect(() => {
    if (activePage !== "putaway" || !warehouseReady) return;
    let alive = true;
    setLoading(true);
    void loadPutawayData().finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; queueLoadSeq.current += 1; };
  }, [activePage, activeWarehouseCode, navResetKey, queueQuery, warehouseReady]);

  useEffect(() => {
    if (activePage !== "putaway" || !draftId) return;

    const backendMatch = backendDrafts.find(
      (draft) =>
        draft.transaction_type === "PUTAWAY" &&
        String(draft.id) === String(draftId),
    );
    if (!backendMatch) return;

    const matchingTask = tasks.find(
      (task) =>
        (backendMatch.gr_number && backendMatch.gr_number === task.document_no) ||
        (backendMatch.material_code && backendMatch.material_code === task.material_code),
    );
    if (matchingTask) {
      setSelectedTask(matchingTask);
      return;
    }

    // Slim queue pages omit line tasks — hydrate the draft GR on demand.
    const receipt = (goodsReceipts || []).find(
      (doc) => backendMatch.gr_number && backendMatch.gr_number === doc.document_no,
    );
    if (!receipt?.id) return;
    let alive = true;
    api
      .get(`/warehouse/putaway/tasks/by-document/${receipt.id}`, { auth: true })
      .then((loaded) => {
        if (!alive) return;
        const documentTasks = Array.isArray(loaded) ? loaded : [];
        setTasks((current) => {
          const others = current.filter(
            (task) => String(task.document_id) !== String(receipt.id),
          );
          return [...others, ...documentTasks];
        });
        const next =
          documentTasks.find(
            (task) =>
              backendMatch.material_code &&
              backendMatch.material_code === task.material_code,
          ) || documentTasks[0];
        if (next) setSelectedTask(next);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [activePage, backendDrafts, draftId, goodsReceipts, tasks]);

  // Mapped Tasks — sync returns printed putaway lines (open + in progress + completed)
  const putawayTasks = useMemo(() => {
    const receiptWhById = new Map(
      (goodsReceipts || []).map((doc) => [
        String(doc.id),
        String(doc.warehouse_code || "").trim().toUpperCase(),
      ]),
    );
    return tasks
      .filter((task) => {
        if (task.task_type !== "PUTAWAY") return false;
        const fromTask = String(task.warehouse_code || "").trim().toUpperCase();
        const fromDoc = receiptWhById.get(String(task.document_id)) || "";
        const code = fromTask || fromDoc;
        // Don't hide rows when WH is missing on the task — header scope still applies when known.
        if (!code) return true;
        return isWarehouseInUserScope(code);
      })
      .map((task) => {
        const backendMatch = findPutawayBackendDraft(task);
        const status = String(task.status || "").toUpperCase();
        // Keep completed/closed tasks as-is for the Closed tab.
        if (status === "COMPLETED" || status === "CLOSED" || status === "CANCELLED") {
          return task;
        }
        const isDraft =
          Boolean(backendMatch) ||
          task.valid_material_scan_count > 0 ||
          task.valid_bin_scan_count > 0 ||
          status === "IN_PROGRESS";

        if (isDraft) {
          return {
            ...task,
            status: "IN_PROGRESS",
            valid_material_scan_count: Number(task.valid_material_scan_count || 0),
            valid_bin_scan_count: Number(task.valid_bin_scan_count || 0),
          };
        }
        return task;
      });
  }, [
    tasks,
    backendDrafts,
    goodsReceipts,
    activeWarehouseCode,
    allowedWarehouseCodes,
  ]);

  // Drop selection if active putaway task is outside current WH scope
  useEffect(() => {
    if (!selectedTask || selectedTask.task_type !== "PUTAWAY") return;
    const stillVisible = putawayTasks.some((task) => task.id === selectedTask.id);
    if (!stillVisible) {
      setSelectedTask(null);
    }
  }, [putawayTasks, selectedTask]);

  useEffect(() => {
    setSelectedTask(null);
  }, [navResetKey]);

  // Restore draft state and backend task scan state whenever active task changes or on page load/relogin
  useEffect(() => {
    if (activePage !== "putaway" || !activePutawayTask) {
      lastRestoredTaskIdRef.current = null;
      return;
    }

    const currentTaskIdKey = `${activePutawayTask.id}_${draftId ?? ""}`;
    if (lastRestoredTaskIdRef.current === currentTaskIdKey) return;
    lastRestoredTaskIdRef.current = currentTaskIdKey;

    const saved = putawayTaskFormState[activePutawayTask.id];
    const backendMatch = findPutawayBackendDraft(activePutawayTask);
    const backendBin =
      Array.isArray(emptyBins) && backendMatch?.destination_bin_code
        ? emptyBins.find((bin) => bin.bin_code === backendMatch.destination_bin_code)
        : null;

    const isMaterialAlreadyVerified = activePutawayTask.is_serial_managed
      ? (activePutawayTask.valid_serial_scan_count || 0) > 0
      : (activePutawayTask.valid_material_scan_count || 0) >= 1;

    const hasScannedBin =
      (activePutawayTask.valid_bin_scan_count || 0) > 0 &&
      Boolean(activePutawayTask.last_valid_bin_code);

    const restoredBinCode = isMaterialAlreadyVerified
      ? saved?.destinationBinCode ||
        (hasScannedBin ? activePutawayTask.last_valid_bin_code : "") ||
        backendMatch?.destination_bin_code ||
        ""
      : "";

    const restoredBinId = isMaterialAlreadyVerified
      ? saved?.destinationBinId ||
        backendBin?.bin_id || backendBin?.id ||
        ""
      : "";

    const restoredBinInput = isMaterialAlreadyVerified
      ? saved?.destinationBinInput || restoredBinCode || ""
      : "";

    const restoredConfirmQty =
      saved?.confirmQty ||
      getSuggestedPutawayConfirmQty(activePutawayTask) ||
      "";

    const restoredMaterialInput =
      !activePutawayTask.is_serial_managed && saved?.materialScanInput !== undefined
        ? saved.materialScanInput
        : !activePutawayTask.is_serial_managed && isMaterialAlreadyVerified
          ? activePutawayTask.material_code || ""
          : "";

    setPutawayDestinationBinCode(restoredBinCode);
    setPutawayDestinationBinId(restoredBinId);
    setPutawayDestinationBinInput(restoredBinInput);
    setPutawayConfirmQty(restoredConfirmQty);
    setPutawayMaterialScanInput(restoredMaterialInput);
    setPutawayFeedback(saved?.feedback || null);
  }, [activePage, activePutawayTask, backendDrafts, draftId, emptyBins, putawayTaskFormState]);

  useEffect(() => {
    if (activePage !== "putaway" || !activePutawayTask || putawayDestinationBinId || !putawayDestinationBinCode) return;
    const matchedBin = scopedEmptyBins.find(
      (bin) => bin.bin_code === putawayDestinationBinCode,
    );
    const binId = matchedBin?.bin_id || matchedBin?.id;
    if (binId) setPutawayDestinationBinId(binId);
  }, [activePage, activePutawayTask, putawayDestinationBinId, putawayDestinationBinCode, scopedEmptyBins]);

  const putawayRemainingQty = useMemo(() => {
    return getTaskRemainingQuantity(activePutawayTask);
  }, [activePutawayTask]);

  const putawayMaterialScanProgress = useMemo(() => {
    if (!activePutawayTask) return { current: 0, required: 0 };
    const remQty = Math.max(1, Math.round(Number(putawayRemainingQty || 0)));
    return activePutawayTask.is_serial_managed
      ? {
        current: activePutawayTask.valid_serial_scan_count,
        required: remQty || activePutawayTask.required_scan_count || 0,
      }
      : {
        current: Math.min(activePutawayTask.valid_material_scan_count, 1),
        required: 1,
      };
  }, [activePutawayTask, putawayRemainingQty]);

  // Methods & Handlers
  async function handleOpenGoodsReceipt(document) {
    setWorking(`goods-receipt-${document.id}`);
    try {
      const items = await goodsReceiptService.getGoodsReceiptItems(document.id);
      setSelectedGoodsReceipt(document);
      setGoodsReceiptItems(items);
      setSelectedGoodsReceiptItem(items[0] ?? null);
      return items;
    } catch (caught) {
      toast.error(renderError(caught, "Unable to load goods receipt items."));
      return null;
    } finally {
      setWorking(null);
    }
  }

  async function openLabelPrintForDocument(document) {
    if (!document) return null;
    setWorking(`goods-receipt-${document.id}`);
    setGoodsReceiptItems([]);
    setSelectedGoodsReceiptItem(null);
    try {
      // Keep preview/serial metadata intact, but fetch it only when opening a receipt.
      const [loadedItems, labelRows, materialRows, pendingRows] = await Promise.all([
        goodsReceiptService.getGoodsReceiptItems(document.id),
        labelService.getLabelsByDocument(document.id),
        goodsReceiptService.getMaterials().catch(() => []),
        labelService.getPendingPrintByDocument(document.id),
      ]);
      setLabels(labelRows || []);
      setPendingPrintItems(pendingRows || []);
      setMaterials(Array.isArray(materialRows) ? materialRows : []);
      setSelectedGoodsReceipt(document);
      setGoodsReceiptItems(loadedItems);
      const printableLines = resolveLabelPrintLineItems(document.id, pendingRows || [], loadedItems);
      setSelectedGoodsReceiptItem(printableLines[0] ?? loadedItems[0] ?? null);
      return loadedItems;
    } catch (caught) {
      toast.error(renderError(caught, "Unable to load goods receipt items."));
      return null;
    } finally {
      setWorking(null);
    }
  }

  function handleSelectGoodsReceiptItem(item) {
    setSelectedGoodsReceiptItem(item);
  }

  const materialsMap = useMemo(
    () => new Map((materials ?? []).map((m) => [m.material_code, m])),
    [materials],
  );

  // Print Preview Payload Builder
  const printTarget = useMemo(() => {
    if (labelPreviewAction === "reprint") {
      return selectedLabel
        ? buildLabelPrintTargetFromLabel(selectedLabel, selectedGoodsReceipt, {
            materialsMap,
            goodsReceipts,
          })
        : null;
    }

    const item = selectedGoodsReceiptItem ?? pendingPrintItems[0];
    if (!item) return null;
    const document =
      selectedGoodsReceipt ??
      goodsReceipts.find((candidate) => candidate.id === item.document_id) ??
      null;

    return buildLabelPrintTarget(item, document, {
      requestedBy: auth.user?.full_name ?? auth.user?.username ?? "-",
      materialsMap,
      labels,
      printMode: "auto",
    });
  }, [auth.user?.full_name, auth.user?.username, goodsReceipts, labelPreviewAction, labels, materialsMap, pendingPrintItems, selectedGoodsReceipt, selectedGoodsReceiptItem, selectedLabel]);

  // API Print Action
  async function handlePrintLabels(targetItemIds = null) {
    const documentId = selectedGoodsReceiptItem?.document_id ?? printTarget?.documentId;
    const itemId = selectedGoodsReceiptItem?.id ?? printTarget?.itemId;
    const itemIds = targetItemIds || (itemId ? [itemId] : []);

    if (!documentId || itemIds.length === 0) return false;

    setWorking("print-labels");
    try {
      for (const id of itemIds) {
        const itemPrinter = (lineItemPrinters[id] ?? currentPrinterName ?? "").trim() || null;
        const lineItem =
          goodsReceiptItems.find((i) => i.id === id) ||
          pendingPrintItems.find((i) => i.id === id) ||
          (selectedGoodsReceiptItem?.id === id ? selectedGoodsReceiptItem : null);
        const { copies: itemCopies } = resolveAutoPrintCopies(lineItem, { materialsMap });
        await labelService.printLabels({
          document_id: documentId,
          item_ids: [id],
          copies: itemCopies,
          printer_name: itemPrinter,
        });
      }
      toast.success("Labels Printed Successfully. Line(s) Updated in Print Queue.");
      await Promise.all([
        loadLabelData({ includePending: true, includeReceipts: true }),
        loadTaskData(),
      ]);
      return true;
    } catch (caught) {
      toast.error(renderError(caught, "Unable to print labels."));
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handlePrintAllDocumentLabels() {
    const activeDoc = selectedGoodsReceipt || (selectedGoodsReceiptItem?.document_id ? { id: selectedGoodsReceiptItem.document_id } : null);
    if (!activeDoc) return;
    const allIds = goodsReceiptItems.map((item) => item.id);
    if (allIds.length > 0) {
      await handlePrintLabels(allIds);
    }
  }

  async function handlePrintPreviewAction() {
    window.print();
    await handlePrintLabels();
    setIsLabelPreviewOpen(false);
  }

  // API Reprint Action
  async function handleReprintLabel() {
    if (!selectedLabel) return false;
    const normalizedReason = reprintReason.trim();
    if (!normalizedReason) {
      toast.error("Please Select a Reprint Reason.");
      return false;
    }

    setWorking("reprint-label");
    try {
      await labelService.reprintLabel({
        label_no: selectedLabel.label_no,
        reason: normalizedReason,
        copies: Number(reprintCopies) || 1,
      });
      toast.success("Label Reprinted Successfully.");
      await loadLabelData({ includePending: false, includeReceipts: false });
      setReprintReason("");
      return true;
    } catch (caught) {
      toast.error(renderError(caught, "Unable to reprint the label."));
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleReprintPreviewAction() {
    window.print();
    await handleReprintLabel();
    setIsLabelPreviewOpen(false);
  }

  // Putaway Validation and Confirmation
  function applyTaskUpdate(updatedTask) {
    setTasks((current) => current.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
    setSelectedTask((current) => (current?.id === updatedTask.id ? updatedTask : current));
  }

  async function handleValidatePutawayMaterialScan(candidateValue) {
    if (!activePutawayTask) return;

    const rawInput = candidateValue ?? putawayMaterialScanInput;
    const normalizedValue = parseScannedQrText(
      rawInput,
      activePutawayTask.is_serial_managed ? "SERIAL" : "MATERIAL"
    );
    setPutawayMaterialScanInput(normalizedValue);
    if (!normalizedValue) {
      setPutawayFeedback({
        type: "error",
        text: activePutawayTask.is_serial_managed
          ? "Scan or enter a serial QR value first."
          : "Scan material QR from the physical label first.",
      });
      return;
    }

    if (!canScanTasks) {
      setPutawayFeedback({
        type: "error",
        text: "This user does not have `warehouse_ops.tasks.scan` permission.",
      });
      return;
    }

    setWorking("scan-putaway-material");
    setPutawayFeedback(null);

    try {
      const response = await api.post(
        `/warehouse/tasks/${activePutawayTask.id}/scan`,
        {
          scan_type: activePutawayTask.is_serial_managed ? "SERIAL_QR" : "MATERIAL_QR",
          scan_value: normalizedValue,
        },
        { auth: true },
      );

      if (!response.valid) {
        throw new Error(response.message || "The scanned material QR is not valid.");
      }

      applyTaskUpdate(response.task);
      const nextMaterialInput = response.task.is_serial_managed
        ? ""
        : response.matched_entity?.code || normalizedValue;
      setPutawayMaterialScanInput(nextMaterialInput);
      const suggestedQty = getSuggestedPutawayConfirmQty(response.task);
      if (suggestedQty) {
        setPutawayConfirmQty(suggestedQty);
      }
      void savePutawayDraft(response.task, {
        currentStep: putawayDestinationBinCode ? "Ready to confirm" : "Material scanned",
        putawayMaterialScanInput: nextMaterialInput,
        putawayConfirmQty: suggestedQty || putawayConfirmQty,
      });
      const feedbackObj = {
        type: "success",
        text: response.task.is_serial_managed
          ? `${response.message} Serial scans: ${response.task.valid_serial_scan_count}/${response.task.required_scan_count ?? 0}.`
          : response.message,
      };
      setPutawayFeedback(feedbackObj);
      if (activePutawayTask) {
        setPutawayTaskFormState((prev) => ({
          ...prev,
          [activePutawayTask.id]: {
            ...(prev[activePutawayTask.id] || {}),
            materialScanInput: nextMaterialInput,
            confirmQty: suggestedQty || putawayConfirmQty,
            feedback: feedbackObj,
          },
        }));
      }
    } catch (caught) {
      if (activePutawayTask && !activePutawayTask.is_serial_managed) {
        applyTaskUpdate({
          ...activePutawayTask,
          valid_material_scan_count: 0,
        });
      }
      setPutawayFeedback({
        type: "error",
        text: renderError(caught, "Unable to validate the material QR."),
      });
    } finally {
      setWorking(null);
    }
  }

  function selectPutawayBin(bin, feedbackText) {
    const binWh = String(bin?.warehouse_code || "").trim().toUpperCase();
    if (binWh && !isWarehouseInUserScope(binWh)) {
      setPutawayFeedback({
        type: "error",
        text: `Bin ${bin.bin_code} belongs to warehouse ${binWh}, which is outside your WH scope.`,
      });
      return;
    }
    const suggestedQty = getSuggestedPutawayConfirmQty(activePutawayTask);
    const feedbackObj = {
      type: "success",
      text: feedbackText,
    };
    const binId = bin.bin_id || bin.id;
    if (!binId) {
      setPutawayDestinationBinId(null);
      setPutawayFeedback({ type: "error", text: "The selected bin has no ID. Scan the bin again to validate it." });
      return;
    }
    setPutawayDestinationBinId(binId);
    setPutawayDestinationBinCode(bin.bin_code);
    setPutawayDestinationBinInput(bin.bin_code);
    if (activePutawayTask?.is_serial_managed) {
      setPutawayConfirmQty(suggestedQty);
    }
    setPutawayFeedback(feedbackObj);
    if (activePutawayTask) {
      setPutawayTaskFormState((prev) => ({
        ...prev,
        [activePutawayTask.id]: {
          ...(prev[activePutawayTask.id] || {}),
          destinationBinId: binId,
          destinationBinCode: bin.bin_code,
          destinationBinInput: bin.bin_code,
          confirmQty: activePutawayTask?.is_serial_managed ? suggestedQty : (prev[activePutawayTask.id]?.confirmQty ?? putawayConfirmQty),
          feedback: feedbackObj,
        },
      }));
    }
  }

  async function handleValidatePutawayBin(candidateCode) {
    if (!activePutawayTask) return;

    const isMaterialScanned = activePutawayTask.is_serial_managed
      ? (activePutawayTask.valid_serial_scan_count || 0) > 0
      : (activePutawayTask.valid_material_scan_count || 0) >= 1;
    if (!isMaterialScanned) {
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinId(null);
      setPutawayFeedback({
        type: "error",
        text: activePutawayTask.is_serial_managed
          ? "Please scan and validate at least one serial QR first."
          : "Please scan and validate the material QR first.",
      });
      return;
    }

    const taskWh =
      String(activePutawayTask.warehouse_code || "").trim().toUpperCase() ||
      String(
        (goodsReceipts || []).find((doc) => String(doc.id) === String(activePutawayTask.document_id))
          ?.warehouse_code || "",
      )
        .trim()
        .toUpperCase();
    if (taskWh && !isWarehouseInUserScope(taskWh)) {
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinId(null);
      setPutawayFeedback({
        type: "error",
        text: `This putaway belongs to warehouse ${taskWh}, which is outside your WH scope.`,
      });
      return;
    }

    const normalizedCode = (candidateCode ?? putawayDestinationBinInput).trim().toUpperCase();
    if (!normalizedCode) {
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinId(null);
      setPutawayFeedback({
        type: "error",
        text: "Enter or Scan a Destination Bin Code First.",
      });
      return;
    }

    const safeEmpty = Array.isArray(scopedEmptyBins) ? scopedEmptyBins : [];
    const knownBin = safeEmpty.find((bin) => bin.bin_code === normalizedCode);
    if (knownBin && !isWarehouseInUserScope(knownBin.warehouse_code)) {
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinId(null);
      setPutawayFeedback({
        type: "error",
        text: `Bin ${knownBin.bin_code} is outside your assigned warehouse scope.`,
      });
      return;
    }
    if (!canScanTasks) {
      if (knownBin) {
        selectPutawayBin(
          knownBin,
          `${knownBin.bin_code} selected for PutAway in ${knownBin.storage_type_name}.`,
        );
        return;
      }

      setPutawayDestinationBinCode("");
      setPutawayDestinationBinId(null);
      setPutawayFeedback({
        type: "error",
        text: "This Bin Is Not in the Suggested List. Use a Listed Bin or Enable Task Scan Permission.",
      });
      return;
    }

    setWorking("scan-putaway-bin");
    setPutawayFeedback(null);

    try {
      const response = await api.post(
        `/warehouse/tasks/${activePutawayTask.id}/scan`,
        {
          scan_type: "BIN",
          scan_value: normalizedCode,
        },
        { auth: true },
      );

      if (
        !response.valid ||
        response.matched_entity?.type !== "bin" ||
        !response.matched_entity.id
      ) {
        throw new Error(response.message || "The scanned bin code is not valid.");
      }

      applyTaskUpdate(response.task);
      const matchedBin =
        safeEmpty.find((bin) => (bin.bin_id || bin.id) === response.matched_entity?.id) ??
        safeEmpty.find((bin) => bin.bin_code === (response.matched_entity?.code ?? normalizedCode)) ??
        knownBin ??
        null;

      if (matchedBin) {
        if (!isWarehouseInUserScope(matchedBin.warehouse_code)) {
          throw new Error(
            `Bin ${matchedBin.bin_code} belongs to warehouse ${matchedBin.warehouse_code}, which is outside your WH scope.`,
          );
        }
        selectPutawayBin(
          { ...matchedBin, bin_id: response.matched_entity.id },
          `${response.matched_entity.code ?? normalizedCode} validated for PutAway.`,
        );
        void savePutawayDraft(response.task, {
          currentStep: "Bin scanned",
          putawayDestinationBinId: response.matched_entity.id,
          putawayDestinationBinCode: matchedBin.bin_code,
          putawayDestinationBinInput: matchedBin.bin_code,
          putawayConfirmQty: getSuggestedPutawayConfirmQty(response.task),
        });
      } else {
        const feedbackObj = {
          type: "success",
          text: `${response.matched_entity.code ?? normalizedCode} validated for PutAway.`,
        };
        setPutawayDestinationBinId(response.matched_entity.id);
        setPutawayDestinationBinCode(response.matched_entity.code ?? normalizedCode);
        setPutawayDestinationBinInput(response.matched_entity.code ?? normalizedCode);
        setPutawayFeedback(feedbackObj);
        if (activePutawayTask) {
          setPutawayTaskFormState((prev) => ({
            ...prev,
            [activePutawayTask.id]: {
              ...(prev[activePutawayTask.id] || {}),
              destinationBinId: response.matched_entity.id,
              destinationBinCode: response.matched_entity.code ?? normalizedCode,
              destinationBinInput: response.matched_entity.code ?? normalizedCode,
              confirmQty: getSuggestedPutawayConfirmQty(response.task),
              feedback: feedbackObj,
            },
          }));
        }
        void savePutawayDraft(response.task, {
          currentStep: "Bin scanned",
          putawayDestinationBinId: response.matched_entity.id,
          putawayDestinationBinCode: response.matched_entity.code ?? normalizedCode,
          putawayDestinationBinInput: response.matched_entity.code ?? normalizedCode,
          putawayConfirmQty: getSuggestedPutawayConfirmQty(response.task),
        });
      }
    } catch (caught) {
      setPutawayDestinationBinId(null);
      setPutawayDestinationBinCode("");
      if (activePutawayTask) {
        setPutawayTaskFormState((prev) => ({
          ...prev,
          [activePutawayTask.id]: {
            ...(prev[activePutawayTask.id] || {}),
            destinationBinId: null,
            destinationBinCode: "",
          },
        }));
      }
      setPutawayFeedback({
        type: "error",
        text: renderError(caught, "Unable to validate the destination bin."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleRemovePutawaySerialScan(serialCode) {
    if (!activePutawayTask || !serialCode) return;

    setWorking("unscan-putaway-serial");
    setPutawayFeedback(null);

    try {
      const response = await api.post(
        `/warehouse/tasks/${activePutawayTask.id}/unscan`,
        {
          scan_type: "SERIAL_QR",
          scan_value: serialCode,
        },
        { auth: true }
      );

      applyTaskUpdate(response.task);
      const suggestedQty = getSuggestedPutawayConfirmQty(response.task);
      setPutawayConfirmQty(suggestedQty);
      void savePutawayDraft(response.task, {
        currentStep: "Serial removed",
        putawayConfirmQty: suggestedQty,
      });
      setPutawayFeedback({
        type: "success",
        text: `Serial '${serialCode}' removed. Serial scans: ${response.task.valid_serial_scan_count}/${response.task.required_scan_count ?? 0}.`,
      });
    } catch (caught) {
      setPutawayFeedback({
        type: "error",
        text: renderError(caught, "Unable to remove scanned serial."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmPutawayTask() {
    if (!activePutawayTask) return false;

    const taskWh =
      String(activePutawayTask.warehouse_code || "").trim().toUpperCase() ||
      String(
        (goodsReceipts || []).find((doc) => String(doc.id) === String(activePutawayTask.document_id))
          ?.warehouse_code || "",
      )
        .trim()
        .toUpperCase();
    if (taskWh && !isWarehouseInUserScope(taskWh)) {
      setPutawayFeedback({
        type: "error",
        text: `This putaway belongs to warehouse ${taskWh}, which is outside your WH scope.`,
      });
      return false;
    }

    const normalizedQty = Number(putawayConfirmQty);
    const targetBinCode = putawayDestinationBinCode || activePutawayTask.to_bin_code || activePutawayTask.to_bin?.bin_code || "";
    const targetBin =
      (Array.isArray(scopedEmptyBins) ? scopedEmptyBins : []).find(
        (bin) => bin.bin_code === String(targetBinCode || "").trim().toUpperCase(),
      ) ||
      (Array.isArray(emptyBins) ? emptyBins : []).find(
        (bin) => bin.bin_code === String(targetBinCode || "").trim().toUpperCase(),
      );
    if (targetBin && !isWarehouseInUserScope(targetBin.warehouse_code)) {
      setPutawayFeedback({
        type: "error",
        text: `Destination bin ${targetBin.bin_code} is outside your assigned warehouse scope.`,
      });
      return false;
    }

    setWorking("confirm-putaway");
    setPutawayFeedback(null);

    try {
      if (!Number.isFinite(normalizedQty) || normalizedQty <= 0) {
        throw new Error(
          activePutawayTask.is_serial_managed
            ? "Scan one or more serial QR codes before confirming PutAway."
            : "Enter a valid PutAway quantity.",
        );
      }

      if (normalizedQty > putawayRemainingQty) {
        throw new Error(
          `Confirmed quantity (${normalizedQty}) cannot be more than actual quantity (${putawayRemainingQty} ${activePutawayTask.uom || ""}).`,
        );
      }

      if (!putawayDestinationBinId) {
        throw new Error("Select or Scan the Destination Bin Before Confirming PutAway.");
      }

      const response = await api.post(
        `/warehouse/putaway/tasks/${activePutawayTask.id}/confirm`,
        {
          destination_bin_id: putawayDestinationBinId,
          storage_unit_id: activePutawayTask.storage_unit_id,
          confirmed_qty: normalizedQty,
        },
        { auth: true },
      );

      onOperationsChanged?.();
      await clearPutawayDraft(activePutawayTask);
      await loadPutawayData();

      // Queue list is slim (no line tasks). Refresh open lines for this GR only.
      const documentId = activePutawayTask.document_id;
      let documentTasks = [];
      if (documentId) {
        try {
          const loaded = await api.get(
            `/warehouse/putaway/tasks/by-document/${documentId}`,
            { auth: true },
          );
          documentTasks = Array.isArray(loaded) ? loaded : [];
        } catch {
          documentTasks = [];
        }
      }

      const confirmedTask = response?.id ? response : null;
      const updatedTasks = documentTasks.length
        ? documentTasks
        : confirmedTask
          ? [confirmedTask]
          : [];
      if (confirmedTask && !updatedTasks.some((task) => task.id === confirmedTask.id)) {
        const remaining = getPutawayRemainingQuantity(confirmedTask);
        if (remaining > 0) updatedTasks.push(confirmedTask);
      }

      const updatedTask =
        updatedTasks.find((task) => task.id === activePutawayTask.id) ?? confirmedTask;
      setTasks((current) => {
        const others = documentId
          ? current.filter((task) => String(task.document_id) !== String(documentId))
          : current;
        return [...others, ...updatedTasks];
      });

      setPutawayDestinationBinId("");
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinInput("");
      setPutawayMaterialScanInput("");
      setPutawayConfirmQty("");

      const remainingOnLine = updatedTask
        ? getPutawayRemainingQuantity(updatedTask)
        : 0;

      if (remainingOnLine <= 0) {
        setPutawayTaskFormState((prev) => {
          const next = { ...prev };
          delete next[activePutawayTask.id];
          return next;
        });
      } else {
        setPutawayTaskFormState((prev) => ({
          ...prev,
          [activePutawayTask.id]: {
            ...(prev[activePutawayTask.id] || {}),
            destinationBinId: "",
            destinationBinCode: "",
            destinationBinInput: "",
            confirmQty: "",
            feedback: null,
          },
        }));
      }

      if (updatedTask && remainingOnLine > 0) {
        setSelectedTask(updatedTask);
        toast.success(
          `Partial PutAway confirmed for ${normalizedQty} unit(s). Scan another destination bin to put away the remaining ${remainingOnLine} unit(s).`,
        );
        return "partial";
      }

      const nextTask = nextOpenPutawayTask(updatedTasks, activePutawayTask);
      if (nextTask) {
        setSelectedTask(nextTask);
        toast.success(
          targetBinCode
            ? `PutAway completed into bin ${targetBinCode}. Next line selected.`
            : "PutAway completed. Next line selected.",
        );
        return "next";
      }

      setSelectedTask(null);
      toast.success(
        targetBinCode
          ? `PutAway completed into bin ${targetBinCode}.`
          : "PutAway completed.",
      );
      return "complete";
    } catch (caught) {
      toast.error(renderError(caught, "Unable to confirm PutAway."));
      return false;
    } finally {
      setWorking(null);
    }
  }


  useEffect(() => {
    if (activePage !== "putaway" || !activePutawayTask) return undefined;

    const persistDraft = () => {
      const hasProgress = putawayDestinationBinCode || putawayDestinationBinId || putawayConfirmQty || activePutawayTask.valid_scan_count;
      if (!hasProgress) return;
      void savePutawayDraft(activePutawayTask, {
        currentStep: putawayDestinationBinCode ? "Ready to confirm" : "Material scanned",
        status: "Process Saved",
      });
    };

    const handleBeforeUnload = () => persistDraft();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") persistDraft();
    };
    const handleOffline = () => persistDraft();

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [activePage, activePutawayTask, putawayConfirmQty, putawayDestinationBinCode, putawayDestinationBinId]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">

      {canViewTasks && isQiEnabled && activePage === "quality-inspection" ? (
        <QualityInspectionSection
          loading={loading}
          inspections={scopedQualityInspections}
          bins={emptyBins}
          working={working}
          canInspect={canConfirmTasks}
          navResetKey={navResetKey}
          listPage={qualityInspectionsPage}
          listTotal={qualityInspectionsTotal}
          listPageSize={qualityInspectionsPageSize}
          listStatus={qualityInspectionsStatus}
          listSearch={qualityInspectionsSearch}
          onListPageChange={(page) =>
            void loadQualityInspectionData({ page, ensureMissing: false })
          }
          onListFilterChange={handleQiListFilterChange}
          onLoadDocumentInspections={loadQualityInspectionsForDocument}
          onSubmitInspection={handleSubmitQualityInspection}
          onSubmitBatchInspection={handleSubmitQualityInspectionBatch}
          onViewChange={onViewChange}
          onNavigateToPage={onNavigateToPage}
        />
      ) : null}

      {canViewLabels && activePage === "label-print" ? (
        <LabelPrintInboundView
          loading={loading}
          goodsReceipts={goodsReceipts}
          goodsReceiptItems={goodsReceiptItems}
          pendingPrintItems={pendingPrintItems}
          labels={labels}
          materials={materials}
          selectedGoodsReceipt={selectedGoodsReceipt}
          selectedGoodsReceiptItem={selectedGoodsReceiptItem}
          printCopies={currentPrintCopies}
          printTarget={printTarget}
          printerName={currentPrinterName}
          lineItemPrinters={lineItemPrinters}
          labelSize={labelSize}
          codeType={codeType}
          canPrintLabels={canPrintLabels}
          working={working}
          activeWarehouseCode={activeWarehouseCode}
          allowedWarehouseCodes={allowedWarehouseCodes}
          onOpenDocument={openLabelPrintForDocument}
          onSelectItem={handleSelectGoodsReceiptItem}
          onSelectPrintCopies={handleSelectPrintCopies}
          onSelectPrinterName={handleSelectPrinterName}
          onSelectLabelSize={handleLabelSizeChange}
          onSelectCodeType={handleCodeTypeChange}
          onPrintAllDocumentLabels={() => void handlePrintAllDocumentLabels()}
          onOpenLabelPreview={(stamp) => {
            setLabelPreviewAction("print");
            setIsLabelPreviewOpen(true);
          }}
          onCloseDocument={() => {
            setSelectedGoodsReceipt(null);
            setGoodsReceiptItems([]);
            setSelectedGoodsReceiptItem(null);
            onCloseDocument?.();
          }}
          onViewChange={onViewChange}
        />
      ) : null}

      {(canViewLabels || canReprintLabels) && activePage === "reprint" ? (
        <LabelReprintInboundView
          onLoadReceiptLabels={setLabels}
          loading={loading}
          labels={scopedLabels}
          selectedLabel={selectedLabel}
          reprintCopies={reprintCopies}
          reprintReason={reprintReason}
          printerName={reprintPrinterName}
          labelSize={labelSize}
          codeType={codeType}
          canReprintLabels={canReprintLabels}
          working={working}
          activeWarehouseCode={activeWarehouseCode}
          onSelectLabel={setSelectedLabel}
          onReprintCopiesChange={setReprintCopies}
          onReprintReasonChange={setReprintReason}
          onSelectPrinterName={setReprintPrinterName}
          onSelectLabelSize={handleLabelSizeChange}
          onSelectCodeType={handleCodeTypeChange}
          onOpenReprintPreview={() => {
            setLabelPreviewAction("reprint");
            setIsLabelPreviewOpen(true);
          }}
          onViewChange={onViewChange}
        />
      ) : null}

      {canViewTasks && activePage === "putaway" ? (
        <PutawayInboundView
          goodsReceipts={scopedGoodsReceipts}
          putawayTasks={putawayTasks}
          emptyBins={scopedEmptyBins}
          activePutawayTask={activePutawayTask}
          putawayConfirmQty={putawayConfirmQty}
          putawayDestinationBinCode={putawayDestinationBinCode}
          putawayDestinationBinId={putawayDestinationBinId}
          putawayDestinationBinInput={putawayDestinationBinInput}
          putawayFeedback={putawayFeedback}
          putawayMaterialScanInput={putawayMaterialScanInput}
          putawayMaterialScanProgress={putawayMaterialScanProgress}
          putawayRemainingQty={putawayRemainingQty}
          canConfirmTasks={canConfirmTasks}
          canScanTasks={canScanTasks}
          working={working}
          queueLoading={loading}
          sourceWarehouseCode={activeWarehouseCode}
          serverQueue={queueInfo}
          onQueueQueryChange={query => setQueueQuery(current => JSON.stringify(current) === JSON.stringify(query) ? current : query)}
          onBinOptionsLoaded={options => setEmptyBins(options.empty_bins)}
          onLoadDocumentTasks={(documentId, documentTasks) => {
            setTasks((current) => {
              const others = current.filter(
                (task) => String(task.document_id) !== String(documentId),
              );
              return [...others, ...(Array.isArray(documentTasks) ? documentTasks : [])];
            });
          }}
          onSelectTask={setSelectedTask}
          onPutawayBinInputChange={handlePutawayBinInputChange}
          onPutawayConfirmQtyChange={handlePutawayConfirmQtyChange}
          onPutawayMaterialInputChange={handlePutawayMaterialInputChange}
          onOpenPutawayBinScanner={() => setCameraScanTarget("putaway-bin")}
          onOpenPutawayMaterialScanner={() => setCameraScanTarget("putaway-material")}
          onValidatePutawayMaterial={(candidateValue) => void handleValidatePutawayMaterialScan(candidateValue)}
          onRemoveScannedSerial={(sn) => void handleRemovePutawaySerialScan(sn)}
          onValidatePutawayBin={(candidateCode) => void handleValidatePutawayBin(candidateCode)}
          onConfirmPutawayTask={handleConfirmPutawayTask}
          onSavePutawayDraft={handleManualSaveDraft}
          onViewChange={onViewChange}
        />
      ) : null}

      {isLabelPreviewOpen && printTarget ? (
        <LabelPreviewModal
          printTarget={printTarget}
          labelPreviewAction={labelPreviewAction}
          labelSize={labelSize}
          codeType={codeType}
          working={working}
          canPrintLabels={canPrintLabels}
          canReprintLabels={canReprintLabels}
          onClose={() => setIsLabelPreviewOpen(false)}
          onSelectLabelSize={handleLabelSizeChange}
          onSelectCodeType={handleCodeTypeChange}
          onPrintAction={() => void handlePrintPreviewAction()}
          onReprintAction={() => void handleReprintPreviewAction()}
        />
      ) : null}

      {cameraScanTarget ? (
        <CameraQrModal
          key={cameraScanTarget}
          title={
            cameraScanTarget === "putaway-material"
              ? "Scan PutAway Material QR"
              : "Scan PutAway Destination Bin"
          }
          onClose={() => setCameraScanTarget(null)}
          onResult={(value) => {
            const target = cameraScanTarget;
            setCameraScanTarget(null);
            const cleanCode = parseScannedQrText(
              value,
              target === "putaway-material"
                ? activePutawayTask?.is_serial_managed
                  ? "SERIAL"
                  : "MATERIAL"
                : "BIN"
            );
            if (target === "putaway-material") {
              void handleValidatePutawayMaterialScan(cleanCode);
            } else if (target === "putaway-bin") {
              void handleValidatePutawayBin(cleanCode);
            }
          }}
        />
      ) : null}
    </div>
  );
}
