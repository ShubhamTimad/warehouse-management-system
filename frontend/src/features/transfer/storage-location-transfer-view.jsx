import { useMemo, useState, useRef, useEffect } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Lock,
  MapPin,
  Package,
  PackageCheck,
  Plus,
  QrCode,
  RefreshCw,
  Scan,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  Warehouse,
  XCircle,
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
import { formatQuantityWithUom } from "@/pages/workspace/workspace-shared";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import { transferService } from "@/services";

export function StorageLocationTransferView({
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
  availableStorageLocations = [],
  activeWarehouseCode = "",
  activePlantCode = "",

  selectedSourceBin = null,
  selectedDestinationBin = null,

  feedback = null,
  lastTransferResult = null,
  canViewInventory = true,
  canConfirmTasks = true,
  working = null,

  onSourceBinCodeChange,
  onSelectSourceBin,
  onCommitSourceBin,
  onOpenSourceBinScanner,
  onSourceStorageLocationCodeChange,

  onDestinationStorageLocationCodeChange,
  onDestinationBinCodeChange,
  onSelectDestinationBin,
  onCommitDestinationBin,
  onOpenDestinationBinScanner,

  onExecuteTransfer,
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
      const items = await transferService.getStorageLocationTransferItems(document.id);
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
    onViewChange?.("create", "SL-to-SL Transfer");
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
        columns="sl"
        searchPlaceholder="Search SL transfer by transfer no (SLT-...), SLoc, warehouse, or material..."
        emptyMessage="No storage-location transfer documents yet. Create a new transfer to get started."
        exportFileName="sl-to-sl-transfers.csv"
        canCreate={canConfirmTasks}
        createLabel="SL-to-SL Transfer"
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
        title="Storage-location transfer"
        document={selectedDocument}
        items={selectedItems}
        itemsLoading={itemsLoading}
        columns="sl"
        onBack={backToList}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <StorageLocationTransferCreateForm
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
        availableStorageLocations={availableStorageLocations}
        activeWarehouseCode={activeWarehouseCode}
        activePlantCode={activePlantCode}
        selectedSourceBin={selectedSourceBin}
        selectedDestinationBin={selectedDestinationBin}
        feedback={feedback}
        lastTransferResult={lastTransferResult}
        canViewInventory={canViewInventory}
        canConfirmTasks={canConfirmTasks}
        working={working}
        onSourceBinCodeChange={onSourceBinCodeChange}
        onSelectSourceBin={onSelectSourceBin}
        onCommitSourceBin={onCommitSourceBin}
        onOpenSourceBinScanner={onOpenSourceBinScanner}
        onSourceStorageLocationCodeChange={onSourceStorageLocationCodeChange}
        onDestinationStorageLocationCodeChange={onDestinationStorageLocationCodeChange}
        onDestinationBinCodeChange={onDestinationBinCodeChange}
        onSelectDestinationBin={onSelectDestinationBin}
        onCommitDestinationBin={onCommitDestinationBin}
        onOpenDestinationBinScanner={onOpenDestinationBinScanner}
        onExecuteTransfer={onExecuteTransfer}
        onReset={onReset}
      />
    </div>
  );
}

