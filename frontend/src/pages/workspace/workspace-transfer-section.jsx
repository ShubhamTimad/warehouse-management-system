import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import { api } from "@/lib/api";
import { PageLoader } from "@/components/ui/page-loader";
import { BinTransferInboundView } from "@/features/transfer/bin-transfer-view";
import { StorageLocationTransferView } from "@/features/transfer/storage-location-transfer-view";
import { PlantTransferInboundView } from "@/features/transfer/plant-transfer-view";
import { WarehouseTransferInboundView } from "@/features/transfer/warehouse-transfer-view";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import { parseScannedQrText } from "@/utils/qr-scan-parser";
import { draftService, inventoryService, transferService } from "@/services";
import { useRef } from "react";
import {
  buildTransferBinDetailsFromQuant,
  buildTransferBinDetailsFromLookup,
  applyTransferredQuantityToQuants,
  renderError,
  resolveAllowedWarehouseCodes,
} from "@/pages/workspace/workspace-helpers";

function normalizePlantCode(raw) {
  if (!raw) return "";
  const s = String(raw).trim().toUpperCase();
  if (s === "PL_TEST" || s === "TEST" || s === "PLANT_TEST") return "";
  if (s === "P01" || s === "P1" || s === "PLANT01" || s === "PLANT-01" || s === "PLANT-1") return "PLANT-01";
  if (s === "P02" || s === "P2" || s === "PLANT02" || s === "PLANT-02" || s === "PLANT-2") return "PLANT-02";
  if (s === "P03" || s === "P3" || s === "PLANT03" || s === "PLANT-03" || s === "PLANT-3") return "PLANT-03";
  return s;
}

