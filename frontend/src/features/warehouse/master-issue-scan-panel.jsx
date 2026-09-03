import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, PackageMinus, Plus, ScanLine, X } from "lucide-react";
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
  return Math.max(0, Number(item.open_quantity));
}

function taskRemainingQuantity(task) {
  return Math.max(0, Number(task.planned_qty) - Number(task.confirmed_qty));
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

function findOpenTaskForLine(tasks, item, documentId) {
  if (!item) {
    return null;
  }
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const targetLineNo = Number(item.line_no);
  const targetMatCode = item.material_code?.trim()?.toUpperCase();

  let match = safeTasks.find(
    (task) =>
      (documentId ? task.document_id === documentId : true) &&
      task.task_type === "PICK" &&
      (Number(task.line_no) === targetLineNo || !task.line_no) &&
      task.material_code?.trim()?.toUpperCase() === targetMatCode &&
      ["OPEN", "IN_PROGRESS"].includes(task.status?.toUpperCase()),
  );

  if (!match) {
    match = safeTasks.find(
      (task) =>
        (documentId ? task.document_id === documentId : true) &&
        task.task_type === "PICK" &&
        task.material_code?.trim()?.toUpperCase() === targetMatCode &&
        ["OPEN", "IN_PROGRESS"].includes(task.status?.toUpperCase()),
    );
  }

  if (!match) {
    match = safeTasks.find(
      (task) =>
        task.task_type === "PICK" &&
        task.material_code?.trim()?.toUpperCase() === targetMatCode &&
        ["OPEN", "IN_PROGRESS"].includes(task.status?.toUpperCase()),
    );
  }

  return match ?? null;
}

export function MasterIssueScanPanel({
  source,
  issueDocumentId,
  tasks,
  inventoryQuants,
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
  const [candidates, setCandidates] = useState([]);
  const [feedback, setFeedback] = useState(null);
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

  const isBinValidated = Boolean(
    validatedBinCode && validatedBinCode.trim(),
  );

  const isMaterialValidated = useMemo(() => {
    if (isSerialManaged) {
      return scannedSerials.length > 0;
    }
    return Boolean(
      validatedMaterialCode &&
        validatedMaterialCode.toUpperCase() ===
          selectedLine?.material_code?.toUpperCase(),
    );
  }, [isSerialManaged, scannedSerials.length, selectedLine?.material_code, validatedMaterialCode]);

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
    api
      .get(`/warehouse/serials?bin_code=${encodeURIComponent(validatedBinCode)}&limit=200`, { auth: true })
      .then((rows) => {
        if (cancelled) return;
        const list = Array.isArray(rows) ? rows : rows?.items ?? [];
        const filtered = list.filter(
          (s) =>
            s.material_code?.toUpperCase() === selectedLine.material_code?.toUpperCase() &&
            (!s.status || s.status?.toUpperCase() === "ACTIVE"),
        );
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

  const handleSelectLine = (lineId) => {
    setSelectedLineId(lineId);
    setBinScanInput("");
    setValidatedBinCode("");
    setValidatedBinId("");
    setSelectedStorageUnitId(null);
    setMaterialScanInput("");
    setValidatedMaterialCode("");
    setScannedSerials([]);
    setConfirmQty("");
    setBinAllocations([]);
    setFeedback(null);
    setPromptModal(null);
    setPendingIssue(null);
  };

  const lineCandidates = useMemo(() => {
    if (!selectedLine) {
      return [];
    }
    const rows = candidates.filter(
      (candidate) => candidate.material_code === selectedLine.material_code,
    );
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
  }, [candidates, selectedLine]);

  const fifoSuggestedCandidate = lineCandidates[0] ?? null;

  useEffect(() => {
    if (!selectedLine || validatedBinCode || !fifoSuggestedCandidate?.bin_code) {
      return;
    }
    setBinScanInput(fifoSuggestedCandidate.bin_code);
  }, [selectedLine?.id, fifoSuggestedCandidate?.bin_code, validatedBinCode]);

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
    const allocatedQty = rows.reduce(
      (sum, row) => sum + Number(row.allocated_qty || 0),
      0,
    );
    const blockedQty = rows.reduce(
      (sum, row) => sum + Number(row.blocked_qty || 0),
      0,
    );
    const unreservedQty = Math.max(0, physicalQty - allocatedQty - blockedQty);
    const lineReserved = selectedLine?.reserved_quantity
      ? Number(selectedLine.reserved_quantity)
      : 0;

    const availableForThisPick = isReservationSource
      ? Math.max(0, physicalQty - blockedQty)
      : Math.min(physicalQty - blockedQty, unreservedQty + lineReserved);

    const otherReservedQty = isReservationSource
      ? 0
      : Math.max(0, allocatedQty - lineReserved);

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
        const allocated = Number(quant.allocated_qty || 0);
        const blocked = Number(quant.blocked_qty || 0);
        const unreserved = Math.max(0, physical - allocated - blocked);
        const avail = isReservationSource
          ? Math.max(0, physical - blocked)
          : unreserved;
        return {
          ...quant,
          physicalQty: physical,
          allocatedQty: allocated,
          unreservedQty: avail,
        };
      })
      .filter(
        (quant) =>
          quant.material_code?.toUpperCase() === selectedLine.material_code?.toUpperCase() &&
          quant.bin_code &&
          quant.physicalQty > 0,
      )
      .sort((a, b) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return timeA - timeB;
      })
      .slice(0, 8);
  }, [inventoryQuants, isReservationSource, lineCandidates.length, selectedLine]);

  const maxAvailableInBin = useMemo(() => {
    if (!selectedLine || !validatedBinCode) return null;
    const candidate = lineCandidates.find(
      (c) => c.bin_code?.toUpperCase() === validatedBinCode.toUpperCase(),
    );
    if (candidate) return Number(candidate.available_qty);

    if (stockAtSelectedBin) {
      return stockAtSelectedBin.availableQty;
    }

    const quant = (inventoryQuants || []).find(
      (q) =>
        q.bin_code?.toUpperCase() === validatedBinCode.toUpperCase() &&
        q.material_code?.toUpperCase() === selectedLine.material_code?.toUpperCase(),
    );
    if (quant) {
      const physical = Number(quant.available_qty || 0);
      const allocated = Number(quant.allocated_qty || 0);
      const blocked = Number(quant.blocked_qty || 0);
      if (isReservationSource) {
        return Math.max(0, physical - blocked);
      }
      return Math.max(0, physical - allocated - blocked);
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
      .filter((quant) => quant.material_code?.toUpperCase() === mat)
      .reduce((sum, quant) => {
        const physical = Number(quant.available_qty || 0);
        const allocated = Number(quant.allocated_qty || 0);
        const blocked = Number(quant.blocked_qty || 0);
        const avail = isReservationSource
          ? Math.max(0, physical - blocked)
          : Math.max(0, physical - allocated - blocked);
        return sum + avail;
      }, 0);
  }, [inventoryQuants, isReservationSource, lineCandidates, selectedLine]);

  const hasNoStockOpen =
    Boolean(selectedLine) && lineRemainingQty > 0 && totalAvailableStock <= 0;
  const sourceLabel = isReservationSource ? "reservation" : "order";

  const maxAllowedQty = useMemo(() => {
    const remainingLine = selectedLine ? lineOpenQuantity(selectedLine) : 0;
    const remainingTask = selectedTask ? taskRemainingQuantity(selectedTask) : remainingLine;
    const maxDemand = Math.min(remainingLine, remainingTask);
    if (maxAvailableInBin !== null && maxAvailableInBin >= 0) {
      return Math.min(maxDemand, maxAvailableInBin);
    }
    return maxDemand;
  }, [maxAvailableInBin, selectedLine, selectedTask]);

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
      const remainingNeed = Math.max(0, lineRemainingQty - othersTotal);
      const nextQty = Math.min(
        Math.max(0, Number(quantity) || 0),
        avail,
        remainingNeed,
      );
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
        const remainingNeed = Math.max(0, lineRemainingQty - othersTotal);
        const nextQty = Math.min(
          Math.max(0, Number(rawQty) || 0),
          Number(row.availableQty) || 0,
          remainingNeed,
        );
        return { ...row, quantity: nextQty };
      }),
    );
  }

  function removeAllocation(binCode) {
    const code = String(binCode || "").trim().toUpperCase();
    setBinAllocations((prev) => prev.filter((row) => row.binCode !== code));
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
        Number(row.available_qty) > 0,
    );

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

    const remainingLine = lineOpenQuantity(selectedLine);
    const remainingTask = selectedTask ? taskRemainingQuantity(selectedTask) : remainingLine;
    const maxDemand = Math.min(remainingLine, remainingTask);
    const avail = candidate
      ? Number(candidate.available_qty)
      : quant
        ? Number(quant.available_qty)
        : maxDemand;
    const otherAllocated = binAllocations
      .filter((row) => row.binCode !== finalBinCode.toUpperCase())
      .reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
    const pickQty = Math.min(Math.max(0, maxDemand - otherAllocated), avail);

    if (!isSerialManaged) {
      setConfirmQty(String(pickQty > 0 ? pickQty : ""));
    }

    upsertBinAllocation({
      binId: activeBinId,
      binCode: finalBinCode,
      storageUnitId: candidate?.storage_unit_id || quant?.storage_unit_id || null,
      availableQty: avail,
      quantity: pickQty,
      batchCode: candidate?.batch_code || quant?.batch_code || null,
    });

    const multiBinHint =
      pickQty > 0 && pickQty + otherAllocated < maxDemand
        ? ` Added ${pickQty} ${selectedLine.uom} from this bin. Select another bin to cover the rest.`
        : pickQty > 0
          ? ` Added ${pickQty} ${selectedLine.uom} from this bin to the issue list.`
          : "";

    setFeedback({
      type: "success",
      text: `Source bin ${finalBinCode} validated. Scan material QR or serial QR to proceed.${multiBinHint}`,
    });
  }

  function validateMaterialOrSerialScan(candidateValue) {
    if (!isBinValidated) {
      setFeedback({ type: "error", text: "Scan and validate the source bin first." });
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

      const nextSerials = [...scannedSerials, normalized];
      setScannedSerials(nextSerials);
      setConfirmQty(String(nextSerials.length));
      setMaterialScanInput("");
      setFeedback({
        type: "success",
        text: `Serial ${normalized} scanned and validated (${nextSerials.length} unit(s)).`,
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
    const nextSerials = scannedSerials.filter((s) => s !== sn);
    setScannedSerials(nextSerials);
    setConfirmQty(String(nextSerials.length));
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
    if (binAllocations.length > 0) {
      return binAllocations.filter((row) => Number(row.quantity) > 0);
    }
    if (isBinValidated && Number(confirmQty) > 0) {
      return [
        {
          binId: validatedBinId || validatedBinCode,
          binCode: validatedBinCode,
          storageUnitId: selectedStorageUnitId,
          quantity: Number(confirmQty),
        },
      ];
    }
    return [];
  }

  async function executeConfirmPick(allocations, { closeRemaining = false } = {}) {
    const totalQty = allocations.reduce(
      (sum, row) => sum + (Number(row.quantity) || 0),
      0,
    );
    const remainingAfter = Math.max(0, lineRemainingQty - totalQty);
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
        serialNumbers: isSerialManaged ? scannedSerials : [],
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || "Unable to confirm the issue.",
      });
      return;
    }

    const issuedBins = allocations.map((row) => row.binCode).join(", ");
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
        text: `Issued ${totalQty} ${selectedLine.uom} from ${issuedBins}. Remaining ${remainingAfter} ${selectedLine.uom} closed — ${sourceLabel} is CLOSED.`,
      });
      onComplete?.();
      return;
    }

    setFeedback({
      type: "success",
      text: `Issued ${totalQty} ${selectedLine.uom} from ${issuedBins}.`,
    });
  }

  function handleConfirm() {
    if (hasNoStockOpen) {
      setPendingIssue(null);
      setPromptModal("close");
      return;
    }

    if (!selectedLine || !selectedTask) {
      setFeedback({
        type: "error",
        text: "Issue execution is preparing. Wait a moment and try again.",
      });
      return;
    }

    if (!isMaterialValidated) {
      setFeedback({
        type: "error",
        text: isSerialManaged
          ? "Scan at least one serial QR before confirming pick."
          : "Scan and validate material QR code first.",
      });
      return;
    }

    const allocations = buildConfirmAllocations();
    if (!allocations.length) {
      setFeedback({
        type: "error",
        text: "Select one or more bins and enter quantity to issue.",
      });
      return;
    }

    const totalQty = allocations.reduce(
      (sum, row) => sum + (Number(row.quantity) || 0),
      0,
    );
    if (totalQty <= 0) {
      setFeedback({ type: "error", text: "Enter a valid quantity to issue." });
      return;
    }
    if (totalQty > lineRemainingQty) {
      setFeedback({
        type: "error",
        text: `Total quantity ${totalQty} exceeds remaining line quantity ${lineRemainingQty}.`,
      });
      return;
    }

    const remainingAfter = Math.max(0, lineRemainingQty - totalQty);
    const stockLeftAfter = Math.max(0, totalAvailableStock - totalQty);

    setPendingIssue({
      allocations,
      totalQty,
      requiredQty: lineRemainingQty,
      remainingAfter,
      stockLeftAfter,
      unableQty: remainingAfter,
      closeRemaining: remainingAfter > 0,
    });
    setPromptModal("issue");
  }

  async function handleConfirmIssueYes() {
    const allocations = pendingIssue?.allocations;
    const closeRemaining = Boolean(pendingIssue?.closeRemaining);
    if (!allocations?.length) {
      setPromptModal(null);
      setPendingIssue(null);
      return;
    }
    await executeConfirmPick(allocations, { closeRemaining });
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
      title="Scan and Issue"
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
          <p className="text-xs font-medium text-muted-foreground">
            Open Line
          </p>
          <div className="flex flex-wrap gap-2">
            {openLines.map((line) => (
              <button
                key={line.id}
                type="button"
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                  selectedLine?.id === line.id
                    ? "border-primary bg-primary/5 font-semibold"
                    : "border-border/60 hover:border-border",
                )}
                onClick={() => handleSelectLine(line.id)}
              >
                <div className="font-mono font-semibold">
                  {line.material_code}
                </div>
                <div className="text-xs text-muted-foreground">
                  Line {line.line_no} · Open{" "}
                  {formatQuantityWithUom(line.open_quantity, line.uom)}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* SELECTED LINE HEADER CARD */}
        {selectedLine ? (
          <div className="rounded-lg border border-border/60 bg-muted/10 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium">{selectedLine.material_name}</div>
                <div className="text-xs text-muted-foreground">
                  Remaining{" "}
                  {formatQuantityWithUom(
                    String(lineOpenQuantity(selectedLine)),
                    selectedLine.uom,
                  )}
                  {" "}
                  · In stock{" "}
                  {formatQuantityWithUom(String(totalAvailableStock), selectedLine.uom)}
                </div>
              </div>
              <StatusBadge status={selectedTask?.status ?? "OPEN"} />
            </div>
          </div>
        ) : null}

        {/* 2-STEP VERIFICATION CARDS GRID */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* STEP 1: SOURCE BIN CARD */}
          <div className="space-y-2 rounded-lg border border-purple-500/30 bg-purple-500/5 p-3 dark:bg-purple-950/10">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded bg-purple-500/10 px-2 py-0.5 text-xs font-bold text-purple-700 dark:text-purple-300">
                Step 1 • Source Bin Scan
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

            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                className="w-full"
                onClick={() => validateSourceBin()}
                disabled={working === "confirm-issue"}
              >
                <ScanLine className="mr-1 size-4" />
                Validate Bin
              </Button>
            </div>

            {/* Suggested bins — oldest stock first */}
            {lineCandidates.length ? (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Suggested bins — issue oldest stock first
                  </p>
                  {fifoSuggestedCandidate?.bin_code &&
                  !binAllocations.some(
                    (row) =>
                      row.binCode ===
                      String(fifoSuggestedCandidate.bin_code || "")
                        .trim()
                        .toUpperCase(),
                  ) ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 gap-1 px-2 text-[10px] font-semibold"
                      onClick={() =>
                        validateSourceBin(fifoSuggestedCandidate.bin_code)
                      }
                    >
                      <Plus className="size-3" />
                      Pick suggested
                    </Button>
                  ) : null}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Press + on each bin to add it to the issue list.
                </p>
                {fifoSuggestedCandidate ? (
                  <div className="rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-800 dark:text-sky-200">
                    Suggested:{" "}
                    <span className="font-mono font-bold">
                      {fifoSuggestedCandidate.bin_code ?? "—"}
                    </span>
                    {fifoSuggestedCandidate.batch_code
                      ? ` · Batch ${fifoSuggestedCandidate.batch_code}`
                      : ""}
                    {" · "}
                    {fifoSuggestedCandidate.available_qty}{" "}
                    {selectedLine?.uom ?? fifoSuggestedCandidate.uom ?? ""}
                    {fifoSuggestedCandidate.manufacturing_date
                      ? ` · Mfg ${fifoSuggestedCandidate.manufacturing_date}`
                      : fifoSuggestedCandidate.stock_received_at
                        ? ` · Received ${String(fifoSuggestedCandidate.stock_received_at).slice(0, 10)}`
                        : ""}
                  </div>
                ) : null}
                <div className="max-h-36 space-y-1 overflow-y-auto">
                  {lineCandidates.map((candidate, index) => {
                    const isSuggested =
                      Boolean(candidate.is_fifo_suggested) || index === 0;
                    const binCode = String(candidate.bin_code || "")
                      .trim()
                      .toUpperCase();
                    const alreadyAdded = binAllocations.some(
                      (row) => row.binCode === binCode,
                    );
                    return (
                      <div
                        key={`${candidate.document_item_id}-${candidate.bin_id}-${candidate.storage_unit_id}`}
                        className={cn(
                          "flex w-full items-center gap-2 rounded border px-2 py-1.5 text-xs",
                          validatedBinCode === candidate.bin_code
                            ? "border-emerald-500 bg-emerald-500/10"
                            : isSuggested
                              ? "border-sky-500/50 bg-sky-500/5"
                              : "border-border/60 bg-background",
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono font-semibold">
                            {candidate.bin_code ?? "—"}
                            {candidate.batch_code
                              ? ` · ${candidate.batch_code}`
                              : ""}
                            {candidate.su_no ? ` · ${candidate.su_no}` : ""}
                          </p>
                          <p className="tabular-nums text-[10px] text-muted-foreground">
                            {candidate.available_qty} {selectedLine?.uom ?? ""}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant={alreadyAdded ? "secondary" : "default"}
                          className={cn(
                            "h-7 shrink-0 gap-1 px-2 text-[11px] font-semibold",
                            alreadyAdded
                              ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                              : "",
                          )}
                          disabled={working === "confirm-issue"}
                          onClick={() => validateSourceBin(candidate.bin_code)}
                        >
                          {alreadyAdded ? (
                            <>
                              <CheckCircle2 className="size-3.5" />
                              Added
                            </>
                          ) : (
                            <>
                              <Plus className="size-3.5" />
                              Pick
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : fallbackStockBins.length ? (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Suggested bins — oldest stock first
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Press + on each bin to add it to the issue list.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {fallbackStockBins.map((quant, index) => {
                    const binCode = String(quant.bin_code || "")
                      .trim()
                      .toUpperCase();
                    const alreadyAdded = binAllocations.some(
                      (row) => row.binCode === binCode,
                    );
                    return (
                      <Button
                        key={quant.id}
                        type="button"
                        variant={alreadyAdded ? "secondary" : "outline"}
                        size="sm"
                        className={cn(
                          "h-7 gap-1 px-2 font-mono text-xs",
                          index === 0 && !alreadyAdded
                            ? "border-sky-500/60 text-sky-700 dark:text-sky-300"
                            : "",
                          alreadyAdded
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "",
                        )}
                        onClick={() => validateSourceBin(quant.bin_code)}
                      >
                        {alreadyAdded ? (
                          <CheckCircle2 className="size-3.5" />
                        ) : (
                          <Plus className="size-3.5" />
                        )}
                        {quant.bin_code} ({quant.unreservedQty} {quant.uom}
                        {quant.allocatedQty > 0 ? ` · ${quant.allocatedQty} res` : ""})
                      </Button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <p className="text-xs text-muted-foreground pt-1">
              Selected Bin:{" "}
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
                  {isReservationSource ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-normal">
                      {" "}
                      (allocated for this reservation, {stockAtSelectedBin.physicalQty} physical)
                    </span>
                  ) : stockAtSelectedBin.otherReservedQty > 0 ? (
                    <span className="text-amber-600 dark:text-amber-400 font-normal">
                      {" "}
                      ({stockAtSelectedBin.otherReservedQty} reserved for other orders, {stockAtSelectedBin.physicalQty} physical)
                    </span>
                  ) : null}
                </span>
              ) : null}
            </p>

            {binAllocations.length ? (
              <div className="mt-2 space-y-2 rounded-lg border border-border/60 bg-muted/20 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Issue from bins ({binAllocations.length})
                  </p>
                </div>
                <div className="space-y-1.5">
                  {binAllocations.map((row) => (
                    <div
                      key={row.binCode}
                      className="flex items-center gap-2 rounded border border-border/50 bg-background px-2 py-1.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-xs font-semibold">
                          {row.binCode}
                          {row.batchCode ? ` · ${row.batchCode}` : ""}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Available {row.availableQty} {selectedLine?.uom ?? ""}
                        </p>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        max={row.availableQty}
                        value={row.quantity}
                        className="h-7 w-20 text-xs"
                        onChange={(event) =>
                          updateAllocationQty(row.binCode, event.target.value)
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-muted-foreground"
                        onClick={() => removeAllocation(row.binCode)}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
                <label className="block space-y-1 pt-1">
                  <span className="text-xs font-medium text-muted-foreground">
                    Total Stock
                  </span>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={`${allocationTotal} ${selectedLine?.uom ?? ""}`}
                      className="h-9 bg-background font-semibold tabular-nums"
                    />
                    <span className="shrink-0 text-xs text-muted-foreground">
                      of {lineRemainingQty} {selectedLine?.uom ?? ""}
                    </span>
                  </div>
                </label>
              </div>
            ) : null}
          </div>

          {/* STEP 2: MATERIAL / SERIAL QR SCAN CARD */}
          <div
            className={cn(
              "space-y-2 rounded-lg border p-3 transition-colors",
              isBinValidated
                ? "border-border/60 bg-background"
                : "border-amber-500/30 bg-amber-500/5 dark:bg-amber-950/10 opacity-70",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded bg-blue-500/10 px-2 py-0.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                Step 2 • {isSerialManaged ? "Serial No. Scan" : "Material Scan"}
              </span>
              {isBinValidated ? (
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
                  🔒 Validate Bin First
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
                disabled={!isBinValidated}
                placeholder={
                  isSerialManaged
                    ? "Scan serial QR code (e.g. SN-000213)"
                    : "Scan material QR code (e.g. MAT-CB-20)"
                }
              />
              <ScanPillButton
                onClick={() => setCameraScanTarget("SERIAL_MATERIAL")}
                disabled={!isBinValidated || working === "confirm-issue"}
              />
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                className="w-full"
                onClick={() => validateMaterialOrSerialScan()}
                disabled={!isBinValidated || working === "confirm-issue"}
              >
                <ScanLine className="mr-1 size-4" />
                {isSerialManaged ? "Validate Serial" : "Validate Material"}
              </Button>
            </div>

            {/* AVAILABLE SERIALS IN BIN QUICK SCAN BADGES */}
            {isSerialManaged && isBinValidated ? (
              <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Available Serials in {validatedBinCode}:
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
                      return (
                        <button
                          key={snVal}
                          type="button"
                          disabled={isScanned}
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
                ) : !loadingBinSerials ? (
                  <p className="text-[11px] italic text-muted-foreground">
                    Tip: Enter or scan any serial QR number above (e.g. SN-000213).
                  </p>
                ) : null}
              </div>
            ) : !isSerialManaged && isBinValidated && !isMaterialValidated ? (
              <div className="mt-2 border-t border-border/40 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                  onClick={() => validateMaterialOrSerialScan(selectedLine?.material_code)}
                >
                  ⚡ Scan Material Code ({selectedLine?.material_code})
                </Button>
              </div>
            ) : null}

            {/* SCANNED SERIAL UNITS LIST */}
            {isSerialManaged && scannedSerials.length > 0 ? (
              <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Scanned Serial Units ({scannedSerials.length}):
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

        {/* QUANTITY TO ISSUE */}
        {!binAllocations.length ? (
          <label className="block space-y-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">
              Quantity
            </span>
            <Input
              type="number"
              min={0}
              max={maxAllowedQty}
              value={confirmQty}
              onChange={(event) => {
                const val = event.target.value;
                if (val !== "" && Number(val) > maxAllowedQty) {
                  setConfirmQty(String(maxAllowedQty));
                  setFeedback({
                    type: "error",
                    text: `Quantity capped at maximum available unreserved quantity in bin (${maxAllowedQty} ${selectedLine?.uom ?? ""}).`,
                  });
                } else {
                  setConfirmQty(val);
                }
              }}
              placeholder="Enter quantity for this bin"
            />
          </label>
        ) : (
          <p className="text-xs text-muted-foreground">
            Quantities are set per bin above. Click another suggested bin to add more stock to this issue.
          </p>
        )}

        {/* CONFIRM PICK BUTTON */}
        <div className="flex justify-end pt-1">
          <Button
            type="button"
            size="sm"
            className="w-auto bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-xs"
            disabled={
              working === "confirm-issue" ||
              working === "prepare-issue-execution" ||
              working === "close-remaining" ||
              !canExecute ||
              (!hasNoStockOpen &&
                (!selectedTask ||
                  !isMaterialValidated ||
                  (binAllocations.length
                    ? allocationTotal <= 0
                    : !isBinValidated || !confirmQty || Number(confirmQty) <= 0)))
            }
            onClick={() => handleConfirm()}
          >
            <PackageMinus className="mr-1.5 size-4" aria-hidden />
            {working === "confirm-issue"
              ? "Confirming..."
              : binAllocations.length > 1
                ? `Confirm Issue from ${binAllocations.length} Bins`
                : "Confirm Pick from Bin"}
          </Button>
        </div>

        {/* FEEDBACK ALERT */}
        {feedback ? (
          <div
            className={cn(
              "flex items-center gap-2 rounded-lg border p-3 text-sm font-medium",
              feedback.type === "error"
                ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
            )}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            ) : null}
            <span>{feedback.text}</span>
          </div>
        ) : null}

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
                  The required quantity is{" "}
                  {formatQuantityWithUom(
                    String(pendingIssue?.requiredQty ?? lineRemainingQty),
                    selectedLine?.uom,
                  )}
                  , and the issued quantity is{" "}
                  {formatQuantityWithUom(
                    String(pendingIssue?.totalQty ?? 0),
                    selectedLine?.uom,
                  )}
                  .
                  {pendingIssue?.closeRemaining ? (
                    <>
                      {" "}
                      Remaining{" "}
                      {formatQuantityWithUom(
                        String(pendingIssue.remainingAfter),
                        selectedLine?.uom,
                      )}{" "}
                      will be closed.
                    </>
                  ) : null}
                  <br />
                  <span className="mt-2 inline-block font-medium text-foreground">
                    Do you want to confirm this issue?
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
