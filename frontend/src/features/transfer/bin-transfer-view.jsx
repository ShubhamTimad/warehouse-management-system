import { useMemo, useState, useRef, useEffect } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Check,
  Lock,
  RefreshCw,
  Scan,
  ShieldCheck,
  Trash2,
  XCircle,
  QrCode,
  Tag,
  Plus,
  Search,
  MapPin,
} from "lucide-react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScanPillButton } from "@/components/ui/scan-button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { matchesTransferBinSearch } from "@/features/transfer/transfer-shared";
import {
  buildAutoPickPlan,
  lookupMaterialFirstCandidates,
  TransferMaterialFirstLookupBox,
  TransferScanMaterialSection,
} from "@/features/transfer/transfer-scan-section";
import { TransferDocumentListPanel } from "@/features/transfer/transfer-document-list";
import { TransferDocumentDetailPanel } from "@/features/transfer/transfer-document-detail";
import { parseScannedQrText } from "@/utils/qr-scan-parser";
import { scannerAudio } from "@/utils/audio-feedback";
import { getRackCodeFromBin } from "@/features/inventory/stock-utils";
import { transferService } from "@/services";

export function BinTransferInboundView({
  activeWarehouseCode = "",
  sourceStorageLocationCode = "",
  sourceBinCode = "",
  sourceBinOptions = [],
  sourceQuants = [],
  sourceQuantsLoading = false,
  availableSerials = [],

  destinationStorageLocationCode = "",
  destinationBinCode = "",
  destinationBinOptions = [],
  suggestedDestinationBins = [],

  selectedSourceBin = null,
  selectedDestinationBin = null,

  feedback = null,
  lastTransferResult = null,
  canViewInventory = true,
  canConfirmTasks = true,
  working = null,

  latestCameraScan = null,
  onOpenSerialScanner,
  onOpenMaterialLookupScanner,
  onOpenDestinationRescanScanner,

  onSourceBinCodeChange,
  onSelectSourceBin,
  onCommitSourceBin,
  onOpenSourceBinScanner,

  onDestinationBinCodeChange,
  onSelectDestinationBin,
  onCommitDestinationBin,
  onOpenDestinationBinScanner,

  onExecuteBatchTransfer,
  onSaveDraft,
  onReset,
  onViewChange,

  documents = [],
  documentsLoading = false,
  onRefreshDocuments,
  resetKey = 0,
  initialFromDate = "",
  initialToDate = "",
}) {
  const [stage, setStage] = useState("list");
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [selectedItems, setSelectedItems] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  useEffect(() => {
    setStage("list");
    setSelectedDocument(null);
    setSelectedItems([]);
    onViewChange?.("list", null);
  }, [resetKey]);

  useEffect(() => {
    if (!lastTransferResult) return;
    void onRefreshDocuments?.();
    setStage("list");
    onViewChange?.("list", null);
  }, [lastTransferResult]);

  async function openDocument(document) {
    setSelectedDocument(document);
    setSelectedItems([]);
    setItemsLoading(true);
    setStage("detail");
    onViewChange?.("detail", document.document_no);
    try {
      const items = await transferService.getBinTransferItems(document.id);
      setSelectedItems(Array.isArray(items) ? items : []);
    } catch {
      setSelectedItems([]);
    } finally {
      setItemsLoading(false);
    }
  }

  function startCreate() {
    onReset?.();
    setStage("create");
    onViewChange?.("create", " Bin to Bin Transfer");
  }

  function backToList() {
    setSelectedDocument(null);
    setSelectedItems([]);
    setStage("list");
    onViewChange?.("list", null);
  }

  if (stage === "list") {
    return (
      <TransferDocumentListPanel
        documents={documents}
        loading={documentsLoading}
        columns="bin"
        searchPlaceholder="Search by Transfer No., Origin Bin, Destination Bin ..."
        emptyMessage="No bin-to-bin transfer documents yet. Create a new transfer to get started."
        exportFileName="bin-to-bin-transfers.xlsx"
        canCreate={canConfirmTasks}
        createLabel="Bin to Bin Transfer"
        initialFromDate={initialFromDate}
        initialToDate={initialToDate}
        onCreate={startCreate}
        onOpenDocument={(document) => void openDocument(document)}
      />
    );
  }

  if (stage === "detail") {
    return (
      <TransferDocumentDetailPanel
        title="Bin-to-bin transfer"
        document={selectedDocument}
        items={selectedItems}
        itemsLoading={itemsLoading}
        columns="bin"
        onBack={backToList}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <BinTransferCreateForm
        onBack={backToList}
        activeWarehouseCode={activeWarehouseCode}
        sourceStorageLocationCode={sourceStorageLocationCode}
        sourceBinCode={sourceBinCode}
        sourceBinOptions={sourceBinOptions}
        sourceQuants={sourceQuants}
        sourceQuantsLoading={sourceQuantsLoading}
        availableSerials={availableSerials}
        destinationStorageLocationCode={destinationStorageLocationCode}
        destinationBinCode={destinationBinCode}
        destinationBinOptions={destinationBinOptions}
        suggestedDestinationBins={suggestedDestinationBins}
        selectedSourceBin={selectedSourceBin}
        selectedDestinationBin={selectedDestinationBin}
        feedback={feedback}
        lastTransferResult={lastTransferResult}
        canViewInventory={canViewInventory}
        canConfirmTasks={canConfirmTasks}
        working={working}
        latestCameraScan={latestCameraScan}
        onOpenSerialScanner={onOpenSerialScanner}
        onOpenMaterialLookupScanner={onOpenMaterialLookupScanner}
        onOpenDestinationRescanScanner={onOpenDestinationRescanScanner}
        onSourceBinCodeChange={onSourceBinCodeChange}
        onSelectSourceBin={onSelectSourceBin}
        onCommitSourceBin={onCommitSourceBin}
        onOpenSourceBinScanner={onOpenSourceBinScanner}
        onDestinationBinCodeChange={onDestinationBinCodeChange}
        onSelectDestinationBin={onSelectDestinationBin}
        onCommitDestinationBin={onCommitDestinationBin}
        onOpenDestinationBinScanner={onOpenDestinationBinScanner}
        onExecuteBatchTransfer={onExecuteBatchTransfer}
        onSaveDraft={onSaveDraft}
        onReset={onReset}
      />
    </div>
  );
}

function BinTransferCreateForm({
  onBack,
  activeWarehouseCode = "",
  sourceStorageLocationCode = "",
  sourceBinCode = "",
  sourceBinOptions = [],
  sourceQuants = [],
  sourceQuantsLoading = false,
  availableSerials = [],

  destinationStorageLocationCode = "",
  destinationBinCode = "",
  destinationBinOptions = [],
  suggestedDestinationBins = [],

  selectedSourceBin = null,
  selectedDestinationBin = null,

  feedback = null,
  lastTransferResult = null,
  canViewInventory = true,
  canConfirmTasks = true,
  working = null,

  latestCameraScan = null,
  onOpenSerialScanner,
  onOpenMaterialLookupScanner,
  onOpenDestinationRescanScanner,

  onSourceBinCodeChange,
  onSelectSourceBin,
  onCommitSourceBin,
  onOpenSourceBinScanner,

  onDestinationBinCodeChange,
  onSelectDestinationBin,
  onCommitDestinationBin,
  onOpenDestinationBinScanner,

  onExecuteBatchTransfer,
  onSaveDraft,
  onReset,
}) {
  // ----------------------------------------------------
  // Workflow States:
  // Step 1: Scan Source Bin
  // Step 2: Strict One-by-One Serial (SR No) Scanning & Quantity Transfer
  // Step 3: Lock Transfer List
  // Step 4: Scan Destination Bin
  // Step 5 & 6: Re-scan Material/SR at Destination & Verify
  // Step 7: Confirm Transfer
  // ----------------------------------------------------

  const [sourceBinFilter, setSourceBinFilter] = useState("");
  const [destinationBinFilter, setDestinationBinFilter] = useState("");

  // One-by-one Serial & Material Scan Inputs
  const [serialScanInput, setSerialScanInput] = useState("");
  const [quantDraftQtyMap, setQuantDraftQtyMap] = useState({}); // { [quantId]: string }
  const [lockedTransferItems, setLockedTransferItems] = useState([]);
  const [isListLocked, setIsListLocked] = useState(false);

  // Material / SR First Scan & Origin Bin Auto-Finder State
  const [materialLookupQuery, setMaterialLookupQuery] = useState("");
  const [materialLookupResult, setMaterialLookupResult] = useState(null);
  const [materialLookupLoading, setMaterialLookupLoading] = useState(false);
  const [highlightMaterialCode, setHighlightMaterialCode] = useState("");
  const pendingAutoAddSerialRef = useRef(null);

  // Re-scan & Verification States
  const [destinationRescanInput, setDestinationRescanInput] = useState("");
  const [verificationStatus, setVerificationStatus] = useState({}); // { itemId: true }
  const [lastVerificationAlert, setLastVerificationAlert] = useState(null); // { type: 'success'|'error', text: string }

  // Refs for scanner auto-focus
  const materialScanInputRef = useRef(null);
  const sourceBinInputRef = useRef(null);

  const serialScanInputRef = useRef(null);
  const destinationBinInputRef = useRef(null);
  const destinationRescanInputRef = useRef(null);

  // Auto-focus logic for handheld barcode scanners
  const currentStep = useMemo(() => {
    if (!sourceBinCode.trim()) return 1;
    if (!isListLocked) return 2;
    if (!destinationBinCode.trim()) return 4;
    return 5;
  }, [sourceBinCode, isListLocked, destinationBinCode]);

  useEffect(() => {
    if (currentStep === 1) {
      materialScanInputRef.current?.focus();
    } else if (currentStep === 2 && !isListLocked) {
      serialScanInputRef.current?.focus();
    } else if (currentStep === 4) {
      destinationBinInputRef.current?.focus();
    } else if (currentStep === 5) {
      destinationRescanInputRef.current?.focus();
    }
  }, [currentStep, isListLocked]);

  const binsByCode = useMemo(() => {
    const map = new Map();
    [...(sourceBinOptions || []), ...(destinationBinOptions || []), ...(suggestedDestinationBins || [])].forEach((b) => {
      if (b?.bin_code) map.set(String(b.bin_code).trim().toUpperCase(), b);
    });
    if (selectedSourceBin?.bin_code) {
      map.set(String(selectedSourceBin.bin_code).trim().toUpperCase(), selectedSourceBin);
    }
    return map;
  }, [sourceBinOptions, destinationBinOptions, suggestedDestinationBins, selectedSourceBin]);

  function applyMatchedOriginBin(match) {
    if (!match?.bin_code) return;
    setHighlightMaterialCode(match.material_code || "");
    if (match.matched_serial) {
      pendingAutoAddSerialRef.current = {
        bin: match.bin_code.trim().toUpperCase(),
        serial: match.matched_serial,
      };
    } else {
      pendingAutoAddSerialRef.current = null;
    }
    onSelectSourceBin(match.bin_code);
    scannerAudio.playSuccess();
    setLastVerificationAlert({
      type: "success",
      text: match.matched_serial
        ? `Located SR ${match.matched_serial} in Origin Bin ${match.bin_code}.`
        : `Selected Origin Bin ${match.bin_code} for ${match.material_code}.`,
    });
  }

  function handleDeselectOriginBin() {
    pendingAutoAddSerialRef.current = null;
    onSelectSourceBin("");
  }

  async function handleMaterialFirstLookup(rawQuery) {
    const clean = parseScannedQrText(rawQuery || "", "SERIAL").trim().toUpperCase();
    if (!clean) return;
    setMaterialLookupQuery(clean);
    setMaterialLookupLoading(true);
    setMaterialLookupResult(null);

    try {
      const effectiveWarehouse =
        activeWarehouseCode ||
        selectedSourceBin?.warehouse_code ||
        sourceBinOptions[0]?.warehouse_code ||
        "";
      const result = await lookupMaterialFirstCandidates(clean, {
        activeWarehouseCode: effectiveWarehouse,
        binsByCode,
      });
      setMaterialLookupResult(result);

      if (result.found && result.matchedBins.length === 1) {
        applyMatchedOriginBin(result.matchedBins[0]);
      } else if (result.found) {
        setHighlightMaterialCode(result.query);
        scannerAudio.playSuccess();
      } else {
        setHighlightMaterialCode("");
        scannerAudio.playError();
      }
    } catch {
      setMaterialLookupResult({ found: false, query: clean, mode: "material", matchedBins: [] });
      scannerAudio.playError();
    } finally {
      setMaterialLookupLoading(false);
    }
  }

  function handleQuickAddMatchedBin(match, qtyStr) {
    if (!match?.quant || isListLocked) return;
    if (!sourceBinCode.trim()) {
      applyMatchedOriginBin(match);
    }
    addQuantToTransferList(match.quant, qtyStr);
  }

  function handleAutoPickMatchedBins(bins, neededQty) {
    if (isListLocked) return;
    const { picks, allocatedTotal } = buildAutoPickPlan(bins, neededQty, lockedTransferItems);
    if (picks.length === 0) {
      scannerAudio.playError();
      setLastVerificationAlert({
        type: "error",
        text: "No remaining stock available to auto-pick from those bins.",
      });
      return;
    }
    if (!sourceBinCode.trim()) {
      applyMatchedOriginBin(picks[0].match);
    }
    const now = Date.now();
    const newItems = picks.map((p, idx) => ({
      id: `${p.quant.id}_nosn_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      quant_id: p.quant.id,
      material_code: p.quant.material_code,
      material_name: p.quant.material_name,
      batch_code: p.quant.batch_code || null,
      su_no: p.quant.su_no || null,
      serial_number: null,
      from_bin_code: p.match.bin_code,
      available_qty: Number.parseFloat(p.quant.available_qty || 0),
      transfer_qty: p.qty,
      uom: p.quant.uom || "EA",
      is_serial_managed: false,
      is_batch_managed: Boolean(p.quant.batch_code),
    }));
    setLockedTransferItems((prev) => [...prev, ...newItems]);
    scannerAudio.playSuccess();
    setLastVerificationAlert({
      type: "success",
      text: `AUTO-PICKED: ${allocatedTotal} ${picks[0].quant.uom || "EA"} across ${picks.length} bin(s) (${picks.map((p) => `${p.match.bin_code}: ${p.qty}`).join(", ")}).`,
    });
  }

  // Auto-dismiss verification alert message after 3 seconds
  useEffect(() => {
    if (!lastVerificationAlert) return;
    const timer = setTimeout(() => {
      setLastVerificationAlert(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [lastVerificationAlert]);

  // Listen to camera scan events
  const lastProcessedCameraScanRef = useRef(null);
  useEffect(() => {
    if (!latestCameraScan || !latestCameraScan.code) return;
    if (lastProcessedCameraScanRef.current === latestCameraScan.timestamp) return;
    lastProcessedCameraScanRef.current = latestCameraScan.timestamp;

    if (latestCameraScan.type === "material-lookup") {
      void handleMaterialFirstLookup(latestCameraScan.code);
    } else if (latestCameraScan.type === "source-serial") {
      handleOneByOneSerialScan(latestCameraScan.code);
    } else if (latestCameraScan.type === "dest-serial") {
      handleDestinationRescan(latestCameraScan.code);
    }
  }, [latestCameraScan]);

  useEffect(() => {
    const pending = pendingAutoAddSerialRef.current;
    if (!pending || sourceQuantsLoading || !sourceBinCode.trim()) return;
    if (sourceBinCode.trim().toUpperCase() !== pending.bin || sourceQuants.length === 0) return;
    pendingAutoAddSerialRef.current = null;
    handleOneByOneSerialScan(pending.serial);
  }, [sourceBinCode, sourceQuants, availableSerials, sourceQuantsLoading]);

  const filteredSourceBinOptions = useMemo(
    () => sourceBinOptions.filter((bin) => matchesTransferBinSearch(bin, sourceBinFilter)),
    [sourceBinFilter, sourceBinOptions]
  );

  const filteredDestinationBinOptions = useMemo(
    () => destinationBinOptions.filter((bin) => matchesTransferBinSearch(bin, destinationBinFilter)),
    [destinationBinFilter, destinationBinOptions]
  );

  // Map of registered serial numbers in source bin supporting serial_no / serial_number / label_no
  const sourceBinSerialMap = useMemo(() => {
    const map = new Map();
    (availableSerials || []).forEach((item) => {
      if (typeof item === "string" && item.trim()) {
        const sn = item.trim().toUpperCase();
        map.set(sn, { serial_number: sn, material_code: "" });
      } else if (item && (item.serial_no || item.serial_number || item.label_no)) {
        const rawSn = item.serial_no || item.serial_number || item.label_no;
        const sn = String(rawSn).trim().toUpperCase();
        map.set(sn, {
          serial_number: sn,
          material_code: item.material_code || "",
          batch_code: item.batch_code || null,
        });
      }
    });
    return map;
  }, [availableSerials]);

  // ----------------------------------------------------
  // Helper: Search SR No location across warehouse
  // ----------------------------------------------------
  async function handleLookupSrLocation(query) {
    const clean = parseScannedQrText(query, "SERIAL").trim().toUpperCase();
    if (!clean) {
      setSrLookupResult(null);
      return;
    }

    setSrLookupLoading(true);
    try {
      const res = await api.get(`/warehouse/serials?search=${encodeURIComponent(clean)}&limit=5`, { auth: true });
      if (Array.isArray(res) && res.length > 0) {
        const match =
          res.find((s) => (s.serial_no || s.serial_number) && (s.serial_no || s.serial_number).toUpperCase() === clean) ||
          res[0];
        setSrLookupResult({
          found: true,
          serial_number: match.serial_no || match.serial_number,
          material_code: match.material_code || "—",
          bin_code: match.current_bin_code || match.bin_code || "Unassigned / In-Transit",
          batch_code: match.batch_code || "—",
          status: match.status || "STORED",
        });
      } else {
        setSrLookupResult({
          found: false,
          serial_number: clean,
          message: `SR No. "${clean}" not found in warehouse inventory records.`,
        });
      }
    } catch {
      setSrLookupResult({
        found: false,
        serial_number: clean,
        message: `SR No. "${clean}" not found.`,
      });
    } finally {
      setSrLookupLoading(false);
    }
  }

  // ----------------------------------------------------
  // Helper: Add Quant / Serial to Transfer List (No Duplicates)
  // ----------------------------------------------------
  function addQuantToTransferList(quant, requestedQty = null, serialNo = null) {
    if (!quant) return false;

    const available = parseFloat(quant.available_qty || 0);
    const sn = serialNo ? serialNo.trim().toUpperCase() : null;

    let targetQty = 1;
    if (!sn && !quant.is_serial_managed) {
      const draftVal = quantDraftQtyMap[quant.id];
      const parsed = requestedQty !== null ? Number(requestedQty) : draftVal ? Number(draftVal) : available;
      const whole = Math.floor(Number.isFinite(parsed) ? parsed : available);
      targetQty = whole < 1 ? Math.floor(available) || 1 : Math.min(whole, Math.floor(available) || whole);
    }

    // Duplicate check
    const isDuplicate = lockedTransferItems.some(
      (item) => item.quant_id === quant.id && (sn ? item.serial_number === sn : !item.serial_number)
    );

    if (isDuplicate) {
      scannerAudio.playError();
      setLastVerificationAlert({
        type: "error",
        text: `DUPLICATE REJECTED: Serial / Material ${sn || quant.material_code} is already added to transfer list.`,
      });
      return false;
    }

    const itemBinCode = (quant.bin_code || sourceBinCode || "").trim().toUpperCase();
    const newItem = {
      id: `${quant.id}_${sn || "nosn"}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      quant_id: quant.id,
      material_code: quant.material_code,
      material_name: quant.material_name,
      batch_code: quant.batch_code || null,
      su_no: quant.su_no || null,
      serial_number: sn,
      from_bin_code: itemBinCode,
      available_qty: available,
      transfer_qty: sn ? 1 : targetQty,
      uom: quant.uom || "EA",
      is_serial_managed: Boolean(quant.is_serial_managed || sn),
      is_batch_managed: Boolean(quant.batch_code),
    };

    setLockedTransferItems((prev) => [...prev, newItem]);
    scannerAudio.playSuccess();
    setLastVerificationAlert({
      type: "success",
      text: `ADDED: ${newItem.material_code} ${sn ? `(SR No: ${sn})` : `(Qty: ${targetQty} ${newItem.uom})`} from bin ${itemBinCode} to transfer list.`,
    });
    return true;
  }

  function updateManifestItemQty(itemId, newQtyStr) {
    const cleaned = String(newQtyStr ?? "").replace(/[^\d]/g, "");
    if (!cleaned) return;
    const parsed = Number.parseInt(cleaned, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;

    setLockedTransferItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const maxQty = Math.max(1, Math.floor(Number(item.available_qty) || parsed));
        return { ...item, transfer_qty: Math.min(parsed, maxQty) };
      })
    );
  }

  // ----------------------------------------------------
  // Strict One-by-One Serial (SR No) Barcode Scan Handler
  // ----------------------------------------------------
  function handleOneByOneSerialScan(rawInput) {
    if (!rawInput.trim()) return;
    const clean = parseScannedQrText(rawInput, "SERIAL");

    // 1. Check if clean code exists in registered source bin serial map
    const registeredSerial = sourceBinSerialMap.get(clean);

    // 2. Check if clean code matches material code, batch code, or SU in source bin quants
    const matchingQuant = sourceQuants.find(
      (q) =>
        q.material_code.toUpperCase() === clean ||
        (q.batch_code && q.batch_code.toUpperCase() === clean) ||
        (q.su_no && q.su_no.toUpperCase() === clean)
    );

    // 3. Find serial-managed quant in source bin
    const serialQuant = sourceQuants.find((q) => q.is_serial_managed) || sourceQuants[0];

    if (registeredSerial) {
      // Valid registered serial belonging to source bin
      const targetQuant =
        (registeredSerial.material_code &&
          sourceQuants.find((q) => q.material_code === registeredSerial.material_code)) ||
        serialQuant ||
        sourceQuants[0];

      addQuantToTransferList(targetQuant, 1, clean);
      setSerialScanInput("");
      setTimeout(() => serialScanInputRef.current?.focus(), 50);
      return;
    }

    if (matchingQuant && !matchingQuant.is_serial_managed) {
      // Non-serial batch/standard material code scan
      addQuantToTransferList(matchingQuant);
      setSerialScanInput("");
      setTimeout(() => serialScanInputRef.current?.focus(), 50);
      return;
    }

    // STRICT REJECTION: Scanned code is NOT stored in source bin
    scannerAudio.playError();
    setLastVerificationAlert({
      type: "error",
      text: `REJECTED: Code / SR No. "${clean}" does NOT belong to source bin ${sourceBinCode}.`,
    });
    setSerialScanInput("");
    setTimeout(() => serialScanInputRef.current?.focus(), 50);
  }

  // ----------------------------------------------------
  // Re-scan Material / SR at Destination Step & Verify
  // ----------------------------------------------------
  function handleDestinationRescan(rawInput) {
    if (!rawInput.trim()) return;
    const scannedCode = parseScannedQrText(rawInput, "SERIAL");

    // Find unverified item matching scanned code
    const matchingItem = lockedTransferItems.find((item) => {
      if (verificationStatus[item.id]) return false; // Already verified

      const matMatch = item.material_code.toUpperCase() === scannedCode;
      const batchMatch = item.batch_code && item.batch_code.toUpperCase() === scannedCode;
      const serialMatch = item.serial_number && item.serial_number.toUpperCase() === scannedCode;
      const suMatch = item.su_no && item.su_no.toUpperCase() === scannedCode;

      return matMatch || batchMatch || serialMatch || suMatch;
    });

    if (matchingItem) {
      setVerificationStatus((prev) => ({ ...prev, [matchingItem.id]: true }));
      scannerAudio.playSuccess();
      setLastVerificationAlert({
        type: "success",
        text: `VERIFIED: ${matchingItem.material_code} ${matchingItem.serial_number ? `(SR No: ${matchingItem.serial_number})` : ""} at destination bin ${destinationBinCode}.`,
      });
    } else {
      scannerAudio.playError();
      setLastVerificationAlert({
        type: "error",
        text: `REJECTED! "${scannedCode}" does not match any unverified item in the locked transfer list.`,
      });
    }

    setDestinationRescanInput("");
    setTimeout(() => destinationRescanInputRef.current?.focus(), 50);
  }

  // ----------------------------------------------------
  // Computed verification metrics
  // ----------------------------------------------------
  const totalLockedCount = lockedTransferItems.length;
  const verifiedCount = Object.keys(verificationStatus).filter((id) => verificationStatus[id]).length;
  const isAllVerified = totalLockedCount > 0 && verifiedCount === totalLockedCount;

  const canConfirmTransfer =
    Boolean(sourceBinCode.trim()) &&
    Boolean(destinationBinCode.trim()) &&
    isListLocked &&
    isAllVerified &&
    canConfirmTasks;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <AdminPanel
        title="Bin-to-Bin Transfer"
        description=""
        onBack={onBack}
      >
        <div className="space-y-4 p-4">
          {!canViewInventory ? (
            <p className="text-sm text-muted-foreground">Inventory view permission is required.</p>
          ) : null}

          {/* Feedback & Rejection Banners */}
          {feedback ? (
            <p
              className={cn(
                "text-sm font-medium p-2.5 rounded-md border",
                feedback.type === "error"
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300"
              )}
            >
              {feedback.text}
            </p>
          ) : null}

          {lastVerificationAlert ? (
            <div
              className={cn(
                "flex items-center justify-between gap-2 text-sm font-semibold p-3 rounded-lg border shadow-xs transition-all",
                lastVerificationAlert.type === "error"
                  ? "border-destructive/40 bg-destructive/15 text-destructive animate-pulse"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300"
              )}
            >
              <div className="flex items-center gap-2">
                {lastVerificationAlert.type === "error" ? (
                  <XCircle className="h-5 w-5 shrink-0 text-destructive" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                <span>{lastVerificationAlert.text}</span>
              </div>
              <button
                type="button"
                className="text-xs opacity-70 hover:opacity-100 font-normal"
                onClick={() => setLastVerificationAlert(null)}
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {/* Success Banner after Execution */}
          {lastTransferResult ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/90 p-4 text-sm dark:border-emerald-800 dark:bg-emerald-950/50">
              <p className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2 text-base">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Bin Transfer Confirmed & Executed Successfully!
              </p>
              <p className="mt-1 text-emerald-800 dark:text-emerald-300">
                Transferred {lastTransferResult.total_transferred_items || 1} item(s) / serials from{" "}
                <span className="font-mono font-bold">{lastTransferResult.from_bin_code}</span> to{" "}
                <span className="font-mono font-bold">{lastTransferResult.to_bin_code}</span>.
              </p>
              <Button type="button" variant="outline" size="sm" className="mt-3 gap-1 font-semibold" onClick={onReset}>
                <RefreshCw className="h-3.5 w-3.5" />
                Start Another Bin Transfer
              </Button>
            </div>
          ) : null}

          {/* Workflow Stepper Header */}
          <div className="grid grid-cols-5 gap-2 text-center text-xs font-semibold">
            <div
              className={cn(
                "rounded-md border py-2 px-1 transition-all",
                currentStep === 1
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border/60 bg-muted/40 text-muted-foreground"
              )}
            >
              1. Scan Material
            </div>
            <div
              className={cn(
                "rounded-md border py-2 px-1 transition-all",
                currentStep === 2
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border/60 bg-muted/40 text-muted-foreground"
              )}
            >
              2. Origin Bin &amp; Items
            </div>
            <div
              className={cn(
                "rounded-md border py-2 px-1 transition-all",
                isListLocked
                  ? "border-amber-500 bg-amber-500 text-white shadow-xs"
                  : "border-border/60 bg-muted/40 text-muted-foreground"
              )}
            >
              3. Locked List ({lockedTransferItems.length})
            </div>
            <div
              className={cn(
                "rounded-md border py-2 px-1 transition-all",
                currentStep === 4
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border/60 bg-muted/40 text-muted-foreground"
              )}
            >
              4. Destination Bin
            </div>
            <div
              className={cn(
                "rounded-md border py-2 px-1 transition-all",
                currentStep === 5
                  ? isAllVerified
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                    : "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border/60 bg-muted/40 text-muted-foreground"
              )}
            >
              5. Re-Scan Material ({verifiedCount}/{totalLockedCount})
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* STEP 1: MATERIAL SCAN FIRST -> AUTO-FIND & SELECT ORIGIN BIN */}
            <section className="space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                    1
                  </span>
                  Scan Material
                </p>
                {sourceBinCode ? <span className="text-xs font-mono font-bold text-primary">{sourceBinCode}</span> : null}
              </div>

              <TransferMaterialFirstLookupBox
                inputRef={materialScanInputRef}
                query={materialLookupQuery}
                onQueryChange={(val) => {
                  setMaterialLookupQuery(val);
                  if (!val.trim()) {
                    setMaterialLookupResult(null);
                    setHighlightMaterialCode("");
                  }
                }}
                onLookup={handleMaterialFirstLookup}
                loading={materialLookupLoading}
                lookupResult={materialLookupResult}
                selectedSourceBin={sourceBinCode}
                onSelectMatchedBin={applyMatchedOriginBin}
                onDeselectBin={handleDeselectOriginBin}
                onQuickAddQuant={handleQuickAddMatchedBin}
                onAutoPickQty={handleAutoPickMatchedBins}
                onOpenScanner={onOpenMaterialLookupScanner}
                disabled={!canViewInventory || isListLocked}
              />

              <div className="space-y-2 pt-2 border-t border-border/40">
                <label className="text-[11px] font-bold uppercase text-muted-foreground">
                  Or Select Origin Bin Manually
                </label>
                <div className="flex gap-2">
                  <Input
                    ref={sourceBinInputRef}
                    value={sourceBinCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val.trim()) {
                        handleDeselectOriginBin();
                      } else {
                        onSourceBinCodeChange(val);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && sourceBinCode.trim()) {
                        e.preventDefault();
                        onCommitSourceBin();
                      }
                    }}
                    placeholder="Scan or type origin bin code..."
                    disabled={!canViewInventory || isListLocked}
                    className="font-mono text-sm uppercase"
                  />
                  <ScanPillButton
                    onClick={onOpenSourceBinScanner}
                    disabled={!canViewInventory || isListLocked}
                  />
                </div>

                <SearchableSelect
                  value={sourceBinCode}
                  disabled={!canViewInventory || sourceQuantsLoading || isListLocked}
                  placeholder="Select origin bin from list…"
                  searchPlaceholder="Search bin code…"
                  mono
                  onChange={(next) => {
                    if (next) {
                      onSelectSourceBin(next);
                    } else {
                      handleDeselectOriginBin();
                    }
                  }}
                  options={filteredSourceBinOptions.map((bin) => ({
                    value: bin.bin_code,
                    label: `${bin.bin_code}${bin.stock_positions ? ` (${bin.stock_positions} items)` : ""}`,
                    searchText: `${bin.bin_code} ${bin.storage_location_code || ""}`,
                  }))}
                />
              </div>

              {/* Source Context */}
              {selectedSourceBin || sourceStorageLocationCode ? (
                <div className="grid gap-1.5 rounded-lg bg-muted/40 p-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Storage Location</span>
                    <span className="font-mono font-semibold">{sourceStorageLocationCode || selectedSourceBin?.storage_location_code || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Warehouse / Plant</span>
                    <span className="font-medium">{selectedSourceBin?.warehouse_code ?? "—"} / {selectedSourceBin?.plant_code ?? "—"}</span>
                  </div>
                </div>
              ) : null}
            </section>

            {/* STEP 2 & 3: ORIGIN BIN ITEMS & LOCK LIST */}
            <TransferScanMaterialSection
              sourceBinCode={sourceBinCode}
              highlightMaterialCode={highlightMaterialCode}
              isListLocked={isListLocked}
              serialScanInput={serialScanInput}
              onSerialScanInputChange={setSerialScanInput}
              onSerialScanSubmit={handleOneByOneSerialScan}
              serialScanInputRef={serialScanInputRef}
              onOpenSerialScanner={onOpenSerialScanner}
              sourceQuants={sourceQuants}
              quantDraftQtyMap={quantDraftQtyMap}
              onQuantDraftQtyChange={(quantId, val) =>
                setQuantDraftQtyMap((prev) => ({ ...prev, [quantId]: val }))
              }
              onAddQuant={addQuantToTransferList}
              lockedTransferItems={lockedTransferItems}
              verificationStatus={verificationStatus}
              onLockList={() => {
                setIsListLocked(true);
                scannerAudio.playSuccess();
                setLastVerificationAlert({
                  type: "success",
                  text: `Transfer list locked with ${lockedTransferItems.length} item(s). Now scan destination bin.`,
                });
              }}
              onUpdateManifestItemQty={updateManifestItemQty}
              onRemoveManifestItem={(itemId) =>
                setLockedTransferItems((prev) => prev.filter((i) => i.id !== itemId))
              }
            />

            {/* STEP 4, 5, 6: DESTINATION BIN & RE-SCAN VERIFICATION */}
            <section
              className={cn(
                "space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs transition-all",
                !isListLocked && "opacity-50"
              )}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                    4
                  </span>
                  Destination Bin
                </p>
                {destinationBinCode ? <span className="text-xs font-mono font-bold text-primary">{destinationBinCode}</span> : null}
              </div>

              <div className="flex gap-2">
                <Input
                  ref={destinationBinInputRef}
                  value={destinationBinCode}
                  onChange={(e) => onDestinationBinCodeChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && destinationBinCode.trim()) {
                      e.preventDefault();
                      onCommitDestinationBin();
                    }
                  }}
                  placeholder="Scan destination bin code..."
                  disabled={!isListLocked}
                  className="font-mono text-sm uppercase"
                />
                <ScanPillButton
                  onClick={onOpenDestinationBinScanner}
                  disabled={!isListLocked}
                />
              </div>

              {filteredDestinationBinOptions.length > 0 ? (
                <SearchableSelect
                  value={destinationBinCode}
                  disabled={!isListLocked}
                  placeholder="Select destination bin from list…"
                  searchPlaceholder="Search destination bin…"
                  mono
                  onChange={(next) => {
                    if (next) onSelectDestinationBin(next);
                  }}
                  options={filteredDestinationBinOptions.map((bin) => ({
                    value: bin.bin_code,
                    label: `${bin.bin_code}${bin.storage_location_code ? ` [${bin.storage_location_code}]` : ""}${bin.stock_positions ? ` (${bin.stock_positions} items)` : " (Empty)"}`,
                    searchText: `${bin.bin_code} ${bin.storage_location_code || ""}`,
                  }))}
                />
              ) : null}

              {/* Quick Empty Bins */}
              {suggestedDestinationBins.length ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] text-muted-foreground font-semibold">Suggested Empty Bins:</p>
                    <span className="text-[10px] text-muted-foreground">
                      {suggestedDestinationBins.length} available
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {suggestedDestinationBins
                      .filter((b) => (b.bin_code || "").toUpperCase() !== (sourceBinCode || "").trim().toUpperCase())
                      .slice(0, 10)
                      .map((bin) => (
                        <Button
                          key={bin.bin_code}
                          type="button"
                          variant={destinationBinCode === bin.bin_code ? "default" : "outline"}
                          size="xs"
                          className="font-mono text-[11px] h-7 gap-1"
                          disabled={!isListLocked}
                          onClick={() => onSelectDestinationBin(bin.bin_code)}
                        >
                          <span>{bin.bin_code}</span>
                          {bin.storage_location_code ? (
                            <span className="opacity-60 text-[9px]">[{bin.storage_location_code}]</span>
                          ) : null}
                        </Button>
                      ))}
                  </div>
                </div>
              ) : null}

              {/* STEP 5 & 6: RE-SCAN SR NO AT DESTINATION & VERIFY */}
              <div className="space-y-2 pt-2 border-t">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[11px] text-white font-bold">
                    5
                  </span>
                  Re-Scan Material
                </p>

                <div className="flex gap-2">
                  <Input
                    ref={destinationRescanInputRef}
                    value={destinationRescanInput}
                    onChange={(e) => setDestinationRescanInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleDestinationRescan(destinationRescanInput);
                      }
                    }}
                    placeholder="Re-scan SR No. barcode at destination bin..."
                    disabled={!isListLocked || !destinationBinCode.trim()}
                    className="font-mono text-xs border-emerald-500/50 focus-visible:ring-emerald-500"
                  />
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1 font-bold"
                    onClick={() => handleDestinationRescan(destinationRescanInput)}
                    disabled={!isListLocked || !destinationBinCode.trim()}
                  >
                    <ShieldCheck className="h-4 w-4" /> Verify
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 w-9 p-0 border-emerald-500/50 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 shrink-0"
                    onClick={onOpenDestinationRescanScanner}
                    disabled={!isListLocked || !destinationBinCode.trim()}
                    title="Re-scan Destination Barcode with Device Camera"
                  >
                    <Scan className="h-4 w-4" />
                  </Button>
                </div>

                {/* Real-time Verification Checklist */}
                <div className="rounded-md border bg-muted/30 p-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>Verification Status:</span>
                    <span className={cn(isAllVerified ? "text-emerald-600 font-extrabold" : "text-amber-600")}>
                      {verifiedCount} / {totalLockedCount} Verified
                    </span>
                  </div>
                  {isAllVerified ? (
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      All locked items verified 100%! Ready to confirm transfer.
                    </p>
                  ) : (
                    <p className="text-[10px] text-muted-foreground">
                      Re-scan every material code or serial number barcode at destination bin to complete verification.
                    </p>
                  )}
                </div>
              </div>

              {/* STEP 7: CONFIRM TRANSFER ACTION BUTTONS */}
              <div className="flex justify-end pt-2">
                {/* Save Draft button commented out
                <Button
                  type="button"
                  variant="outline"
                  className="text-xs h-8"
                  disabled={!sourceBinCode.trim() || working === "submit-bin-transfer"}
                  onClick={onSaveDraft}
                >
                  Save Draft
                </Button>
                */}

                <Button
                  type="button"
                  size="sm"
                  className={cn(
                    "font-bold text-xs gap-1.5 transition-all px-4 h-9",
                    canConfirmTransfer ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md" : ""
                  )}
                  disabled={!canConfirmTransfer || working === "submit-bin-transfer"}
                  onClick={() => {
                    const primaryFromBin = (
                      lockedTransferItems[0]?.from_bin_code ||
                      sourceBinCode ||
                      ""
                    )
                      .trim()
                      .toUpperCase();
                    const batchPayload = {
                      from_bin_code: primaryFromBin,
                      to_bin_code: destinationBinCode.trim().toUpperCase(),
                      movement_code: "WMSD-311",
                      items: lockedTransferItems.map((item) => ({
                        material_code: item.material_code,
                        quantity: item.transfer_qty,
                        uom: item.uom,
                        from_bin_code: (item.from_bin_code || primaryFromBin).trim().toUpperCase(),
                        batch_code: item.batch_code,
                        su_no: item.su_no,
                        quant_id: item.quant_id,
                        serial_number: item.serial_number,
                        serial_numbers: item.serial_number ? [item.serial_number] : undefined,
                      })),
                    };
                    onExecuteBatchTransfer(batchPayload);
                  }}
                >
                  <Check className="h-4 w-4 stroke-[3]" />
                  {working === "submit-bin-transfer" ? "Posting Transfer..." : "Confirm Transfer"}
                </Button>
              </div>
            </section>
          </div>
        </div>
      </AdminPanel>
    </div>
  );
}