function StorageLocationTransferCreateForm({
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
  availableStorageLocations = [],
  activeWarehouseCode = "",
  activePlantCode = "",

  selectedSourceBin = null,
  selectedDestinationBin = null,

  feedback = null,
  lastTransferResult = null,
  canViewInventory = true,
  canConfirmTasks = true,
  working = null,

  onSourceBinCodeChange,
  onSelectSourceBin,
  onCommitSourceBin,
  onOpenSourceBinScanner,
  onSourceStorageLocationCodeChange,

  onDestinationStorageLocationCodeChange,
  onDestinationBinCodeChange,
  onSelectDestinationBin,
  onCommitDestinationBin,
  onOpenDestinationBinScanner,

  onExecuteTransfer,
  onReset,
  onViewChange,
}) {
  // ----------------------------------------------------
  // Workflow Steps:
  // Step 1: Choose Source SLoc, then Scan / Select Source Bin
  // Step 2: Scan Verified SR No. / Add Stock Items
  // Step 3: Locked Transfer List
  // Step 4: Choose Target SLoc & Destination Bin (different SLoc, same warehouse/plant)
  // Step 5: Re-scan & Verify at Destination Bin
  // Step 6: Confirm & Execute Storage Location Transfer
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
  const [cameraModalTarget, setCameraModalTarget] = useState(null); // 'source-bin' | 'dest-bin' | 'source-serial' | 'dest-serial'

  // Input Refs for auto-focus
  const sourceBinInputRef = useRef(null);
  const serialScanInputRef = useRef(null);
  const destinationBinInputRef = useRef(null);
  const destinationRescanInputRef = useRef(null);

  // Derive unique destination storage locations (strictly EXCLUDING source SLoc and within same plant/warehouse)
  const normalizedSourceSLoc = useMemo(() => {
    return (sourceStorageLocationCode || selectedSourceBin?.storage_location_code || sourceQuants[0]?.storage_location_code || "").trim().toUpperCase();
  }, [sourceStorageLocationCode, selectedSourceBin, sourceQuants]);

  // Current Step Calculation
  const currentStep = useMemo(() => {
    if (!normalizedSourceSLoc || !sourceBinCode.trim()) return 1;
    if (!isListLocked) return 2;
    if (!destinationBinCode.trim()) return 4;
    return 5;
  }, [normalizedSourceSLoc, sourceBinCode, isListLocked, destinationBinCode]);

  useEffect(() => {
    if (currentStep === 1 && normalizedSourceSLoc) {
      sourceBinInputRef.current?.focus();
    } else if (currentStep === 2 && !isListLocked) {
      serialScanInputRef.current?.focus();
    } else if (currentStep === 4) {
      destinationBinInputRef.current?.focus();
    } else if (currentStep === 5) {
      destinationRescanInputRef.current?.focus();
    }
  }, [currentStep, isListLocked, normalizedSourceSLoc]);

  // Auto-dismiss verification alert message after 3 seconds
  useEffect(() => {
    if (!lastVerificationAlert) return;
    const timer = setTimeout(() => {
      setLastVerificationAlert(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [lastVerificationAlert]);

  const sourcePlant = useMemo(() => {
    return (
      selectedSourceBin?.plant_code ||
      sourceQuants[0]?.plant_code ||
      activePlantCode ||
      null
    );
  }, [selectedSourceBin, sourceQuants, activePlantCode]);

  const sourceWarehouse = useMemo(() => {
    return (
      selectedSourceBin?.warehouse_code ||
      sourceQuants[0]?.warehouse_code ||
      activeWarehouseCode ||
      null
    );
  }, [selectedSourceBin, sourceQuants, activeWarehouseCode]);

  const requiredWarehouse = useMemo(
    () => String(activeWarehouseCode || sourceWarehouse || "").trim().toUpperCase(),
    [activeWarehouseCode, sourceWarehouse],
  );
  const requiredPlant = useMemo(
    () => String(activePlantCode || sourcePlant || "").trim().toUpperCase(),
    [activePlantCode, sourcePlant],
  );

  const matchesScope = useMemo(() => {
    return (plant, warehouse) => {
      const plantCode = String(plant || "").trim().toUpperCase();
      const warehouseCode = String(warehouse || "").trim().toUpperCase();
      if (requiredWarehouse) {
        if (!warehouseCode || warehouseCode !== requiredWarehouse) return false;
      }
      if (requiredPlant) {
        if (plantCode && plantCode !== requiredPlant) return false;
      }
      return true;
    };
  }, [requiredPlant, requiredWarehouse]);

  const sourceStorageLocations = useMemo(() => {
    const set = new Map();

    (availableStorageLocations || []).forEach((sl) => {
      const code = (sl.storage_location_code || sl.code || sl.name || "").trim().toUpperCase();
      const slPlant = sl.plant_code || sl.plant?.code || null;
      const slWarehouse = sl.warehouse_code || sl.warehouse?.warehouse_code || null;
      if (code && matchesScope(slPlant, slWarehouse)) {
        set.set(code, { code, name: sl.storage_location_name || sl.name || code });
      }
    });

    (sourceBinOptions || []).forEach((bin) => {
      const code = (bin.storage_location_code || "").trim().toUpperCase();
      if (code && matchesScope(bin.plant_code, bin.warehouse_code)) {
        set.set(code, {
          code,
          name: bin.storage_location_name || code,
        });
      }
    });

    return Array.from(set.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [availableStorageLocations, sourceBinOptions, matchesScope]);

  const derivedStorageLocations = useMemo(() => {
    const set = new Map();

    (availableStorageLocations || []).forEach((sl) => {
      const code = (sl.storage_location_code || sl.code || sl.name || "").trim().toUpperCase();
      const slPlant = sl.plant_code || sl.plant?.code || null;
      const slWarehouse = sl.warehouse_code || sl.warehouse?.warehouse_code || null;

      if (
        code &&
        code !== normalizedSourceSLoc &&
        matchesScope(slPlant, slWarehouse)
      ) {
        set.set(code, { code, name: sl.storage_location_name || sl.name || code });
      }
    });

    destinationBinOptions.forEach((bin) => {
      const code = (bin.storage_location_code || "").trim().toUpperCase();
      if (
        code &&
        code !== normalizedSourceSLoc &&
        matchesScope(bin.plant_code, bin.warehouse_code)
      ) {
        set.set(code, {
          code: code,
          name: bin.storage_location_name || code,
        });
      }
    });

    suggestedDestinationBins.forEach((bin) => {
      const code = (bin.storage_location_code || "").trim().toUpperCase();
      if (
        code &&
        code !== normalizedSourceSLoc &&
        matchesScope(bin.plant_code, bin.warehouse_code)
      ) {
        set.set(code, {
          code: code,
          name: bin.storage_location_name || code,
        });
      }
    });

    return Array.from(set.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [
    availableStorageLocations,
    destinationBinOptions,
    suggestedDestinationBins,
    normalizedSourceSLoc,
    matchesScope,
  ]);

  const filteredSourceBinOptions = useMemo(() => {
    let bins = sourceBinOptions;
    if (normalizedSourceSLoc) {
      bins = bins.filter(
        (b) =>
          !b.storage_location_code ||
          String(b.storage_location_code).trim().toUpperCase() === normalizedSourceSLoc,
      );
    }
    return bins.filter((bin) => matchesTransferBinSearch(bin, sourceBinFilter));
  }, [sourceBinFilter, sourceBinOptions, normalizedSourceSLoc]);

  const filteredDestinationBinOptions = useMemo(() => {
    let bins = destinationBinOptions.filter(
      (b) => !normalizedSourceSLoc || !b.storage_location_code || b.storage_location_code.toUpperCase() !== normalizedSourceSLoc
    );
    if (destinationStorageLocationCode) {
      bins = bins.filter(
        (b) => !b.storage_location_code || b.storage_location_code === destinationStorageLocationCode,
      );
    }
    return bins.filter((bin) => matchesTransferBinSearch(bin, destinationBinFilter));
  }, [destinationBinFilter, destinationBinOptions, destinationStorageLocationCode, normalizedSourceSLoc]);

  const filteredSuggestedDestinationBins = useMemo(() => {
    let bins = (suggestedDestinationBins || []).filter(
      (b) => !normalizedSourceSLoc || !b.storage_location_code || b.storage_location_code.toUpperCase() !== normalizedSourceSLoc
    );
    if (destinationStorageLocationCode) {
      bins = bins.filter(
        (b) => !b.storage_location_code || b.storage_location_code === destinationStorageLocationCode,
      );
    }
    return bins;
  }, [suggestedDestinationBins, destinationStorageLocationCode, normalizedSourceSLoc]);

  const sourceSLocSelected = Boolean(normalizedSourceSLoc);

  // Serial lookup map for source bin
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

  // Helper: Search SR No location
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

  // Helper: Add Quant / Serial to Transfer List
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

    // Available Quantity check
    const currentAddedForQuant = lockedTransferItems
      .filter((item) => item.quant_id === quant.id || item.material_code === quant.material_code)
      .reduce((sum, item) => sum + parseFloat(item.transfer_qty || 1), 0);

    const neededQty = sn ? 1 : targetQty;
    if (currentAddedForQuant + neededQty > available) {
      scannerAudio.playError();
      const remainingAvailable = Math.max(0, available - currentAddedForQuant);
      setLastVerificationAlert({
        type: "error",
        text: `QUANTITY EXCEEDED: Cannot add ${sn ? `SR No ${sn}` : `${neededQty} ${quant.uom}`}. Only ${remainingAvailable} ${quant.uom} available in bin for ${quant.material_code}.`,
      });
      return false;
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
      text: `ADDED: ${newItem.material_code} ${sn ? `(SR No: ${sn})` : `(Qty: ${targetQty} ${newItem.uom})`} to storage location transfer list.`,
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

  // Serial Scan Handler
  async function handleOneByOneSerialScan(rawInput) {
    if (!rawInput.trim()) return;
    const clean = parseScannedQrText(rawInput, "SERIAL").trim().toUpperCase();

    const registeredSerial = sourceBinSerialMap.get(clean);
    const matchingQuant = sourceQuants.find(
      (q) =>
        q.material_code.toUpperCase() === clean ||
        (q.batch_code && q.batch_code.toUpperCase() === clean) ||
        (q.su_no && q.su_no.toUpperCase() === clean)
    );
    const serialQuant = sourceQuants.find((q) => q.is_serial_managed) || sourceQuants[0];

    if (registeredSerial) {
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
      addQuantToTransferList(matchingQuant);
      setSerialScanInput("");
      setTimeout(() => serialScanInputRef.current?.focus(), 50);
      return;
    }

    // Direct online fallback check for serial in warehouse backend
    try {
      const res = await api.get(`/warehouse/serials?search=${encodeURIComponent(clean)}&limit=5`, { auth: true });
      if (Array.isArray(res) && res.length > 0) {
        const match = res.find(
          (s) =>
            ((s.serial_no || s.serial_number) && (s.serial_no || s.serial_number).toUpperCase() === clean) &&
            ((s.current_bin_code || s.bin_code || "").toUpperCase() === sourceBinCode.trim().toUpperCase())
        );
        if (match) {
          const targetQuant =
            (match.material_code && sourceQuants.find((q) => q.material_code === match.material_code)) ||
            serialQuant ||
            sourceQuants[0];
          addQuantToTransferList(targetQuant, 1, clean);
          setSerialScanInput("");
          setTimeout(() => serialScanInputRef.current?.focus(), 50);
          return;
        }
      }
    } catch {
      // ignore
    }

    scannerAudio.playError();
    setLastVerificationAlert({
      type: "error",
      text: `REJECTED: Code / SR No. "${clean}" does NOT belong to source bin ${sourceBinCode}.`,
    });
    setSerialScanInput("");
    setTimeout(() => serialScanInputRef.current?.focus(), 50);
  }

  // Destination Re-scan & Verify
  function handleDestinationRescan(rawInput) {
    if (!rawInput.trim()) return;
    const scannedCode = parseScannedQrText(rawInput, "SERIAL");

    const matchingItem = lockedTransferItems.find((item) => {
      if (verificationStatus[item.id]) return false;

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
        text: `VERIFIED: ${matchingItem.material_code} ${matchingItem.serial_number ? `(SR No: ${matchingItem.serial_number})` : ""} at destination bin ${destinationBinCode} [${destinationStorageLocationCode || "Dest SLoc"}].`,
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

  // Verification metrics
  const totalLockedCount = lockedTransferItems.length;
  const verifiedCount = Object.keys(verificationStatus).filter((id) => verificationStatus[id]).length;
  const isAllVerified = totalLockedCount > 0 && verifiedCount === totalLockedCount;

  const canConfirmTransfer =
    Boolean(sourceBinCode.trim()) &&
    Boolean(destinationBinCode.trim()) &&
    Boolean(destinationStorageLocationCode) &&
    destinationStorageLocationCode !== normalizedSourceSLoc &&
    isListLocked &&
    isAllVerified &&
    canConfirmTasks;

  function handleExecuteTransfer() {
    if (!canConfirmTransfer) return;

    // Aggregate items by (material_code, batch_code, su_no) to prevent multiple lines for same material quant
    const aggregatedMap = new Map();
    const allSerials = [];

    lockedTransferItems.forEach((item) => {
      const key = `${item.material_code}_${item.batch_code || ""}_${item.su_no || ""}`;
      const qty = Number(item.transfer_qty || 1);
      if (item.serial_number) {
        allSerials.push(item.serial_number);
      }
      if (!aggregatedMap.has(key)) {
        aggregatedMap.set(key, {
          material_code: item.material_code,
          quantity: qty,
          uom: item.uom,
          from_bin_code: item.from_bin_code || sourceBinCode,
          to_bin_code: destinationBinCode,
          batch_code: item.batch_code || undefined,
          su_no: item.su_no || undefined,
          serial_number: item.serial_number || undefined,
          serial_numbers: item.serial_number ? [item.serial_number] : [],
        });
      } else {
        const existing = aggregatedMap.get(key);
        existing.quantity += qty;
        if (item.serial_number && !existing.serial_numbers.includes(item.serial_number)) {
          existing.serial_numbers.push(item.serial_number);
        }
      }
    });

    const aggregatedItems = Array.from(aggregatedMap.values());
    const firstItem = aggregatedItems[0];
    const quantMatch = sourceQuants.find((q) => q.material_code === firstItem?.material_code) || sourceQuants[0];

    onExecuteTransfer?.({
      quant: quantMatch,
      quantity: firstItem?.quantity || 1,
      sourceBinCode,
      sourceStorageLocationCode: normalizedSourceSLoc,
      destinationBinCode,
      destinationStorageLocationCode,
      items: aggregatedItems,
      serial_numbers: allSerials,
    });
  }

  function handleFullReset() {
    setLockedTransferItems([]);
    setIsListLocked(false);
    setVerificationStatus({});
    setLastVerificationAlert(null);
    setDestinationRescanInput("");
    setSerialScanInput("");
    onReset?.();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <AdminPanel
        title="Storage Location Transfer"
        description="Transfer stock between different storage locations within the same warehouse / plant"
        onBack={onBack}
      >
        <div className="space-y-4 p-4">
          {!canViewInventory ? (
            <p className="text-sm text-muted-foreground">Inventory view permission is required.</p>
          ) : null}

          {/* Feedback & Alert Banners */}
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
                Storage Location Transfer Executed Successfully!
              </p>
              <p className="mt-1 text-emerald-800 dark:text-emerald-300">
                Transferred {lastTransferResult.total_transferred_items || 1} item(s) from{" "}
                <span className="font-mono font-bold">{lastTransferResult.from_bin_code || sourceBinCode} [{normalizedSourceSLoc}]</span> to{" "}
                <span className="font-mono font-bold">{lastTransferResult.to_bin_code || destinationBinCode} [{destinationStorageLocationCode}]</span>.
              </p>
              <Button type="button" variant="outline" size="sm" className="mt-3 gap-1 font-semibold" onClick={handleFullReset}>
                <RefreshCw className="h-3.5 w-3.5" />
                Start Another Transfer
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
              1. Origin SLoc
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
              4. Destination SLoc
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
              5. Verify & Execute ({verifiedCount}/{totalLockedCount})
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* STEP 1: SOURCE SLOC THEN BIN */}
            <section className="space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                    1
                  </span>
                  Origin SLoc
                </p>
                {normalizedSourceSLoc ? (
                  <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    SLoc: {normalizedSourceSLoc}
                  </span>
                ) : null}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">
                    Origin Storage Location
                  </label>
                  {normalizedSourceSLoc && !isListLocked ? (
                    <button
                      type="button"
                      onClick={() => onSourceStorageLocationCodeChange?.("")}
                      className="text-[10px] text-blue-600 hover:underline font-medium"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
                {sourceStorageLocations.length > 0 ? (
                  <SearchableSelect
                    value={normalizedSourceSLoc}
                    disabled={!canViewInventory || isListLocked}
                    placeholder="-- Choose origin storage location --"
                    searchPlaceholder="Search storage location…"
                    onChange={(next) => onSourceStorageLocationCodeChange?.(next || "")}
                    options={sourceStorageLocations.map((loc) => ({
                      value: loc.code,
                      label: `${loc.code}${loc.name && loc.name !== loc.code ? ` (${loc.name})` : ""}`,
                      searchText: `${loc.code} ${loc.name || ""}`,
                    }))}
                  />
                ) : (
                  <Input
                    value={normalizedSourceSLoc}
                    onChange={(e) => onSourceStorageLocationCodeChange?.(e.target.value.toUpperCase())}
                    placeholder="Choose origin storage location"
                    disabled={!canViewInventory || isListLocked}
                    className="font-mono text-xs font-bold bg-white dark:bg-slate-900 h-8"
                  />
                )}
              </div>

              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">
                    Origin Bin
                  </label>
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
                    placeholder={
                      sourceSLocSelected
                        ? "Scan or type origin bin code..."
                        : "Select origin SLoc first..."
                    }
                    disabled={!canViewInventory || isListLocked || !sourceSLocSelected}
                    className="font-mono text-sm uppercase"
                  />
                  <ScanPillButton
                    onClick={onOpenSourceBinScanner}
                    disabled={!canViewInventory || isListLocked || !sourceSLocSelected}
                  />
                </div>

                <SearchableSelect
                  value={sourceBinCode}
                  disabled={!canViewInventory || sourceQuantsLoading || isListLocked || !sourceSLocSelected}
                  placeholder={
                    sourceSLocSelected
                      ? "Select origin bin from list…"
                      : "Select origin SLoc first…"
                  }
                  searchPlaceholder="Search bin code…"
                  mono
                  onChange={(next) => {
                    if (next) onSelectSourceBin(next);
                  }}
                  options={filteredSourceBinOptions.map((bin) => ({
                    value: bin.bin_code,
                    label: `${bin.bin_code}${bin.storage_location_code ? ` [${bin.storage_location_code}]` : ""}${bin.stock_positions ? ` (${bin.stock_positions} items)` : ""}`,
                    searchText: `${bin.bin_code} ${bin.storage_location_code || ""}`,
                  }))}
                />
              </div>

              {/* Source Context */}
              {selectedSourceBin || normalizedSourceSLoc ? (
                <div className="grid gap-1.5 rounded-lg bg-muted/40 p-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Warehouse / Plant</span>
                    <span className="font-medium">{sourceWarehouse ?? "—"} / {sourcePlant ?? "—"}</span>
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
                    disabled={!sourceSLocSelected || isListLocked}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-8 px-2.5 text-xs font-bold"
                    onClick={() => handleLookupSrLocation(srLookupQuery)}
                    disabled={srLookupLoading || !srLookupQuery.trim() || !sourceSLocSelected || isListLocked}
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

              {/* Serial Scanner Input for Serial Items */}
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
                      onClick={() => setCameraModalTarget("source-serial")}
                      disabled={!sourceBinCode.trim() || isListLocked}
                    />
                  </div>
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

                        {quant.is_serial_managed ? null : (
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
                          text: `Transfer list locked with ${lockedTransferItems.length} item(s). Now select target SLoc & destination bin.`,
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
                            Bin: <span className="font-bold text-foreground">{item.from_bin_code || sourceBinCode}</span> [{normalizedSourceSLoc}]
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

            {/* STEP 4, 5, 6: DESTINATION SLOC & BIN & RE-SCAN VERIFICATION */}
            <section
              className={cn(
                "space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs transition-all",
                !isListLocked && "opacity-50"
              )}
            >
              {/* STEP 4 Header */}
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                    4
                  </span>
                  Destination SLoc
                </p>
                {destinationStorageLocationCode ? (
                  <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    SLoc: {destinationStorageLocationCode}
                  </span>
                ) : null}
              </div>

              {/* Target Storage Location Selector (excluding source SLoc) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">
                    Destination Storage Location
                  </label>
                  {destinationStorageLocationCode ? (
                    <button
                      type="button"
                      onClick={() => onDestinationStorageLocationCodeChange?.("")}
                      className="text-[10px] text-blue-600 hover:underline font-medium"
                      disabled={!isListLocked}
                    >
                      Clear filter
                    </button>
                  ) : null}
                </div>
                {derivedStorageLocations.length > 0 ? (
                  <SearchableSelect
                    value={destinationStorageLocationCode}
                    disabled={!isListLocked}
                    placeholder="-- Choose destination storage location --"
                    searchPlaceholder="Search storage location…"
                    onChange={(next) => onDestinationStorageLocationCodeChange?.(next)}
                    options={derivedStorageLocations.map((loc) => ({
                      value: loc.code,
                      label: `${loc.code}${loc.name && loc.name !== loc.code ? ` (${loc.name})` : ""}`,
                      searchText: `${loc.code} ${loc.name || ""}`,
                    }))}
                  />
                ) : (
                  <Input
                    value={destinationStorageLocationCode}
                    onChange={(e) => onDestinationStorageLocationCodeChange?.(e.target.value.toUpperCase())}
                    placeholder="Choose destination storage location"
                    disabled={!isListLocked}
                    className="font-mono text-xs font-bold bg-white dark:bg-slate-900 h-8"
                  />
                )}
              </div>

              {/* Destination Bin Input */}
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">
                    Destination Bin
                  </label>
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
                    placeholder="-- Or select destination bin from list --"
                    searchPlaceholder="Search destination bin…"
                    mono
                    onChange={(chosen) => {
                      if (!chosen) return;
                      const matched = filteredDestinationBinOptions.find((b) => b.bin_code === chosen);
                      if (matched?.storage_location_code) {
                        onDestinationStorageLocationCodeChange?.(matched.storage_location_code);
                      }
                      onSelectDestinationBin(chosen);
                    }}
                    options={filteredDestinationBinOptions.map((bin) => ({
                      value: bin.bin_code,
                      label: `${bin.bin_code}${bin.storage_location_code ? ` [${bin.storage_location_code}]` : ""}${bin.stock_positions ? ` (${bin.stock_positions} items)` : " (Empty)"}`,
                      searchText: `${bin.bin_code} ${bin.storage_location_code || ""}`,
                    }))}
                  />
                ) : null}
              </div>

              {/* Quick Empty Bins */}
              {filteredSuggestedDestinationBins.length ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] text-muted-foreground font-semibold">Suggested Empty Bins:</p>
                    <span className="text-[10px] text-muted-foreground">
                      {filteredSuggestedDestinationBins.length} available
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {filteredSuggestedDestinationBins.slice(0, 10).map((bin) => (
                      <Button
                        key={bin.bin_code}
                        type="button"
                        variant={destinationBinCode === bin.bin_code ? "default" : "outline"}
                        size="xs"
                        className="font-mono text-[11px] h-7 gap-1"
                        disabled={!isListLocked}
                        onClick={() => {
                          if (bin.storage_location_code) {
                            onDestinationStorageLocationCodeChange?.(bin.storage_location_code);
                          }
                          onSelectDestinationBin(bin.bin_code);
                        }}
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

              {/* STEP 5: RE-SCAN SR NO AT DESTINATION & VERIFY */}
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
                    placeholder="Scan SR No. / material barcode to verify..."
                    disabled={!isListLocked || !destinationBinCode.trim()}
                    className="font-mono text-xs bg-background h-9 border-emerald-500/50"
                  />
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="h-9 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                    onClick={() => handleDestinationRescan(destinationRescanInput)}
                    disabled={!isListLocked || !destinationBinCode.trim()}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify
                  </Button>
                  <ScanPillButton
                    onClick={() => setCameraModalTarget("dest-serial")}
                    disabled={!isListLocked || !destinationBinCode.trim()}
                  />
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-muted-foreground font-medium">Verification Progress:</span>
                  <span className={cn("font-mono font-bold", isAllVerified ? "text-emerald-600" : "text-amber-600")}>
                    {verifiedCount} / {totalLockedCount} Verified
                  </span>
                </div>
              </div>

              {/* STEP 6: EXECUTE BUTTON */}
              <div className="pt-2">
                <Button
                  type="button"
                  size="sm"
                  className={cn(
                    "w-full h-10 font-bold gap-2 text-sm shadow-sm transition-all",
                    isAllVerified
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20"
                      : "bg-muted text-muted-foreground"
                  )}
                  disabled={!canConfirmTransfer || working === "submit-storage-location-transfer"}
                  onClick={handleExecuteTransfer}
                >
                  <PackageCheck className="h-4 w-4" />
                  {working === "submit-storage-location-transfer"
                    ? "Transferring..."
                    : isAllVerified
                      ? "Confirm & Execute Storage Location Transfer"
                      : `Complete Verification (${verifiedCount}/${totalLockedCount})`}
                </Button>
              </div>
            </section>
          </div>
        </div>
      </AdminPanel>

      {/* Camera QR Scanner Modal */}
      {cameraModalTarget ? (
        <CameraQrModal
          key={cameraModalTarget}
          title={
            cameraModalTarget === "source-bin"
              ? "Scan Origin Bin Barcode / QR"
              : cameraModalTarget === "dest-bin"
                ? "Scan Destination Bin Barcode / QR"
                : cameraModalTarget === "source-serial"
                  ? "Scan Serial Barcode / QR (SR No.)"
                  : "Re-scan Serial / Material at Destination"
          }
          onClose={() => setCameraModalTarget(null)}
          onResult={(val) => {
            const target = cameraModalTarget;
            setCameraModalTarget(null);
            if (!val) return;

            if (target === "source-bin") {
              const parsed = parseScannedQrText(val, "BIN");
              onSourceBinCodeChange(parsed);
              onSelectSourceBin(parsed);
            } else if (target === "dest-bin") {
              const parsed = parseScannedQrText(val, "BIN");
              onDestinationBinCodeChange(parsed);
              onSelectDestinationBin(parsed);
            } else if (target === "source-serial") {
              handleOneByOneSerialScan(val);
            } else if (target === "dest-serial") {
              handleDestinationRescan(val);
            }
          }}
        />
      ) : null}
    </div>
  );
}
