import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import { api } from "@/lib/api";
import { clearWorkspaceDraft, getWorkspaceDraft, saveWorkspaceDraft } from "@/lib/workspace-drafts";
import { BinTransferInboundView } from "@/features/transfer/bin-transfer-view";
import { StorageLocationTransferView } from "@/features/transfer/storage-location-transfer-view";
import { PlantTransferInboundView } from "@/features/transfer/plant-transfer-view";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import { inventoryService, transferService } from "@/services";
import {
  buildTransferBinDetailsFromQuant,
  buildTransferBinDetailsFromLookup,
  applyTransferredQuantityToQuants,
  renderError,
} from "@/pages/workspace/workspace-helpers";

export function WorkspaceTransferSection({
  activePage,
  onViewChange,
  draftId,
  draftUserId,
  onDraftsChange,
}) {
  const auth = useAuth();

  const canConfirmTasks = auth.permissions.includes("warehouse_ops.tasks.confirm");
  const canViewInventory = auth.permissions.includes("warehouse_ops.inventory.view");

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);
  const [cameraScanTarget, setCameraScanTarget] = useState(null);

  const [emptyBins, setEmptyBins] = useState([]);
  const [inventoryQuants, setInventoryQuants] = useState([]);
  const [resolvedTransferBins, setResolvedTransferBins] = useState({});

  const [binTransferSourceBinCode, setBinTransferSourceBinCode] = useState("");
  const [binTransferSourceQuants, setBinTransferSourceQuants] = useState([]);
  const [binTransferSourceQuantsLoading, setBinTransferSourceQuantsLoading] = useState(false);
  const [selectedBinTransferQuantId, setSelectedBinTransferQuantId] = useState("");
  const [binTransferQuantity, setBinTransferQuantity] = useState("");
  const [binTransferToBinCode, setBinTransferToBinCode] = useState("");
  const [binTransferFeedback, setBinTransferFeedback] = useState(null);
  const [lastBinTransferResult, setLastBinTransferResult] = useState(null);

  const [storageLocationTransferSourceStorageLocationCode, setStorageLocationTransferSourceStorageLocationCode] = useState("");
  const [storageLocationTransferDestinationStorageLocationCode, setStorageLocationTransferDestinationStorageLocationCode] = useState("");
  const [storageLocationTransferSourceBinCode, setStorageLocationTransferSourceBinCode] = useState("");
  const [storageLocationTransferSourceQuants, setStorageLocationTransferSourceQuants] = useState([]);
  const [storageLocationTransferSourceQuantsLoading, setStorageLocationTransferSourceQuantsLoading] = useState(false);
  const [selectedStorageLocationTransferQuantId, setSelectedStorageLocationTransferQuantId] = useState("");
  const [storageLocationTransferQuantity, setStorageLocationTransferQuantity] = useState("");
  const [storageLocationTransferToBinCode, setStorageLocationTransferToBinCode] = useState("");
  const [storageLocationTransferFeedback, setStorageLocationTransferFeedback] = useState(null);
  const [lastStorageLocationTransferResult, setLastStorageLocationTransferResult] = useState(null);

  const [plantTransfers, setPlantTransfers] = useState([]);
  const [selectedPlantTransfer, setSelectedPlantTransfer] = useState(null);
  const [selectedPlantTransferItems, setSelectedPlantTransferItems] = useState([]);
  const [plantTransferMaterialQuery, setPlantTransferMaterialQuery] = useState("");
  const [selectedPlantTransferQuantId, setSelectedPlantTransferQuantId] = useState("");
  const [plantTransferQuantity, setPlantTransferQuantity] = useState("");
  const [plantTransferFromBinCode, setPlantTransferFromBinCode] = useState("");
  const [plantTransferToBinCode, setPlantTransferToBinCode] = useState("");
  const [plantTransferReferenceNo, setPlantTransferReferenceNo] = useState("");
  const [plantTransferRemarks, setPlantTransferRemarks] = useState("");
  const [plantTransferFeedback, setPlantTransferFeedback] = useState(null);

  function persistTransferDraft({ transactionType, referenceNumber, material, currentStep, routePage, payload, status = "Process Saved" }) {
    if (!draftUserId || !referenceNumber) return;
    saveWorkspaceDraft({
      userId: draftUserId,
      transactionType,
      referenceNumber,
      material,
      currentStep,
      status,
      routePage,
      payload,
    });
    onDraftsChange?.();
  }

  function removeTransferDraft(transactionType, referenceNumber) {
    if (!draftUserId || !referenceNumber) return;
    clearWorkspaceDraft(draftUserId, transactionType, referenceNumber);
    onDraftsChange?.();
  }

  async function loadReferenceData() {
    try {
      const [quants, empty, plantsRes] = await Promise.all([
        inventoryService.getInventoryQuants(200),
        inventoryService.getEmptyBins(200),
        transferService.getPlantTransfers(100),
      ]);
      setInventoryQuants(quants);
      setEmptyBins(empty);
      setPlantTransfers(plantsRes);
    } catch (err) {
      toast.error(renderError(err, "Failed to load transfer reference data"));
    }
  }

  useEffect(() => {
    setLoading(true);
    loadReferenceData().finally(() => {
      setLoading(false);
    });
  }, [activePage]);

  const knownTransferBins = useMemo(() => {
    const bins = new Map();
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];
    safeEmpty.forEach((bin) => {
      bins.set(bin.bin_code, bin);
    });

    inventoryQuants.forEach((quant) => {
      if (!quant.bin_code || bins.has(quant.bin_code)) return;
      bins.set(quant.bin_code, buildTransferBinDetailsFromQuant(quant));
    });

    Object.values(resolvedTransferBins).forEach((bin) => {
      if (bin?.bin_code) bins.set(bin.bin_code, bin);
    });

    return bins;
  }, [emptyBins, inventoryQuants, resolvedTransferBins]);

  function cacheResolvedTransferBin(bin) {
    if (!bin?.bin_code) return;
    setResolvedTransferBins((current) => ({
      ...current,
      [bin.bin_code]: bin,
    }));
  }

  async function resolveTransferBin(binCode) {
    const normalizedBinCode = binCode.trim().toUpperCase();
    if (!normalizedBinCode) return null;

    const cached = knownTransferBins.get(normalizedBinCode) ?? null;
    if (cached) return cached;

    const lookedUp = await api.get(
      `/warehouse/utils/bins/${encodeURIComponent(normalizedBinCode)}`,
      { auth: true },
    );
    const details = buildTransferBinDetailsFromLookup(lookedUp);
    cacheResolvedTransferBin(details);
    return details;
  }

  const selectedBinTransferQuant = useMemo(() => {
    return binTransferSourceQuants.find((q) => q.id === selectedBinTransferQuantId) ?? null;
  }, [binTransferSourceQuants, selectedBinTransferQuantId]);

  const occupiedBinSummaries = useMemo(() => {
    const grouped = new Map();
    inventoryQuants.forEach((quant) => {
      if (!quant.bin_code) return;
      const key = `${quant.warehouse_code ?? "-"}::${quant.bin_code}`;
      const current = grouped.get(key) ?? {
        key,
        binCode: quant.bin_code,
        plantCode: quant.plant_code ?? "-",
        warehouseCode: quant.warehouse_code ?? "-",
        storageLocationCode: quant.storage_location_code ?? "-",
        storageTypeCode: quant.storage_type_code ?? "-",
        stockPositions: 0,
        materialCodes: new Set(),
      };
      current.stockPositions += 1;
      current.materialCodes.add(quant.material_code);
      grouped.set(key, current);
    });
    return Array.from(grouped.values());
  }, [inventoryQuants]);

  const binTransferSourceBinOptions = useMemo(() => {
    return occupiedBinSummaries.map((summary) => ({
      bin_code: summary.binCode,
      warehouse_code: summary.warehouseCode === "-" ? null : summary.warehouseCode,
      plant_code: summary.plantCode === "-" ? null : summary.plantCode,
      storage_location_code: summary.storageLocationCode === "-" ? null : summary.storageLocationCode,
      storage_type_code: summary.storageTypeCode === "-" ? null : summary.storageTypeCode,
      stock_positions: summary.stockPositions,
    }));
  }, [occupiedBinSummaries]);

  const binTransferDestinationBinOptions = useMemo(() => {
    const sourceWarehouse = selectedBinTransferQuant?.warehouse_code ?? binTransferSourceQuants[0]?.warehouse_code ?? null;
    const normalizedSource = binTransferSourceBinCode.trim().toUpperCase();
    return Array.from(knownTransferBins.values())
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => !sourceWarehouse || bin.warehouse_code === sourceWarehouse)
      .sort((a, b) => a.bin_code.localeCompare(b.bin_code));
  }, [binTransferSourceBinCode, binTransferSourceQuants, knownTransferBins, selectedBinTransferQuant]);

  const binTransferSuggestedDestinationBins = useMemo(() => {
    const sourceWarehouse = selectedBinTransferQuant?.warehouse_code ?? binTransferSourceQuants[0]?.warehouse_code ?? null;
    const normalizedSource = binTransferSourceBinCode.trim().toUpperCase();
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];
    return safeEmpty
      .filter((bin) => bin.bin_code !== normalizedSource && (!sourceWarehouse || bin.warehouse_code === sourceWarehouse))
      .slice(0, 8);
  }, [binTransferSourceBinCode, binTransferSourceQuants, emptyBins, selectedBinTransferQuant]);

  function resetBinTransfer() {
    setBinTransferSourceBinCode("");
    setBinTransferSourceQuants([]);
    setSelectedBinTransferQuantId("");
    setBinTransferQuantity("");
    setBinTransferToBinCode("");
    setBinTransferFeedback(null);
    setLastBinTransferResult(null);
  }

  async function loadBinTransferSourceQuants(binCode) {
    const normalizedBinCode = (binCode ?? binTransferSourceBinCode).trim().toUpperCase();
    if (!normalizedBinCode) {
      setBinTransferFeedback({ type: "error", text: "Enter or scan a source bin code first." });
      return;
    }
    setBinTransferSourceQuantsLoading(true);
    setBinTransferFeedback(null);
    try {
      const quants = await api.get(
        `/warehouse/inventory/quants?bin_code=${encodeURIComponent(normalizedBinCode)}&only_positive=true&limit=200`,
        { auth: true }
      );
      setBinTransferSourceBinCode(normalizedBinCode);
      setBinTransferSourceQuants(quants);
      if (!quants.length) {
        setBinTransferFeedback({ type: "error", text: `No available stock found in bin ${normalizedBinCode}.` });
      }
    } catch (err) {
      setBinTransferFeedback({ type: "error", text: renderError(err, "Unable to load stock.") });
    } finally {
      setBinTransferSourceQuantsLoading(false);
    }
  }

  function handleSelectBinTransferSourceBin(binCode) {
    const val = (binCode ?? "").trim().toUpperCase();
    setBinTransferSourceBinCode(val);
    void loadBinTransferSourceQuants(val);
  }

  function selectBinTransferSource(quant) {
    if (!quant) return;
    setSelectedBinTransferQuantId(quant.id);
    setBinTransferQuantity(String(quant.available_qty ?? ""));
    setBinTransferToBinCode("");
    persistTransferDraft({
      transactionType: "Bin-to-Bin Transfer",
      referenceNumber: binTransferSourceBinCode || quant.bin_code || String(quant.id),
      material: quant.material_code,
      currentStep: "Material selected",
      routePage: "bin-transfer",
      payload: {
        sourceBinCode: binTransferSourceBinCode || quant.bin_code || "",
        selectedQuantId: quant.id,
        quantity: String(quant.available_qty ?? ""),
        destinationBinCode: "",
      },
    });
  }

  function handleBinTransferSourceBinScan(scannedValue) {
    const normalized = scannedValue.trim().toUpperCase();
    setBinTransferSourceBinCode(normalized);
    void loadBinTransferSourceQuants(normalized);
  }

  function handleBinTransferDestinationBinScan(scannedValue) {
    if (!selectedBinTransferQuant) {
      setBinTransferFeedback({ type: "error", text: "Select a material from the source bin first." });
      return;
    }
    const normalized = scannedValue.trim().toUpperCase();
    if (normalized === binTransferSourceBinCode.trim().toUpperCase()) {
      setBinTransferFeedback({ type: "error", text: "Source bin and destination bin cannot be the same." });
      return;
    }
    setBinTransferToBinCode(normalized);
    persistTransferDraft({
      transactionType: "Bin-to-Bin Transfer",
      referenceNumber: binTransferSourceBinCode || selectedBinTransferQuant.bin_code || String(selectedBinTransferQuant.id),
      material: selectedBinTransferQuant.material_code,
      currentStep: "Destination bin scanned",
      routePage: "bin-transfer",
      payload: {
        sourceBinCode: binTransferSourceBinCode,
        selectedQuantId: selectedBinTransferQuant.id,
        quantity: binTransferQuantity,
        destinationBinCode: normalized,
      },
    });
  }

  async function onSubmitBinTransfer(destinationBinOverride) {
    if (!selectedBinTransferQuant) return;
    const normalizedQuantity = binTransferQuantity.trim();
    const normalizedFromBin = binTransferSourceBinCode.trim().toUpperCase();
    const normalizedToBin = (destinationBinOverride ?? binTransferToBinCode).trim().toUpperCase();

    setWorking("submit-bin-transfer");
    setBinTransferFeedback(null);
    try {
      const result = await transferService.executeBinTransfer({
        from_bin_code: normalizedFromBin,
        to_bin_code: normalizedToBin,
        material_code: selectedBinTransferQuant.material_code,
        quantity: Number(normalizedQuantity),
        uom: selectedBinTransferQuant.uom,
        batch_code: selectedBinTransferQuant.batch_code ?? undefined,
        su_no: selectedBinTransferQuant.su_no ?? undefined,
        movement_code: "WMSD-311",
      });

      setLastBinTransferResult(result);
      setBinTransferSourceQuants((current) =>
        applyTransferredQuantityToQuants(current, selectedBinTransferQuant.id, Number(normalizedQuantity))
      );
      removeTransferDraft("Bin-to-Bin Transfer", normalizedFromBin || selectedBinTransferQuant.bin_code || String(selectedBinTransferQuant.id));
      setSelectedBinTransferQuantId("");
      setBinTransferQuantity("");
      setBinTransferToBinCode("");
      toast.success("Bin transfer completed.");
    } catch (err) {
      setBinTransferFeedback({ type: "error", text: renderError(err, "Bin transfer failed") });
    } finally {
      setWorking(null);
    }
  }

  const selectedStorageLocationTransferQuant = useMemo(() => {
    return storageLocationTransferSourceQuants.find((q) => q.id === selectedStorageLocationTransferQuantId) ?? null;
  }, [storageLocationTransferSourceQuants, selectedStorageLocationTransferQuantId]);

  const storageLocationTransferSourceBinOptions = binTransferSourceBinOptions;

  const selectedStorageLocationTransferSourceBin = useMemo(() => {
    const normalizedCode = storageLocationTransferSourceBinCode.trim().toUpperCase();
    if (!normalizedCode) return null;
    return knownTransferBins.get(normalizedCode) ?? buildTransferBinDetailsFromQuant(selectedStorageLocationTransferQuant ?? storageLocationTransferSourceQuants[0] ?? null);
  }, [knownTransferBins, selectedStorageLocationTransferQuant, storageLocationTransferSourceBinCode, storageLocationTransferSourceQuants]);

  const selectedStorageLocationTransferDestination = useMemo(() => {
    const normalizedCode = storageLocationTransferToBinCode.trim().toUpperCase();
    if (!normalizedCode) return null;
    return knownTransferBins.get(normalizedCode) ?? null;
  }, [knownTransferBins, storageLocationTransferToBinCode]);

  const storageLocationTransferDestinationBinOptions = useMemo(() => {
    const sourcePlant = selectedStorageLocationTransferQuant?.plant_code ?? storageLocationTransferSourceQuants[0]?.plant_code ?? selectedStorageLocationTransferSourceBin?.plant_code ?? null;
    const normalizedSource = storageLocationTransferSourceBinCode.trim().toUpperCase();

    return Array.from(knownTransferBins.values())
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => !sourcePlant || !bin.plant_code || bin.plant_code === sourcePlant)
      .sort((a, b) => a.bin_code.localeCompare(b.bin_code));
  }, [knownTransferBins, selectedStorageLocationTransferQuant, selectedStorageLocationTransferSourceBin, storageLocationTransferSourceBinCode, storageLocationTransferSourceQuants]);

  const suggestedStorageLocationDestinationBins = useMemo(() => {
    const sourcePlant = selectedStorageLocationTransferQuant?.plant_code ?? storageLocationTransferSourceQuants[0]?.plant_code ?? null;
    const normalizedSource = storageLocationTransferSourceBinCode.trim().toUpperCase();
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];

    return safeEmpty
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => !sourcePlant || !bin.plant_code || bin.plant_code === sourcePlant)
      .slice(0, 10);
  }, [emptyBins, selectedStorageLocationTransferQuant, storageLocationTransferSourceBinCode, storageLocationTransferSourceQuants]);

  function resetStorageLocationTransfer() {
    setStorageLocationTransferSourceStorageLocationCode("");
    setStorageLocationTransferDestinationStorageLocationCode("");
    setStorageLocationTransferSourceBinCode("");
    setStorageLocationTransferSourceQuants([]);
    setSelectedStorageLocationTransferQuantId("");
    setStorageLocationTransferQuantity("");
    setStorageLocationTransferToBinCode("");
    setStorageLocationTransferFeedback(null);
    setLastStorageLocationTransferResult(null);
  }

  async function loadStorageLocationTransferSourceQuants(binCode) {
    const normalizedBinCode = (binCode ?? storageLocationTransferSourceBinCode).trim().toUpperCase();
    if (!normalizedBinCode) {
      setStorageLocationTransferFeedback({ type: "error", text: "Enter or scan a source bin code first." });
      return;
    }
    setStorageLocationTransferSourceQuantsLoading(true);
    setStorageLocationTransferFeedback(null);
    try {
      const quants = await api.get(
        `/warehouse/inventory/quants?bin_code=${encodeURIComponent(normalizedBinCode)}&only_positive=true&limit=200`,
        { auth: true }
      );
      setStorageLocationTransferSourceBinCode(normalizedBinCode);
      setStorageLocationTransferSourceQuants(quants);
      if (!quants.length) {
        setStorageLocationTransferFeedback({ type: "error", text: `No available stock found in bin ${normalizedBinCode}.` });
      }
    } catch (err) {
      setStorageLocationTransferFeedback({ type: "error", text: renderError(err, "Unable to load stock.") });
    } finally {
      setStorageLocationTransferSourceQuantsLoading(false);
    }
  }

  function handleSelectStorageLocationTransferSourceBin(binCode) {
    const val = (binCode ?? "").trim().toUpperCase();
    setStorageLocationTransferSourceBinCode(val);
    void loadStorageLocationTransferSourceQuants(val);
  }

  function selectStorageLocationTransferSource(quant) {
    if (!quant) return;
    setSelectedStorageLocationTransferQuantId(quant.id);
    setStorageLocationTransferQuantity(String(quant.available_qty ?? ""));
    setStorageLocationTransferToBinCode("");
    persistTransferDraft({
      transactionType: "Storage Location Transfer",
      referenceNumber: storageLocationTransferSourceStorageLocationCode || storageLocationTransferSourceBinCode || String(quant.id),
      material: quant.material_code,
      currentStep: "Material selected",
      routePage: "storage-location-transfer",
      payload: {
        sourceStorageLocationCode: storageLocationTransferSourceStorageLocationCode,
        destinationStorageLocationCode: storageLocationTransferDestinationStorageLocationCode,
        sourceBinCode: storageLocationTransferSourceBinCode,
        selectedQuantId: quant.id,
        quantity: String(quant.available_qty ?? ""),
        destinationBinCode: "",
      },
    });
  }

  function handleStorageLocationTransferSourceBinScan(scannedValue) {
    const normalized = scannedValue.trim().toUpperCase();
    setStorageLocationTransferSourceBinCode(normalized);
    void loadStorageLocationTransferSourceQuants(normalized);
  }

  async function handleStorageLocationTransferDestinationScan(scannedValue) {
    if (!selectedStorageLocationTransferQuant) {
      setStorageLocationTransferFeedback({ type: "error", text: "Select a material from the source bin first." });
      return;
    }

    const normalized = scannedValue.trim().toUpperCase();
    if (!normalized) {
      setStorageLocationTransferFeedback({ type: "error", text: "Enter or scan a destination bin code first." });
      return;
    }

    if (normalized === storageLocationTransferSourceBinCode.trim().toUpperCase()) {
      setStorageLocationTransferFeedback({ type: "error", text: "Source bin and destination bin cannot be the same." });
      return;
    }

    try {
      const destination = await resolveTransferBin(normalized);
      if (!destination) {
        throw new Error("Unable to resolve destination bin.");
      }

      setStorageLocationTransferDestinationStorageLocationCode(destination.storage_location_code ?? "");
      setStorageLocationTransferToBinCode(destination.bin_code ?? normalized);
      persistTransferDraft({
        transactionType: "Storage Location Transfer",
        referenceNumber: storageLocationTransferSourceStorageLocationCode || storageLocationTransferSourceBinCode || String(selectedStorageLocationTransferQuant.id),
        material: selectedStorageLocationTransferQuant.material_code,
        currentStep: "Destination selected",
        routePage: "storage-location-transfer",
        payload: {
          sourceStorageLocationCode: storageLocationTransferSourceStorageLocationCode,
          destinationStorageLocationCode: destination.storage_location_code ?? "",
          sourceBinCode: storageLocationTransferSourceBinCode,
          selectedQuantId: selectedStorageLocationTransferQuant.id,
          quantity: storageLocationTransferQuantity,
          destinationBinCode: destination.bin_code ?? normalized,
        },
      });
    } catch (err) {
      setStorageLocationTransferFeedback({ type: "error", text: renderError(err, "Unable to resolve destination bin.") });
    }
  }

  async function onSubmitStorageLocationTransfer(destinationBinOverride) {
    if (!selectedStorageLocationTransferQuant) return;
    const normalizedQuantity = storageLocationTransferQuantity.trim();
    const normalizedFromBin = storageLocationTransferSourceBinCode.trim().toUpperCase();
    const normalizedToBin = (destinationBinOverride ?? storageLocationTransferToBinCode).trim().toUpperCase();

    setWorking("submit-storage-location-transfer");
    setStorageLocationTransferFeedback(null);
    try {
      const result = await transferService.executeStorageLocationTransfer({
        from_storage_location_code: storageLocationTransferSourceStorageLocationCode.trim().toUpperCase(),
        to_storage_location_code: storageLocationTransferDestinationStorageLocationCode.trim().toUpperCase(),
        from_bin_code: normalizedFromBin,
        to_bin_code: normalizedToBin,
        material_code: selectedStorageLocationTransferQuant.material_code,
        quantity: Number(normalizedQuantity),
        uom: selectedStorageLocationTransferQuant.uom,
        batch_code: selectedStorageLocationTransferQuant.batch_code ?? undefined,
        su_no: selectedStorageLocationTransferQuant.su_no ?? undefined,
        movement_code: "WMSD-313",
      });

      setLastStorageLocationTransferResult(result);
      setStorageLocationTransferSourceQuants((current) =>
        applyTransferredQuantityToQuants(current, selectedStorageLocationTransferQuant.id, Number(normalizedQuantity))
      );
      removeTransferDraft("Storage Location Transfer", storageLocationTransferSourceStorageLocationCode || normalizedFromBin || String(selectedStorageLocationTransferQuant.id));
      setSelectedStorageLocationTransferQuantId("");
      setStorageLocationTransferQuantity("");
      setStorageLocationTransferToBinCode("");
      toast.success("Storage location transfer completed.");
    } catch (err) {
      setStorageLocationTransferFeedback({ type: "error", text: renderError(err, "Storage location transfer failed") });
    } finally {
      setWorking(null);
    }
  }

  const plantTransferSourceCandidates = useMemo(() => {
    const normalizedQuery = plantTransferMaterialQuery.trim().toLowerCase();
    const candidates = inventoryQuants
      .filter((quant) => quant.bin_code && Number.parseFloat(quant.available_qty) > 0)
      .sort((a, b) => a.material_code.localeCompare(b.material_code));
    if (!normalizedQuery) return candidates.slice(0, 8);
    return candidates.filter((q) => q.material_code.toLowerCase().includes(normalizedQuery)).slice(0, 12);
  }, [inventoryQuants, plantTransferMaterialQuery]);

  const selectedPlantTransferQuant = useMemo(() => {
    return plantTransferSourceCandidates.find((q) => q.id === selectedPlantTransferQuantId) ?? null;
  }, [plantTransferSourceCandidates, selectedPlantTransferQuantId]);

  const suggestedPlantTransferBins = useMemo(() => {
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];
    if (!selectedPlantTransferQuant?.plant_code) return safeEmpty.slice(0, 6);
    return safeEmpty.filter((b) => b.plant_code && b.plant_code !== selectedPlantTransferQuant.plant_code).slice(0, 6);
  }, [emptyBins, selectedPlantTransferQuant]);

  const selectedPlantTransferDestination = useMemo(() => {
    return knownTransferBins.get(plantTransferToBinCode.trim().toUpperCase()) ?? null;
  }, [knownTransferBins, plantTransferToBinCode]);

  async function handleOpenPlantTransferDocument(document) {
    setWorking(`plant-transfer-${document.id}`);
    try {
      const items = await transferService.getPlantTransferItems(document.id);
      setSelectedPlantTransfer(document);
      setSelectedPlantTransferItems(items);
    } catch (err) {
      toast.error(renderError(err, "Failed to load transfer items"));
    } finally {
      setWorking(null);
    }
  }

  async function handleStartNewPlantTransfer() {
    setSelectedPlantTransfer(null);
    setSelectedPlantTransferItems([]);
    setPlantTransferFromBinCode("");
    setPlantTransferToBinCode("");
    setPlantTransferQuantity("");
    setPlantTransferFeedback(null);
  }

  async function onSubmitPlantTransfer() {
    if (!selectedPlantTransferQuant) return;
    setWorking("submit-plant-transfer");
    setPlantTransferFeedback(null);
    try {
      await transferService.createPlantTransfer({
        from_bin_code: plantTransferFromBinCode,
        to_bin_code: plantTransferToBinCode,
        items: [{
          material_code: selectedPlantTransferQuant.material_code,
          quantity: Number(plantTransferQuantity),
          uom: selectedPlantTransferQuant.uom,
          batch_code: selectedPlantTransferQuant.batch_code ?? undefined,
        }],
        reference_no: plantTransferReferenceNo.trim() || undefined,
        remarks: plantTransferRemarks.trim() || undefined,
      });
      toast.success("Plant transfer request created.");
      await loadReferenceData();
      handleStartNewPlantTransfer();
    } catch (err) {
      setPlantTransferFeedback({ type: "error", text: renderError(err, "Failed to submit plant transfer") });
    } finally {
      setWorking(null);
    }
  }

  useEffect(() => {
    if (!draftId || !draftUserId) return;

    if (activePage === "bin-transfer") {
      const draft = [binTransferSourceBinCode, ...binTransferSourceQuants.map((q) => q.bin_code), selectedBinTransferQuant?.bin_code, selectedBinTransferQuant?.id]
        .filter(Boolean)
        .map((reference) => getWorkspaceDraft(draftUserId, "Bin-to-Bin Transfer", String(reference)))
        .find((entry) => entry?.id === draftId);
      if (!draft?.payload) return;
      const payload = draft.payload;
      setBinTransferSourceBinCode(payload.sourceBinCode ?? "");
      setSelectedBinTransferQuantId(payload.selectedQuantId ?? "");
      setBinTransferQuantity(payload.quantity ?? "");
      setBinTransferToBinCode(payload.destinationBinCode ?? "");
      if (payload.sourceBinCode) void loadBinTransferSourceQuants(payload.sourceBinCode);
      setBinTransferFeedback({ type: "success", text: `Draft resumed: ${draft.currentStep}.` });
      return;
    }

    if (activePage === "storage-location-transfer") {
      const draft = [
        storageLocationTransferSourceStorageLocationCode,
        storageLocationTransferSourceBinCode,
        selectedStorageLocationTransferQuant?.id,
      ]
        .filter(Boolean)
        .map((reference) => getWorkspaceDraft(draftUserId, "Storage Location Transfer", String(reference)))
        .find((entry) => entry?.id === draftId);
      if (!draft?.payload) return;
      const payload = draft.payload;
      setStorageLocationTransferSourceStorageLocationCode(payload.sourceStorageLocationCode ?? "");
      setStorageLocationTransferDestinationStorageLocationCode(payload.destinationStorageLocationCode ?? "");
      setStorageLocationTransferSourceBinCode(payload.sourceBinCode ?? "");
      setSelectedStorageLocationTransferQuantId(payload.selectedQuantId ?? "");
      setStorageLocationTransferQuantity(payload.quantity ?? "");
      setStorageLocationTransferToBinCode(payload.destinationBinCode ?? "");
      if (payload.sourceBinCode) void loadStorageLocationTransferSourceQuants(payload.sourceBinCode);
      setStorageLocationTransferFeedback({ type: "success", text: `Draft resumed: ${draft.currentStep}.` });
    }
  }, [activePage, draftId, draftUserId]);

  useEffect(() => {
    const persistCurrentTransferDraft = () => {
      if (activePage === "bin-transfer" && selectedBinTransferQuant) {
        persistTransferDraft({
          transactionType: "Bin-to-Bin Transfer",
          referenceNumber: binTransferSourceBinCode || selectedBinTransferQuant.bin_code || String(selectedBinTransferQuant.id),
          material: selectedBinTransferQuant.material_code,
          currentStep: binTransferToBinCode ? "Ready to transfer" : "Material selected",
          routePage: "bin-transfer",
          payload: {
            sourceBinCode: binTransferSourceBinCode,
            selectedQuantId: selectedBinTransferQuant.id,
            quantity: binTransferQuantity,
            destinationBinCode: binTransferToBinCode,
          },
        });
      }

      if (activePage === "storage-location-transfer" && selectedStorageLocationTransferQuant) {
        persistTransferDraft({
          transactionType: "Storage Location Transfer",
          referenceNumber: storageLocationTransferSourceStorageLocationCode || storageLocationTransferSourceBinCode || String(selectedStorageLocationTransferQuant.id),
          material: selectedStorageLocationTransferQuant.material_code,
          currentStep: storageLocationTransferToBinCode ? "Ready to transfer" : "Material selected",
          routePage: "storage-location-transfer",
          payload: {
            sourceStorageLocationCode: storageLocationTransferSourceStorageLocationCode,
            destinationStorageLocationCode: storageLocationTransferDestinationStorageLocationCode,
            sourceBinCode: storageLocationTransferSourceBinCode,
            selectedQuantId: selectedStorageLocationTransferQuant.id,
            quantity: storageLocationTransferQuantity,
            destinationBinCode: storageLocationTransferToBinCode,
          },
        });
      }
    };

    const handleBeforeUnload = () => persistCurrentTransferDraft();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") persistCurrentTransferDraft();
    };
    const handleOffline = () => persistCurrentTransferDraft();

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    activePage,
    binTransferQuantity,
    binTransferSourceBinCode,
    binTransferToBinCode,
    draftUserId,
    selectedBinTransferQuant,
    selectedStorageLocationTransferQuant,
    storageLocationTransferDestinationStorageLocationCode,
    storageLocationTransferQuantity,
    storageLocationTransferSourceBinCode,
    storageLocationTransferSourceStorageLocationCode,
    storageLocationTransferToBinCode,
  ]);

  function handleTransferViewChange(view, title) {
    onViewChange?.(view, title ?? null);
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted-copy animate-pulse">Loading transfer operations...</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {activePage === "bin-transfer" ? (
        <BinTransferInboundView
          sourceBinCode={binTransferSourceBinCode}
          sourceBinOptions={binTransferSourceBinOptions}
          sourceQuants={binTransferSourceQuants}
          sourceQuantsLoading={binTransferSourceQuantsLoading}
          selectedQuant={selectedBinTransferQuant}
          selectedQuantId={selectedBinTransferQuantId}
          transferQuantity={binTransferQuantity}
          destinationBinCode={binTransferToBinCode}
          destinationBinOptions={binTransferDestinationBinOptions}
          suggestedDestinationBins={binTransferSuggestedDestinationBins}
          feedback={binTransferFeedback}
          lastTransferResult={lastBinTransferResult}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          onSourceBinCodeChange={setBinTransferSourceBinCode}
          onSelectSourceBin={handleSelectBinTransferSourceBin}
          onCommitSourceBin={() => void loadBinTransferSourceQuants()}
          onOpenSourceBinScanner={() => setCameraScanTarget("bin-transfer-source-bin")}
          onSelectQuant={selectBinTransferSource}
          onTransferQuantityChange={setBinTransferQuantity}
          onDestinationBinCodeChange={setBinTransferToBinCode}
          onSelectDestinationBin={setBinTransferToBinCode}
          onOpenDestinationBinScanner={() => setCameraScanTarget("bin-transfer-dest-bin")}
          onExecuteTransfer={() => void onSubmitBinTransfer()}
          onReset={resetBinTransfer}
          onViewChange={handleTransferViewChange}
        />
      ) : null}

      {activePage === "plant-transfer" ? (
        <PlantTransferInboundView
          plantTransfers={plantTransfers}
          plantTransferSourceCandidates={plantTransferSourceCandidates}
          selectedPlantTransfer={selectedPlantTransfer}
          selectedPlantTransferItems={selectedPlantTransferItems}
          selectedPlantTransferQuant={selectedPlantTransferQuant}
          selectedPlantTransferQuantId={selectedPlantTransferQuantId}
          plantTransferMaterialQuery={plantTransferMaterialQuery}
          plantTransferQuantity={plantTransferQuantity}
          plantTransferFromBinCode={plantTransferFromBinCode}
          plantTransferToBinCode={plantTransferToBinCode}
          plantTransferReferenceNo={plantTransferReferenceNo}
          plantTransferRemarks={plantTransferRemarks}
          plantTransferFeedback={plantTransferFeedback}
          suggestedDestinationBins={suggestedPlantTransferBins}
          selectedDestinationBin={selectedPlantTransferDestination}
          working={working}
          onOpenDocument={handleOpenPlantTransferDocument}
          onStartNew={handleStartNewPlantTransfer}
          onSelectQuant={(quant) => setSelectedPlantTransferQuantId(quant?.id ?? "")}
          onMaterialQueryChange={setPlantTransferMaterialQuery}
          onQuantityChange={setPlantTransferQuantity}
          onFromBinCodeChange={setPlantTransferFromBinCode}
          onToBinCodeChange={setPlantTransferToBinCode}
          onReferenceNoChange={setPlantTransferReferenceNo}
          onRemarksChange={setPlantTransferRemarks}
          onExecuteTransfer={() => void onSubmitPlantTransfer()}
          onViewChange={handleTransferViewChange}
        />
      ) : null}

      {activePage === "storage-location-transfer" ? (
        <StorageLocationTransferView
          sourceStorageLocationCode={storageLocationTransferSourceStorageLocationCode}
          destinationStorageLocationCode={storageLocationTransferDestinationStorageLocationCode}
          sourceBinCode={storageLocationTransferSourceBinCode}
          sourceBinOptions={storageLocationTransferSourceBinOptions}
          sourceQuants={storageLocationTransferSourceQuants}
          sourceQuantsLoading={storageLocationTransferSourceQuantsLoading}
          selectedQuant={selectedStorageLocationTransferQuant}
          selectedQuantId={selectedStorageLocationTransferQuantId}
          transferQuantity={storageLocationTransferQuantity}
          destinationBinCode={storageLocationTransferToBinCode}
          destinationBinOptions={storageLocationTransferDestinationBinOptions}
          suggestedDestinationBins={suggestedStorageLocationDestinationBins}
          selectedSourceBin={selectedStorageLocationTransferSourceBin}
          selectedDestinationBin={selectedStorageLocationTransferDestination}
          feedback={storageLocationTransferFeedback}
          lastTransferResult={lastStorageLocationTransferResult}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          onSourceStorageLocationCodeChange={setStorageLocationTransferSourceStorageLocationCode}
          onDestinationStorageLocationCodeChange={setStorageLocationTransferDestinationStorageLocationCode}
          onSourceBinCodeChange={setStorageLocationTransferSourceBinCode}
          onSelectSourceBin={handleSelectStorageLocationTransferSourceBin}
          onCommitSourceBin={() => void loadStorageLocationTransferSourceQuants()}
          onOpenSourceBinScanner={() => setCameraScanTarget("storage-location-transfer-source-bin")}
          onSelectQuant={selectStorageLocationTransferSource}
          onTransferQuantityChange={setStorageLocationTransferQuantity}
          onDestinationBinCodeChange={setStorageLocationTransferToBinCode}
          onSelectDestinationBin={setStorageLocationTransferToBinCode}
          onOpenDestinationBinScanner={() => setCameraScanTarget("storage-location-transfer-dest-bin")}
          onExecuteTransfer={() => void onSubmitStorageLocationTransfer()}
          onReset={resetStorageLocationTransfer}
          onViewChange={handleTransferViewChange}
        />
      ) : null}

      <CameraQrModal
        open={Boolean(cameraScanTarget)}
        title={
          cameraScanTarget === "bin-transfer-source-bin"
            ? "Scan Source Bin"
            : cameraScanTarget === "bin-transfer-dest-bin"
              ? "Scan Destination Bin"
              : cameraScanTarget === "storage-location-transfer-source-bin"
                ? "Scan Source Bin"
                : "Scan Destination Bin"
        }
        description="Use your device camera to scan the QR code."
        onClose={() => setCameraScanTarget(null)}
        onDetected={(value) => {
          const target = cameraScanTarget;
          setCameraScanTarget(null);
          if (!value || !target) return;
          if (target === "bin-transfer-source-bin") {
            handleBinTransferSourceBinScan(value);
          } else if (target === "bin-transfer-dest-bin") {
            handleBinTransferDestinationBinScan(value);
          } else if (target === "storage-location-transfer-source-bin") {
            handleStorageLocationTransferSourceBinScan(value);
          } else if (target === "storage-location-transfer-dest-bin") {
            void handleStorageLocationTransferDestinationScan(value);
          }
        }}
      />
    </div>
  );
}
