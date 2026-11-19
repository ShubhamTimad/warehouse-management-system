import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  PackageMinus,
  Plus,
  ScanLine,
  Trash2,
  X,
} from "lucide-react";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import { ScanPillButton } from "@/components/ui/scan-button";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import {
  formatQuantityWithUom,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

import { extractScannedBinCode } from "./warehouse-qr";

function lineOpenQuantity(item) {
  return Math.max(0, Number(item?.open_quantity) || 0);
}

function taskRemainingQuantity(task) {
  return Math.max(0, (Number(task?.planned_qty) || 0) - (Number(task?.confirmed_qty) || 0));
}

function parseScannedQrText(rawInput, mode) {
  if (!rawInput) return "";
  const trimmed = rawInput.trim();
  if (trimmed.includes("|")) {
    const parts = trimmed.split("|").map((p) => p.trim());
    if (mode === "SERIAL") {
      const serialPart = parts.find(
        (p) => p.startsWith("SN-") || p.toUpperCase().startsWith("SN"),
      );
      if (serialPart) return serialPart.toUpperCase();
      return parts[parts.length - 1].toUpperCase();
    }
    return parts[0].toUpperCase();
  }
  return trimmed.toUpperCase();
}

function sameId(left, right) {
  return String(left || "") === String(right || "");
}

function findOpenTaskForLine(tasks, item, documentId) {
  if (!item) {
    return null;
  }
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const targetLineNo = Number(item.line_no);
  const targetMatCode = item.material_code?.trim()?.toUpperCase();
  const openPicks = safeTasks.filter(
    (task) =>
      String(task.task_type || "").toUpperCase() === "PICK" &&
      ["OPEN", "IN_PROGRESS"].includes(String(task.status || "").toUpperCase()) &&
      String(task.material_code || "").trim().toUpperCase() === targetMatCode,
  );

  const onDocument = documentId
    ? openPicks.filter((task) => sameId(task.document_id, documentId))
    : openPicks;

  return (
    onDocument.find(
      (task) => Number(task.line_no) === targetLineNo || !task.line_no,
    ) ||
    onDocument[0] ||
    openPicks.find(
      (task) => Number(task.line_no) === targetLineNo || !task.line_no,
    ) ||
    openPicks[0] ||
    null
  );
}

function emptyIssueDraft(line) {
  return {
    targetQty: line ? String(lineOpenQuantity(line)) : "",
    binScanInput: "",
    validatedBinId: "",
    validatedBinCode: "",
    selectedStorageUnitId: null,
    materialScanInput: "",
    validatedMaterialCode: "",
    scannedSerials: [],
    confirmQty: "",
    binAllocations: [],
  };
}

function lineIsSerialManaged(line) {
  if (!line) return false;
  return Boolean(
    line.is_serial_managed ||
    line.tracking_type === "SERIAL" ||
    line.tracking_type === "SERIAL_MANAGED" ||
    line.serial_managed,
  );
}

function allocationsFromDraft(draft) {
  const rows = (draft?.binAllocations || [])
    .filter((row) => Number(row.quantity) > 0)
    .map((row) => ({ ...row }));
  if (draft?.validatedBinCode && Number(draft.confirmQty) > 0) {
    const code = String(draft.validatedBinCode).trim().toUpperCase();
    const existing = rows.find((row) => row.binCode === code);
    if (existing) {
      existing.quantity = Number(draft.confirmQty);
    } else {
      rows.push({
        binId: draft.validatedBinId || draft.validatedBinCode,
        binCode: draft.validatedBinCode,
        storageUnitId: draft.selectedStorageUnitId,
        quantity: Number(draft.confirmQty),
      });
    }
  }
  return rows;
}

function draftIsReady(line, draft) {
  if (!line || !draft) return false;
  const allocations = allocationsFromDraft(draft);
  const totalQty = allocations.reduce(
    (sum, row) => sum + (Number(row.quantity) || 0),
    0,
  );
  if (totalQty <= 0) return false;
  if (lineIsSerialManaged(line)) {
    return (draft.scannedSerials || []).length > 0;
  }
  return (
    String(draft.validatedMaterialCode || "").trim().toUpperCase() ===
    String(line.material_code || "").trim().toUpperCase()
  );
}

export function MasterIssueScanPanel({
  source,
  issueDocumentId,
  tasks,
  inventoryQuants,
  warehouseCode = "",
  working,
  preparing = false,
  canExecute = false,
  onPrepare,
  onConfirmPick,
  onComplete,
  onCloseRemaining,
}) {
  const openLines = useMemo(
    () => source.items.filter((item) => lineOpenQuantity(item) > 0),
    [source.items],
  );
  const [selectedLineId, setSelectedLineId] = useState("");

  // Sequential Picking Target Quantity
  const [targetQty, setTargetQty] = useState("");

  // Step 1: Bin Validation State
  const [binScanInput, setBinScanInput] = useState("");
  const [validatedBinId, setValidatedBinId] = useState("");
  const [validatedBinCode, setValidatedBinCode] = useState("");
  const [selectedStorageUnitId, setSelectedStorageUnitId] = useState(null);

  // Step 2: Material / Serial QR Scan State
  const [materialScanInput, setMaterialScanInput] = useState("");
  const [validatedMaterialCode, setValidatedMaterialCode] = useState("");
  const [scannedSerials, setScannedSerials] = useState([]);

  // Confirm Qty & Feedback
  const [confirmQty, setConfirmQty] = useState("");
  const [binAllocations, setBinAllocations] = useState([]);
  const [lineDrafts, setLineDrafts] = useState({});
  const [candidates, setCandidates] = useState([]);
  function setFeedback(next) {
    if (!next?.text) return;
    const options = { duration: 3000, position: "top-center" };
    if (next.type === "error") toast.error(next.text, options);
    else toast.success(next.text, options);
  }
  /** null | "issue" | "close" */
  const [promptModal, setPromptModal] = useState(null);
  const [pendingIssue, setPendingIssue] = useState(null);

  const selectedLine = useMemo(
    () =>
      source.items.find((item) => item.id === selectedLineId) ??
      openLines[0] ??
      null,
    [openLines, selectedLineId, source.items],
  );

  const lineOpenQty = useMemo(
    () => (selectedLine ? lineOpenQuantity(selectedLine) : 0),
    [selectedLine],
  );

  useEffect(() => {
    if (selectedLine) {
      const openQty = lineOpenQuantity(selectedLine);
      const existingDraft = lineDrafts[selectedLine.id];
      if (existingDraft?.targetQty !== undefined && existingDraft?.targetQty !== "") {
        setTargetQty(String(existingDraft.targetQty));
      } else {
        setTargetQty(String(openQty));
      }
    }
  }, [selectedLine?.id]);

  const selectedTask = useMemo(
    () =>
      selectedLine
        ? findOpenTaskForLine(tasks, selectedLine, issueDocumentId)
        : null,
    [issueDocumentId, selectedLine, tasks],
  );

  const isSerialManaged = useMemo(() => {
    if (!selectedLine) return false;
    return Boolean(
      selectedLine.is_serial_managed ||
      selectedLine.tracking_type === "SERIAL" ||
      selectedLine.tracking_type === "SERIAL_MANAGED" ||
      selectedLine.serial_managed,
    );
  }, [selectedLine]);

  // Camera modal state
  const [cameraScanTarget, setCameraScanTarget] = useState(null);
  const [availableBinSerials, setAvailableBinSerials] = useState([]);
  const [loadingBinSerials, setLoadingBinSerials] = useState(false);
  const [showAllMaterials, setShowAllMaterials] = useState(false);

  const isBinValidated = Boolean(
    validatedBinCode && validatedBinCode.trim(),
  );

  const targetQtyNum = useMemo(() => {
    const parsed = Number(targetQty);
    if (!isNaN(parsed) && parsed > 0) {
      return Math.min(parsed, lineOpenQty);
    }
    return lineOpenQty;
  }, [targetQty, lineOpenQty]);

  const allocatedBinsTotal = useMemo(
    () =>
      binAllocations.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0),
    [binAllocations],
  );

  const activeBinQty = useMemo(() => {
    const q = Number(confirmQty);
    return isNaN(q) || q < 0 ? 0 : q;
  }, [confirmQty]);

  const totalPickedQty = useMemo(() => {
    const activeIsAllocated = binAllocations.some(
      (b) => b.binCode === String(validatedBinCode || "").trim().toUpperCase(),
    );
    return (
      allocatedBinsTotal +
      (isBinValidated && !activeIsAllocated ? activeBinQty : 0)
    );
  }, [allocatedBinsTotal, isBinValidated, validatedBinCode, binAllocations, activeBinQty]);

  const remainingQty = useMemo(() => {
    return Math.max(0, targetQtyNum - totalPickedQty);
  }, [targetQtyNum, totalPickedQty]);

  const pickProgressPct = useMemo(() => {
    if (targetQtyNum <= 0) return 0;
    return Math.min(100, Math.round((totalPickedQty / targetQtyNum) * 100));
  }, [totalPickedQty, targetQtyNum]);

  const isLineComplete = targetQtyNum > 0 && totalPickedQty >= targetQtyNum;

  const isMaterialValidated = useMemo(() => {
    if (totalPickedQty <= 0) {
      return false;
    }
    if (isSerialManaged) {
      return scannedSerials.length > 0 && scannedSerials.length >= Math.min(totalPickedQty, 1);
    }
    return Boolean(
      validatedMaterialCode &&
      validatedMaterialCode.toUpperCase() ===
      selectedLine?.material_code?.toUpperCase(),
    );
  }, [isSerialManaged, scannedSerials.length, selectedLine?.material_code, totalPickedQty, validatedMaterialCode]);

  useEffect(() => {
    void onPrepare();
  }, [source.id]);

  useEffect(() => {
    if (
      openLines.length &&
      !openLines.some((line) => line.id === selectedLineId)
    ) {
      handleSelectLine(openLines[0]?.id ?? "");
    }
  }, [openLines, selectedLineId]);

  useEffect(() => {
    if (!issueDocumentId) {
      setCandidates([]);
      return;
    }

    let cancelled = false;
    void api
      .get(`/warehouse/issues/${issueDocumentId}/candidates`, { auth: true })
      .then((rows) => {
        if (!cancelled) {
          setCandidates(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCandidates([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [issueDocumentId, tasks]);

  useEffect(() => {
    if (!validatedBinCode || !selectedLine || !isSerialManaged) {
      setAvailableBinSerials([]);
      return;
    }
    let cancelled = false;
    setLoadingBinSerials(true);
    const materialCode = String(selectedLine.material_code || "").trim();
    api
      .get(
        `/warehouse/serials?bin_code=${encodeURIComponent(validatedBinCode)}&material_code=${encodeURIComponent(materialCode)}&limit=200`,
        { auth: true },
      )
      .then((rows) => {
        if (cancelled) return;
        const list = Array.isArray(rows) ? rows : rows?.items ?? [];
        const issuable = new Set(["", "ACTIVE", "AVAILABLE", "STORED", "PRINTED"]);
        const filtered = list.filter((serial) => {
          const status = String(serial.status || "").trim().toUpperCase();
          const sameMaterial =
            String(serial.material_code || "").trim().toUpperCase() ===
            materialCode.toUpperCase();
          return sameMaterial && issuable.has(status);
        });
        setAvailableBinSerials(filtered);
      })
      .catch(() => {
        if (!cancelled) setAvailableBinSerials([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingBinSerials(false);
      });

    return () => {
      cancelled = true;
    };
  }, [validatedBinCode, selectedLine, isSerialManaged]);

  function currentDraft() {
    return {
      targetQty,
      binScanInput,
      validatedBinId,
      validatedBinCode,
      selectedStorageUnitId,
      materialScanInput,
      validatedMaterialCode,
      scannedSerials,
      confirmQty,
      binAllocations,
    };
  }

  function applyDraft(draft, line = selectedLine) {
    const next = draft || emptyIssueDraft(line);
    const openQty = line ? lineOpenQuantity(line) : 0;
    setTargetQty(
      next.targetQty !== undefined && next.targetQty !== ""
        ? String(next.targetQty)
        : String(openQty),
    );
    setBinScanInput(next.binScanInput || "");
    setValidatedBinId(next.validatedBinId || "");
    setValidatedBinCode(next.validatedBinCode || "");
    setSelectedStorageUnitId(next.selectedStorageUnitId ?? null);
    setMaterialScanInput(next.materialScanInput || "");
    setValidatedMaterialCode(next.validatedMaterialCode || "");
    setScannedSerials(next.scannedSerials || []);
    setConfirmQty(next.confirmQty || "");
    setBinAllocations(next.binAllocations || []);
  }

  function draftForLine(line) {
    if (!line) return emptyIssueDraft();
    if (line.id === selectedLine?.id) return currentDraft();
    return lineDrafts[line.id] || emptyIssueDraft(line);
  }

  const handleSelectLine = (lineId) => {
    if (!lineId || lineId === selectedLineId) return;
    if (selectedLine?.id) {
      setLineDrafts((prev) => ({
        ...prev,
        [selectedLine.id]: currentDraft(),
      }));
    }
    const nextLine = source.items.find((item) => item.id === lineId);
    applyDraft(lineDrafts[lineId], nextLine);
    setSelectedLineId(lineId);
    setPromptModal(null);
    setPendingIssue(null);
    setFeedback(
      nextLine && draftIsReady(nextLine, lineDrafts[lineId])
        ? {
          type: "success",
          text: `${nextLine.material_code} is already prepared. You can confirm it with the other ready materials.`,
        }
        : null,
    );
  };

  const suggestionWarehouse = String(
    warehouseCode || "",
  )
    .trim()
    .toUpperCase();

  const lineCandidates = useMemo(() => {
    if (!selectedLine) {
      return [];
    }
    const rows = candidates.filter((candidate) => {
      if (candidate.material_code !== selectedLine.material_code) return false;
      if (Number(candidate.available_qty) <= 0) return false;
      if (!suggestionWarehouse) return true;
      return (
        String(candidate.warehouse_code || "").trim().toUpperCase() ===
        suggestionWarehouse
      );
    });
    return [...rows].sort((left, right) => {
      const leftRank = Number(left.fifo_rank) || Number.MAX_SAFE_INTEGER;
      const rightRank = Number(right.fifo_rank) || Number.MAX_SAFE_INTEGER;
      if (leftRank !== rightRank) return leftRank - rightRank;
      const leftTime = left.stock_received_at
        ? new Date(left.stock_received_at).getTime()
        : left.inventory_date
          ? new Date(left.inventory_date).getTime()
          : 0;
      const rightTime = right.stock_received_at
        ? new Date(right.stock_received_at).getTime()
        : right.inventory_date
          ? new Date(right.inventory_date).getTime()
          : 0;
      return leftTime - rightTime;
    });
  }, [candidates, selectedLine, suggestionWarehouse]);

  const fifoSuggestedCandidate = lineCandidates[0] ?? null;

  const isReservationSource = Boolean(
    source?.reservation_number ||
    source?.warehouse_reservation_id ||
    source?.source_type === "reservation",
  );

  const stockAtSelectedBin = useMemo(() => {
    if (!selectedLine || !validatedBinCode) {
      return null;
    }
    const rows = (inventoryQuants || []).filter(
      (quant) =>
        quant.material_code === selectedLine.material_code &&
        quant.bin_code?.toUpperCase() === validatedBinCode.toUpperCase() &&
        Number(quant.available_qty) > 0,
    );
    const physicalQty = rows.reduce(
      (sum, row) => sum + Number(row.available_qty),
      0,
    );
    const allocatedQty = 0;
    const blockedQty = 0;
    const unreservedQty = physicalQty;
    const availableForThisPick = physicalQty;

    const otherReservedQty = 0;

    return {
      physicalQty,
      allocatedQty,
      blockedQty,
      unreservedQty,
      availableQty: availableForThisPick,
      otherReservedQty,
      storageUnitId: rows[0]?.su_no
        ? (rows.find((row) => row.bin_id === validatedBinId)?.bin_id ?? null)
        : null,
      rows,
    };
  }, [inventoryQuants, isReservationSource, validatedBinCode, validatedBinId, selectedLine]);

  const fallbackStockBins = useMemo(() => {
    if (!selectedLine || lineCandidates.length > 0) return [];
    const safeQuants = Array.isArray(inventoryQuants) ? inventoryQuants : [];
    return safeQuants
      .map((quant) => {
        const physical = Number(quant.available_qty || 0);
        const allocated = 0;
        const avail = physical;
        return {
          ...quant,
          physicalQty: physical,
          allocatedQty: allocated,
          unreservedQty: avail,
        };
      })
      .filter((quant) => {
        const code = String(quant.warehouse_code || "").trim().toUpperCase();
        return (
          quant.material_code?.toUpperCase() ===
          selectedLine.material_code?.toUpperCase() &&
          quant.bin_code &&
          quant.physicalQty > 0 &&
          (!suggestionWarehouse || code === suggestionWarehouse)
        );
      })
      .sort((a, b) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return timeA - timeB;
      })
      .slice(0, 8);
  }, [inventoryQuants, isReservationSource, lineCandidates.length, selectedLine, suggestionWarehouse]);

  const suggestedBins = useMemo(() => {
    const source = lineCandidates.length ? lineCandidates : fallbackStockBins;
    if (!source.length) return [];

    const seenBins = new Set();
    const result = [];

    for (const item of source) {
      const binCode = String(item.bin_code || "").trim();
      const upperBin = binCode.toUpperCase();
      if (!upperBin || seenBins.has(upperBin)) continue;
      seenBins.add(upperBin);

      const physicalInBin = (inventoryQuants || [])
        .filter(
          (quant) =>
            quant.material_code === selectedLine?.material_code &&
            String(quant.bin_code || "").toUpperCase() === upperBin,
        )
        .reduce(
          (sum, quant) => sum + Math.max(0, Number(quant.available_qty) || 0),
          0,
        );

      const qty =
        physicalInBin > 0
          ? physicalInBin
          : (item.available_qty ?? item.physicalQty);

      result.push({
        ...item,
        bin_code: binCode,
        displayQty: qty,
      });
    }

    return result;
  }, [lineCandidates, fallbackStockBins, inventoryQuants, selectedLine]);

  const maxAvailableInBin = useMemo(() => {
    if (!selectedLine || !validatedBinCode) return null;
    if (stockAtSelectedBin?.physicalQty > 0) {
      return stockAtSelectedBin.physicalQty;
    }
    const candidate = lineCandidates.find(
      (c) => c.bin_code?.toUpperCase() === validatedBinCode.toUpperCase(),
    );
    if (candidate) return Number(candidate.available_qty);

    const quant = (inventoryQuants || []).find(
      (q) =>
        q.bin_code?.toUpperCase() === validatedBinCode.toUpperCase() &&
        q.material_code?.toUpperCase() === selectedLine.material_code?.toUpperCase(),
    );
    if (quant) {
      return Number(quant.available_qty || 0);
    }
    return null;
  }, [inventoryQuants, isReservationSource, lineCandidates, selectedLine, stockAtSelectedBin, validatedBinCode]);

  const allocationTotal = useMemo(
    () =>
      binAllocations.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0),
    [binAllocations],
  );

  const lineRemainingQty = selectedLine ? lineOpenQuantity(selectedLine) : 0;

  const totalAvailableStock = useMemo(() => {
    if (!selectedLine) return 0;
    if (lineCandidates.length > 0) {
      return lineCandidates.reduce(
        (sum, row) => sum + Math.max(0, Number(row.available_qty) || 0),
        0,
      );
    }
    const mat = selectedLine.material_code?.toUpperCase();
    const safeQuants = Array.isArray(inventoryQuants) ? inventoryQuants : [];
    return safeQuants
      .filter((quant) => {
        const code = String(quant.warehouse_code || "").trim().toUpperCase();
        return (
          quant.material_code?.toUpperCase() === mat &&
          (!suggestionWarehouse || code === suggestionWarehouse)
        );
      })
      .reduce((sum, quant) => sum + Math.max(0, Number(quant.available_qty) || 0), 0);
  }, [inventoryQuants, isReservationSource, lineCandidates, selectedLine, suggestionWarehouse]);

  const hasNoStockOpen =
    Boolean(selectedLine) && lineRemainingQty > 0 && totalAvailableStock <= 0;
  const sourceLabel = isReservationSource ? "reservation" : "order";

  const maxAllowedQty = useMemo(() => {
    const othersTotal = binAllocations
      .filter((row) => row.binCode !== validatedBinCode?.toUpperCase())
      .reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
    const remainingNeed = Math.max(0, targetQtyNum - othersTotal);
    if (maxAvailableInBin !== null && maxAvailableInBin >= 0) {
      return Math.min(remainingNeed, maxAvailableInBin);
    }
    return remainingNeed;
  }, [binAllocations, maxAvailableInBin, targetQtyNum, validatedBinCode]);

  function upsertBinAllocation({
    binId,
    binCode,
    storageUnitId = null,
    availableQty,
    quantity,
    batchCode = null,
  }) {
    const code = String(binCode || "").trim().toUpperCase();
    if (!code) return;
    const avail = Math.max(0, Number(availableQty) || 0);
    setBinAllocations((prev) => {
      const othersTotal = prev
        .filter((row) => row.binCode !== code)
        .reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
      const remainingNeed = Math.max(0, targetQtyNum - othersTotal);
      const limit = avail > 0 ? Math.min(avail, remainingNeed) : remainingNeed;
      const nextQty = Math.min(Math.max(0, Number(quantity) || 0), limit);
      const nextRow = {
        binId: binId || code,
        binCode: code,
        storageUnitId: storageUnitId || null,
        availableQty: avail,
        quantity: nextQty,
        batchCode: batchCode || null,
      };
      const without = prev.filter((row) => row.binCode !== code);
      if (nextQty <= 0) return without;
      return [...without, nextRow];
    });
  }

  function updateAllocationQty(binCode, rawQty) {
    const code = String(binCode || "").trim().toUpperCase();
    setBinAllocations((prev) =>
      prev.map((row) => {
        if (row.binCode !== code) return row;
        const othersTotal = prev
          .filter((item) => item.binCode !== code)
          .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
        const remainingNeed = Math.max(0, targetQtyNum - othersTotal);
        const avail = Number(row.availableQty) > 0 ? Number(row.availableQty) : remainingNeed;
        const val = Number(rawQty);
        const nextQty = isNaN(val) || val < 0 ? 0 : Math.min(val, avail, remainingNeed);
        return { ...row, quantity: nextQty };
      }),
    );
  }

  function removeAllocation(binCode) {
    const code = String(binCode || "").trim().toUpperCase();
    setBinAllocations((prev) => prev.filter((row) => row.binCode !== code));
    setFeedback({
      type: "success",
      text: `Removed bin ${code}.`,
    });
  }

  function validateSourceBin(candidateValue) {
    if (!selectedLine) {
      setFeedback({ type: "error", text: "Select an open line first." });
      return;
    }

    const rawCode = candidateValue || binScanInput;
    const binCode = extractScannedBinCode(rawCode);
    if (!binCode) {
      setFeedback({ type: "error", text: "Scan or enter a valid bin code." });
      return;
    }

    if (binCode === selectedLine.material_code?.toUpperCase()) {
      setFeedback({
        type: "error",
        text: `${binCode} is a material code, not a bin code. Scan a valid source bin code (e.g. BIN-111222).`,
      });
      return;
    }

    const candidate = lineCandidates.find(
      (c) => c.bin_code?.toUpperCase() === binCode.toUpperCase(),
    );
    const quant = (inventoryQuants || []).find(
      (row) =>
        row.bin_code?.toUpperCase() === binCode.toUpperCase() &&
        row.material_code?.toUpperCase() === selectedLine.material_code?.toUpperCase() &&
        Number(row.available_qty) > 0 &&
        (!suggestionWarehouse ||
          String(row.warehouse_code || "").trim().toUpperCase() ===
          suggestionWarehouse),
    );

    if (!candidate && !quant) {
      setFeedback({
        type: "error",
        text: suggestionWarehouse
          ? `Not available in ${suggestionWarehouse}. Suggested bins are only from your warehouse.`
          : `No ${selectedLine.material_code} stock in ${binCode}.`,
      });
      return;
    }

    const activeBinId = candidate?.bin_id || quant?.bin_id || binCode;
    const finalBinCode = candidate?.bin_code || quant?.bin_code || binCode;

    setValidatedBinId(activeBinId);
    setValidatedBinCode(finalBinCode);
    setBinScanInput(finalBinCode);

    if (candidate?.storage_unit_id) {
      setSelectedStorageUnitId(candidate.storage_unit_id);
    } else {
      setSelectedStorageUnitId(null);
    }

    const avail = candidate
      ? Number(candidate.available_qty)
      : quant
        ? Number(quant.available_qty)
        : targetQtyNum;
    const otherAllocated = binAllocations
      .filter((row) => row.binCode !== finalBinCode.toUpperCase())
      .reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
    const remainingNeed = Math.max(0, targetQtyNum - otherAllocated);
    const pickQty = Math.min(remainingNeed, avail);

    setConfirmQty(String(pickQty > 0 ? pickQty : ""));

    const alreadyTaken = binAllocations.some(
      (row) => row.binCode === finalBinCode.toUpperCase() && Number(row.quantity) > 0,
    );
    const remainingAfterPick = Math.max(0, remainingNeed - pickQty);

    setFeedback({
      type: "success",
      text: alreadyTaken
        ? `Bin ${finalBinCode} selected. Adjust the quantity, or scan another bin.`
        : remainingAfterPick > 0
          ? `Bin ${finalBinCode} selected (${pickQty} ${selectedLine?.uom ?? ""} available). Scan next bin to pick remaining ${remainingAfterPick} ${selectedLine?.uom ?? ""}.`
          : `Bin ${finalBinCode} selected. ${pickQty} ${selectedLine?.uom ?? ""} fulfills target quantity.`,
    });
  }

  function addCurrentBinToIssue() {
    if (!isBinValidated) {
      setFeedback({ type: "error", text: "Scan and validate a bin first." });
      return;
    }
    const qty = Number(confirmQty);
    if (!qty || qty <= 0) {
      setFeedback({ type: "error", text: "Enter a quantity greater than 0 for this bin." });
      return;
    }

    const candidate = lineCandidates.find(
      (c) => c.bin_code?.toUpperCase() === validatedBinCode.toUpperCase(),
    );
    const quant = (inventoryQuants || []).find(
      (row) =>
        row.bin_code?.toUpperCase() === validatedBinCode.toUpperCase() &&
        row.material_code?.toUpperCase() === selectedLine?.material_code?.toUpperCase(),
    );
    const avail = candidate
      ? Number(candidate.available_qty)
      : quant
        ? Number(quant.available_qty)
        : qty;

    if (qty > avail) {
      setFeedback({
        type: "error",
        text: `Cannot pick ${qty}. Only ${avail} available in ${validatedBinCode}.`,
      });
      return;
    }

    upsertBinAllocation({
      binId: validatedBinId || validatedBinCode,
      binCode: validatedBinCode,
      storageUnitId: selectedStorageUnitId || candidate?.storage_unit_id || quant?.storage_unit_id || null,
      availableQty: avail,
      quantity: qty,
      batchCode: candidate?.batch_code || quant?.batch_code || null,
    });

    const savedBin = validatedBinCode;
    const othersTotal = binAllocations
      .filter((r) => r.binCode !== savedBin.toUpperCase())
      .reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
    const newTotal = othersTotal + qty;
    const newRemaining = Math.max(0, targetQtyNum - newTotal);

    setBinScanInput("");
    setValidatedBinCode("");
    setValidatedBinId("");
    setSelectedStorageUnitId(null);
    setConfirmQty("");

    if (newRemaining > 0) {
      setFeedback({
        type: "success",
        text: `Added ${qty} ${selectedLine?.uom ?? ""} from ${savedBin}. Scan next bin to pick remaining ${newRemaining} ${selectedLine?.uom ?? ""}.`,
      });
    } else {
      setFeedback({
        type: "success",
        text: `Target quantity fulfilled (${newTotal}/${targetQtyNum} ${selectedLine?.uom ?? ""})! Verify material or serial QR code below to confirm.`,
      });
    }
  }

  function serialIssueLimit() {
    let limit = totalPickedQty;
    if (!limit || limit <= 0) {
      limit = targetQtyNum;
    }
    return Math.max(0, Math.floor(limit));
  }

  function validateMaterialOrSerialScan(candidateValue) {
    if (totalPickedQty <= 0) {
      setFeedback({
        type: "error",
        text: "Select a source bin and enter picked quantity (> 0) before verifying material or serial.",
      });
      return;
    }

    const rawInput = candidateValue ?? materialScanInput;
    const normalized = parseScannedQrText(
      rawInput,
      isSerialManaged ? "SERIAL" : "MATERIAL",
    );
    setMaterialScanInput(normalized);

    if (!normalized) {
      setFeedback({
        type: "error",
        text: isSerialManaged
          ? "Scan or enter a serial QR number first."
          : "Scan material QR code from the physical label first.",
      });
      return;
    }

    if (isSerialManaged) {
      if (scannedSerials.includes(normalized)) {
        setFeedback({
          type: "error",
          text: `Serial number ${normalized} has already been scanned for this issue.`,
        });
        return;
      }

      const issueQty = serialIssueLimit();
      if (issueQty > 0 && scannedSerials.length >= issueQty) {
        setFeedback({
          type: "error",
          text: `Issue quantity is ${issueQty}. You cannot scan more than ${issueQty} serial${issueQty === 1 ? "" : "s"}.`,
        });
        return;
      }

      const binCode = String(validatedBinCode || binAllocations[0]?.binCode || "").trim();
      const inBin = availableBinSerials.some((serial) => {
        const sn = String(serial.serial_no || serial.serial_number || "")
          .trim()
          .toUpperCase();
        return sn === normalized;
      });
      if (!inBin) {
        setFeedback({
          type: "error",
          text: `Serial ${normalized} is not in bin ${binCode || "selected"}. Only serials in this bin can be issued.`,
        });
        return;
      }

      const nextSerials = [...scannedSerials, normalized];
      setScannedSerials(nextSerials);
      if (!binAllocations.length && issueQty > 0) {
        setConfirmQty(String(issueQty));
      }
      setMaterialScanInput("");
      setFeedback({
        type: "success",
        text: `Serial ${normalized} scanned from ${binCode}${issueQty ? ` (${nextSerials.length} of ${issueQty})` : ""}.`,
      });
    } else {
      if (normalized !== selectedLine?.material_code?.toUpperCase()) {
        setFeedback({
          type: "error",
          text: `Scanned material (${normalized}) does not match line material (${selectedLine?.material_code}).`,
        });
        return;
      }

      setValidatedMaterialCode(normalized);
      setFeedback({
        type: "success",
        text: `Material QR validated for ${normalized}.`,
      });
    }
  }

  function removeScannedSerial(sn) {
    setScannedSerials((current) => current.filter((item) => item !== sn));
  }

  async function handleCloseRemaining() {
    if (!onCloseRemaining) return;
    setFeedback(null);
    try {
      await onCloseRemaining();
      setPromptModal(null);
      setPendingIssue(null);
      setFeedback({
        type: "success",
        text: `${sourceLabel === "reservation" ? "Reservation" : "Order"} closed. Remaining open quantity cleared.`,
      });
      onComplete?.();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || `Unable to close remaining ${sourceLabel} quantity.`,
      });
    }
  }

  function buildConfirmAllocations() {
    const rows = [...binAllocations.filter((row) => Number(row.quantity) > 0)];
    if (isBinValidated && Number(confirmQty) > 0) {
      const code = validatedBinCode.toUpperCase();
      const existing = rows.find((row) => row.binCode === code);
      if (existing) {
        existing.quantity = Number(confirmQty);
      } else {
        rows.push({
          binId: validatedBinId || validatedBinCode,
          binCode: validatedBinCode,
          storageUnitId: selectedStorageUnitId,
          quantity: Number(confirmQty),
        });
      }
    }
    return rows;
  }

  async function executeConfirmPick(allocations, { closeRemaining = false } = {}) {
    const totalQty = allocations.reduce(
      (sum, row) => sum + (Number(row.quantity) || 0),
      0,
    );
    if (totalQty <= 0) {
      setFeedback({ type: "error", text: "Cannot confirm issue with 0 quantity." });
      return;
    }
    const remainingAfter = Math.max(0, lineOpenQty - totalQty);
    const shouldCloseRemaining =
      Boolean(closeRemaining) && remainingAfter > 0 && Boolean(onCloseRemaining);

    setPromptModal(null);
    setPendingIssue(null);
    setFeedback(null);

    try {
      await onConfirmPick({
        task: selectedTask,
        skipPrepareAfter: shouldCloseRemaining,
        closeRemaining: shouldCloseRemaining,
        allocations: allocations.map((row) => ({
          sourceBinId: String(row.binId || row.binCode),
          storageUnitId: row.storageUnitId || null,
          confirmedQty: String(row.quantity),
          binCode: row.binCode,
        })),
        serialNumbers: isSerialManaged
          ? scannedSerials.slice(0, Math.max(0, Math.floor(totalQty)))
          : [],
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || "Unable to confirm the issue.",
      });
      return;
    }

    const issuedBins = allocations.map((row) => row.binCode).join(", ");
    const issuedLine = selectedLine;
    const nextLine =
      remainingAfter <= 0
        ? openLines.find((line) => line.id !== issuedLine?.id) ?? null
        : null;

    setTargetQty("");
    setBinScanInput("");
    setValidatedBinCode("");
    setValidatedBinId("");
    setSelectedStorageUnitId(null);
    setMaterialScanInput("");
    setValidatedMaterialCode("");
    setScannedSerials([]);
    setConfirmQty("");
    setBinAllocations([]);

    if (shouldCloseRemaining) {
      setFeedback({
        type: "success",
        text: `Issued ${totalQty} ${issuedLine?.uom ?? ""} from ${issuedBins}. Remaining ${remainingAfter} ${issuedLine?.uom ?? ""} closed — ${sourceLabel} is CLOSED.`,
      });
      onComplete?.();
      return;
    }

    if (nextLine) {
      setSelectedLineId(nextLine.id);
      applyDraft(lineDrafts[nextLine.id], nextLine);
      setFeedback({
        type: "success",
        text: `${issuedLine?.material_code} issued (${totalQty} ${issuedLine?.uom ?? ""} from ${issuedBins}). Next material: ${nextLine.material_code}.`,
      });
      return;
    }

    setFeedback({
      type: "success",
      text: remainingAfter > 0
        ? `Issued ${totalQty} ${issuedLine?.uom ?? ""} of ${issuedLine?.material_code} from ${issuedBins}. ${remainingAfter} ${issuedLine?.uom ?? ""} still open on this material.`
        : `Issued ${totalQty} ${issuedLine?.uom ?? ""} of ${issuedLine?.material_code} from ${issuedBins}.`,
    });
  }

  async function loadPickTasks() {
    const rows = await api.get("/warehouse/tasks?limit=500", { auth: true });
    return Array.isArray(rows) ? rows : rows?.items ?? [];
  }

  async function ensurePickTasks(taskRows, documentId = issueDocumentId) {
    let rows = Array.isArray(taskRows) ? taskRows : [];
    const preparedId = await onPrepare?.();
    const activeDocumentId = preparedId || documentId || issueDocumentId;
    rows = await loadPickTasks();
    const missing = openLines.some(
      (line) => !findOpenTaskForLine(rows, line, activeDocumentId),
    );
    if (!missing || !activeDocumentId) return rows;
    try {
      const created = await api.post(
        `/warehouse/issues/${activeDocumentId}/tasks`,
        { priority: "MEDIUM" },
        { auth: true },
      );
      const createdRows = Array.isArray(created) ? created : [];
      rows = [...createdRows, ...rows];
    } catch {
      // Tasks may already exist for every open line.
    }
    const refreshed = await loadPickTasks();
    return [...rows, ...refreshed];
  }

  function collectReadyIssues(taskRows = tasks) {
    return openLines
      .map((line) => {
        const draft = draftForLine(line);
        if (!draftIsReady(line, draft)) return null;
        const allocations = allocationsFromDraft(draft);
        const totalQty = allocations.reduce(
          (sum, row) => sum + (Number(row.quantity) || 0),
          0,
        );
        if (totalQty <= 0) return null;
        const task = findOpenTaskForLine(taskRows, line, issueDocumentId);
        return {
          line,
          task,
          draft,
          allocations,
          totalQty,
          serialNumbers: lineIsSerialManaged(line)
            ? (draft.scannedSerials || []).slice(0, Math.max(0, Math.floor(totalQty)))
            : [],
        };
      })
      .filter(Boolean);
  }

  async function handleConfirm() {
    let ready = collectReadyIssues();
    if (!ready.length) {
      setFeedback({
        type: "error",
        text: "Prepare at least one material: scan the bin, enter quantity (> 0), and verify material QR code.",
      });
      return;
    }

    if (ready.some((row) => row.totalQty <= 0)) {
      setFeedback({
        type: "error",
        text: "Picked quantity must be greater than 0.",
      });
      return;
    }

    if (ready.some((row) => !row.task)) {
      try {
        const taskRows = await ensurePickTasks(tasks);
        ready = collectReadyIssues(taskRows);
      } catch {
        // Keep the prepared materials in the confirm list even if a task is still missing.
      }
    }

    const overLine = ready.find(
      (row) => row.totalQty > lineOpenQuantity(row.line),
    );
    if (overLine) {
      setFeedback({
        type: "error",
        text: `${overLine.line.material_code} quantity ${overLine.totalQty} exceeds open quantity ${lineOpenQuantity(overLine.line)}.`,
      });
      return;
    }

    setPendingIssue({
      lines: ready,
      totalQty: ready.reduce((sum, row) => sum + row.totalQty, 0),
      closeRemaining: false,
    });
    setPromptModal("issue");
  }

  async function handleConfirmIssueYes() {
    const ready = pendingIssue?.lines?.filter((row) => row.totalQty > 0);
    if (!ready?.length) {
      setPromptModal(null);
      setPendingIssue(null);
      setFeedback({ type: "error", text: "No materials ready with quantity > 0." });
      return;
    }

    setPromptModal(null);
    setPendingIssue(null);
    setFeedback(null);

    let linesToIssue = ready;
    if (linesToIssue.some((row) => !row.task)) {
      const taskRows = await ensurePickTasks(tasks);
      const usedTaskIds = new Set();
      linesToIssue = linesToIssue.map((row) => {
        if (row.task?.id && !usedTaskIds.has(String(row.task.id))) {
          usedTaskIds.add(String(row.task.id));
          return row;
        }
        const task = (Array.isArray(taskRows) ? taskRows : []).find((candidate) => {
          if (usedTaskIds.has(String(candidate.id))) return false;
          return (
            String(candidate.task_type || "").toUpperCase() === "PICK" &&
            ["OPEN", "IN_PROGRESS"].includes(String(candidate.status || "").toUpperCase()) &&
            String(candidate.material_code || "").trim().toUpperCase() ===
            String(row.line.material_code || "").trim().toUpperCase()
          );
        });
        if (task) usedTaskIds.add(String(task.id));
        return { ...row, task: task || row.task };
      });
    }

    const batch = linesToIssue;

    try {
      await onConfirmPick({
        batch: batch.map((row) => ({
          materialCode: row.line.material_code,
          lineNo: row.line.line_no,
          task: row.task,
          allocations: row.allocations.map((allocation) => ({
            sourceBinId: String(allocation.binId || allocation.binCode),
            storageUnitId: allocation.storageUnitId || null,
            confirmedQty: String(allocation.quantity),
            binCode: allocation.binCode,
          })),
          serialNumbers: row.serialNumbers,
        })),
        skipPrepareAfter: true,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || "Unable to confirm the issue.",
      });
      return;
    }

    const issuedIds = new Set(batch.map((row) => row.line.id));
    const issuedLabels = batch
      .map((row) => `${row.line.material_code} (${row.totalQty} ${row.line.uom ?? ""})`)
      .join(", ");
    const nextLine = openLines.find((line) => !issuedIds.has(line.id));
    setLineDrafts((prev) => {
      const next = { ...prev };
      if (selectedLine?.id && !issuedIds.has(selectedLine.id)) {
        next[selectedLine.id] = currentDraft();
      }
      issuedIds.forEach((id) => {
        delete next[id];
      });
      return next;
    });
    applyDraft(nextLine ? lineDrafts[nextLine.id] : emptyIssueDraft(nextLine), nextLine);
    setSelectedLineId(nextLine?.id ?? "");
    setFeedback({
      type: "success",
      text: `Issued ${issuedLabels}.`,
    });
  }

  if (!openLines.length) {
    return (
      <AdminPanel
        title="Issue Complete"
        description="All demand lines on this source are fully issued."
      >
        <div className="space-y-3 p-4">
          <StatusBadge status={source.status} />
          <p className="text-sm text-muted-foreground">
            {source.status.toUpperCase() === "CLOSED"
              ? "This source is closed."
              : "No open lines remain for issue execution."}
          </p>
        </div>
      </AdminPanel>
    );
  }

  return (
    <AdminPanel
      title="Issue"
    // description="Select a line, scan source bins, verify material/serial QR, and confirm quantity until the source is complete."
    >
      <div className="space-y-4 p-4">
        {preparing ? (
          <p className="text-sm text-muted-foreground">
            Preparing issue execution...
          </p>
        ) : null}

        {/* OPEN LINES LIST */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                Material to issue
              </p>
              {openLines.length > 0 && (
                <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {openLines.length} {openLines.length === 1 ? "item" : "items"}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <p className="text-xs font-medium text-foreground">
                {Math.max(
                  1,
                  openLines.findIndex((line) => line.id === selectedLine?.id) + 1,
                )}{" "}
                of {openLines.length}
              </p>
              {openLines.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllMaterials((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                >
                  <span>
                    {showAllMaterials ? "Show less" : `View all (${openLines.length})`}
                  </span>
                  {showAllMaterials ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(showAllMaterials || openLines.length <= 4
              ? openLines
              : openLines.slice(0, 4)
            ).map((line) => {
              const draft = draftForLine(line);
              const ready = draftIsReady(line, draft);
              const active = selectedLine?.id === line.id;
              const originalIndex = openLines.findIndex((l) => l.id === line.id);
              const allocs = allocationsFromDraft(draft);
              const totalAlloc = allocs.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
              const lineTarget = Number(draft.targetQty) > 0 ? Number(draft.targetQty) : lineOpenQuantity(line);
              const isFulfilled = totalAlloc >= lineTarget && totalAlloc > 0;
              return (
                <button
                  key={line.id}
                  type="button"
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                    active
                      ? "border-blue-500/60 bg-blue-50/40 font-semibold shadow-xs"
                      : "border-border/60 bg-white hover:border-border",
                  )}
                  onClick={() => handleSelectLine(line.id)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold">
                      {originalIndex + 1}. {line.material_code}
                    </span>
                    {isFulfilled ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700">
                        ✓ Complete
                      </span>
                    ) : totalAlloc > 0 ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-700">
                        Partial ({totalAlloc}/{lineTarget})
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {ready ? "Ready · " : active ? "In Progress · " : "Not started · "}
                    Open {formatQuantityWithUom(line.open_quantity, line.uom)}
                  </div>
                </button>
              );
            })}

            {!showAllMaterials && openLines.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllMaterials(true)}
                className="group flex flex-col justify-center rounded-lg border border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 px-3 py-2 text-left text-sm transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1 font-mono font-semibold text-primary">
                  <span>+{openLines.length - 4} More</span>
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" />
                </div>
                <div className="text-xs text-muted-foreground">
                  Click to view all
                </div>
              </button>
            )}

            {showAllMaterials && openLines.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllMaterials(false)}
                className="group flex flex-col justify-center rounded-lg border border-dashed border-muted-foreground/30 bg-muted/20 hover:bg-muted/40 px-3 py-2 text-left text-sm transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1 font-mono font-semibold text-muted-foreground">
                  <span>Show less</span>
                  <ChevronUp className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5" />
                </div>
                <div className="text-xs text-muted-foreground/80">
                  Collapse list
                </div>
              </button>
            )}
          </div>
        </div>

        {/* OUT OF STOCK ALERT (NO DEMAND FULFILLMENT POSSIBLE) */}
        {hasNoStockOpen ? (
          <div className="rounded-xl border border-rose-300 bg-rose-50/70 p-3.5 text-xs text-rose-900 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-rose-800">
              <AlertCircle className="size-4 shrink-0 text-rose-600" />
              <span>No Warehouse Stock Available for {selectedLine?.material_code}</span>
            </div>
            <p className="text-xs text-rose-700 leading-relaxed">
              Material <strong className="font-mono text-rose-900">{selectedLine?.material_code}</strong> currently has <strong>0 units in stock</strong> in the warehouse. You cannot pick or issue this item.
            </p>
            {onCloseRemaining ? (
              <div className="pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-rose-400 text-rose-700 hover:bg-rose-100 dark:hover:bg-rose-950 font-medium"
                  onClick={() => {
                    setPendingIssue(null);
                    setPromptModal("close");
                  }}
                  disabled={!canExecute || working === "close-remaining"}
                >
                  Close Unfulfilled Demand for {sourceLabel}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* SEQUENTIAL PICKING PROGRESS & STATUS CARD */}
        {selectedLine ? (
          <div className="rounded-xl border border-border/80 bg-linear-to-r from-blue-50/40 via-white to-slate-50/50 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm text-foreground font-mono">
                    {selectedLine.material_code}
                  </h3>
                  <span className="text-xs text-muted-foreground truncate max-w-xs">
                    {selectedLine.material_name}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-foreground">
                    {totalPickedQty} / {targetQtyNum} {selectedLine.uom ?? "Units"} Picked
                  </span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">
                    Open Demand: {lineOpenQty} {selectedLine.uom ?? ""}
                  </span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">
                    Warehouse Stock: {totalAvailableStock} {selectedLine.uom ?? ""}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {isLineComplete ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-300">
                    <CheckCircle2 className="size-3.5" />
                    Complete
                  </span>
                ) : totalPickedQty > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 border border-amber-300">
                    <Layers className="size-3.5" />
                    {remainingQty} {selectedLine.uom ?? "Units"} Remaining
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 border border-slate-300">
                    Pending Pick
                  </span>
                )}

                {/* Target / Required Quantity Input */}
                <div className="flex items-center gap-1.5 border border-border/70 rounded-lg bg-white px-2.5 py-1 shadow-2xs">
                  <label className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                    Required Qty:
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={lineOpenQty}
                    value={targetQty}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || (Number(val) >= 0 && Number(val) <= lineOpenQty)) {
                        setTargetQty(val);
                      }
                    }}
                    className="w-16 text-right text-xs font-bold font-mono outline-hidden border-b border-border/60 focus:border-blue-500"
                    placeholder={String(lineOpenQty)}
                  />
                  <span className="text-[11px] text-muted-foreground">
                    {selectedLine.uom ?? ""}
                  </span>
                  {Number(targetQty) !== lineOpenQty && (
                    <button
                      type="button"
                      onClick={() => setTargetQty(String(lineOpenQty))}
                      className="text-[10px] text-blue-600 hover:underline ml-1 font-semibold"
                      title="Reset to full open demand"
                    >
                      Max
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Visual Progress Bar */}
            <div className="space-y-1">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={cn(
                    "h-full transition-all duration-300 ease-out rounded-full",
                    isLineComplete
                      ? "bg-emerald-500"
                      : totalPickedQty > 0
                        ? "bg-blue-600"
                        : "bg-transparent",
                  )}
                  style={{ width: `${pickProgressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>0 {selectedLine.uom}</span>
                <span className="font-semibold text-foreground">
                  {pickProgressPct}% Fulfilled ({totalPickedQty}/{targetQtyNum} {selectedLine.uom})
                </span>
                <span>{targetQtyNum} {selectedLine.uom}</span>
              </div>
            </div>

            {/* Auto-Prompt Banner when multi-bin split is needed */}
            {!isLineComplete && totalPickedQty > 0 && remainingQty > 0 && (
              <div className="flex items-center justify-between rounded-lg bg-amber-500/10 border border-amber-500/30 px-3.5 py-2 text-xs text-amber-900">
                <div className="flex items-center gap-2 font-medium">
                  <ArrowRight className="size-4 shrink-0 text-amber-600 animate-pulse" />
                  <span>
                    <strong>Scan Next Bin to complete issue</strong> ({remainingQty} {selectedLine.uom ?? "units"} remaining)
                  </span>
                </div>
                {suggestedBins.find((b) => b.bin_code?.toUpperCase() !== validatedBinCode?.toUpperCase()) && (
                  <span className="text-[11px] text-amber-700 font-medium">
                    Select a suggested bin below
                  </span>
                )}
              </div>
            )}

            {isLineComplete && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                <span>
                  <strong>Target quantity fulfilled ({totalPickedQty}/{targetQtyNum} {selectedLine.uom})!</strong> Verify material or serial QR code in Step 2, then click Confirm Issue.
                </span>
              </div>
            )}
          </div>
        ) : null}

        {/* 2-STEP VERIFICATION CARDS GRID */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* STEP 1: SOURCE BIN CARD */}
          <div className="space-y-2 rounded-lg border border-border/60 bg-white p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">
                Source Bin Scan
              </span>
              {isBinValidated ? (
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
                value={binScanInput}
                onChange={(event) =>
                  setBinScanInput(event.target.value.toUpperCase())
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    validateSourceBin();
                  }
                }}
                placeholder="Scan or enter bin code first (e.g. BIN-111222)"
              />
              <ScanPillButton
                onClick={() => setCameraScanTarget("BIN")}
                disabled={working === "confirm-issue"}
              />
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:border-blue-500/40 dark:text-blue-400 dark:hover:bg-blue-950/40 font-semibold"
                onClick={() => validateSourceBin()}
                disabled={working === "confirm-issue"}
              >
                Validate Bin
              </Button>
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-medium text-muted-foreground">
                Suggested bins
                {fifoSuggestedCandidate?.bin_code ? " — oldest stock first" : ""}
              </p>
              {suggestedBins.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {suggestedBins.map((item, index) => {
                    const binCode = item.bin_code;
                    const qty = item.displayQty;
                    const selected =
                      validatedBinCode?.toUpperCase() === binCode.toUpperCase();
                    return (
                      <button
                        key={`${item.bin_id || item.id || binCode}-${index}`}
                        type="button"
                        className={cn(
                          "rounded-md border px-2 py-1 font-mono text-xs",
                          selected
                            ? "border-foreground/40 bg-muted text-foreground"
                            : "border-border/70 bg-white text-foreground hover:bg-muted/40",
                        )}
                        onClick={() => {
                          setBinScanInput(binCode.toUpperCase());
                          validateSourceBin(binCode);
                        }}
                      >
                        {binCode}
                        {qty != null ? ` · ${qty}` : ""}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs font-medium text-amber-700">
                  Not available
                </p>
              )}
            </div>

            <p className="text-xs text-muted-foreground pt-1">
              Selected bin:{" "}
              <span className="font-mono font-semibold text-foreground">
                {validatedBinCode || "—"}
              </span>
              {stockAtSelectedBin ? (
                <span>
                  {" "}
                  · Available{" "}
                  <strong className="text-foreground font-semibold">
                    {stockAtSelectedBin.availableQty}
                  </strong>{" "}
                  {selectedLine?.uom ?? ""}
                </span>
              ) : null}
            </p>

            {isBinValidated ? (
              <div className="space-y-2 rounded-md border border-blue-500/30 bg-blue-50/20 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-blue-900">
                    Quantity from {validatedBinCode}
                  </span>
                  {stockAtSelectedBin?.availableQty != null && (
                    <span className="text-[11px] font-medium text-blue-700">
                      Avail: {stockAtSelectedBin.availableQty} {selectedLine?.uom}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={maxAllowedQty}
                    value={confirmQty}
                    onChange={(event) => {
                      const val = event.target.value;
                      if (val !== "" && Number(val) > maxAllowedQty) {
                        setConfirmQty(String(maxAllowedQty));
                      } else {
                        setConfirmQty(val);
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addCurrentBinToIssue();
                      }
                    }}
                    placeholder="Enter quantity from this bin"
                    className="font-mono font-semibold"
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                    disabled={!confirmQty || Number(confirmQty) <= 0}
                    onClick={addCurrentBinToIssue}
                  >
                    {targetQtyNum - (allocatedBinsTotal + Number(confirmQty)) > 0 ? (
                      <>
                        <Plus className="mr-1 size-3.5" />
                        Add Bin & Scan Next
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-1 size-3.5" />
                        Add Bin
                      </>
                    )}
                  </Button>
                </div>
                {Number(confirmQty) > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    {targetQtyNum - (allocatedBinsTotal + Number(confirmQty)) > 0
                      ? `Picking ${confirmQty} from ${validatedBinCode}. ${targetQtyNum - (allocatedBinsTotal + Number(confirmQty))} ${selectedLine?.uom ?? "units"} will remain.`
                      : `Fulfills target requirement (${allocatedBinsTotal + Number(confirmQty)}/${targetQtyNum} ${selectedLine?.uom ?? "units"}).`}
                  </p>
                )}
              </div>
            ) : null}

            {binAllocations.length ? (
              <div className="space-y-2 rounded-lg border border-border/70 bg-slate-50/70 p-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Layers className="size-3.5 text-blue-600" />
                    Scanned Bins & Quantities ({binAllocations.length})
                  </p>
                  <span className="text-[11px] font-bold font-mono text-blue-700 bg-blue-100/70 rounded-sm px-1.5 py-0.5">
                    Total: {allocatedBinsTotal} {selectedLine?.uom ?? ""}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {binAllocations.map((row, idx) => (
                    <div
                      key={`${row.binCode}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-white px-2.5 py-2 shadow-2xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-foreground">
                            {row.binCode}
                          </span>
                          {row.batchCode ? (
                            <span className="text-[10px] font-mono bg-slate-100 text-slate-600 rounded px-1">
                              Batch: {row.batchCode}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          Available: {row.availableQty} {selectedLine?.uom ?? ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-muted-foreground font-medium">Qty:</span>
                          <Input
                            type="number"
                            min={1}
                            max={Math.min(
                              Number(row.availableQty) || targetQtyNum,
                              targetQtyNum - (allocatedBinsTotal - Number(row.quantity)),
                            )}
                            value={row.quantity}
                            onChange={(e) => updateAllocationQty(row.binCode, e.target.value)}
                            className="h-7 w-16 text-right text-xs font-bold font-mono px-1.5 py-0"
                          />
                          <span className="text-[11px] text-muted-foreground">
                            {selectedLine?.uom ?? ""}
                          </span>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-rose-600 hover:bg-rose-50"
                          onClick={() => removeAllocation(row.binCode)}
                          title={`Remove ${row.binCode}`}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* STEP 2: MATERIAL / SERIAL QR SCAN CARD */}
          <div
            className={cn(
              "space-y-2 rounded-lg border border-border/60 bg-white p-3 transition-colors",
              totalPickedQty <= 0 && "opacity-80",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">
                {isSerialManaged ? "Serial No. Scan" : "Material Scan"}
              </span>
              {totalPickedQty > 0 ? (
                isMaterialValidated ? (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    ✓ Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                    Pending QR Scan
                  </span>
                )
              ) : (
                <span className="inline-flex items-center rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  Pick Bin First
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Input
                value={materialScanInput}
                onChange={(event) => setMaterialScanInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    validateMaterialOrSerialScan();
                  }
                }}
                disabled={totalPickedQty <= 0}
                placeholder={
                  isSerialManaged
                    ? "Scan serial QR code (e.g. SN-000213)"
                    : "Scan material QR code (e.g. MAT-CB-20)"
                }
              />
              <ScanPillButton
                onClick={() => setCameraScanTarget("SERIAL_MATERIAL")}
                disabled={totalPickedQty <= 0 || working === "confirm-issue"}
              />
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:border-blue-500/40 dark:text-blue-400 dark:hover:bg-blue-950/40 font-semibold"
                onClick={() => validateMaterialOrSerialScan()}
                disabled={totalPickedQty <= 0 || working === "confirm-issue"}
              >
                {isSerialManaged ? "Validate Serial" : "Validate Material"}
              </Button>
            </div>

            {/* AVAILABLE SERIALS IN BIN QUICK SCAN BADGES */}
            {isSerialManaged && (isBinValidated || binAllocations.length > 0) ? (
              <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Available Serials in {validatedBinCode || binAllocations[0]?.binCode}:
                  </p>
                  {loadingBinSerials ? (
                    <span className="text-[10px] text-muted-foreground animate-pulse">Loading serials…</span>
                  ) : null}
                </div>
                {availableBinSerials.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {availableBinSerials.map((s) => {
                      const snVal = s.serial_no || s.serial_number;
                      const isScanned = scannedSerials.includes(snVal);
                      const atIssueLimit =
                        serialIssueLimit() > 0 &&
                        scannedSerials.length >= serialIssueLimit();
                      return (
                        <button
                          key={snVal}
                          type="button"
                          disabled={isScanned || atIssueLimit}
                          onClick={() => validateMaterialOrSerialScan(snVal)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-mono font-semibold transition-all",
                            isScanned
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 opacity-60 cursor-not-allowed"
                              : "border-blue-500/40 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 hover:border-blue-500/60 active:scale-95",
                          )}
                        >
                          {isScanned ? "✓ " : "+ "}
                          {snVal}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : !isSerialManaged && !isMaterialValidated ? (
              <div className="mt-2 border-t border-border/40 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 disabled:opacity-50"
                  disabled={totalPickedQty <= 0}
                  onClick={() => validateMaterialOrSerialScan(selectedLine?.material_code)}
                >
                  ⚡ Scan Material Code ({selectedLine?.material_code})
                </Button>
                {totalPickedQty <= 0 && (
                  <p className="text-[10px] text-amber-600 text-center mt-1">
                    * Pick from at least one bin before scanning material QR
                  </p>
                )}
              </div>
            ) : null}

            {/* SCANNED SERIAL UNITS LIST */}
            {isSerialManaged && scannedSerials.length > 0 ? (
              <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Scanned Serial Units ({scannedSerials.length}{serialIssueLimit() ? ` of ${serialIssueLimit()}` : ""}):
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {scannedSerials.map((sn) => (
                    <span
                      key={sn}
                      className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-xs font-mono font-semibold text-emerald-800 dark:text-emerald-200"
                    >
                      {sn}
                      <button
                        type="button"
                        onClick={() => removeScannedSerial(sn)}
                        className="rounded p-0.5 text-emerald-700/70 hover:bg-emerald-500/20 hover:text-red-600 transition-colors"
                        title={`Remove serial ${sn}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* RESERVED STOCK PROMINENT INFO BANNER */}
        {stockAtSelectedBin && !isReservationSource && stockAtSelectedBin.otherReservedQty > 0 ? (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
              <AlertCircle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Material Stock is Reserved for Other Orders</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              In <strong className="font-mono text-foreground">{validatedBinCode}</strong>:{" "}
              <strong className="text-amber-800 dark:text-amber-300 font-semibold">{stockAtSelectedBin.otherReservedQty} {selectedLine?.uom}</strong> is locked/reserved for other orders (Total Physical: {stockAtSelectedBin.physicalQty} {selectedLine?.uom}).
            </p>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 pt-0.5">
              ✓ Available to issue for this unreserved order: {stockAtSelectedBin.availableQty} {selectedLine?.uom} only.
            </p>
          </div>
        ) : null}

        {/* CONFIRM */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-white p-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-xs font-medium text-muted-foreground">
              Ready to issue
            </span>
            <span className="font-semibold tabular-nums">
              {collectReadyIssues().length} of {openLines.length} materials
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            className="h-8 shrink-0 bg-blue-600 px-3 hover:bg-blue-700 text-white font-medium shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={
              working === "confirm-issue" ||
              working === "prepare-issue-execution" ||
              working === "close-remaining" ||
              !canExecute ||
              collectReadyIssues().length === 0
            }
            onClick={() => handleConfirm()}
          >
            <PackageMinus className="mr-1.5 size-3.5" aria-hidden />
            {working === "confirm-issue"
              ? "Confirming..."
              : collectReadyIssues().length > 1
                ? `Confirm ${collectReadyIssues().length} materials`
                : "Confirm Issue"}
          </Button>
        </div>

        {!canExecute ? (
          <p className="text-xs text-muted-foreground">
            You need `warehouse_ops.tasks.confirm` permission to issue stock.
          </p>
        ) : null}
      </div>

      <Dialog
        open={promptModal === "issue" || promptModal === "close"}
        onOpenChange={(open) => {
          if (!open) {
            setPromptModal(null);
            setPendingIssue(null);
          }
        }}
      >
        <DialogContent
          className="rounded-xl border border-border/80 bg-card p-0 sm:max-w-md shadow-xl"
          showCloseButton={false}
        >
          <DialogHeader className="border-b border-border/60 px-6 pt-6 pb-4">
            <DialogTitle>
              {promptModal === "close"
                ? `Close ${sourceLabel}?`
                : (pendingIssue?.lines || []).length > 1
                  ? "Confirm issue"
                  : "Confirm issue"}
            </DialogTitle>
            <DialogDescription className="pt-1 text-sm leading-relaxed">
              {promptModal === "close" ? (
                <>
                  {formatQuantityWithUom(String(lineRemainingQty), selectedLine?.uom)} cannot
                  be transferred. No available stock left for this line. Close the{" "}
                  {sourceLabel}?
                </>
              ) : (
                <>
                  {(pendingIssue?.lines || []).map((row) => (
                    <span key={row.line.id} className="block text-foreground">
                      {row.line.material_code} — {row.totalQty} {row.line.uom ?? ""}
                    </span>
                  ))}
                  <span className="mt-2 inline-block font-medium text-foreground">
                    {(pendingIssue?.lines || []).length > 1
                      ? `Issue these ${pendingIssue.lines.length} materials and close the ${sourceLabel}?`
                      : `Issue this material and close the ${sourceLabel}?`}
                  </span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setPromptModal(null);
                setPendingIssue(null);
              }}
              disabled={working === "close-remaining" || working === "confirm-issue"}
            >
              No
            </Button>
            {promptModal === "close" ? (
              <Button
                type="button"
                className="bg-red-600 text-white hover:bg-red-700"
                disabled={!canExecute || working === "close-remaining" || !onCloseRemaining}
                onClick={() => void handleCloseRemaining()}
              >
                {working === "close-remaining"
                  ? "Closing..."
                  : `Yes, close ${sourceLabel}`}
              </Button>
            ) : (
              <Button
                type="button"
                className="bg-blue-600 text-white hover:bg-blue-700"
                disabled={working === "confirm-issue" || working === "close-remaining"}
                onClick={() => void handleConfirmIssueYes()}
              >
                {working === "confirm-issue" || working === "close-remaining"
                  ? "Confirming..."
                  : "Yes"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {cameraScanTarget ? (
        <CameraQrModal
          title={
            cameraScanTarget === "BIN"
              ? "Scan Source Bin QR Code"
              : isSerialManaged
                ? "Scan Serial QR Code"
                : "Scan Material QR Code"
          }
          onResult={(scannedText) => {
            const target = cameraScanTarget;
            setCameraScanTarget(null);
            if (target === "BIN") {
              validateSourceBin(scannedText);
            } else {
              validateMaterialOrSerialScan(scannedText);
            }
          }}
          onClose={() => setCameraScanTarget(null)}
        />
      ) : null}
    </AdminPanel>
  );
}