export function WorkspaceTransferSection({
  activePage,
  activeWarehouseCode = "",
  onViewChange,
  draftId,
  draftUserId,
  onDraftsChange,
  navResetKey,
  onNavigateToBinStock: _onNavigateToBinStock,
  initialFromDate = "",
  initialToDate = "",
}) {
  const auth = useAuth();

  const canConfirmTasks = auth.permissions.includes("warehouse_ops.tasks.confirm");
  const canViewInventory = auth.permissions.includes("warehouse_ops.inventory.view");

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);
  const [cameraScanTarget, setCameraScanTarget] = useState(null);

  useEffect(() => {
    setBinTransferSourceBinCode("");
    setBinTransferToBinCode("");
    setBinTransferQuantity("");
    setBinTransferFeedback(null);
    setLastBinTransferResult(null);
    onViewChange?.("list", null);
  }, [activePage, navResetKey]);

  const [emptyBins, setEmptyBins] = useState([]);
  const [inventoryQuants, setInventoryQuants] = useState([]);
  const [resolvedTransferBins, setResolvedTransferBins] = useState({});

  const [binTransferSourceBinCode, setBinTransferSourceBinCode] = useState("");
  const [binTransferSourceQuants, setBinTransferSourceQuants] = useState([]);
  const [binTransferSourceQuantsLoading, setBinTransferSourceQuantsLoading] = useState(false);
  const [selectedBinTransferQuantId, setSelectedBinTransferQuantId] = useState("");
  const [binTransferQuantity, setBinTransferQuantity] = useState("");
  const [binTransferToBinCode, setBinTransferToBinCode] = useState("");
  const [binTransferLockedSerials, setBinTransferLockedSerials] = useState([]);
  const [binTransferAvailableSerials, setBinTransferAvailableSerials] = useState([]);
  const [storageLocationTransferAvailableSerials, setStorageLocationTransferAvailableSerials] = useState([]);
  const [binTransferCameraScanCode, setBinTransferCameraScanCode] = useState(null);
  const [binTransferFeedback, setBinTransferFeedback] = useState(null);
  const [lastBinTransferResult, setLastBinTransferResult] = useState(null);
  const [binTransferBackendDrafts, setBackendDrafts] = useState([]);
  const lastRestoredBinTransferRef = useRef(false);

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
  const [binTransfers, setBinTransfers] = useState([]);
  const [storageLocationTransfers, setStorageLocationTransfers] = useState([]);
  const [binTransfersLoading, setBinTransfersLoading] = useState(false);
  const [storageLocationTransfersLoading, setStorageLocationTransfersLoading] = useState(false);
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

  const [allPlants, setAllPlants] = useState([]);
  const [allWarehouses, setAllWarehouses] = useState([]);

  // Auto-dismiss feedback banners after 3 seconds
  useEffect(() => {
    if (!storageLocationTransferFeedback) return;
    const timer = setTimeout(() => {
      setStorageLocationTransferFeedback(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [storageLocationTransferFeedback]);

  useEffect(() => {
    if (!binTransferFeedback) return;
    const timer = setTimeout(() => {
      setBinTransferFeedback(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [binTransferFeedback]);

  useEffect(() => {
    if (!plantTransferFeedback) return;
    const timer = setTimeout(() => {
      setPlantTransferFeedback(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [plantTransferFeedback]);
  const [allStorageLocations, setAllStorageLocations] = useState([]);
  const [warehouseTransfers, setWarehouseTransfers] = useState([]);
  const [selectedWarehouseTransfer, setSelectedWarehouseTransfer] = useState(null);
  const [selectedWarehouseTransferItems, setSelectedWarehouseTransferItems] = useState([]);
  const [warehouseTransferMaterialQuery, setWarehouseTransferMaterialQuery] = useState("");
  const [selectedWarehouseTransferQuantId, setSelectedWarehouseTransferQuantId] = useState("");
  const [warehouseTransferQuantity, setWarehouseTransferQuantity] = useState("");
  const [warehouseTransferFromBinCode, setWarehouseTransferFromBinCode] = useState("");
  const [warehouseTransferToBinCode, setWarehouseTransferToBinCode] = useState("");
  const [warehouseTransferReferenceNo, setWarehouseTransferReferenceNo] = useState("");
  const [warehouseTransferRemarks, setWarehouseTransferRemarks] = useState("");
  const [warehouseTransferFeedback, setWarehouseTransferFeedback] = useState(null);

  async function loadReferenceData() {
    try {
      const [quants, empty, plantsRes, draftsRes, whTransfersRes, warehousesRes, grOptionsRes, storageLocsRes, binTransfersRes, slTransfersRes, orgUnitsRes] = await Promise.all([
        inventoryService.getInventoryQuants({ limit: 1000, only_positive: true }),
        inventoryService.getEmptyBins(2000),
        transferService.getPlantTransfers(200).catch(() => []),
        draftService.getDrafts("BIN_TRANSFER").catch(() => []),
        api.get("/warehouse/transfers/plant-to-plant?limit=200", { auth: true }).catch(() => []),
        api.get("/admin/warehouses?limit=200", { auth: true }).catch(() => []),
        api.get("/warehouse/goods-receipts/form-options", { auth: true }).catch(() => null),
        api.get("/admin/storage-locations?limit=200", { auth: true }).catch(() => []),
        transferService.getBinTransfers(200).catch((err) => {
          console.error("Failed to load bin transfers", err);
          return [];
        }),
        transferService.getStorageLocationTransfers(200).catch((err) => {
          console.error("Failed to load storage-location transfers", err);
          return [];
        }),
        api.get("/org-units?type=PLANT", { auth: true }).catch(() => []),
      ]);
      const safeQuants = Array.isArray(quants)
        ? quants
        : Array.isArray(quants?.items)
        ? quants.items
        : Array.isArray(quants?.data)
        ? quants.data
        : [];
      const safeEmpty = Array.isArray(empty)
        ? empty
        : Array.isArray(empty?.items)
        ? empty.items
        : Array.isArray(empty?.data)
        ? empty.data
        : [];
      const safePlants = Array.isArray(plantsRes)
        ? plantsRes
        : Array.isArray(plantsRes?.items)
        ? plantsRes.items
        : Array.isArray(plantsRes?.data)
        ? plantsRes.data
        : [];
      const safeWhTransfers = Array.isArray(whTransfersRes)
        ? whTransfersRes
        : Array.isArray(whTransfersRes?.items)
        ? whTransfersRes.items
        : Array.isArray(whTransfersRes?.data)
        ? whTransfersRes.data
        : safePlants;
      const safeBinTransfers = Array.isArray(binTransfersRes)
        ? binTransfersRes
        : Array.isArray(binTransfersRes?.items)
        ? binTransfersRes.items
        : Array.isArray(binTransfersRes?.data)
        ? binTransfersRes.data
        : [];
      const safeSlTransfers = Array.isArray(slTransfersRes)
        ? slTransfersRes
        : Array.isArray(slTransfersRes?.items)
        ? slTransfersRes.items
        : Array.isArray(slTransfersRes?.data)
        ? slTransfersRes.data
        : [];

      setInventoryQuants(safeQuants);
      setEmptyBins(safeEmpty);
      setPlantTransfers(safePlants);
      setWarehouseTransfers(safeWhTransfers);
      setBinTransfers(safeBinTransfers);
      setStorageLocationTransfers(safeSlTransfers);
      const whList = Array.isArray(warehousesRes?.items)
        ? warehousesRes.items
        : Array.isArray(warehousesRes)
        ? warehousesRes
        : Array.isArray(grOptionsRes?.warehouses)
        ? grOptionsRes.warehouses
        : [];
      setAllWarehouses(whList);
      
      const plantsMap = new Map();
      const isTestPlant = (code, name) => {
        const c = String(code || "").trim().toUpperCase();
        const n = String(name || "").trim().toLowerCase();
        return c === "PL_TEST" || c === "TEST" || c === "PLANT_TEST" || n.includes("test plant");
      };
      const addPlant = (code, name, id) => {
        const c = String(code || "").trim().toUpperCase();
        if (c && !isTestPlant(code, name) && !plantsMap.has(c)) {
          plantsMap.set(c, { id: id || c, code: c, plant_code: c, name: name || c, plant_name: name || c });
        }
      };
      const orgPlants = Array.isArray(orgUnitsRes?.items) ? orgUnitsRes.items : Array.isArray(orgUnitsRes) ? orgUnitsRes : [];
      orgPlants.forEach((p) => addPlant(p.code || p.plant_code, p.name || p.plant_name, p.id));
      if (Array.isArray(grOptionsRes?.plants)) {
        grOptionsRes.plants.forEach((p) => addPlant(p.code || p.plant_code, p.name || p.plant_name, p.id));
      }
      whList.forEach((w) => {
        if (w.plant_code || w.plant?.code) addPlant(w.plant_code || w.plant?.code, w.plant?.name || w.plant_code, w.plant_id);
      });
      // Ensure baseline plants exist so inter-plant transfer target options are always available
      if (!plantsMap.has("PLANT-01") && !plantsMap.has("P01") && !plantsMap.has("ENP-P01")) {
        addPlant("PLANT-01", "Main Industrial Manufacturing Plant", 1);
      }
      if (!plantsMap.has("PLANT-02") && !plantsMap.has("P02") && !plantsMap.has("ENP-P02")) {
        addPlant("PLANT-02", "Secondary Industrial Manufacturing Plant", 3);
      }
      setAllPlants(Array.from(plantsMap.values()));

      const slocs = Array.isArray(storageLocsRes?.items) ? storageLocsRes.items : Array.isArray(storageLocsRes) ? storageLocsRes : [];
      setAllStorageLocations(slocs);
      setBackendDrafts(Array.isArray(draftsRes) ? draftsRes : Array.isArray(draftsRes?.items) ? draftsRes.items : []);
    } catch (err) {
      toast.error(renderError(err, "Failed to load reference data"));
    }
  }

  async function refreshBinTransfers() {
    setBinTransfersLoading(true);
    try {
      const rows = await transferService.getBinTransfers(200);
      const safeRows = Array.isArray(rows)
        ? rows
        : Array.isArray(rows?.items)
        ? rows.items
        : Array.isArray(rows?.data)
        ? rows.data
        : [];
      setBinTransfers(safeRows);
    } catch (err) {
      console.error(err);
      toast.error(renderError(err, "Failed to refresh bin transfers"));
    } finally {
      setBinTransfersLoading(false);
    }
  }

  async function refreshStorageLocationTransfers() {
    setStorageLocationTransfersLoading(true);
    try {
      const rows = await transferService.getStorageLocationTransfers(200);
      const safeRows = Array.isArray(rows)
        ? rows
        : Array.isArray(rows?.items)
        ? rows.items
        : Array.isArray(rows?.data)
        ? rows.data
        : [];
      setStorageLocationTransfers(safeRows);
    } catch (err) {
      toast.error(renderError(err, "Failed to refresh storage-location transfers"));
    } finally {
      setStorageLocationTransfersLoading(false);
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

  const assignedWarehouseCode = (activeWarehouseCode || "").trim().toUpperCase();

  const allowedWarehouseCodes = useMemo(
    () =>
      resolveAllowedWarehouseCodes({
        activeWarehouseCode,
        user: auth?.user,
      }),
    [activeWarehouseCode, auth?.user],
  );

  const allowedPlantCodes = useMemo(() => {
    if (auth?.user?.plant_scope_all === false && Array.isArray(auth?.user?.plants)) {
      return new Set(
        auth.user.plants
          .map((plant) => normalizePlantCode(plant.code || plant.plant_code))
          .filter(Boolean),
      );
    }
    return null;
  }, [auth?.user]);

  const roleWarehouseCodes = useMemo(() => {
    if (
      auth?.user?.warehouse_scope_all === false &&
      Array.isArray(auth?.user?.warehouses) &&
      auth.user.warehouses.length
    ) {
      return new Set(
        auth.user.warehouses
          .map((warehouse) =>
            String(warehouse.warehouse_code || warehouse.code || "")
              .trim()
              .toUpperCase(),
          )
          .filter(Boolean),
      );
    }
    return null;
  }, [auth?.user]);

  const warehousesById = useMemo(() => {
    const map = new Map();
    (allWarehouses || []).forEach((warehouse) => {
      if (warehouse?.id == null) return;
      const plantFromList = (allPlants || []).find(
        (plant) =>
          plant.id === warehouse.plant_id ||
          String(plant.code || "").trim().toUpperCase() ===
            String(warehouse.plant_code || "").trim().toUpperCase(),
      );
      map.set(String(warehouse.id), {
        warehouse_code: String(warehouse.warehouse_code || warehouse.code || "")
          .trim()
          .toUpperCase(),
        plant_code: String(
          warehouse.plant_code || plantFromList?.code || "",
        )
          .trim()
          .toUpperCase(),
        plant_id: warehouse.plant_id ?? plantFromList?.id ?? null,
      });
    });
    return map;
  }, [allPlants, allWarehouses]);

  const assignedPlantCode = useMemo(() => {
    if (!assignedWarehouseCode) return "";
    const matched = (allWarehouses || []).find(
      (w) =>
        (w.warehouse_code || w.code || "").trim().toUpperCase() ===
        assignedWarehouseCode,
    );
    if (!matched) return "";
    const fromMap = warehousesById.get(String(matched.id));
    return (
      fromMap?.plant_code ||
      String(matched.plant_code || "").trim().toUpperCase()
    );
  }, [allWarehouses, assignedWarehouseCode, warehousesById]);

  const scopedStorageLocations = useMemo(() => {
    const rows = Array.isArray(allStorageLocations) ? allStorageLocations : [];
    return rows
      .map((sl) => {
        const fromWh = warehousesById.get(String(sl.warehouse_id));
        const warehouse_code = String(
          sl.warehouse_code || sl.warehouse?.warehouse_code || fromWh?.warehouse_code || "",
        )
          .trim()
          .toUpperCase();
        const plant_code = String(
          sl.plant_code || sl.plant?.code || fromWh?.plant_code || "",
        )
          .trim()
          .toUpperCase();
        return {
          ...sl,
          warehouse_code,
          plant_code,
          storage_location_code: sl.storage_location_code || sl.code,
          storage_location_name: sl.storage_location_name || sl.name,
        };
      })
      .filter((sl) => {
        if (allowedWarehouseCodes) {
          if (!sl.warehouse_code || !allowedWarehouseCodes.has(sl.warehouse_code)) {
            return false;
          }
        }
        if (allowedPlantCodes) {
          if (sl.plant_code && !allowedPlantCodes.has(sl.plant_code)) {
            return false;
          }
        }
        if (assignedPlantCode && sl.plant_code && sl.plant_code !== assignedPlantCode) {
          return false;
        }
        return true;
      });
  }, [
    allStorageLocations,
    allowedPlantCodes,
    allowedWarehouseCodes,
    assignedPlantCode,
    warehousesById,
  ]);

  function binMatchesAssignedWarehouse(binOrQuant) {
    if (!assignedWarehouseCode) return true;
    const code = String(
      binOrQuant?.warehouse_code || binOrQuant?.warehouseCode || "",
    )
      .trim()
      .toUpperCase();
    return Boolean(code) && code === assignedWarehouseCode;
  }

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

  const selectedBinTransferSourceBin = useMemo(() => {
    if (!binTransferSourceBinCode) return null;
    const binCode = binTransferSourceBinCode.trim().toUpperCase();

    if (binTransferSourceQuants.length && binTransferSourceQuants[0].bin_code === binCode) {
      return buildTransferBinDetailsFromQuant(binTransferSourceQuants[0]);
    }

    const quantMatch = inventoryQuants.find((q) => q.bin_code === binCode);
    if (quantMatch) return buildTransferBinDetailsFromQuant(quantMatch);

    const resolvedMatch = resolvedTransferBins[binCode] || knownTransferBins.get(binCode);
    if (resolvedMatch) return buildTransferBinDetailsFromLookup(resolvedMatch);

    const emptyMatch = Array.isArray(emptyBins) ? emptyBins.find((b) => b.bin_code === binCode) : null;
    if (emptyMatch) return buildTransferBinDetailsFromLookup(emptyMatch);

    return null;
  }, [binTransferSourceBinCode, binTransferSourceQuants, inventoryQuants, resolvedTransferBins, knownTransferBins, emptyBins]);

  const selectedBinTransferDestination = useMemo(() => {
    if (!binTransferToBinCode) return null;
    const binCode = binTransferToBinCode.trim().toUpperCase();

    const emptyMatch = Array.isArray(emptyBins) ? emptyBins.find((b) => b.bin_code === binCode) : null;
    if (emptyMatch) return buildTransferBinDetailsFromLookup(emptyMatch);

    const resolvedMatch = resolvedTransferBins[binCode] || knownTransferBins.get(binCode);
    if (resolvedMatch) return buildTransferBinDetailsFromLookup(resolvedMatch);

    const quantMatch = inventoryQuants.find((q) => q.bin_code === binCode);
    if (quantMatch) return buildTransferBinDetailsFromQuant(quantMatch);

    return null;
  }, [binTransferToBinCode, emptyBins, resolvedTransferBins, knownTransferBins, inventoryQuants]);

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
    let filtered = occupiedBinSummaries.filter((summary) => {
      if (!assignedWarehouseCode || assignedWarehouseCode === "ALL") return true;
      return (
        String(summary.warehouseCode || "")
          .trim()
          .toUpperCase() === assignedWarehouseCode
      );
    });
    if (filtered.length === 0 && occupiedBinSummaries.length > 0) {
      filtered = occupiedBinSummaries;
    }
    return filtered.map((summary) => ({
      bin_code: summary.binCode,
      warehouse_code: summary.warehouseCode === "-" ? null : summary.warehouseCode,
      plant_code: summary.plantCode === "-" ? null : summary.plantCode,
      storage_location_code: summary.storageLocationCode === "-" ? null : summary.storageLocationCode,
      storage_type_code: summary.storageTypeCode === "-" ? null : summary.storageTypeCode,
      stock_positions: summary.stockPositions,
    }));
  }, [occupiedBinSummaries, assignedWarehouseCode]);

  const storageLocationTransferSourceBinOptions = useMemo(() => {
    let filtered = (binTransferSourceBinOptions || []).filter((bin) => {
      const wh = String(bin.warehouse_code || "").trim().toUpperCase();
      const plant = String(bin.plant_code || "").trim().toUpperCase();
      if (assignedWarehouseCode && assignedWarehouseCode !== "ALL" && wh && wh !== assignedWarehouseCode) return false;
      if (assignedPlantCode && assignedPlantCode !== "ALL" && plant && plant !== assignedPlantCode) return false;
      return true;
    });
    if (filtered.length === 0 && (binTransferSourceBinOptions || []).length > 0) {
      filtered = binTransferSourceBinOptions;
    }
    return filtered;
  }, [assignedPlantCode, assignedWarehouseCode, binTransferSourceBinOptions]);

  const binTransferDestinationBinOptions = useMemo(() => {
    const sourceWarehouse =
      selectedBinTransferQuant?.warehouse_code ??
      binTransferSourceQuants[0]?.warehouse_code ??
      selectedBinTransferSourceBin?.warehouse_code ??
      (assignedWarehouseCode !== "ALL" ? assignedWarehouseCode : null) ??
      null;
    const requiredWarehouse = (
      sourceWarehouse ||
      (assignedWarehouseCode !== "ALL" ? assignedWarehouseCode : "") ||
      ""
    )
      .trim()
      .toUpperCase();
    const sourceStorageLocation = (
      selectedBinTransferQuant?.storage_location_code ??
      binTransferSourceQuants[0]?.storage_location_code ??
      selectedBinTransferSourceBin?.storage_location_code ??
      ""
    )
      .trim()
      .toUpperCase();
    const normalizedSource = binTransferSourceBinCode.trim().toUpperCase();
    return Array.from(knownTransferBins.values())
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => {
        if (!requiredWarehouse || requiredWarehouse === "ALL") return true;
        return (
          String(bin.warehouse_code || "")
            .trim()
            .toUpperCase() === requiredWarehouse
        );
      })
      .filter((bin) => {
        // Bin-to-bin stays inside the same storage location
        if (!sourceStorageLocation) return true;
        return (
          String(bin.storage_location_code || "")
            .trim()
            .toUpperCase() === sourceStorageLocation
        );
      })
      .sort((a, b) => a.bin_code.localeCompare(b.bin_code));
  }, [
    assignedWarehouseCode,
    binTransferSourceBinCode,
    binTransferSourceQuants,
    knownTransferBins,
    selectedBinTransferQuant,
    selectedBinTransferSourceBin,
  ]);

  const binTransferSuggestedDestinationBins = useMemo(() => {
    const sourceWarehouse =
      selectedBinTransferQuant?.warehouse_code ??
      binTransferSourceQuants[0]?.warehouse_code ??
      selectedBinTransferSourceBin?.warehouse_code ??
      (assignedWarehouseCode !== "ALL" ? assignedWarehouseCode : null) ??
      null;
    const requiredWarehouse = (
      sourceWarehouse ||
      (assignedWarehouseCode !== "ALL" ? assignedWarehouseCode : "") ||
      ""
    )
      .trim()
      .toUpperCase();
    const sourceStorageLocation = (
      selectedBinTransferQuant?.storage_location_code ??
      binTransferSourceQuants[0]?.storage_location_code ??
      selectedBinTransferSourceBin?.storage_location_code ??
      ""
    )
      .trim()
      .toUpperCase();
    const normalizedSource = binTransferSourceBinCode.trim().toUpperCase();
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];

    // Bin-to-bin: only empty bins in the same WH + same storage location
    return safeEmpty
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => {
        if (!requiredWarehouse || requiredWarehouse === "ALL") return true;
        return (
          String(bin.warehouse_code || "")
            .trim()
            .toUpperCase() === requiredWarehouse
        );
      })
      .filter((bin) => {
        if (!sourceStorageLocation) return false;
        return (
          String(bin.storage_location_code || "")
            .trim()
            .toUpperCase() === sourceStorageLocation
        );
      })
      .slice(0, 10);
  }, [
    assignedWarehouseCode,
    binTransferSourceBinCode,
    binTransferSourceQuants,
    emptyBins,
    selectedBinTransferQuant,
    selectedBinTransferSourceBin,
  ]);

  function resetBinTransfer() {
    setBinTransferSourceBinCode("");
    setBinTransferSourceQuants([]);
    setSelectedBinTransferQuantId("");
    setBinTransferQuantity("");
    setBinTransferToBinCode("");
    setBinTransferLockedSerials([]);
    setBinTransferFeedback(null);
    setLastBinTransferResult(null);
  }

  function resetBinTransferForm() {
    setBinTransferSourceBinCode("");
    setBinTransferSourceQuants([]);
    setSelectedBinTransferQuantId("");
    setBinTransferQuantity("");
    setBinTransferToBinCode("");
    setBinTransferLockedSerials([]);
    setBinTransferFeedback(null);
  }

  useEffect(() => {
    if (activePage !== "bin-transfer") return;
    resetBinTransfer();
    // Reset when active WH changes so leftover bins from another warehouse are not kept.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignedWarehouseCode]);

  async function loadBinTransferSourceQuants(binCode) {
    const normalizedBinCode = (binCode ?? binTransferSourceBinCode).trim().toUpperCase();
    if (!normalizedBinCode) {
      setBinTransferFeedback({ type: "error", text: "Enter or scan a source bin code first." });
      return;
    }

    if (assignedWarehouseCode) {
      const known = knownTransferBins.get(normalizedBinCode);
      if (known && !binMatchesAssignedWarehouse(known)) {
        setBinTransferFeedback({
          type: "error",
          text: `Bin ${normalizedBinCode} is in ${known.warehouse_code || "another warehouse"}, not active WH ${assignedWarehouseCode}.`,
        });
        setBinTransferSourceQuants([]);
        return;
      }
    }

    setBinTransferSourceQuantsLoading(true);
    setBinTransferFeedback(null);
    try {
      const [quants, serials] = await Promise.all([
        api.get(
          `/warehouse/inventory/quants?bin_code=${encodeURIComponent(normalizedBinCode)}&only_positive=true&limit=200`,
          { auth: true }
        ),
        api.get(`/warehouse/serials?bin_code=${encodeURIComponent(normalizedBinCode)}`, { auth: true }).catch(() => []),
      ]);

      if (assignedWarehouseCode && Array.isArray(quants) && quants.length) {
        const outside = quants.find((q) => !binMatchesAssignedWarehouse(q));
        if (outside) {
          setBinTransferFeedback({
            type: "error",
            text: `Bin ${normalizedBinCode} is in ${outside.warehouse_code || "another warehouse"}, not active WH ${assignedWarehouseCode}.`,
          });
          setBinTransferSourceBinCode(normalizedBinCode);
          setBinTransferSourceQuants([]);
          setBinTransferAvailableSerials([]);
          return;
        }
      }

      setBinTransferSourceBinCode(normalizedBinCode);
      setBinTransferSourceQuants(quants);
      setBinTransferAvailableSerials(serials || []);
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
    if (!val) {
      setBinTransferSourceQuants([]);
      setBinTransferAvailableSerials([]);
      setSelectedBinTransferQuantId("");
      setBinTransferToBinCode("");
      setBinTransferFeedback(null);
      return;
    }
    void loadBinTransferSourceQuants(val);
  }

  function selectBinTransferSource(quant) {
    if (!quant) return;
    setSelectedBinTransferQuantId(quant.id);
    setBinTransferQuantity(String(quant.available_qty ?? ""));
    setBinTransferToBinCode("");
    setBinTransferLockedSerials([]);
    setBinTransferAvailableSerials([]);

    if (quant.material_code) {
      api.get(`/warehouse/labels?material_code=${encodeURIComponent(quant.material_code)}`, { auth: true })
        .then((labels) => {
          const serials = new Set();
          (labels || []).forEach((lbl) => {
            if (lbl.label_no) serials.add(lbl.label_no.trim().toUpperCase());
            const payload = lbl.qr_payload || {};
            const sn = payload.serial_no || payload.serial_number;
            if (sn) serials.add(String(sn).trim().toUpperCase());
            const qrVal = payload.qr_value || "";
            if (qrVal.includes("|")) {
              qrVal.split("|").forEach((p) => {
                const cleanPart = p.trim().toUpperCase();
                if (cleanPart) serials.add(cleanPart);
              });
            }
          });
          setBinTransferAvailableSerials(Array.from(serials));
        })
        .catch(() => setBinTransferAvailableSerials([]));
    }
  }

  function handleAddBinTransferLockedSerial(serialCode) {
    let clean = (serialCode || "").trim().toUpperCase();
    if (!clean) return;
    if (clean.includes("|SER|")) clean = clean.split("|SER|").pop().trim();
    else if (clean.includes("|")) clean = clean.split("|").pop().trim();

    if (!clean) return;

    // Validation 1: Prevent locking the material code itself
    if (selectedBinTransferQuant?.material_code && clean === selectedBinTransferQuant.material_code.trim().toUpperCase()) {
      setBinTransferFeedback({
        type: "error",
        text: `"${clean}" is the Material Code. Please scan the unit Serial barcode instead.`,
      });
      return;
    }

    // Validation 2: Quantity limit check
    const maxAllowed = Number(binTransferQuantity) || 0;
    if (binTransferLockedSerials.length >= maxAllowed) {
      setBinTransferFeedback({
        type: "error",
        text: `Cannot add more than ${maxAllowed} serial number(s) for the selected transfer quantity.`,
      });
      return;
    }

    if (binTransferLockedSerials.includes(clean)) {
      setBinTransferFeedback({
        type: "error",
        text: `Serial "${clean}" is already locked for transfer.`,
      });
      return;
    }

    setBinTransferLockedSerials((prev) => [...prev, clean]);
    setBinTransferFeedback(null);
  }

  function handleRemoveBinTransferLockedSerial(serialCode) {
    setBinTransferLockedSerials((prev) => prev.filter((s) => s !== serialCode));
  }

  function handleBinTransferSourceBinScan(scannedValue) {
    const normalized = scannedValue.trim().toUpperCase();
    setBinTransferSourceBinCode(normalized);
    void loadBinTransferSourceQuants(normalized);
  }

  function handleSelectBinTransferDestinationBin(binCode) {
    const normalized = (binCode ?? "").trim().toUpperCase();
    if (!normalized) {
      setBinTransferToBinCode("");
      return;
    }
    if (normalized === binTransferSourceBinCode.trim().toUpperCase()) {
      setBinTransferFeedback({
        type: "error",
        text: "Source bin and destination bin cannot be the same.",
      });
      return;
    }

    const sourceStorageLocation = (
      selectedBinTransferQuant?.storage_location_code ??
      binTransferSourceQuants[0]?.storage_location_code ??
      selectedBinTransferSourceBin?.storage_location_code ??
      ""
    )
      .trim()
      .toUpperCase();

    const known = knownTransferBins.get(normalized);
    if (assignedWarehouseCode && known && !binMatchesAssignedWarehouse(known)) {
      setBinTransferFeedback({
        type: "error",
        text: `Destination bin ${normalized} is in ${known.warehouse_code || "another warehouse"}, not active WH ${assignedWarehouseCode}.`,
      });
      return;
    }
    if (sourceStorageLocation) {
      const destSl = String(known?.storage_location_code || "")
        .trim()
        .toUpperCase();
      if (known && destSl && destSl !== sourceStorageLocation) {
        setBinTransferFeedback({
          type: "error",
          text: `Bin-to-bin must stay in storage location ${sourceStorageLocation}. ${normalized} is in ${destSl}.`,
        });
        return;
      }
    }

    setBinTransferToBinCode(normalized);
    setBinTransferFeedback(null);

    if (sourceStorageLocation && (!known || !known.storage_location_code)) {
      void resolveTransferBin(normalized)
        .then((details) => {
          const destSl = String(details?.storage_location_code || "")
            .trim()
            .toUpperCase();
          if (destSl && destSl !== sourceStorageLocation) {
            setBinTransferToBinCode("");
            setBinTransferFeedback({
              type: "error",
              text: `Bin-to-bin must stay in storage location ${sourceStorageLocation}. ${normalized} is in ${destSl}.`,
            });
          }
        })
        .catch(() => {
          /* lookup failure handled on submit */
        });
    }
  }

  function handleBinTransferDestinationBinScan(scannedValue) {
    if (!selectedBinTransferQuant) {
      setBinTransferFeedback({ type: "error", text: "Select a material from the source bin first." });
      return;
    }
    handleSelectBinTransferDestinationBin(scannedValue);
  }

  async function saveBinTransferDraft(overrides = {}) {
    const fromBin = overrides.sourceBinCode ?? binTransferSourceBinCode;
    const toBin = overrides.destinationBinCode ?? binTransferToBinCode;
    const matCode = overrides.materialCode ?? selectedBinTransferQuant?.material_code;
    const qtyVal = Number(overrides.quantity ?? binTransferQuantity);

    if (!fromBin && !toBin && !matCode) return null;

    setWorking("save-bin-transfer-draft");
    try {
      const savedDraft = await draftService.saveDraft({
        transaction_type: "BIN_TRANSFER",
        status: String(overrides.status ?? "Process Saved").replace(/\s+/g, "_").toUpperCase(),
        source_bin_code: fromBin || undefined,
        destination_bin_code: toBin || undefined,
        material_code: matCode || undefined,
        quantity: Number.isFinite(qtyVal) && qtyVal > 0 ? qtyVal : undefined,
        source_storage_location_code: selectedBinTransferSourceBin?.storage_location_code || undefined,
        destination_storage_location_code: selectedBinTransferDestination?.storage_location_code || undefined,
        current_step: overrides.currentStep || (toBin ? "Ready to transfer" : matCode ? "Material selected" : "Source bin selected"),
      });

      setBackendDrafts((current) => {
        const filtered = current.filter((d) => String(d.id) !== String(savedDraft.id));
        return [savedDraft, ...filtered];
      });
      onDraftsChange?.();
      return savedDraft;
    } catch (err) {
      console.error(err);
      throw err;
    } finally {
      setWorking(null);
    }
  }

  async function handleManualSaveBinTransferDraft() {
    if (!binTransferSourceBinCode) {
      toast.error("Enter or scan a source bin code first.");
      return;
    }
    try {
      await saveBinTransferDraft({
        status: "Process Saved",
        currentStep: binTransferToBinCode ? "Ready to transfer" : selectedBinTransferQuant ? "Material selected" : "Source bin selected",
      });
      toast.success("Bin-to-bin transfer progress saved to draft.");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to save draft."));
    }
  }

  async function clearBinTransferDraft() {
    try {
      if (binTransferBackendDrafts.length) {
        await Promise.all(binTransferBackendDrafts.map((d) => draftService.deleteDraft(d.id)));
        setBackendDrafts([]);
        onDraftsChange?.();
      }
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    if ((activePage !== "bin-transfer" && activePage !== "storage-location-transfer") || !binTransferBackendDrafts.length) return;
    if (lastRestoredBinTransferRef.current) return;

    const draft = binTransferBackendDrafts[0];
    if (!draft) return;

    lastRestoredBinTransferRef.current = true;

    if (draft.source_bin_code) {
      setBinTransferSourceBinCode(draft.source_bin_code);
      void loadBinTransferSourceQuants(draft.source_bin_code);
    }
    if (draft.destination_bin_code) {
      setBinTransferToBinCode(draft.destination_bin_code);
    }
    if (draft.quantity) {
      setBinTransferQuantity(String(draft.quantity));
    }
  }, [activePage, binTransferBackendDrafts]);

  useEffect(() => {
    if (!binTransferSourceQuants.length || !binTransferBackendDrafts.length) return;
    const draft = binTransferBackendDrafts[0];
    if (draft?.material_code && !selectedBinTransferQuantId) {
      const match = binTransferSourceQuants.find((q) => q.material_code === draft.material_code);
      if (match) {
        setSelectedBinTransferQuantId(match.id);
      }
    }
  }, [binTransferSourceQuants, binTransferBackendDrafts, selectedBinTransferQuantId]);

  async function onSubmitBinTransfer() {
    if (!selectedBinTransferQuant) {
      setBinTransferFeedback({
        type: "error",
        text: "Select a material stock position to transfer.",
      });
      return;
    }
    const normalizedFromBin = binTransferSourceBinCode.trim().toUpperCase();
    const normalizedToBin = binTransferToBinCode.trim().toUpperCase();
    const normalizedQuantity = Number(binTransferQuantity);

    if (!normalizedFromBin || !normalizedToBin || !normalizedQuantity || normalizedQuantity <= 0) {
      setBinTransferFeedback({
        type: "error",
        text: "Please fill source bin, destination bin, and valid quantity.",
      });
      return;
    }

    const sourceStorageLocation = (
      selectedBinTransferQuant?.storage_location_code ??
      binTransferSourceQuants[0]?.storage_location_code ??
      selectedBinTransferSourceBin?.storage_location_code ??
      ""
    )
      .trim()
      .toUpperCase();

    if (sourceStorageLocation) {
      let destination = selectedBinTransferDestination;
      if (
        !destination?.storage_location_code ||
        String(destination.bin_code || "").toUpperCase() !== normalizedToBin
      ) {
        try {
          destination = await resolveTransferBin(normalizedToBin);
        } catch {
          destination = null;
        }
      }
      const destSl = String(destination?.storage_location_code || "")
        .trim()
        .toUpperCase();
      if (destSl && destSl !== sourceStorageLocation) {
        setBinTransferFeedback({
          type: "error",
          text: `Bin-to-bin must stay in storage location ${sourceStorageLocation}. Destination ${normalizedToBin} is in ${destSl}.`,
        });
        return;
      }
    }

    setWorking("submit-bin-transfer");
    setBinTransferFeedback(null);
    try {
      const result = await transferService.executeBinTransfer({
        from_bin_code: normalizedFromBin,
        to_bin_code: normalizedToBin,
        material_code: selectedBinTransferQuant.material_code,
        quantity: normalizedQuantity,
        uom: selectedBinTransferQuant.uom,
        batch_code: selectedBinTransferQuant.batch_code ?? undefined,
        su_no: selectedBinTransferQuant.su_no ?? undefined,
        quant_id: selectedBinTransferQuant.id,
        serial_numbers: binTransferLockedSerials.length ? binTransferLockedSerials : undefined,
      });

      setLastBinTransferResult(result);
      setBinTransferLockedSerials([]);
      setInventoryQuants((current) =>
        applyTransferredQuantityToQuants(current, selectedBinTransferQuant.id, Number(normalizedQuantity))
      );
      await clearBinTransferDraft();
      toast.success(`Moved ${normalizedQuantity} ${selectedBinTransferQuant.uom} of ${selectedBinTransferQuant.material_code} to ${normalizedToBin}`);
      resetBinTransferForm();
    } catch (caught) {
      setBinTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to complete bin-to-bin transfer."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleExecuteBatchBinTransfer(batchPayload) {
    const sourceStorageLocation = (
      selectedBinTransferQuant?.storage_location_code ??
      binTransferSourceQuants[0]?.storage_location_code ??
      selectedBinTransferSourceBin?.storage_location_code ??
      ""
    )
      .trim()
      .toUpperCase();
    const destinationBin = String(
      batchPayload?.to_bin_code || binTransferToBinCode || "",
    )
      .trim()
      .toUpperCase();

    if (sourceStorageLocation && destinationBin) {
      let destination = selectedBinTransferDestination;
      if (
        !destination?.storage_location_code ||
        String(destination.bin_code || "").toUpperCase() !== destinationBin
      ) {
        try {
          destination = await resolveTransferBin(destinationBin);
        } catch {
          destination = null;
        }
      }
      const destSl = String(destination?.storage_location_code || "")
        .trim()
        .toUpperCase();
      if (destSl && destSl !== sourceStorageLocation) {
        setBinTransferFeedback({
          type: "error",
          text: `Bin-to-bin must stay in storage location ${sourceStorageLocation}. Destination ${destinationBin} is in ${destSl}.`,
        });
        return;
      }
    }

    setWorking("submit-bin-transfer");
    setBinTransferFeedback(null);
    try {
      const result = await api.post("/warehouse/transfers/bin-to-bin/batch-execute", batchPayload, { auth: true });
      setLastBinTransferResult(result);
      await refreshBinTransfers();
      await loadReferenceData();
      await clearBinTransferDraft();
      const docLabel = result?.document_no ? ` (${result.document_no})` : "";
      toast.success(
        `Successfully transferred ${result.total_transferred_items || 1} item(s) to bin ${batchPayload.to_bin_code}${docLabel}`,
      );
      resetBinTransferForm();
    } catch (caught) {
      setBinTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to complete bin-to-bin batch transfer."),
      });
    } finally {
      setWorking(null);
    }
  }

  const selectedStorageLocationTransferQuant = useMemo(() => {
    return storageLocationTransferSourceQuants.find((q) => q.id === selectedStorageLocationTransferQuantId) ?? null;
  }, [storageLocationTransferSourceQuants, selectedStorageLocationTransferQuantId]);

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
    const sourcePlant =
      selectedStorageLocationTransferQuant?.plant_code ??
      storageLocationTransferSourceQuants[0]?.plant_code ??
      selectedStorageLocationTransferSourceBin?.plant_code ??
      assignedPlantCode ??
      null;
    const sourceWarehouse =
      selectedStorageLocationTransferQuant?.warehouse_code ??
      storageLocationTransferSourceQuants[0]?.warehouse_code ??
      selectedStorageLocationTransferSourceBin?.warehouse_code ??
      assignedWarehouseCode ??
      null;
    const requiredWarehouse = (assignedWarehouseCode || sourceWarehouse || "")
      .trim()
      .toUpperCase();
    const requiredPlant = (assignedPlantCode || sourcePlant || "").trim().toUpperCase();
    const sourceSLoc =
      storageLocationTransferSourceStorageLocationCode ||
      selectedStorageLocationTransferQuant?.storage_location_code ||
      storageLocationTransferSourceQuants[0]?.storage_location_code ||
      selectedStorageLocationTransferSourceBin?.storage_location_code ||
      null;
    const normalizedSource = storageLocationTransferSourceBinCode.trim().toUpperCase();

    return Array.from(knownTransferBins.values())
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => {
        if (!requiredPlant) return true;
        const plant = String(bin.plant_code || "").trim().toUpperCase();
        return !plant || plant === requiredPlant;
      })
      .filter((bin) => {
        if (!requiredWarehouse) return true;
        return (
          String(bin.warehouse_code || "")
            .trim()
            .toUpperCase() === requiredWarehouse
        );
      })
      .filter((bin) => !sourceSLoc || !bin.storage_location_code || bin.storage_location_code !== sourceSLoc)
      .sort((a, b) => a.bin_code.localeCompare(b.bin_code));
  }, [
    assignedPlantCode,
    assignedWarehouseCode,
    knownTransferBins,
    selectedStorageLocationTransferQuant,
    selectedStorageLocationTransferSourceBin,
    storageLocationTransferSourceBinCode,
    storageLocationTransferSourceQuants,
    storageLocationTransferSourceStorageLocationCode,
  ]);

  const suggestedStorageLocationDestinationBins = useMemo(() => {
    const sourcePlant =
      selectedStorageLocationTransferQuant?.plant_code ??
      storageLocationTransferSourceQuants[0]?.plant_code ??
      selectedStorageLocationTransferSourceBin?.plant_code ??
      assignedPlantCode ??
      null;
    const sourceWarehouse =
      selectedStorageLocationTransferQuant?.warehouse_code ??
      storageLocationTransferSourceQuants[0]?.warehouse_code ??
      selectedStorageLocationTransferSourceBin?.warehouse_code ??
      assignedWarehouseCode ??
      null;
    const requiredWarehouse = (assignedWarehouseCode || sourceWarehouse || "")
      .trim()
      .toUpperCase();
    const requiredPlant = (assignedPlantCode || sourcePlant || "").trim().toUpperCase();
    const sourceStorageLocation =
      storageLocationTransferSourceStorageLocationCode ||
      selectedStorageLocationTransferQuant?.storage_location_code ||
      storageLocationTransferSourceQuants[0]?.storage_location_code ||
      selectedStorageLocationTransferSourceBin?.storage_location_code ||
      null;
    const destStorageLocation = storageLocationTransferDestinationStorageLocationCode || null;
    const normalizedSource = storageLocationTransferSourceBinCode.trim().toUpperCase();
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];

    return safeEmpty
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => {
        if (!requiredPlant) return true;
        const plant = String(bin.plant_code || "").trim().toUpperCase();
        return !plant || plant === requiredPlant;
      })
      .filter((bin) => {
        if (!requiredWarehouse) return true;
        return (
          String(bin.warehouse_code || "")
            .trim()
            .toUpperCase() === requiredWarehouse
        );
      })
      .filter((bin) => !sourceStorageLocation || bin.storage_location_code !== sourceStorageLocation)
      .filter((bin) => !destStorageLocation || bin.storage_location_code === destStorageLocation)
      .slice(0, 12);
  }, [
    assignedPlantCode,
    assignedWarehouseCode,
    emptyBins,
    selectedStorageLocationTransferQuant,
    selectedStorageLocationTransferSourceBin,
    storageLocationTransferDestinationStorageLocationCode,
    storageLocationTransferSourceBinCode,
    storageLocationTransferSourceQuants,
    storageLocationTransferSourceStorageLocationCode,
  ]);

  function resetStorageLocationTransfer() {
    setStorageLocationTransferSourceStorageLocationCode("");
    setStorageLocationTransferDestinationStorageLocationCode("");
    setStorageLocationTransferSourceBinCode("");
    setStorageLocationTransferSourceQuants([]);
    setStorageLocationTransferAvailableSerials([]);
    setSelectedStorageLocationTransferQuantId("");
    setStorageLocationTransferQuantity("");
    setStorageLocationTransferToBinCode("");
    setStorageLocationTransferFeedback(null);
    setLastStorageLocationTransferResult(null);
  }

  function handleStorageLocationTransferSourceStorageLocationChange(code) {
    const next = String(code || "").trim().toUpperCase();
    setStorageLocationTransferSourceStorageLocationCode(next);
    setStorageLocationTransferSourceBinCode("");
    setStorageLocationTransferSourceQuants([]);
    setStorageLocationTransferAvailableSerials([]);
    setSelectedStorageLocationTransferQuantId("");
    setStorageLocationTransferQuantity("");
    setStorageLocationTransferToBinCode("");
    setStorageLocationTransferDestinationStorageLocationCode("");
    setStorageLocationTransferFeedback(null);
    setLastStorageLocationTransferResult(null);
  }

  async function loadStorageLocationTransferSourceQuants(binCode, storageLocationCodeOverride = "") {
    const normalizedBinCode = (binCode ?? storageLocationTransferSourceBinCode).trim().toUpperCase();
    const selectedSLoc = (
      storageLocationCodeOverride ||
      storageLocationTransferSourceStorageLocationCode ||
      ""
    )
      .trim()
      .toUpperCase();
    if (!selectedSLoc) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Select a source storage location first.",
      });
      return;
    }
    if (!normalizedBinCode) {
      setStorageLocationTransferFeedback({ type: "error", text: "Enter or scan a source bin code first." });
      return;
    }
    if (storageLocationCodeOverride && selectedSLoc !== storageLocationTransferSourceStorageLocationCode.trim().toUpperCase()) {
      setStorageLocationTransferSourceStorageLocationCode(selectedSLoc);
      setStorageLocationTransferToBinCode("");
      setStorageLocationTransferDestinationStorageLocationCode("");
    }
    setStorageLocationTransferSourceQuantsLoading(true);
    setStorageLocationTransferFeedback(null);
    try {
      const [quants, serials, binDetails] = await Promise.all([
        api.get(
          `/warehouse/inventory/quants?bin_code=${encodeURIComponent(normalizedBinCode)}&only_positive=true&limit=200`,
          { auth: true }
        ),
        api.get(`/warehouse/serials?bin_code=${encodeURIComponent(normalizedBinCode)}`, { auth: true }).catch(() => []),
        resolveTransferBin(normalizedBinCode).catch(() => null),
      ]);
      const sloc = String(
        binDetails?.storage_location_code || quants[0]?.storage_location_code || "",
      )
        .trim()
        .toUpperCase();
      if (sloc && sloc !== selectedSLoc) {
        setStorageLocationTransferSourceBinCode("");
        setStorageLocationTransferSourceQuants([]);
        setStorageLocationTransferAvailableSerials([]);
        setStorageLocationTransferFeedback({
          type: "error",
          text: `Bin ${normalizedBinCode} belongs to ${sloc}, not selected SLoc ${selectedSLoc}.`,
        });
        return;
      }
      setStorageLocationTransferSourceBinCode(normalizedBinCode);
      setStorageLocationTransferSourceQuants(quants);
      setStorageLocationTransferAvailableSerials(serials || []);
      if (sloc) {
        setStorageLocationTransferSourceStorageLocationCode(sloc);
      }
      if (!quants.length) {
        setStorageLocationTransferFeedback({ type: "error", text: `No available stock found in bin ${normalizedBinCode}.` });
      }
    } catch (err) {
      setStorageLocationTransferFeedback({ type: "error", text: renderError(err, "Unable to load stock.") });
    } finally {
      setStorageLocationTransferSourceQuantsLoading(false);
    }
  }

  function handleSelectStorageLocationTransferSourceBin(binCode, storageLocationCodeOverride = "") {
    const val = (binCode ?? "").trim().toUpperCase();
    if (!val) {
      setStorageLocationTransferSourceBinCode("");
      setStorageLocationTransferSourceQuants([]);
      setStorageLocationTransferAvailableSerials([]);
      setSelectedStorageLocationTransferQuantId("");
      setStorageLocationTransferToBinCode("");
      setStorageLocationTransferFeedback(null);
      return;
    }
    const effectiveSLoc = (
      storageLocationCodeOverride ||
      storageLocationTransferSourceStorageLocationCode ||
      ""
    )
      .trim()
      .toUpperCase();
    if (!effectiveSLoc) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Select a source storage location first.",
      });
      return;
    }
    if (storageLocationCodeOverride) {
      setStorageLocationTransferSourceStorageLocationCode(effectiveSLoc);
      setStorageLocationTransferToBinCode("");
      setStorageLocationTransferDestinationStorageLocationCode("");
    }
    setStorageLocationTransferSourceBinCode(val);
    void loadStorageLocationTransferSourceQuants(val, effectiveSLoc);
  }

  async function handleSelectStorageLocationTransferDestinationBin(binCode) {
    const val = (binCode || "").trim().toUpperCase();
    setStorageLocationTransferToBinCode(val);
    if (!val) {
      setStorageLocationTransferDestinationStorageLocationCode("");
      return;
    }
    const emptyMatch = (emptyBins || []).find((b) => b.bin_code === val);
    if (emptyMatch?.storage_location_code) {
      setStorageLocationTransferDestinationStorageLocationCode(emptyMatch.storage_location_code);
    } else {
      const knownMatch = knownTransferBins.get(val);
      if (knownMatch?.storage_location_code) {
        setStorageLocationTransferDestinationStorageLocationCode(knownMatch.storage_location_code);
      } else {
        try {
          const lookedUp = await resolveTransferBin(val);
          if (lookedUp?.storage_location_code) {
            setStorageLocationTransferDestinationStorageLocationCode(lookedUp.storage_location_code);
          }
        } catch (e) {
          // ignore
        }
      }
    }
  }

  function selectStorageLocationTransferSource(quant) {
    if (!quant) return;
    setSelectedStorageLocationTransferQuantId(quant.id);
    setStorageLocationTransferQuantity(String(quant.available_qty ?? ""));
    setStorageLocationTransferToBinCode("");
  }

  function handleStorageLocationTransferSourceBinScan(scannedValue) {
    if (!storageLocationTransferSourceStorageLocationCode.trim()) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Select a source storage location first.",
      });
      return;
    }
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

      const sourceSLoc = storageLocationTransferSourceStorageLocationCode || selectedStorageLocationTransferQuant?.storage_location_code || selectedStorageLocationTransferSourceBin?.storage_location_code || "";
      if (sourceSLoc && destination.storage_location_code && destination.storage_location_code === sourceSLoc) {
        setStorageLocationTransferFeedback({
          type: "error",
          text: `Destination bin ${destination.bin_code} belongs to the same storage location (${sourceSLoc}). Storage Location Transfer is only between different storage locations. For moves within the same storage location, use Bin-to-Bin Transfer.`,
        });
        return;
      }

      const sourceWarehouse = selectedStorageLocationTransferQuant?.warehouse_code || selectedStorageLocationTransferSourceBin?.warehouse_code || "";
      if (sourceWarehouse && destination.warehouse_code && destination.warehouse_code !== sourceWarehouse) {
        setStorageLocationTransferFeedback({
          type: "error",
          text: `Destination bin ${destination.bin_code} is in warehouse ${destination.warehouse_code}, but source is in ${sourceWarehouse}. Storage Location Transfer must remain in the same warehouse. Use Warehouse Transfer instead.`,
        });
        return;
      }

      setStorageLocationTransferDestinationStorageLocationCode(destination.storage_location_code ?? "");
      setStorageLocationTransferToBinCode(destination.bin_code ?? normalized);
    } catch (err) {
      setStorageLocationTransferFeedback({ type: "error", text: renderError(err, "Unable to resolve destination bin.") });
    }
  }

  async function onSubmitStorageLocationTransfer(overridePayload) {
    const quant = overridePayload?.quant ?? selectedStorageLocationTransferQuant;
    if (!quant) {
      setStorageLocationTransferFeedback({ type: "error", text: "Please select a material to transfer." });
      return;
    }
    const normalizedQuantity = String(overridePayload?.quantity ?? storageLocationTransferQuantity).trim();
    if (!normalizedQuantity || Number(normalizedQuantity) <= 0) {
      setStorageLocationTransferFeedback({ type: "error", text: "Please enter a valid transfer quantity." });
      return;
    }
    const normalizedFromBin = (overridePayload?.sourceBinCode ?? storageLocationTransferSourceBinCode).trim().toUpperCase();
    const normalizedToBin = (overridePayload?.destinationBinCode ?? storageLocationTransferToBinCode).trim().toUpperCase();
    if (!normalizedToBin) {
      setStorageLocationTransferFeedback({ type: "error", text: "Please specify a destination bin." });
      return;
    }
    const fromSLoc = (overridePayload?.sourceStorageLocationCode ?? storageLocationTransferSourceStorageLocationCode ?? quant.storage_location_code ?? "").trim().toUpperCase();
    const toSLoc = (overridePayload?.destinationStorageLocationCode ?? storageLocationTransferDestinationStorageLocationCode ?? "").trim().toUpperCase();

    setWorking("submit-storage-location-transfer");
    setStorageLocationTransferFeedback(null);
    try {
      const transferItems = overridePayload?.items && overridePayload.items.length > 0
        ? overridePayload.items
        : [
            {
              material_code: quant.material_code,
              quantity: Number(normalizedQuantity),
              uom: quant.uom,
              from_bin_code: normalizedFromBin,
              to_bin_code: normalizedToBin,
              batch_code: quant.batch_code ?? undefined,
              su_no: quant.su_no ?? undefined,
            },
          ];

      const result = await transferService.executeStorageLocationTransfer({
        source_storage_location_code: fromSLoc,
        destination_storage_location_code: toSLoc,
        from_storage_location_code: fromSLoc,
        to_storage_location_code: toSLoc,
        from_bin_code: normalizedFromBin,
        to_bin_code: normalizedToBin,
        material_code: quant.material_code,
        quantity: Number(normalizedQuantity),
        uom: quant.uom,
        movement_code: "WMSD-311",
        serial_numbers: overridePayload?.serial_numbers || [],
        items: transferItems,
      });

      setLastStorageLocationTransferResult(result);
      setStorageLocationTransferSourceQuants((current) =>
        applyTransferredQuantityToQuants(current, quant.id, Number(normalizedQuantity))
      );
      setSelectedStorageLocationTransferQuantId("");
      setStorageLocationTransferQuantity("");
      setStorageLocationTransferToBinCode("");
      toast.success("Storage location transfer completed successfully.");
      void loadReferenceData();
    } catch (err) {
      setStorageLocationTransferFeedback({ type: "error", text: renderError(err, "Storage location transfer failed") });
    } finally {
      setWorking(null);
    }
  }

  const plantTransferSourceCandidates = useMemo(() => {
    const normalizedQuery = plantTransferMaterialQuery.trim().toLowerCase();
    const candidates = (inventoryQuants || [])
      .filter((quant) => quant.bin_code && Number.parseFloat(quant.available_qty) > 0)
      .sort((a, b) => a.material_code.localeCompare(b.material_code));
    if (!normalizedQuery) return candidates;
    return candidates.filter((q) => q.material_code.toLowerCase().includes(normalizedQuery));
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

  async function handleDispatchPlantTransfer(payload) {
    setWorking("submit-plant-transfer");
    try {
      const items =
        Array.isArray(payload.items) && payload.items.length > 0
          ? payload.items.map((i) => ({
              material_code: i.material_code,
              quantity: Number(i.quantity),
              uom: i.uom,
              from_bin_code: i.from_bin_code || payload.from_bin_code,
              batch_code: i.batch_code || undefined,
              serial_number: i.serial_number || undefined,
            }))
          : [
              {
                material_code: payload.material_code,
                quantity: Number(payload.quantity),
                uom: payload.uom,
                from_bin_code: payload.from_bin_code,
                batch_code: payload.batch_code || undefined,
              },
            ];

      await transferService.createPlantTransfer({
        source_warehouse_code: payload.source_warehouse_code,
        destination_plant_code: payload.destination_plant_code,
        destination_warehouse_code: payload.destination_warehouse_code,
        items,
        external_reference_no: payload.reference_no,
        remarks: payload.remarks,
      });
      await loadReferenceData();
      handleStartNewPlantTransfer();
    } catch (err) {
      throw new Error(renderError(err, "Failed to dispatch plant transfer"));
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmPlantTransferReceipt({ document, destination_bin_code }) {
    setWorking(`confirm-plant-receipt-${document.id}`);
    try {
      await transferService.confirmPlantTransfer(document.id, {
        to_bin_code: destination_bin_code,
        remarks: `Received into ${destination_bin_code}`,
      });
      await loadReferenceData();
    } catch (err) {
      throw new Error(renderError(err, "Failed to receive plant transfer into destination bin"));
    } finally {
      setWorking(null);
    }
  }

  const warehouseTransferSourceCandidates = useMemo(() => {
    const normalizedQuery = warehouseTransferMaterialQuery.trim().toLowerCase();
    const candidates = (inventoryQuants || [])
      .filter((quant) => quant.bin_code && Number.parseFloat(quant.available_qty) > 0)
      .sort((a, b) => a.material_code.localeCompare(b.material_code));
    if (!normalizedQuery) return candidates;
    return candidates.filter((q) => q.material_code.toLowerCase().includes(normalizedQuery));
  }, [inventoryQuants, warehouseTransferMaterialQuery]);

  const selectedWarehouseTransferQuant = useMemo(() => {
    return warehouseTransferSourceCandidates.find((q) => q.id === selectedWarehouseTransferQuantId) ?? null;
  }, [warehouseTransferSourceCandidates, selectedWarehouseTransferQuantId]);

  const suggestedWarehouseTransferBins = useMemo(() => {
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];
    if (!selectedWarehouseTransferQuant?.warehouse_code) return safeEmpty.slice(0, 6);
    return safeEmpty.filter((b) => b.warehouse_code && b.warehouse_code !== selectedWarehouseTransferQuant.warehouse_code).slice(0, 6);
  }, [emptyBins, selectedWarehouseTransferQuant]);

  async function handleOpenWarehouseTransferDocument(document) {
    setWorking(`warehouse-transfer-${document.id}`);
    try {
      const items = await transferService.getPlantTransferItems(document.id);
      setSelectedWarehouseTransfer(document);
      setSelectedWarehouseTransferItems(items);
    } catch (err) {
      toast.error(renderError(err, "Failed to load transfer items"));
    } finally {
      setWorking(null);
    }
  }

  function handleStartNewWarehouseTransfer() {
    setSelectedWarehouseTransfer(null);
    setSelectedWarehouseTransferItems([]);
    setWarehouseTransferFromBinCode("");
    setWarehouseTransferToBinCode("");
    setWarehouseTransferQuantity("");
    setWarehouseTransferFeedback(null);
  }

  function selectWarehouseTransferSource(quant) {
    if (!quant) return;
    setSelectedWarehouseTransferQuantId(quant.id);
    setWarehouseTransferFromBinCode(quant.bin_code || "");
    setWarehouseTransferQuantity(String(quant.available_qty ?? ""));
    setWarehouseTransferToBinCode("");
    setWarehouseTransferFeedback(null);
  }

  async function handleDispatchWarehouseTransfer(payload) {
    setWorking("submit-warehouse-transfer");
    try {
      const items =
        payload.items && payload.items.length > 0
          ? payload.items
          : [
              {
                material_code: payload.material_code,
                quantity: payload.quantity,
                uom: payload.uom,
                batch_code: payload.batch_code,
                from_bin_code: payload.from_bin_code,
              },
            ];

      await transferService.createPlantTransfer({
        from_bin_code: payload.from_bin_code,
        destination_warehouse_code: payload.destination_warehouse_code,
        items,
        reference_no: payload.reference_no,
        remarks: payload.remarks,
        serial_numbers: payload.serial_numbers || [],
      });
      await loadReferenceData();
      handleStartNewWarehouseTransfer();
    } catch (err) {
      throw new Error(renderError(err, "Failed to dispatch warehouse transfer"));
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmWarehouseTransferReceipt({ document, destination_bin_code }) {
    setWorking(`confirm-receipt-${document.id}`);
    try {
      await transferService.confirmPlantTransfer(document.id, {
        to_bin_code: destination_bin_code,
        remarks: `Received into ${destination_bin_code}`,
      });
      await loadReferenceData();
    } catch (err) {
      throw new Error(renderError(err, "Failed to receive transfer into destination bin"));
    } finally {
      setWorking(null);
    }
  }

  function isPlantTransferDoc(doc) {
    if (!doc) return false;
    const srcPlant = (doc.plant_code || "").trim().toUpperCase();
    const destPlant = (doc.meta_json?.destination_plant_code || "").trim().toUpperCase();
    const op = (doc.meta_json?.operation || "").toLowerCase();
    const transferType = (doc.meta_json?.transfer_type || "").toUpperCase();

    // Warehouse-to-warehouse stays on the WH transfer list only.
    if (op === "warehouse_transfer" || transferType === "WAREHOUSE") return false;
    if (srcPlant && destPlant && srcPlant === destPlant) return false;

    if (op === "plant_transfer" || transferType === "PLANT") return true;
    if (srcPlant && destPlant && srcPlant !== destPlant) return true;
    return false;
  }

  function documentBelongsToAssignedLocation(doc) {
    if ((!assignedWarehouseCode || assignedWarehouseCode === "ALL") && (!assignedPlantCode || assignedPlantCode === "ALL")) return true;

    const srcWh = (doc.warehouse_code || "").trim().toUpperCase();
    const destWh = (doc.meta_json?.destination_warehouse_code || "").trim().toUpperCase();
    const srcPlant = (doc.plant_code || "").trim().toUpperCase();
    const destPlant = (doc.meta_json?.destination_plant_code || "").trim().toUpperCase();

    const warehouseMatch =
      !assignedWarehouseCode ||
      assignedWarehouseCode === "ALL" ||
      srcWh === assignedWarehouseCode ||
      destWh === assignedWarehouseCode;
    const plantMatch =
      !assignedPlantCode ||
      assignedPlantCode === "ALL" ||
      !srcPlant ||
      srcPlant === assignedPlantCode ||
      destPlant === assignedPlantCode;

    return warehouseMatch && plantMatch;
  }

  function documentBelongsToAssignedPlant(doc) {
    if (!assignedPlantCode || assignedPlantCode === "ALL") return true;
    const srcPlant = (doc.plant_code || "").trim().toUpperCase();
    const destPlant = (doc.meta_json?.destination_plant_code || "").trim().toUpperCase();
    return srcPlant === assignedPlantCode || destPlant === assignedPlantCode;
  }

  function documentDestinationIsAssignedWarehouse(doc) {
    if (!assignedWarehouseCode || assignedWarehouseCode === "ALL") return true;
    const destWh = (doc.meta_json?.destination_warehouse_code || "").trim().toUpperCase();
    return destWh === assignedWarehouseCode;
  }

  // Plant-to-Plant menu: show all orders where user's plant is source OR destination
  const filteredPlantTransfers = useMemo(() => {
    const rawDocs = (plantTransfers || []).filter(isPlantTransferDoc);
    const filtered = rawDocs.filter(documentBelongsToAssignedPlant);
    return filtered.length > 0 ? filtered : rawDocs;
  }, [plantTransfers, assignedPlantCode]);

  const filteredWarehouseTransfers = useMemo(() => {
    const rawDocs = (warehouseTransfers || []).filter((doc) => !isPlantTransferDoc(doc));
    const filtered = rawDocs.filter(documentBelongsToAssignedLocation);
    return filtered.length > 0 ? filtered : rawDocs;
  }, [warehouseTransfers, assignedWarehouseCode, assignedPlantCode]);

  function handleTransferViewChange(view, title) {
    onViewChange?.(view, title ?? null);
  }

  if (loading) {
    return <PageLoader />;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {activePage === "bin-transfer" ? (
        <BinTransferInboundView
          key={`bin-transfer-${navResetKey}`}
          activeWarehouseCode={assignedWarehouseCode}
          sourceStorageLocationCode={selectedBinTransferSourceBin?.storage_location_code || ""}
          sourceBinCode={binTransferSourceBinCode}
          sourceBinOptions={binTransferSourceBinOptions}
          sourceQuants={binTransferSourceQuants}
          sourceQuantsLoading={binTransferSourceQuantsLoading}
          availableSerials={binTransferAvailableSerials}
          selectedQuant={selectedBinTransferQuant}
          selectedQuantId={selectedBinTransferQuantId}
          transferQuantity={binTransferQuantity}
          lockedSerials={binTransferLockedSerials}
          destinationStorageLocationCode={selectedBinTransferDestination?.storage_location_code || ""}
          destinationBinCode={binTransferToBinCode}
          destinationBinOptions={binTransferDestinationBinOptions}
          suggestedDestinationBins={binTransferSuggestedDestinationBins}
          selectedSourceBin={selectedBinTransferSourceBin}
          selectedDestinationBin={selectedBinTransferDestination}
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
          onAddLockedSerial={handleAddBinTransferLockedSerial}
          onRemoveLockedSerial={handleRemoveBinTransferLockedSerial}
          onOpenSerialScanner={() => setCameraScanTarget("bin-transfer-serial-source")}
          onOpenMaterialLookupScanner={() => setCameraScanTarget("bin-transfer-material-lookup")}
          onOpenDestinationRescanScanner={() => setCameraScanTarget("bin-transfer-serial-dest")}
          latestCameraScan={binTransferCameraScanCode}
          onDestinationBinCodeChange={setBinTransferToBinCode}
          onSelectDestinationBin={handleSelectBinTransferDestinationBin}
          onCommitDestinationBin={() =>
            handleSelectBinTransferDestinationBin(binTransferToBinCode)
          }
          onOpenDestinationBinScanner={() => setCameraScanTarget("bin-transfer-dest-bin")}
          onSaveDraft={() => void handleManualSaveBinTransferDraft()}
          onExecuteTransfer={() => void onSubmitBinTransfer()}
          onExecuteBatchTransfer={(batchPayload) => void handleExecuteBatchBinTransfer(batchPayload)}
          onReset={resetBinTransfer}
          onViewChange={handleTransferViewChange}
          documents={binTransfers}
          documentsLoading={binTransfersLoading || loading}
          onRefreshDocuments={() => void refreshBinTransfers()}
          resetKey={navResetKey}
          initialFromDate={initialFromDate}
          initialToDate={initialToDate}
        />
      ) : null}

      {activePage === "storage-location-transfer" ? (
        <StorageLocationTransferView
          key={`sl-transfer-${navResetKey}`}
          sourceStorageLocationCode={storageLocationTransferSourceStorageLocationCode || ""}
          sourceBinCode={storageLocationTransferSourceBinCode}
          sourceBinOptions={storageLocationTransferSourceBinOptions}
          sourceQuants={storageLocationTransferSourceQuants}
          sourceQuantsLoading={storageLocationTransferSourceQuantsLoading}
          availableSerials={storageLocationTransferAvailableSerials}
          selectedQuant={selectedStorageLocationTransferQuant}
          selectedQuantId={selectedStorageLocationTransferQuantId}
          transferQuantity={storageLocationTransferQuantity}
          destinationStorageLocationCode={storageLocationTransferDestinationStorageLocationCode || selectedStorageLocationTransferDestination?.storage_location_code || ""}
          destinationBinCode={storageLocationTransferToBinCode}
          destinationBinOptions={storageLocationTransferDestinationBinOptions}
          suggestedDestinationBins={suggestedStorageLocationDestinationBins}
          availableStorageLocations={scopedStorageLocations}
          activeWarehouseCode={assignedWarehouseCode}
          activePlantCode={assignedPlantCode}
          selectedSourceBin={selectedStorageLocationTransferSourceBin}
          selectedDestinationBin={selectedStorageLocationTransferDestination}
          feedback={storageLocationTransferFeedback}
          lastTransferResult={lastStorageLocationTransferResult}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          onSourceStorageLocationCodeChange={handleStorageLocationTransferSourceStorageLocationChange}
          onSourceBinCodeChange={setStorageLocationTransferSourceBinCode}
          onSelectSourceBin={handleSelectStorageLocationTransferSourceBin}
          onCommitSourceBin={() => void loadStorageLocationTransferSourceQuants()}
          onOpenSourceBinScanner={() => setCameraScanTarget("storage-location-transfer-source-bin")}
          onSelectQuant={selectStorageLocationTransferSource}
          onTransferQuantityChange={setStorageLocationTransferQuantity}
          onDestinationStorageLocationCodeChange={setStorageLocationTransferDestinationStorageLocationCode}
          onDestinationBinCodeChange={handleSelectStorageLocationTransferDestinationBin}
          onSelectDestinationBin={handleSelectStorageLocationTransferDestinationBin}
          onCommitDestinationBin={(dest) => void handleStorageLocationTransferDestinationScan(dest || storageLocationTransferToBinCode)}
          onOpenDestinationBinScanner={() => setCameraScanTarget("storage-location-transfer-dest-bin")}
          onExecuteTransfer={(payload) => void onSubmitStorageLocationTransfer(payload)}
          onReset={resetStorageLocationTransfer}
          onViewChange={handleTransferViewChange}
          documents={storageLocationTransfers}
          documentsLoading={storageLocationTransfersLoading || loading}
          onRefreshDocuments={() => void refreshStorageLocationTransfers()}
          resetKey={navResetKey}
          initialFromDate={initialFromDate}
          initialToDate={initialToDate}
        />
      ) : null}

      {activePage === "warehouse-transfer" || activePage === "transfer-order" ? (
        <WarehouseTransferInboundView
          activeWarehouseCode={activeWarehouseCode}
          warehouseTransfers={
            activePage === "transfer-order"
              ? filteredWarehouseTransfers.filter(documentDestinationIsAssignedWarehouse)
              : filteredWarehouseTransfers
          }
          plantTransfers={
            activePage === "transfer-order"
              ? filteredPlantTransfers.filter(documentDestinationIsAssignedWarehouse)
              : []
          }
          showTransferTypeTabs={activePage === "transfer-order"}
          warehouseTransferSourceCandidates={warehouseTransferSourceCandidates}
          selectedWarehouseTransfer={selectedWarehouseTransfer}
          selectedWarehouseTransferItems={selectedWarehouseTransferItems}
          allWarehouses={allWarehouses}
          allPlants={allPlants}
          allStorageLocations={allStorageLocations}
          emptyBins={emptyBins}
          allowedPlantCodes={allowedPlantCodes}
          allowedWarehouseCodes={allowedWarehouseCodes}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          initialFromDate={initialFromDate}
          initialToDate={initialToDate}
          onOpenDocument={handleOpenWarehouseTransferDocument}
          onStartNewTransfer={handleStartNewWarehouseTransfer}
          onSubmitWarehouseTransfer={handleDispatchWarehouseTransfer}
          onConfirmWarehouseTransferReceipt={handleConfirmWarehouseTransferReceipt}
          onViewChange={handleTransferViewChange}
          startInCreate={false}
          listTitle={activePage === "transfer-order" ? "Transfer Orders" : "Warehouse-to-Warehouse Transfers"}
          listDescription={
            activePage === "transfer-order"
              ? "Inbound WH and plant transfer orders destined to your assigned warehouse"
              : "Manage inter-facility warehouse transfer orders"
          }
        />
      ) : null}

      {activePage === "plant-transfer" ? (
        <PlantTransferInboundView
          activeWarehouseCode={activeWarehouseCode}
          plantTransfers={filteredPlantTransfers}
          plantTransferSourceCandidates={plantTransferSourceCandidates}
          selectedPlantTransfer={selectedPlantTransfer}
          selectedPlantTransferItems={selectedPlantTransferItems}
          allPlants={allPlants}
          allWarehouses={allWarehouses}
          allStorageLocations={allStorageLocations}
          emptyBins={emptyBins}
          allowedPlantCodes={allowedPlantCodes}
          allowedWarehouseCodes={allowedWarehouseCodes}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          initialFromDate={initialFromDate}
          initialToDate={initialToDate}
          onOpenDocument={handleOpenPlantTransferDocument}
          onStartNewTransfer={handleStartNewPlantTransfer}
          onSubmitPlantTransfer={handleDispatchPlantTransfer}
          onConfirmPlantTransferReceipt={handleConfirmPlantTransferReceipt}
          onViewChange={handleTransferViewChange}
        />
      ) : null}

      {cameraScanTarget ? (
        <CameraQrModal
          key={cameraScanTarget}
          title={
            cameraScanTarget === "bin-transfer-material-lookup"
              ? "Scan Material / SR No. / Batch"
              : cameraScanTarget === "bin-transfer-source-bin"
                ? "Scan Source Bin"
                : cameraScanTarget === "bin-transfer-dest-bin"
                  ? "Scan Destination Bin"
                  : cameraScanTarget === "bin-transfer-serial-source"
                    ? "Scan Serial Barcode / QR (SR No.)"
                    : cameraScanTarget === "bin-transfer-serial-dest"
                      ? "Re-scan Destination Barcode (Camera)"
                      : cameraScanTarget === "storage-location-transfer-source-bin"
                        ? "Scan Source Bin"
                        : "Scan Destination Bin"
          }
          onClose={() => setCameraScanTarget(null)}
          onResult={(value) => {
            const target = cameraScanTarget;
            setCameraScanTarget(null);
            if (!value || !target) return;
            const cleanCode = parseScannedQrText(value, "SERIAL");
            if (target === "bin-transfer-material-lookup") {
              setBinTransferCameraScanCode({ type: "material-lookup", code: cleanCode, timestamp: Date.now() });
            } else if (target === "bin-transfer-source-bin") {
              handleBinTransferSourceBinScan(cleanCode);
            } else if (target === "bin-transfer-dest-bin") {
              handleBinTransferDestinationBinScan(cleanCode);
            } else if (target === "bin-transfer-serial-source") {
              setBinTransferCameraScanCode({ type: "source-serial", code: cleanCode, timestamp: Date.now() });
            } else if (target === "bin-transfer-serial-dest") {
              setBinTransferCameraScanCode({ type: "dest-serial", code: cleanCode, timestamp: Date.now() });
            } else if (target === "storage-location-transfer-source-bin") {
              handleStorageLocationTransferSourceBinScan(cleanCode);
            } else if (target === "storage-location-transfer-dest-bin") {
              void handleStorageLocationTransferDestinationScan(cleanCode);
            }
          }}
        />
      ) : null}
    </div>
  );
}
