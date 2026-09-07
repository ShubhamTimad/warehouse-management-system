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
import { TransferDocumentListPanel } from "@/features/transfer/transfer-document-list";
import { TransferDocumentDetailPanel } from "@/features/transfer/transfer-document-detail";
import { parseScannedQrText } from "@/utils/qr-scan-parser";
import { scannerAudio } from "@/utils/audio-feedback";
import { getRackCodeFromBin } from "@/features/inventory/stock-utils";
import { transferService } from "@/services";

export function BinTransferInboundView({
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
    onViewChange?.("create", "New bin transfer");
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
        searchPlaceholder="Search bin transfer by transfer no (BTR-...), warehouse, or material..."
        emptyMessage="No bin-to-bin transfer documents yet. Create a new transfer to get started."
        exportFileName="bin-to-bin-transfers.csv"
        canCreate={canConfirmTasks}
        createLabel="New bin transfer"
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

  // SR No Location Finder State
  const [srLookupQuery, setSrLookupQuery] = useState("");
  const [srLookupResult, setSrLookupResult] = useState(null);
  const [srLookupLoading, setSrLookupLoading] = useState(false);

  // Re-scan & Verification States
  const [destinationRescanInput, setDestinationRescanInput] = useState("");
  const [verificationStatus, setVerificationStatus] = useState({}); // { itemId: true }
  const [lastVerificationAlert, setLastVerificationAlert] = useState(null); // { type: 'success'|'error', text: string }

  // Refs for scanner auto-focus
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
      sourceBinInputRef.current?.focus();
    } else if (currentStep === 2 && !isListLocked) {
      serialScanInputRef.current?.focus();
    } else if (currentStep === 4) {
      destinationBinInputRef.current?.focus();
    } else if (currentStep === 5) {
      destinationRescanInputRef.current?.focus();
    }
  }, [currentStep, isListLocked]);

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

    if (latestCameraScan.type === "source-serial") {
      handleOneByOneSerialScan(latestCameraScan.code);
    } else if (latestCameraScan.type === "dest-serial") {
      handleDestinationRescan(latestCameraScan.code);
    }
  }, [latestCameraScan]);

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

    const newItem = {
      id: `${quant.id}_${sn || "nosn"}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      quant_id: quant.id,
      material_code: quant.material_code,
      material_name: quant.material_name,
      batch_code: quant.batch_code || null,
      su_no: quant.su_no || null,
      serial_number: sn,
      from_bin_code: sourceBinCode,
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
      text: `ADDED: ${newItem.material_code} ${sn ? `(SR No: ${sn})` : `(Qty: ${targetQty} ${newItem.uom})`} from bin ${sourceBinCode} to transfer list.`,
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
              1. Origin Bin
            </div>
            <div
              className={cn(
                "rounded-md border py-2 px-1 transition-all",
                currentStep === 2
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border/60 bg-muted/40 text-muted-foreground"
              )}
            >
              2. Scan Material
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
            {/* STEP 1: SCAN SOURCE BIN */}
            <section className="space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                    1
                  </span>
                  Origin Bin
                </p>
                {sourceBinCode ? <span className="text-xs font-mono font-bold text-primary">{sourceBinCode}</span> : null}
              </div>

              <div className="flex gap-2">
                <Input
                  ref={sourceBinInputRef}
                  value={sourceBinCode}
                  onChange={(e) => onSourceBinCodeChange(e.target.value)}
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
                  if (next) onSelectSourceBin(next);
                }}
                options={filteredSourceBinOptions.map((bin) => ({
                  value: bin.bin_code,
                  label: `${bin.bin_code}${bin.stock_positions ? ` (${bin.stock_positions} items)` : ""}`,
                  searchText: `${bin.bin_code} ${bin.storage_location_code || ""}`,
                }))}
              />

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

              {/* SR No Location Finder Helper */}
              <div className="space-y-2 pt-2 border-t border-border/40">
                <p className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  Search SR No.
                </p>
                <div className="flex gap-2">
                  <Input
                    value={srLookupQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSrLookupQuery(val);
                      if (!val.trim()) {
                        setSrLookupResult(null);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleLookupSrLocation(srLookupQuery);
                      }
                    }}
                    placeholder="Enter SR No. (e.g. SN-000213)..."
                    className="h-8 font-mono text-xs bg-background"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-8 px-2.5 text-xs font-bold"
                    onClick={() => handleLookupSrLocation(srLookupQuery)}
                    disabled={srLookupLoading || !srLookupQuery.trim()}
                  >
                    <Search className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {srLookupResult ? (
                  <div className="rounded-md border p-2 bg-background text-[11px] space-y-1">
                    {srLookupResult.found ? (
                      <div>
                        <p className="font-mono font-bold text-primary flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          {srLookupResult.serial_number}
                        </p>
                        <p className="text-muted-foreground flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span>Located in Bin:</span>
                          <span className="font-mono font-bold text-foreground bg-amber-100 px-1 rounded dark:bg-amber-950 dark:text-amber-300">
                            {srLookupResult.bin_code}
                          </span>
                          {getRackCodeFromBin(srLookupResult) ? (
                            <>
                              <span className="text-muted-foreground/60">•</span>
                              <span>Rack:</span>
                              <span className="font-mono font-bold text-blue-700 dark:text-blue-300 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                                {getRackCodeFromBin(srLookupResult)}
                              </span>
                            </>
                          ) : null}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Material: {srLookupResult.material_code} {srLookupResult.batch_code !== "—" ? `| Batch: ${srLookupResult.batch_code}` : ""}
                        </p>
                      </div>
                    ) : (
                      <p className="text-destructive font-medium flex items-center gap-1">
                        <XCircle className="h-3.5 w-3.5" />
                        {srLookupResult.message}
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            </section>

            {/* STEP 2 & 3: SCAN SR NO / BATCH QUANTITY & LOCK LIST */}
            <section
              className={cn(
                "rounded-lg border border-border/60 p-3 bg-card shadow-2xs transition-all",
                isListLocked
                  ? "flex h-full max-h-[min(36rem,calc(100vh-14rem))] min-h-0 flex-col gap-3"
                  : "space-y-3",
                (!sourceBinCode.trim() || isListLocked) && "opacity-75"
              )}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                    2
                  </span>
                  Scan Material
                </p>
                {isListLocked ? (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                    <Lock className="h-3 w-3" /> Locked
                  </span>
                ) : null}
              </div>

              {/* STRICT ONE-BY-ONE SERIAL SCANNER INPUT WITH CAMERA BUTTON */}
              {!isListLocked ? (
                <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3 dark:bg-primary/10">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                      <QrCode className="h-4 w-4" />
                      Scan Serial Barcode / QR (SR No.)
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <Input
                      ref={serialScanInputRef}
                      value={serialScanInput}
                      onChange={(e) => setSerialScanInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleOneByOneSerialScan(serialScanInput);
                        }
                      }}
                      placeholder="Scan SR No. belonging to source bin..."
                      disabled={!sourceBinCode.trim() || isListLocked}
                      className="font-mono text-xs bg-background h-9 border-primary/50 focus-visible:ring-primary"
                    />
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      className="h-9 text-xs font-bold gap-1"
                      onClick={() => handleOneByOneSerialScan(serialScanInput)}
                      disabled={!sourceBinCode.trim() || isListLocked}
                    >
                      <Tag className="h-3.5 w-3.5" />
                      Scan
                    </Button>
                    <ScanPillButton
                      onClick={onOpenSerialScanner}
                      disabled={!sourceBinCode.trim() || isListLocked}
                    />
                  </div>
                  {/* <p className="text-[10px] text-muted-foreground">
                    Scan each unit serial barcode. Only serial numbers stored in source bin <span className="font-mono font-bold text-foreground">{sourceBinCode || "—"}</span> are accepted. Unverified inputs are rejected.
                  </p> */}
                </div>
              ) : null}

              {/* Available Stock positions in bin */}
              {!isListLocked && sourceBinCode.trim() ? (
                <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                  <p className="text-[11px] font-semibold text-muted-foreground">Origin Bin Stock Items:</p>
                  {sourceQuants.map((quant) => {
                    const draftQty = quantDraftQtyMap[quant.id] ?? String(quant.available_qty || 1);
                    return (
                      <div
                        key={quant.id}
                        className="flex flex-col gap-2 rounded-md border border-border/60 p-2.5 bg-background text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-mono font-bold text-sm text-foreground">{quant.material_code}</p>
                            <p className="text-[11px] text-muted-foreground truncate max-w-[180px]">{quant.material_name}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                              {quant.batch_code ? (
                                <span className="font-mono font-bold text-[10px] text-amber-700 bg-amber-50 dark:bg-amber-950 dark:text-amber-300 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                                  Batch: {quant.batch_code}
                                </span>
                              ) : null}
                              {quant.su_no ? (
                                <span className="font-mono text-[10px] text-muted-foreground">SU: {quant.su_no}</span>
                              ) : null}
                            </div>
                          </div>
                          <span className="font-mono font-bold text-xs bg-muted/60 px-2 py-1 rounded text-foreground shrink-0">
                            {quant.available_qty} {quant.uom}
                          </span>
                        </div>

                        {/* Actions for Serial-Managed vs Batch/Standard Stock */}
                        {quant.is_serial_managed ? (
                          <div className="flex items-center justify-between pt-1 border-t border-border/40">
                            <span className="text-[11px] italic text-primary font-medium">
                              Serial-Managed Item — Scan SR No. barcode above
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
                            <span className="text-[11px] text-muted-foreground shrink-0 font-medium">Qty to transfer:</span>
                            <Input
                              type="number"
                              min="0.001"
                              max={quant.available_qty}
                              step="0.001"
                              value={draftQty}
                              onChange={(e) =>
                                setQuantDraftQtyMap((prev) => ({ ...prev, [quant.id]: e.target.value }))
                              }
                              className="h-7 text-xs font-mono w-24 bg-muted/20"
                            />
                            <span className="text-xs font-mono text-muted-foreground">{quant.uom}</span>
                            <Button
                              type="button"
                              variant="secondary"
                              size="xs"
                              className="h-7 text-xs font-bold gap-1 ml-auto"
                              onClick={() => addQuantToTransferList(quant, draftQty)}
                            >
                              <Plus className="h-3 w-3" />
                              Add
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* STEP 3: LOCKED TRANSFER LIST DISPLAY */}
              <div
                className={cn(
                  "space-y-2 pt-2 border-t",
                  isListLocked && "flex min-h-0 flex-1 flex-col",
                )}
              >
                <div className="flex shrink-0 items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    Transfer Item ({lockedTransferItems.length} Items)
                  </span>
                  {!isListLocked && lockedTransferItems.length > 0 ? (
                    <Button
                      type="button"
                      variant="default"
                      size="xs"
                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-1 h-7 text-xs"
                      onClick={() => {
                        setIsListLocked(true);
                        scannerAudio.playSuccess();
                        setLastVerificationAlert({
                          type: "success",
                          text: `Transfer list locked with ${lockedTransferItems.length} item(s). Now scan destination bin.`,
                        });
                      }}
                    >
                      <Lock className="h-3 w-3" /> Lock
                    </Button>
                  ) : null}
                </div>

                <div
                  className={cn(
                    "space-y-1.5 overflow-y-auto overscroll-contain",
                    isListLocked ? "min-h-0 flex-1" : "max-h-56",
                  )}
                >
                  {lockedTransferItems.map((item) => {
                    const isVerified = verificationStatus[item.id];
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-md border p-2 text-xs transition-all",
                          isVerified
                            ? "border-emerald-400 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40"
                            : isListLocked
                              ? "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20"
                              : "border-border bg-background"
                        )}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            {isVerified ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            ) : isListLocked ? (
                              <Lock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            ) : null}
                            <span className="font-mono font-bold">{item.material_code}</span>
                          </div>
                          <p className="text-[10px] font-mono font-semibold text-primary">
                            {item.serial_number ? `SR No: ${item.serial_number}` : item.batch_code ? `Batch: ${item.batch_code}` : "Standard Stock"}
                          </p>
                          <p className="text-[9px] text-muted-foreground font-mono">
                            Bin: <span className="font-bold text-foreground">{item.from_bin_code || sourceBinCode}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {!isListLocked && !item.serial_number ? (
                            <Input
                              type="number"
                              min={1}
                              max={Math.floor(Number(item.available_qty) || 1)}
                              step={1}
                              inputMode="numeric"
                              value={item.transfer_qty}
                              onChange={(e) => updateManifestItemQty(item.id, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "." || e.key === "," || e.key === "e" || e.key === "E" || e.key === "+" || e.key === "-") {
                                  e.preventDefault();
                                }
                              }}
                              className="h-7 text-xs font-mono w-20 text-right bg-background"
                            />
                          ) : (
                            <span className="font-mono font-bold text-xs">
                              {item.transfer_qty}
                            </span>
                          )}
                          <span className="font-mono font-semibold text-xs text-muted-foreground">{item.uom}</span>
                          {!isListLocked ? (
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-destructive p-1"
                              onClick={() => {
                                setLockedTransferItems((prev) => prev.filter((i) => i.id !== item.id));
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                  {lockedTransferItems.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic py-2">No serials / items added to transfer list yet.</p>
                  ) : null}
                </div>
              </div>
            </section>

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
              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 text-xs"
                  disabled={!sourceBinCode.trim() || working === "submit-bin-transfer"}
                  onClick={onSaveDraft}
                >
                  Save Draft
                </Button>

                <Button
                  type="button"
                  className={cn(
                    "flex-1 font-bold text-xs gap-1.5 transition-all",
                    canConfirmTransfer ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md" : ""
                  )}
                  disabled={!canConfirmTransfer || working === "submit-bin-transfer"}
                  onClick={() => {
                    const batchPayload = {
                      from_bin_code: sourceBinCode.trim().toUpperCase(),
                      to_bin_code: destinationBinCode.trim().toUpperCase(),
                      movement_code: "WMSD-311",
                      items: lockedTransferItems.map((item) => ({
                        material_code: item.material_code,
                        quantity: item.transfer_qty,
                        uom: item.uom,
                        batch_code: item.batch_code,
                        su_no: item.su_no,
                        quant_id: item.quant_id,
                        serial_number: item.serial_number,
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
