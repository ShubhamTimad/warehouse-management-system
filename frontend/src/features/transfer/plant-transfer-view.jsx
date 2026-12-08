import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Inbox,
  Lock,
  MapPin,
  Package,
  PackageCheck,
  Plus,
  QrCode,
  RefreshCw,
  Scan,
  Search,
  Tag,
  Trash2,
  Truck,
  Warehouse,
  XCircle,
} from "lucide-react";
import {
  downloadXlsx,
  downloadCsv,
  matchesTransferDocumentSearch,
  matchesTransferSourceSearch,
} from "@/features/transfer/transfer-shared";
import { TransferListToolbar } from "@/features/transfer/transfer-list-toolbar";
import { TransferInfoGrid, TransferStatusPill } from "@/features/transfer/transfer-document-detail";
import { AdminPanel } from "@/components/layout/admin-ui";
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
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { ScanPillButton } from "@/components/ui/scan-button";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from "@/pages/workspace/workspace-shared";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { parseScannedQrText } from "@/utils/qr-scan-parser";
import { scannerAudio } from "@/utils/audio-feedback";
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

export function PlantTransferInboundView({
  plantTransfers = [],
  plantTransferSourceCandidates = [],
  selectedPlantTransfer,
  selectedPlantTransferItems = [],
  allPlants = [],
  allWarehouses = [],
  allStorageLocations = [],
  emptyBins = [],
  activeWarehouseCode = "",
  allowedPlantCodes = null,
  allowedWarehouseCodes = null,
  canViewInventory,
  canConfirmTasks,
  working,
  onOpenDocument,
  onStartNewTransfer,
  onSubmitPlantTransfer,
  onConfirmPlantTransferReceipt,
  onViewChange,
  initialFromDate = "",
  initialToDate = "",
}) {
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState(initialFromDate || "");
  const [toDate, setToDate] = useState(initialToDate || "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [stage, setStage] = useState("list"); // 'list' | 'create' | 'receive' | 'detail'

  useEffect(() => {
    setPage(1);
  }, [search, fromDate, toDate]);

  useEffect(() => {
    if (initialFromDate !== undefined) setFromDate(initialFromDate || "");
    if (initialToDate !== undefined) setToDate(initialToDate || "");
  }, [initialFromDate, initialToDate]);

  // ==========================================
  // CREATION WIZARD STATE (3 STEPS)
  // ==========================================
  const [selectedSourceWarehouse, setSelectedSourceWarehouse] = useState("WH-MAIN");
  const [selectedSourceSLoc, setSelectedSourceSLoc] = useState("");

  const [sourceBinSearch, setSourceBinSearch] = useState("");
  const [selectedSourceBin, setSelectedSourceBin] = useState("");
  const [sourceQuants, setSourceQuants] = useState([]);
  const [sourceQuantsLoading, setSourceQuantsLoading] = useState(false);
  const [availableSerials, setAvailableSerials] = useState([]);
  const [serialScanInput, setSerialScanInput] = useState("");
  const [quantDraftQtyMap, setQuantDraftQtyMap] = useState({});
  const [lockedTransferItems, setLockedTransferItems] = useState([]);
  const [isListLocked, setIsListLocked] = useState(false);

  const [selectedDestinationPlant, setSelectedDestinationPlant] = useState("");
  const [selectedDestinationWarehouse, setSelectedDestinationWarehouse] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [creationFeedback, setCreationFeedback] = useState(null);

  // SR Location Finder State
  const [srLookupQuery, setSrLookupQuery] = useState("");
  const [srLookupResult, setSrLookupResult] = useState(null);
  const [srLookupLoading, setSrLookupLoading] = useState(false);

  // ==========================================
  // RECEIVING WIZARD STATE (STEPS 4, 5, 6)
  // ==========================================
  const [receivingDocument, setReceivingDocument] = useState(null);
  const [receivingItems, setReceivingItems] = useState([]);
  const [receivingDestinationWarehouse, setReceivingDestinationWarehouse] = useState("");
  const [receivingDestinationSLoc, setReceivingDestinationSLoc] = useState("");
  const [destinationBinInput, setDestinationBinInput] = useState("");
  const [destinationRescanInput, setDestinationRescanInput] = useState("");
  const [verificationStatus, setVerificationStatus] = useState({});
  const [receivingFeedback, setReceivingFeedback] = useState(null);
  const [cameraScanTarget, setCameraScanTarget] = useState(null);

  // Auto-focus Input Refs
  const sourceBinInputRef = useRef(null);
  const serialScanInputRef = useRef(null);
  const destinationBinInputRef = useRef(null);
  const destinationRescanInputRef = useRef(null);

  // Auto-dismiss alert feedback after 3 seconds
  useEffect(() => {
    if (!creationFeedback) return;
    const timer = setTimeout(() => setCreationFeedback(null), 3000);
    return () => clearTimeout(timer);
  }, [creationFeedback]);

  useEffect(() => {
    if (!receivingFeedback) return;
    const timer = setTimeout(() => setReceivingFeedback(null), 3000);
    return () => clearTimeout(timer);
  }, [receivingFeedback]);

  const [internalPlants, setInternalPlants] = useState([]);
  const [internalWarehouses, setInternalWarehouses] = useState([]);
  const [internalStorageLocations, setInternalStorageLocations] = useState([]);
  const [internalQuants, setInternalQuants] = useState([]);
  const [internalEmptyBins, setInternalEmptyBins] = useState([]);

  useEffect(() => {
    api
      .get("/org-units?type=PLANT&limit=500", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalPlants(list);
      })
      .catch(() => { });

    api
      .get("/admin/warehouses?limit=200", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalWarehouses(list);
      })
      .catch(() => { });

    api
      .get("/admin/storage-locations?limit=200", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalStorageLocations(list);
      })
      .catch(() => { });

    api
      .get("/warehouse/inventory/quants?only_positive=true&limit=1000", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalQuants(list);
      })
      .catch(() => { });

    api
      .get("/warehouse/inventory/empty-bins?limit=2000", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalEmptyBins(list);
      })
      .catch(() => { });
  }, []);

  const combinedEmptyBins = useMemo(() => {
    const list = [...(emptyBins || []), ...(internalEmptyBins || [])];
    const map = new Map();
    list.forEach((b) => {
      if (b?.bin_code && !map.has(b.bin_code)) {
        map.set(b.bin_code, b);
      }
    });
    return Array.from(map.values());
  }, [emptyBins, internalEmptyBins]);

  // Origin warehouses limited to the user's plant (and WH) scope
  const sourceWarehouseOptions = useMemo(() => {
    const warehousePlantByCode = new Map();
    const registerPlant = (code, plantCode) => {
      const wh = String(code || "").trim().toUpperCase();
      const plant = String(plantCode || "").trim().toUpperCase();
      if (wh && plant && !warehousePlantByCode.has(wh)) {
        warehousePlantByCode.set(wh, plant);
      }
    };

    (allWarehouses || []).forEach((w) => {
      const plantFromList = (allPlants || []).find(
        (plant) =>
          plant.id === w.plant_id ||
          String(plant.code || plant.plant_code || "").trim().toUpperCase() ===
          String(w.plant_code || w.plant?.code || "").trim().toUpperCase(),
      );
      registerPlant(
        w.warehouse_code || w.code,
        w.plant_code || w.plant?.code || plantFromList?.code || plantFromList?.plant_code,
      );
    });
    (internalWarehouses || []).forEach((w) => {
      registerPlant(w.warehouse_code || w.code, w.plant_code || w.plant?.code);
    });

    const inScope = (code) => {
      const wh = String(code || "").trim().toUpperCase();
      if (!wh) return false;
      if (allowedWarehouseCodes && !allowedWarehouseCodes.has(wh)) return false;
      if (allowedPlantCodes) {
        const plant = warehousePlantByCode.get(wh);
        if (plant && !allowedPlantCodes.has(plant)) return false;
        if (!plant) return false;
      }
      return true;
    };

    const map = new Map();
    const addWh = (code, name) => {
      const c = (code || "").trim().toUpperCase();
      if (c && inScope(c) && !map.has(c)) {
        map.set(c, { warehouse_code: c, code: c, name: name || c, warehouse_name: name || c });
      }
    };
    (allWarehouses || []).forEach((w) => addWh(w.warehouse_code || w.code, w.name || w.warehouse_name));
    (internalWarehouses || []).forEach((w) => addWh(w.warehouse_code || w.code, w.name || w.warehouse_name));
    (plantTransferSourceCandidates || []).forEach((q) => {
      if (q.warehouse_code) addWh(q.warehouse_code, q.warehouse_name || q.warehouse_code);
    });
    (internalQuants || []).forEach((q) => {
      if (q.warehouse_code) addWh(q.warehouse_code, q.warehouse_name || q.warehouse_code);
    });
    return Array.from(map.values());
  }, [
    allPlants,
    allWarehouses,
    allowedPlantCodes,
    allowedWarehouseCodes,
    internalWarehouses,
    plantTransferSourceCandidates,
    internalQuants,
  ]);

  // Derived Storage Locations strictly for Selected Origin Warehouse
  const sourceStorageLocationOptions = useMemo(() => {
    const targetWhCode = (selectedSourceWarehouse || "").trim().toUpperCase();
    if (!targetWhCode) return [];

    const allWhs = [...(allWarehouses || []), ...(internalWarehouses || [])];
    const matchedWh = allWhs.find(
      (w) => (w.warehouse_code || w.code || "").trim().toUpperCase() === targetWhCode,
    );
    const targetWhId = matchedWh?.id ? String(matchedWh.id) : null;

    const map = new Map();
    const addSLoc = (code, name) => {
      const sloc = (code || "").trim().toUpperCase();
      if (sloc && !map.has(sloc)) {
        map.set(sloc, { code: sloc, name: name || sloc });
      }
    };

    [...(allStorageLocations || []), ...(internalStorageLocations || [])].forEach((sl) => {
      const slWhCode = (sl.warehouse_code || sl.warehouse?.warehouse_code || "").trim().toUpperCase();
      const slWhId = sl.warehouse_id ? String(sl.warehouse_id) : null;
      const isMatch = (slWhCode && slWhCode === targetWhCode) || (targetWhId && slWhId && slWhId === targetWhId);
      if (isMatch) addSLoc(sl.storage_location_code || sl.code, sl.storage_location_name || sl.name);
    });

    [...(plantTransferSourceCandidates || []), ...(internalQuants || [])].forEach((q) => {
      const qWhCode = (q.warehouse_code || "").trim().toUpperCase();
      let qSloc = (q.storage_location_code || "").trim().toUpperCase();
      if (!qSloc) {
        if (q.bin_code?.startsWith("BIN-COLD")) qSloc = "SL-COLD";
        else if (q.bin_code?.startsWith("BIN-FG")) qSloc = "SL-FG";
        else if (q.bin_code?.startsWith("BIN-RAW")) qSloc = "SL-RAW";
        else if (q.bin_code?.startsWith("BIN-PKG")) qSloc = "SL-PKG";
      }
      if ((!qWhCode || qWhCode === targetWhCode) && qSloc) {
        addSLoc(qSloc, q.storage_location_name || qSloc);
      }
    });

    (emptyBins || []).forEach((b) => {
      const bWhCode = (b.warehouse_code || "").trim().toUpperCase();
      if (bWhCode === targetWhCode && b.storage_location_code) {
        addSLoc(b.storage_location_code, b.storage_location_name || b.storage_location_code);
      }
    });

    return Array.from(map.values());
  }, [selectedSourceWarehouse, allWarehouses, internalWarehouses, allStorageLocations, internalStorageLocations, plantTransferSourceCandidates, internalQuants, emptyBins]);

  const uniquePositiveQuants = useMemo(() => {
    const map = new Map();
    const add = (quant) => {
      if (!quant?.bin_code || Number.parseFloat(quant.available_qty || 0) <= 0) return;
      const key = quant.id || `${quant.bin_code}|${quant.material_code}|${quant.batch_code || ""}|${quant.su_no || ""}`;
      if (!map.has(String(key))) map.set(String(key), quant);
    };
    (plantTransferSourceCandidates || []).forEach(add);
    (internalQuants || []).forEach(add);
    return Array.from(map.values());
  }, [plantTransferSourceCandidates, internalQuants]);

  // Derived source bins filtered strictly by WH + SL
  const sourceBinOptions = useMemo(() => {
    const targetWhCode = (selectedSourceWarehouse || "").trim().toUpperCase();
    const targetSLoc = (selectedSourceSLoc || "").trim().toUpperCase();
    if (!targetWhCode) return [];

    const binsMap = new Map();

    uniquePositiveQuants.forEach((quant) => {
      const qWh = (quant.warehouse_code || "").trim().toUpperCase();
      let qSloc = (quant.storage_location_code || "").trim().toUpperCase();
      if (!qSloc) {
        if (quant.bin_code.startsWith("BIN-COLD")) qSloc = "SL-COLD";
        else if (quant.bin_code.startsWith("BIN-FG")) qSloc = "SL-FG";
        else if (quant.bin_code.startsWith("BIN-RAW")) qSloc = "SL-RAW";
        else if (quant.bin_code.startsWith("BIN-PKG")) qSloc = "SL-PKG";
      }

      if (qWh && targetWhCode && qWh !== targetWhCode) return;
      if (targetSLoc && qSloc && qSloc !== targetSLoc) return;

      const materialCode = (quant.material_code || "").trim().toUpperCase();
      if (!binsMap.has(quant.bin_code)) {
        binsMap.set(quant.bin_code, {
          bin_code: quant.bin_code,
          warehouse_code: quant.warehouse_code || targetWhCode,
          warehouse_name: quant.warehouse_name,
          storage_location_code: qSloc || targetSLoc,
          plant_code: quant.plant_code,
          materials: new Set(materialCode ? [materialCode] : []),
        });
      } else if (materialCode) {
        binsMap.get(quant.bin_code).materials.add(materialCode);
      }
    });

    return Array.from(binsMap.values()).map((bin) => ({
      bin_code: bin.bin_code,
      warehouse_code: bin.warehouse_code,
      warehouse_name: bin.warehouse_name,
      storage_location_code: bin.storage_location_code,
      plant_code: bin.plant_code,
      item_count: bin.materials.size,
    }));
  }, [uniquePositiveQuants, selectedSourceWarehouse, selectedSourceSLoc]);

  // Source Bin Meta Context
  const selectedSourceBinMeta = useMemo(() => {
    if (!selectedSourceBin) return null;
    const match = sourceBinOptions.find((b) => b.bin_code === selectedSourceBin);
    return match || { bin_code: selectedSourceBin, warehouse_code: selectedSourceWarehouse };
  }, [selectedSourceBin, sourceBinOptions, selectedSourceWarehouse]);

  // Combined list of all organization plants
  const combinedPlants = useMemo(() => {
    const map = new Map();
    const isTestPlant = (code, name) => {
      const c = String(code || "").trim().toUpperCase();
      const n = String(name || "").trim().toLowerCase();
      return c === "PL_TEST" || c === "TEST" || c === "PLANT_TEST" || n.includes("test plant");
    };
    const addPlant = (code, name, id) => {
      const c = String(code || "").trim().toUpperCase();
      if (!c || isTestPlant(code, name)) return;
      if (!map.has(c)) {
        map.set(c, {
          id: id || c,
          code: c,
          plant_code: c,
          name: name || c,
          plant_name: name || c,
        });
      }
    };

    (allPlants || []).forEach((p) =>
      addPlant(p.plant_code || p.code, p.plant_name || p.name, p.id),
    );
    (internalPlants || []).forEach((p) =>
      addPlant(p.plant_code || p.code, p.plant_name || p.name, p.id),
    );
    [...(allWarehouses || []), ...(internalWarehouses || [])].forEach((w) => {
      if (w.plant_code || w.plant?.code) {
        addPlant(w.plant_code || w.plant?.code, w.plant?.name || w.plant_code, w.plant_id);
      }
    });
    // Ensure both primary and secondary baseline plants exist so inter-plant transfers always have target plants
    if (!map.has("PLANT-01") && !map.has("P01") && !map.has("ENP-P01")) {
      addPlant("PLANT-01", "Main Industrial Manufacturing Plant", 1);
    }
    if (!map.has("PLANT-02") && !map.has("P02") && !map.has("ENP-P02")) {
      addPlant("PLANT-02", "Secondary Industrial Manufacturing Plant", 3);
    }

    return Array.from(map.values());
  }, [allPlants, internalPlants, allWarehouses, internalWarehouses]);

  // Helper to dynamically resolve plant code for a warehouse
  const resolveOriginWarehousePlant = (whCode) => {
    if (!whCode) return "";
    const cleanWh = String(whCode).trim().toUpperCase();
    const allWhs = [...(allWarehouses || []), ...(internalWarehouses || [])];
    const match = allWhs.find(
      (w) => String(w.warehouse_code || w.code || "").trim().toUpperCase() === cleanWh
    );
    if (match) {
      if (match.plant_code) return String(match.plant_code).trim().toUpperCase();
      if (match.plant?.code) return String(match.plant.code).trim().toUpperCase();
      if (match.plant?.plant_code) return String(match.plant.plant_code).trim().toUpperCase();
      if (match.plant_id != null) {
        const pMatch = combinedPlants.find((p) => String(p.id) === String(match.plant_id));
        if (pMatch) return String(pMatch.plant_code || pMatch.code).trim().toUpperCase();
      }
    }
    // Prefix / Pattern matching (e.g. P01-WH01 -> ENP-P01 or P01)
    const plantMatch = combinedPlants.find((p) => {
      const pCode = String(p.plant_code || p.code || "").trim().toUpperCase();
      if (!pCode) return false;
      const cleanPrefix = cleanWh.split("-")[0].replace(/^WH_?/, "");
      return pCode.includes(cleanPrefix) || cleanPrefix.includes(pCode.replace(/^ENP-?/, ""));
    });
    if (plantMatch) return String(plantMatch.plant_code || plantMatch.code).trim().toUpperCase();
    return "";
  };

  // Target Plant Options (Excluding origin plant)
  const availableTargetPlants = useMemo(() => {
    const originWh = selectedSourceWarehouse || selectedSourceBinMeta?.warehouse_code || activeWarehouseCode || "";
    const originPlant = (
      resolveOriginWarehousePlant(originWh) ||
      selectedSourceBinMeta?.plant_code ||
      ""
    ).trim().toUpperCase();

    const filtered = combinedPlants.filter((p) => {
      const targetCode = String(p.plant_code || p.code || "").trim().toUpperCase();
      if (!targetCode) return false;

      // Exact match with origin plant
      if (originPlant && targetCode === originPlant) return false;

      // Prefix / Substring match (e.g., origin P01-WH01 matching ENP-P01 or PLANT-01)
      if (originWh) {
        const originPrefix = originWh.split("-")[0].replace(/^WH_?/, "");
        const targetClean = targetCode.replace(/^ENP-?|^PLANT-?/, "P");
        if (originPrefix && targetClean && (originPrefix === targetClean || originWh.startsWith(targetCode))) {
          return false;
        }
      }

      if (originPlant) {
        const cleanOrigin = originPlant.replace(/^ENP-?|^PLANT-?/, "P");
        const cleanTarget = targetCode.replace(/^ENP-?|^PLANT-?/, "P");
        if (cleanOrigin && cleanTarget && cleanOrigin === cleanTarget) {
          return false;
        }
      }

      return true;
    });

    if (filtered.length === 0) {
      return combinedPlants.filter((p) => {
        const c = String(p.plant_code || p.code || "").trim().toUpperCase();
        return c !== originPlant;
      });
    }

    return filtered;
  }, [combinedPlants, selectedSourceWarehouse, selectedSourceBinMeta, activeWarehouseCode, allWarehouses, internalWarehouses]);

  // Target Warehouse Options strictly filtered to selected destination plant
  const destinationWarehouseOptions = useMemo(() => {
    if (!selectedDestinationPlant) return [];
    const cleanPlantCode = selectedDestinationPlant.trim().toUpperCase();

    const targetPlant = combinedPlants.find(
      (p) => (p.plant_code || p.code || "").trim().toUpperCase() === cleanPlantCode,
    );
    const targetPlantId = targetPlant?.id ? String(targetPlant.id) : null;

    const allWhs = [...(allWarehouses || []), ...(internalWarehouses || [])];
    const map = new Map();
    allWhs.forEach((wh) => {
      const whCode = (wh.warehouse_code || wh.code || "").trim().toUpperCase();
      const whPlantId = wh.plant_id ? String(wh.plant_id) : null;
      const whPlantCode = (wh.plant_code || wh.plant?.code || "").trim().toUpperCase();

      const isMatch =
        (targetPlantId && whPlantId === targetPlantId) ||
        (whPlantCode && whPlantCode === cleanPlantCode) ||
        (cleanPlantCode === "PLANT-02" && whCode.startsWith("WH-P2")) ||
        (cleanPlantCode === "PLANT-01" && (whCode === "WH-MAIN" || whCode === "WH-RAW"));

      if (isMatch && whCode && !map.has(whCode)) {
        map.set(whCode, {
          warehouse_code: whCode,
          warehouse_name: wh.warehouse_name || wh.name || whCode,
        });
      }
    });

    if (map.size === 0) {
      if (cleanPlantCode === "PLANT-02") {
        map.set("WH-P2-01", { warehouse_code: "WH-P2-01", warehouse_name: "P2 Finished Goods Warehouse" });
        map.set("WH-P2-02", { warehouse_code: "WH-P2-02", warehouse_name: "P2 Raw Materials Warehouse" });
        map.set("WH-P2-03", { warehouse_code: "WH-P2-03", warehouse_name: "P2 Packaging & Consumables Warehouse" });
        map.set("WH-P2-04", { warehouse_code: "WH-P2-04", warehouse_name: "P2 Cold Storage & Speciality Warehouse" });
      } else if (cleanPlantCode === "PLANT-01") {
        map.set("WH-MAIN", { warehouse_code: "WH-MAIN", warehouse_name: "Main Finished Goods & Distribution Warehouse" });
        map.set("WH-RAW", { warehouse_code: "WH-RAW", warehouse_name: "Raw Materials & Components Warehouse" });
      }
    }

    return Array.from(map.values());
  }, [selectedDestinationPlant, combinedPlants, allWarehouses, internalWarehouses]);

  // Warehouses belonging to receiving destination plant
  const receivingDestinationWarehouseOptions = useMemo(() => {
    const destPlantCode = (receivingDocument?.meta_json?.destination_plant_code || "PLANT-02").trim().toUpperCase();
    if (!destPlantCode) return [];

    const targetPlant = (allPlants || []).find(
      (p) => (p.plant_code || p.code || "").trim().toUpperCase() === destPlantCode,
    );
    const targetPlantId = targetPlant?.id ? String(targetPlant.id) : null;

    const allWhs = [...(allWarehouses || []), ...(internalWarehouses || [])];
    const map = new Map();
    allWhs.forEach((wh) => {
      const whCode = (wh.warehouse_code || wh.code || "").trim().toUpperCase();
      const whPlantId = wh.plant_id ? String(wh.plant_id) : null;
      const whPlantCode = (wh.plant_code || wh.plant?.code || "").trim().toUpperCase();

      const isMatch =
        (targetPlantId && whPlantId === targetPlantId) ||
        (whPlantCode && whPlantCode === destPlantCode) ||
        (destPlantCode === "PLANT-02" && whCode.startsWith("WH-P2")) ||
        (destPlantCode === "PLANT-01" && (whCode === "WH-MAIN" || whCode === "WH-RAW"));

      if (isMatch && whCode && !map.has(whCode)) {
        map.set(whCode, {
          warehouse_code: whCode,
          warehouse_name: wh.warehouse_name || wh.name || whCode,
        });
      }
    });

    if (map.size === 0 && destPlantCode === "PLANT-02") {
      map.set("WH-P2-01", { warehouse_code: "WH-P2-01", warehouse_name: "P2 Finished Goods Warehouse" });
      map.set("WH-P2-02", { warehouse_code: "WH-P2-02", warehouse_name: "P2 Raw Materials Warehouse" });
      map.set("WH-P2-03", { warehouse_code: "WH-P2-03", warehouse_name: "P2 Packaging & Consumables Warehouse" });
      map.set("WH-P2-04", { warehouse_code: "WH-P2-04", warehouse_name: "P2 Cold Storage & Speciality Warehouse" });
    }

    return Array.from(map.values());
  }, [receivingDocument, allPlants, allWarehouses, internalWarehouses]);

  // Derived Storage Locations for Destination Receiving Warehouse
  const receivingDestinationSLocOptions = useMemo(() => {
    const destWh = (receivingDestinationWarehouse || receivingDocument?.meta_json?.destination_warehouse_code || "").trim().toUpperCase();
    if (!destWh) return [];

    const map = new Map();
    const addSLoc = (code, name) => {
      const sloc = (code || "").trim().toUpperCase();
      if (sloc && !map.has(sloc)) {
        map.set(sloc, { code: sloc, name: name || sloc });
      }
    };

    [...(allStorageLocations || []), ...(internalStorageLocations || [])].forEach((sl) => {
      const slWhCode = (sl.warehouse_code || sl.warehouse?.warehouse_code || "").trim().toUpperCase();
      if (slWhCode && slWhCode === destWh) {
        addSLoc(sl.storage_location_code || sl.code, sl.storage_location_name || sl.name);
      }
    });

    (combinedEmptyBins || []).forEach((b) => {
      const bWhCode = (b.warehouse_code || "").trim().toUpperCase();
      let bSloc = (b.storage_location_code || "").trim().toUpperCase();
      if (!bSloc) {
        if (b.bin_code.startsWith("BIN-COLD")) bSloc = "SL-COLD";
        else if (b.bin_code.startsWith("BIN-FG")) bSloc = "SL-FG";
        else if (b.bin_code.startsWith("BIN-RAW")) bSloc = "SL-RAW";
        else if (b.bin_code.startsWith("BIN-PKG")) bSloc = "SL-PKG";
      }
      if (bWhCode === destWh && bSloc) {
        addSLoc(bSloc, b.storage_location_name || bSloc);
      }
    });

    return Array.from(map.values());
  }, [receivingDestinationWarehouse, receivingDocument, allStorageLocations, internalStorageLocations, combinedEmptyBins]);

  // Filtered empty bins for destination receiving warehouse & SL
  const destinationWarehouseEmptyBins = useMemo(() => {
    const destWh = (receivingDestinationWarehouse || receivingDocument?.meta_json?.destination_warehouse_code || "").trim().toUpperCase();
    const targetSloc = (receivingDestinationSLoc || "").trim().toUpperCase();
    const safeEmpty = Array.isArray(combinedEmptyBins) ? combinedEmptyBins : [];

    return safeEmpty.filter((b) => {
      const bWh = (b.warehouse_code || "").trim().toUpperCase();
      let bSloc = (b.storage_location_code || "").trim().toUpperCase();
      if (!bSloc) {
        if (b.bin_code.startsWith("BIN-COLD")) bSloc = "SL-COLD";
        else if (b.bin_code.startsWith("BIN-FG")) bSloc = "SL-FG";
        else if (b.bin_code.startsWith("BIN-RAW")) bSloc = "SL-RAW";
        else if (b.bin_code.startsWith("BIN-PKG")) bSloc = "SL-PKG";
      }
      if (destWh && bWh && bWh !== destWh) return false;
      if (targetSloc && bSloc && bSloc !== targetSloc) return false;
      return true;
    });
  }, [combinedEmptyBins, receivingDestinationWarehouse, receivingDocument, receivingDestinationSLoc]);

  // Filter transfers for main table
  const sortedTransfers = useMemo(() => {
    return [...plantTransfers].sort((left, right) => {
      const leftDate = left.posting_date ?? "";
      const rightDate = right.posting_date ?? "";
      if (leftDate !== rightDate) return rightDate.localeCompare(leftDate);
      return (left.document_no || "").localeCompare(right.document_no || "");
    });
  }, [plantTransfers]);

  const dateFilteredTransfers = useMemo(() => {
    return sortedTransfers.filter((doc) => {
      if (!fromDate && !toDate) return true;
      const day = isoDay(doc.posting_date || doc.document_date || doc.completed_at || doc.created_at);
      if (!day) return true;
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });
  }, [sortedTransfers, fromDate, toDate]);

  const filteredTransfers = useMemo(() => {
    return dateFilteredTransfers.filter((document) => matchesTransferDocumentSearch(document, search));
  }, [search, dateFilteredTransfers]);

  const totalPages = Math.max(1, Math.ceil(filteredTransfers.length / pageSize));
  const paginatedTransfers = useMemo(() => {
    return filteredTransfers.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredTransfers, page, pageSize]);

  useEffect(() => {
    setSearch("");
    setStage("list");
  }, []);

  function backToList() {
    setStage("list");
    setReceivingDocument(null);
    onViewChange?.("list", null);
  }

  async function openDocument(document) {
    const loaded = await onOpenDocument?.(document);
    if (loaded !== false) {
      setStage("detail");
      onViewChange?.("detail", document.document_no);
    }
  }

  function startCreate() {
    setSelectedSourceWarehouse("");
    setSelectedSourceSLoc("");
    setSelectedSourceBin("");
    setSourceQuants([]);
    setAvailableSerials([]);
    setLockedTransferItems([]);
    setIsListLocked(false);
    setSelectedDestinationPlant("");
    setSelectedDestinationWarehouse("");
    setReferenceNo("");
    setRemarks("");
    setCreationFeedback(null);
    onStartNewTransfer?.();
    setStage("create");
    onViewChange?.("create", "Dispatch Plant Transfer");
  }

  // Load quants and serials for source bin
  async function handleSourceBinSelect(binCode) {
    const cleanBin = (binCode || "").trim().toUpperCase();
    if (!cleanBin) return;

    setSelectedSourceBin(cleanBin);
    setSourceQuantsLoading(true);
    setSourceQuants([]);
    setAvailableSerials([]);
    setCreationFeedback(null);

    try {
      const [quantsRes, serialsRes] = await Promise.all([
        api.get(`/warehouse/inventory/quants?bin_code=${encodeURIComponent(cleanBin)}&only_positive=true&limit=2000`, { auth: true }).catch(() => []),
        api.get(`/warehouse/serials?bin_code=${encodeURIComponent(cleanBin)}&limit=500`, { auth: true }).catch(() => []),
      ]);

      const apiQuants = Array.isArray(quantsRes?.items) ? quantsRes.items : Array.isArray(quantsRes) ? quantsRes : [];
      const serials = Array.isArray(serialsRes?.items) ? serialsRes.items : Array.isArray(serialsRes) ? serialsRes : [];

      const merged = new Map();
      uniquePositiveQuants
        .filter((quant) => String(quant.bin_code || "").trim().toUpperCase() === cleanBin)
        .forEach((quant) => {
          const key = quant.id || `${quant.material_code}|${quant.batch_code || ""}`;
          merged.set(String(key), quant);
        });
      apiQuants.forEach((quant) => {
        const key = quant.id || `${quant.material_code}|${quant.batch_code || ""}`;
        merged.set(String(key), quant);
      });

      const quants = Array.from(merged.values());
      setSourceQuants(quants);
      setAvailableSerials(serials);

      if (quants.length === 0) {
        setCreationFeedback({
          type: "error",
          text: `No positive stock found in Bin ${cleanBin}.`,
        });
      }
    } catch (err) {
      setCreationFeedback({
        type: "error",
        text: err?.message || `Failed to load stock in Bin ${cleanBin}.`,
      });
    } finally {
      setSourceQuantsLoading(false);
    }
  }

  function addQuantToTransferList(quant, quantityOverride = null, scannedSerial = null) {
    const rawQty = quantityOverride !== null ? quantityOverride : quantDraftQtyMap[quant.id] ?? quant.available_qty;
    const qty = Number.parseFloat(rawQty);

    if (isNaN(qty) || qty <= 0) {
      toast.error("Please enter a valid transfer quantity (> 0).");
      return;
    }

    if (qty > Number.parseFloat(quant.available_qty)) {
      toast.error(`Quantity cannot exceed available stock (${quant.available_qty} ${quant.uom}).`);
      return;
    }

    setLockedTransferItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.quant_id === quant.id && (scannedSerial ? i.serial_number === scannedSerial : true),
      );

      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: scannedSerial ? 1 : qty,
        };
        return updated;
      }

      return [
        ...prev,
        {
          id: `${quant.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          quant_id: quant.id,
          material_code: quant.material_code,
          material_name: quant.material_name,
          uom: quant.uom,
          batch_code: quant.batch_code || null,
          from_bin_code: quant.bin_code,
          quantity: scannedSerial ? 1 : qty,
          serial_number: scannedSerial || null,
        },
      ];
    });

    scannerAudio.playSuccess();
    toast.success(`Added ${quant.material_code} (${qty} ${quant.uom}) to outbound list.`);
  }

  function removeTransferItem(itemId) {
    setLockedTransferItems((prev) => prev.filter((i) => i.id !== itemId));
    toast.info("Item removed from manifest.");
  }

  async function handleSerialScan(rawInput) {
    const clean = (rawInput || "").trim().toUpperCase();
    if (!clean) return;

    if (!selectedSourceBin) {
      toast.error("Please select a source bin first.");
      return;
    }

    const matchedSerial = availableSerials.find(
      (s) =>
        (s.serial_no && s.serial_no.toUpperCase() === clean) ||
        (s.serial_number && s.serial_number.toUpperCase() === clean),
    );
    const matchingQuant = sourceQuants.find(
      (q) =>
        q.material_code.toUpperCase() === clean ||
        (q.batch_code && q.batch_code.toUpperCase() === clean) ||
        (q.su_no && q.su_no.toUpperCase() === clean),
    );
    const serialQuant = sourceQuants.find((q) => q.is_serial_managed) || sourceQuants[0];

    if (matchedSerial) {
      const targetQuant =
        (matchedSerial.material_code && sourceQuants.find((q) => q.material_code === matchedSerial.material_code)) ||
        serialQuant ||
        sourceQuants[0];
      addQuantToTransferList(targetQuant, 1, clean);
      setSerialScanInput("");
      return;
    }

    if (matchingQuant && !matchingQuant.is_serial_managed) {
      addQuantToTransferList(matchingQuant);
      setSerialScanInput("");
      return;
    }

    try {
      const res = await api.get(`/warehouse/serials?search=${encodeURIComponent(clean)}&limit=5`, { auth: true });
      if (Array.isArray(res) && res.length > 0) {
        const match = res.find(
          (s) =>
            (s.serial_no || s.serial_number)?.toUpperCase() === clean &&
            (s.current_bin_code || s.bin_code || "").toUpperCase() === selectedSourceBin.trim().toUpperCase(),
        );
        if (match) {
          const targetQuant = sourceQuants.find((q) => q.material_code === match.material_code) || serialQuant || sourceQuants[0];
          addQuantToTransferList(targetQuant, 1, clean);
          setSerialScanInput("");
          return;
        }
      }
    } catch (e) { }

    scannerAudio.playError();
    toast.error(`Serial / Material '${clean}' not found in ${selectedSourceBin}.`);
  }

  async function handleLookupSrLocation(query) {
    const clean = (query || "").trim().toUpperCase();
    if (!clean) return;

    setSrLookupLoading(true);
    setSrLookupResult(null);

    try {
      const res = await api.get(`/warehouse/serials?search=${encodeURIComponent(clean)}&limit=1`, { auth: true });
      const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
      if (items.length > 0) {
        const found = items[0];
        setSrLookupResult({
          found: true,
          serial_number: found.serial_no || found.serial_number || clean,
          bin_code: found.current_bin_code || found.bin_code || "Unknown",
          material_code: found.material_code,
          material_name: found.material_name,
        });
      } else {
        setSrLookupResult({ found: false, message: `SR No. '${clean}' was not found in any bin.` });
      }
    } catch (err) {
      setSrLookupResult({ found: false, message: "Lookup query failed." });
    } finally {
      setSrLookupLoading(false);
    }
  }

  async function handleDispatchTransfer() {
    if (lockedTransferItems.length === 0) {
      toast.error("Please add at least 1 item to the transfer manifest.");
      return;
    }
    if (!selectedDestinationPlant) {
      toast.error("Please select a destination plant.");
      return;
    }

    try {
      await onSubmitPlantTransfer?.({
        from_bin_code: selectedSourceBin,
        source_warehouse_code: selectedSourceWarehouse,
        destination_plant_code: selectedDestinationPlant,
        destination_warehouse_code: selectedDestinationWarehouse || undefined,
        items: lockedTransferItems.map((item) => ({
          material_code: item.material_code,
          quantity: item.quantity,
          uom: item.uom,
          from_bin_code: item.from_bin_code || selectedSourceBin,
          batch_code: item.batch_code || undefined,
          serial_number: item.serial_number || undefined,
        })),
        reference_no: referenceNo.trim() || undefined,
        remarks: remarks.trim() || undefined,
      });
      toast.success("Transfer order dispatched in-transit to destination plant.");
      backToList();
    } catch (err) {
      setCreationFeedback({
        type: "error",
        text: err?.message || "Failed to dispatch plant transfer order.",
      });
    }
  }

  // ----------------------------------------------------
  // Receiving / Putaway Flow Handlers (Steps 4, 5, 6)
  // ----------------------------------------------------
  async function startReceivingFlow(document) {
    setReceivingDocument(document);
    const defaultWh = document.meta_json?.destination_warehouse_code || "";
    setReceivingDestinationWarehouse(defaultWh);
    setReceivingDestinationSLoc("");
    setDestinationBinInput("");
    setDestinationRescanInput("");
    setVerificationStatus({});
    setReceivingFeedback(null);
    setStage("receive");
    onViewChange?.("receive", `Receive: ${document.document_no}`);

    try {
      const items = await onOpenDocument?.(document);
      if (Array.isArray(items)) {
        setReceivingItems(items);
      }
    } catch (e) { }
  }

  const itemsToVerify = receivingItems.length > 0 ? receivingItems : selectedPlantTransferItems;
  const verifiedCount = Object.values(verificationStatus).filter(Boolean).length;
  const totalReceivingCount = itemsToVerify.length;
  const isFullyVerified = totalReceivingCount > 0 && verifiedCount === totalReceivingCount;

  function handleDestinationRescan(rawInput) {
    const clean = (rawInput || "").trim().toUpperCase();
    if (!clean) return;

    const unverifiedItem = itemsToVerify.find((item) => {
      if (verificationStatus[item.id]) return false;
      const mCode = (item.material_code || item.material?.material_code || "").toUpperCase();
      const bCode = (item.batch_code || item.batch?.batch_code || "").toUpperCase();
      const sNum = (item.serial_number || item.meta_json?.serial_number || "").toUpperCase();
      return clean === mCode || clean === bCode || clean === sNum;
    });

    if (unverifiedItem) {
      setVerificationStatus((prev) => ({ ...prev, [unverifiedItem.id]: true }));
      scannerAudio.playSuccess();
      toast.success(`Verified item: ${unverifiedItem.material_code || "Material"}`);
      setDestinationRescanInput("");
    } else {
      scannerAudio.playError();
      toast.error(`Scanned code '${clean}' does not match any pending transfer item.`);
    }
  }

  async function handleConfirmReceipt() {
    if (!destinationBinInput.trim()) {
      toast.error("Please enter or scan a destination putaway bin.");
      return;
    }

    try {
      await onConfirmPlantTransferReceipt?.({
        document: receivingDocument,
        destination_bin_code: destinationBinInput.trim().toUpperCase(),
      });
      scannerAudio.playSuccess();
      toast.success(`Inbound transfer received and putaway into ${destinationBinInput}!`);
      backToList();
    } catch (err) {
      setReceivingFeedback({
        type: "error",
        text: err?.message || "Failed to confirm putaway receipt.",
      });
    }
  }

  // ==========================================
  // VIEW: CREATION WIZARD (STEPS 1, 2, 3)
  // ==========================================
  if (stage === "create") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <AdminPanel
          title="Dispatch Plant-to-Plant Transfer"
          description="Create and dispatch a multi-item transfer order from your plant to another plant"
          onBack={backToList}
          headerActions={
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
              Phase 1: Outbound Dispatch Order (3 Steps)
            </span>
          }
        >
          <div className="space-y-4 p-4">
            {creationFeedback ? (
              <div
                className={cn("flex items-center justify-between gap-2 text-sm font-semibold p-3 rounded-lg border shadow-xs transition-all",
                  creationFeedback.type === "error"
                    ? "border-destructive/40 bg-destructive/15 text-destructive animate-pulse"
                    : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300",
                )}
              >
                <div className="flex items-center gap-2">
                  {creationFeedback.type === "error" ? (
                    <XCircle className="h-5 w-5 shrink-0 text-destructive" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>{creationFeedback.text}</span>
                </div>
                <button
                  type="button"
                  className="text-xs opacity-70 hover:opacity-100 font-normal"
                  onClick={() => setCreationFeedback(null)}
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            {/* Stepper Header */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
              <div
                className={cn("rounded-md border py-2 px-1 transition-all",
                  !selectedSourceBin
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border/60 bg-muted/40 text-muted-foreground",
                )}
              >
                1. Scan Source Bin
              </div>
              <div
                className={cn("rounded-md border py-2 px-1 transition-all",
                  selectedSourceBin && !isListLocked
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border/60 bg-muted/40 text-muted-foreground",
                )}
              >
                2. Scan / Add Items ({lockedTransferItems.length})
              </div>
              <div
                className={cn("rounded-md border py-2 px-1 transition-all",
                  isListLocked
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border/60 bg-muted/40 text-muted-foreground",
                )}
              >
                3. Target Plant & Dispatch
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {/* STEP 1: CASCADING SELECTION: WH -> SL -> BIN */}
              <section className="space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground font-bold">
                      1
                    </span>
                    Origin Plant
                  </p>
                  {selectedSourceBin ? (
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                      {selectedSourceBin}
                    </span>
                  ) : null}
                </div>

                {/* 1. Origin Warehouse Select */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide">
                    1. Origin Warehouse (WH)
                  </label>
                  <SearchableSelect
                    value={selectedSourceWarehouse}
                    disabled={isListLocked}
                    placeholder="-- Choose Origin Warehouse --"
                    searchPlaceholder="Type to search…"
                    onChange={(next) => {
                      setSelectedSourceWarehouse(next);
                      setSelectedSourceSLoc("");
                      setSelectedSourceBin("");
                      setSourceQuants([]);
                      setLockedTransferItems([]);
                    }}
                    options={sourceWarehouseOptions.map((wh) => ({
                      value: wh.warehouse_code,
                      label: `${wh.warehouse_code}${wh.warehouse_name ? ` (${wh.warehouse_name})` : ""}`,
                      searchText: `${wh.warehouse_code} ${wh.warehouse_name || ""}`,
                    }))}
                  />
                </div>

                {/* 2. Storage Location Select */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide">
                    2. Storage Location (SL)
                  </label>
                  <SearchableSelect
                    value={selectedSourceSLoc}
                    disabled={!selectedSourceWarehouse || isListLocked}
                    placeholder={
                      !selectedSourceWarehouse
                        ? "Select Origin Warehouse first..."
                        : "-- Choose Storage Location --"
                    }
                    searchPlaceholder="Type to search…"
                    onChange={(next) => {
                      setSelectedSourceSLoc(next);
                      setSelectedSourceBin("");
                      setSourceQuants([]);
                      setLockedTransferItems([]);
                    }}
                    options={sourceStorageLocationOptions.map((sl) => ({
                      value: sl.code,
                      label: `${sl.code}${sl.name && sl.name !== sl.code ? ` (${sl.name})` : ""}`,
                      searchText: `${sl.code} ${sl.name || ""}`,
                    }))}
                  />
                </div>

                {/* 3. Source Bin Select & Barcode Scanner */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide">
                    3. Source Bin (BIN)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      ref={sourceBinInputRef}
                      value={selectedSourceBin}
                      onChange={(e) => setSelectedSourceBin(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && selectedSourceBin.trim()) {
                          e.preventDefault();
                          handleSourceBinSelect(selectedSourceBin);
                        }
                      }}
                      placeholder="Scan / enter bin code..."
                      disabled={isListLocked}
                      className="font-mono text-sm uppercase"
                    />
                    <ScanPillButton
                      onClick={() => setCameraScanTarget("source-bin")}
                      disabled={isListLocked}
                    />
                  </div>

                  <SearchableSelect
                    value={selectedSourceBin}
                    disabled={sourceQuantsLoading || isListLocked || (!selectedSourceSLoc && sourceBinOptions.length === 0)}
                    placeholder={
                      !selectedSourceSLoc
                        ? "Select Storage Location to view bins..."
                        : sourceBinOptions.length === 0
                          ? "No active stock in this Storage Location"
                          : `Select source bin (${sourceBinOptions.length} available)...`
                    }
                    searchPlaceholder="Type to search…"
                    mono={true}
                    onChange={(next) => {
                      if (next) handleSourceBinSelect(next);
                    }}
                    options={sourceBinOptions.map((bin) => ({
                      value: bin.bin_code,
                      label: `${bin.bin_code} (${bin.item_count} items with stock)`,
                      searchText: bin.bin_code,
                    }))}
                  />
                </div>

                {/* SR No. Location Finder */}
                <div className="space-y-1.5 pt-2 border-t border-border/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-primary" />
                    Find SR No. Bin Location
                  </span>
                  <div className="flex gap-1.5">
                    <Input
                      value={srLookupQuery}
                      onChange={(e) => setSrLookupQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleLookupSrLocation(srLookupQuery);
                        }
                      }}
                      placeholder="e.g. SN-000213..."
                      className="h-8 font-mono text-xs bg-background"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-8 px-2.5"
                      onClick={() => handleLookupSrLocation(srLookupQuery)}
                      disabled={srLookupLoading || !srLookupQuery.trim()}
                    >
                      <Search className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  {srLookupResult ? (
                    <div className="rounded-md border p-2 bg-background text-[11px]">
                      {srLookupResult.found ? (
                        <div>
                          <p className="font-bold text-primary flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            {srLookupResult.serial_number}
                          </p>
                          <p className="text-muted-foreground pt-0.5">
                            Located in Bin:{""}
                            <span className="font-bold text-foreground bg-amber-100 px-1 rounded dark:bg-amber-950 dark:text-amber-300">
                              {srLookupResult.bin_code}
                            </span>
                          </p>
                        </div>
                      ) : (
                        <p className="text-destructive font-medium">{srLookupResult.message}</p>
                      )}
                    </div>
                  ) : null}
                </div>
              </section>

              {/* STEP 2: PICK / SCAN MATERIAL ITEMS */}
              <section
                className={cn("rounded-lg border border-border/60 p-3 bg-card shadow-2xs transition-all",
                  isListLocked
                    ? "flex h-full max-h-[min(36rem,calc(100vh-14rem))] min-h-0 flex-col gap-3"
                    : "space-y-3",
                  (!selectedSourceBin || isListLocked) && "opacity-75",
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

                {/* Serial Barcode Scanner */}
                {!isListLocked && (
                  <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3 dark:bg-primary/10">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                      <QrCode className="h-4 w-4" />
                      Scan Serial Barcode / QR (SR No.)
                    </span>
                    <div className="flex gap-2">
                      <Input
                        ref={serialScanInputRef}
                        value={serialScanInput}
                        onChange={(e) => setSerialScanInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSerialScan(serialScanInput);
                          }
                        }}
                        placeholder="Scan SR No. belonging to source bin..."
                        disabled={!selectedSourceBin || isListLocked}
                        className="font-mono text-xs bg-background h-9"
                      />
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        className="h-9 text-xs font-bold gap-1"
                        onClick={() => handleSerialScan(serialScanInput)}
                        disabled={!selectedSourceBin || isListLocked}
                      >
                        <Tag className="h-3.5 w-3.5" />
                        Scan
                      </Button>
                      <ScanPillButton
                        onClick={() => setCameraScanTarget("source-serial")}
                        disabled={!selectedSourceBin || isListLocked}
                      />
                    </div>
                  </div>
                )}

                {/* Stock Quants List in Source Bin */}
                {!isListLocked && selectedSourceBin ? (
                  <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                    <p className="text-[11px] font-semibold text-muted-foreground">Source Bin Stock Items:</p>
                    {sourceQuants.map((quant) => {
                      const draftQty = quantDraftQtyMap[quant.id] ?? String(quant.available_qty || 1);
                      return (
                        <div
                          key={quant.id || `${quant.material_code}-${quant.batch_code || "nobatch"}`}
                          className="flex flex-col gap-2 rounded-md border border-border/60 p-2.5 bg-background text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-bold text-sm text-foreground">{quant.material_code}</p>
                              <p className="text-[11px] text-muted-foreground truncate max-w-[180px]">{quant.material_name}</p>
                              {quant.batch_code ? (
                                <span className="font-bold text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 mt-1 inline-block">
                                  Batch: {quant.batch_code}
                                </span>
                              ) : null}
                            </div>
                            <span className="font-bold text-xs bg-muted/60 px-2 py-1 rounded text-foreground shrink-0">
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
                              <span className="text-xs text-muted-foreground">{quant.uom}</span>
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                className="ml-auto text-xs font-bold"
                                onClick={() => addQuantToTransferList(quant)}
                              >
                                <Plus className="h-3.5 w-3.5 mr-1" />
                                Add
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                <div
                  className={cn("space-y-2 pt-2 border-t border-border/60",
                    isListLocked && "flex min-h-0 flex-1 flex-col",
                  )}
                >
                  <div className="flex shrink-0 items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      Transfer Items ({lockedTransferItems.length} items / SR)
                    </span>
                    {lockedTransferItems.length > 0 && (
                      <Button
                        type="button"
                        size="xs"
                        variant={isListLocked ? "outline" : "default"}
                        onClick={() => setIsListLocked((prev) => !prev)}
                        className="text-xs font-bold gap-1"
                      >
                        <Lock className="h-3 w-3" />
                        {isListLocked ? "Unlock" : "Lock"}
                      </Button>
                    )}
                  </div>

                  {lockedTransferItems.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic py-2">No items added to transfer list yet.</p>
                  ) : (
                    <div
                      className={cn("space-y-1.5 overflow-y-auto overscroll-contain",
                        isListLocked ? "min-h-0 flex-1" : "max-h-40",
                      )}
                    >
                      {lockedTransferItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-md border border-border/80 bg-muted/30 p-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-foreground">{item.material_code}</p>
                            {item.serial_number ? (
                              <p className="text-[11px] text-primary">SR: {item.serial_number}</p>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold">
                              {item.quantity} {item.uom}
                            </span>
                            {!isListLocked && (
                              <button
                                type="button"
                                onClick={() => removeTransferItem(item.id)}
                                className="text-destructive hover:opacity-80 p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* STEP 3: TARGET PLANT & DISPATCH */}
              <section
                className={cn("space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs transition-all",
                  !isListLocked && "opacity-60",
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                      3
                    </span>
                    Target Plant & Dispatch
                  </p>
                  {selectedDestinationPlant ? (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded dark:bg-emerald-950 dark:text-emerald-300">
                      Plant: {selectedDestinationPlant}
                    </span>
                  ) : null}
                </div>

                {/* Destination Plant Selector */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">
                    Destination Plant
                  </label>
                  <SearchableSelect
                    value={selectedDestinationPlant}
                    disabled={!isListLocked}
                    placeholder="-- Choose destination plant --"
                    searchPlaceholder="Type to search…"
                    onChange={(next) => setSelectedDestinationPlant(next)}
                    options={availableTargetPlants.map((plant) => ({
                      value: plant.plant_code || plant.code,
                      label: `${plant.plant_code || plant.code} - ${plant.plant_name || plant.name}`,
                      searchText: `${plant.plant_code || plant.code} ${plant.plant_name || plant.name || ""}`,
                    }))}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">Reference No.</label>
                  <Input
                    placeholder="e.g. PTR-WB-99214..."
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    disabled={!isListLocked}
                    className="h-8 text-xs font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">Dispatch Remarks</label>
                  <Input
                    placeholder="e.g. Inter-plant highway truck transfer..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    disabled={!isListLocked}
                    className="h-8 text-xs"
                  />
                </div>

                {/* Dispatch Button */}
                <div className="flex justify-end pt-2">
                  <Button
                    type="button"
                    size="sm"
                    className={cn(
                      "h-9 font-bold gap-2 text-xs shadow-sm transition-all px-4",
                      isListLocked && selectedDestinationPlant
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-muted text-muted-foreground",
                    )}
                    disabled={
                      !isListLocked ||
                      !selectedDestinationPlant ||
                      lockedTransferItems.length === 0 ||
                      working === "submit-plant-transfer"
                    }
                    onClick={handleDispatchTransfer}
                  >
                    <Truck className="h-4 w-4" />
                    {working === "submit-plant-transfer"
                      ? "Posting Transfer..."
                      : "Confirm Transfer"}
                  </Button>
                </div>
              </section>
            </div>
          </div>
        </AdminPanel>

        {/* Camera Modal */}
        {cameraScanTarget ? (
          <CameraQrModal
            key={cameraScanTarget}
            title={cameraScanTarget === "source-bin" ? "Scan Source Bin QR" : "Scan Serial Barcode (SR No.)"}
            onClose={() => setCameraScanTarget(null)}
            onResult={(val) => {
              const target = cameraScanTarget;
              setCameraScanTarget(null);
              if (!val) return;
              if (target === "source-bin") {
                const parsed = parseScannedQrText(val, "BIN");
                handleSourceBinSelect(parsed);
              } else if (target === "source-serial") {
                handleSerialScan(val);
              }
            }}
          />
        ) : null}
      </div>
    );
  }

  // ==========================================
  // VIEW: RECEIVING / PUTAWAY (STEPS 4, 5, 6)
  // ==========================================
  if (stage === "receive" && receivingDocument) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <AdminPanel
          title={`Receive Inbound Transfer: ${receivingDocument.document_no}`}
          description={`Receiving goods from ${receivingDocument.plant_code || "Source Plant"} into ${receivingDocument.meta_json?.destination_plant_code || "Destination Plant"}`}
          onBack={backToList}
          headerActions={
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
              Phase 2: Inbound Putaway & Receipt (Steps 4-6)
            </span>
          }
        >
          <div className="space-y-4 p-4">
            {/* Feedback Alert */}
            {receivingFeedback ? (
              <div
                className={cn("flex items-center justify-between gap-2 text-sm font-semibold p-3 rounded-lg border shadow-xs transition-all",
                  receivingFeedback.type === "error"
                    ? "border-destructive/40 bg-destructive/15 text-destructive animate-pulse"
                    : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300",
                )}
              >
                <div className="flex items-center gap-2">
                  {receivingFeedback.type === "error" ? (
                    <XCircle className="h-5 w-5 shrink-0 text-destructive" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>{receivingFeedback.text}</span>
                </div>
                <button
                  type="button"
                  className="text-xs opacity-70 hover:opacity-100 font-normal"
                  onClick={() => setReceivingFeedback(null)}
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-2">
              {/* LEFT: STEP 4 - DESTINATION SELECTION: SL -> BIN */}
              <section className="space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground font-bold">
                      4
                    </span>
                    Scan / Select Destination Putaway Bin
                  </p>
                  {destinationBinInput ? (
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                      {destinationBinInput}
                    </span>
                  ) : null}
                </div>

                {/* Target Plant Info */}
                <div className="flex items-center justify-between rounded-md border border-primary/20 bg-primary/5 p-2.5 dark:bg-primary/10 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                      Destination Plant (Fixed from Order)
                    </span>
                    <span className="font-bold text-primary text-sm">
                      {receivingDocument.meta_json?.destination_plant_code || "PLANT-02"}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground bg-background/80 px-2 py-0.5 rounded border">
                    Locked from Order
                  </span>
                </div>

                {/* 1. Destination Warehouse Select */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide">
                    1. Destination Warehouse (WH)
                  </label>
                  <SearchableSelect
                    value={receivingDestinationWarehouse}
                    placeholder="-- Choose Destination Warehouse --"
                    searchPlaceholder="Type to search…"
                    onChange={(next) => {
                      setReceivingDestinationWarehouse(next);
                      setReceivingDestinationSLoc("");
                      setDestinationBinInput("");
                    }}
                    options={receivingDestinationWarehouseOptions.map((wh) => ({
                      value: wh.warehouse_code,
                      label: `${wh.warehouse_code} (${wh.warehouse_name})`,
                      searchText: `${wh.warehouse_code} ${wh.warehouse_name || ""}`,
                    }))}
                  />
                </div>

                {/* 2. Destination Storage Location Select */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide">
                    2. Destination Storage Location (SL)
                  </label>
                  <SearchableSelect
                    value={receivingDestinationSLoc}
                    disabled={!receivingDestinationWarehouse}
                    placeholder={
                      !receivingDestinationWarehouse
                        ? "Select Destination Warehouse first..."
                        : "-- Choose Destination Storage Location --"
                    }
                    searchPlaceholder="Type to search…"
                    onChange={(next) => {
                      setReceivingDestinationSLoc(next);
                      setDestinationBinInput("");
                    }}
                    options={receivingDestinationSLocOptions.map((sl) => ({
                      value: sl.code,
                      label: `${sl.code}${sl.name && sl.name !== sl.code ? ` (${sl.name})` : ""}`,
                      searchText: `${sl.code} ${sl.name || ""}`,
                    }))}
                  />
                </div>

                {/* 3. Destination Putaway Bin Select & Barcode Scanner */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide">
                    3. Destination Putaway Bin (BIN)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      ref={destinationBinInputRef}
                      value={destinationBinInput}
                      onChange={(e) => setDestinationBinInput(e.target.value.toUpperCase())}
                      placeholder="Scan / enter destination bin code..."
                      className="font-mono text-sm uppercase"
                    />
                    <ScanPillButton onClick={() => setCameraScanTarget("dest-bin")} />
                  </div>

                  <SearchableSelect
                    value={destinationBinInput}
                    disabled={!receivingDestinationSLoc && destinationWarehouseEmptyBins.length === 0}
                    placeholder={
                      !receivingDestinationSLoc
                        ? "Select Storage Location to view empty bins..."
                        : destinationWarehouseEmptyBins.length === 0
                          ? "No empty bins registered in this Storage Location"
                          : `Select empty putaway bin (${destinationWarehouseEmptyBins.length} available)...`
                    }
                    searchPlaceholder="Type to search…"
                    mono={true}
                    onChange={(next) => {
                      if (next) setDestinationBinInput(next);
                    }}
                    options={destinationWarehouseEmptyBins.map((bin) => ({
                      value: bin.bin_code,
                      label: `${bin.bin_code} [${bin.storage_location_code || receivingDestinationSLoc}]`,
                      searchText: `${bin.bin_code} ${bin.storage_location_code || ""}`,
                    }))}
                  />
                </div>

                {/* Suggested Empty Bins in Destination Warehouse */}
                {destinationWarehouseEmptyBins.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      Suggested Empty Bins:
                    </p>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {destinationWarehouseEmptyBins.slice(0, 8).map((bin) => (
                        <Button
                          key={bin.bin_code}
                          type="button"
                          variant={destinationBinInput === bin.bin_code ? "default" : "outline"}
                          size="xs"
                          className="font-mono text-[11px] h-7 gap-1"
                          onClick={() => {
                            setDestinationBinInput(bin.bin_code);
                            if (bin.storage_location_code) {
                              setReceivingDestinationSLoc(bin.storage_location_code);
                            }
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

                {/* Inbound Manifest Items Summary */}
                <div className="pt-2 border-t">
                  <p className="text-xs font-bold text-muted-foreground mb-2">Inbound Transfer Items ({totalReceivingCount}):</p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {itemsToVerify.map((item) => {
                      const isVerified = verificationStatus[item.id];
                      return (
                        <div
                          key={item.id}
                          className={cn("flex items-center justify-between p-2 rounded-md border text-xs",
                            isVerified ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40" : "border-border bg-background",
                          )}
                        >
                          <div className="flex items-center gap-1.5">
                            {isVerified ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            ) : null}
                            <span className="font-bold">{item.material_code || item.material?.material_code}</span>
                          </div>
                          <span className="font-bold">{item.quantity || item.planned_quantity} {item.uom}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* RIGHT: STEP 5 & 6 - RE-SCAN VERIFY & CONFIRM */}
              <section
                className={cn("space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs transition-all",
                  !destinationBinInput.trim() && "opacity-50",
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                      5
                    </span>
                    Re-Scan Material / SR No. at Destination
                  </p>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded dark:bg-emerald-950 dark:text-emerald-300">
                    {verifiedCount} / {totalReceivingCount} Verified
                  </span>
                </div>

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
                    placeholder="Scan SR No. / material QR to verify..."
                    disabled={!destinationBinInput.trim()}
                    className="font-mono text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    onClick={() => handleDestinationRescan(destinationRescanInput)}
                    disabled={!destinationBinInput.trim()}
                  >
                    <Check className="h-4 w-4" />
                    Verify
                  </Button>
                  <ScanPillButton
                    onClick={() => setCameraScanTarget("dest-serial")}
                    disabled={!destinationBinInput.trim()}
                  />
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-2 transition-all duration-300"
                    style={{ width: `${totalReceivingCount > 0 ? (verifiedCount / totalReceivingCount) * 100 : 0}%` }}
                  />
                </div>

                {/* Confirmation Button (Step 6) */}
                <div className="pt-6">
                  <Button
                    type="button"
                    size="lg"
                    className={cn("w-full h-12 text-sm font-bold gap-2 shadow-md transition-all",
                      isFullyVerified && destinationBinInput.trim()
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse"
                        : "bg-muted text-muted-foreground",
                    )}
                    disabled={
                      !destinationBinInput.trim() ||
                      !isFullyVerified ||
                      working != null
                    }
                    onClick={handleConfirmReceipt}
                  >
                    <PackageCheck className="h-5 w-5" />
                    {working
                      ? "Completing Putaway..."
                      : isFullyVerified
                        ? `Complete Verification & Putaway into ${destinationBinInput}`
                        : `Complete Verification (${verifiedCount}/${totalReceivingCount})`}
                  </Button>
                </div>
              </section>
            </div>
          </div>
        </AdminPanel>

        {/* Camera Modal */}
        {cameraScanTarget ? (
          <CameraQrModal
            key={cameraScanTarget}
            title={
              cameraScanTarget === "dest-bin"
                ? "Scan Destination Putaway Bin"
                : "Scan Material QR or Serial Barcode"
            }
            onClose={() => setCameraScanTarget(null)}
            onResult={(val) => {
              const target = cameraScanTarget;
              setCameraScanTarget(null);
              if (!val) return;
              if (target === "dest-bin") {
                const parsed = parseScannedQrText(val, "BIN");
                setDestinationBinInput(parsed.toUpperCase());
              } else if (target === "dest-serial") {
                handleDestinationRescan(val);
              }
            }}
          />
        ) : null}
      </div>
    );
  }

  // ==========================================
  // VIEW: DOCUMENT DETAIL
  // ==========================================
  if (stage === "detail" && selectedPlantTransfer) {
    const plantMeta = selectedPlantTransfer.meta_json || {};
    const plantItems = selectedPlantTransferItems || [];
    const summaryCells = [
      {
        key: "doc_no",
        label: "Transfer No.",
        content: selectedPlantTransfer.document_no || "—",
      },
      {
        key: "origin_plant",
        label: "Origin Plant",
        content: selectedPlantTransfer.plant_code || "—",
        subtext: selectedPlantTransfer.plant_name || null,
      },
      {
        key: "dest_plant",
        label: "Destination Plant",
        content: plantMeta.destination_plant_code || "—",
        subtext: plantMeta.destination_plant_name || null,
      },
      {
        key: "posting_date",
        label: "Posting Date",
        content: formatDate(selectedPlantTransfer.posting_date),
      },
      {
        key: "status",
        label: "Status",
        content: <TransferStatusPill status={selectedPlantTransfer.status || "OPEN"} />,
      },
      {
        key: "origin_wh",
        label: "Origin Warehouse",
        content: selectedPlantTransfer.warehouse_code || "—",
      },
      {
        key: "dest_wh",
        label: "Destination Warehouse",
        content: plantMeta.destination_warehouse_code || "—",
      },
      {
        key: "line_items",
        label: "Line Items",
        content: (
          <span className="tabular-nums">
            {selectedPlantTransfer.item_count ?? plantItems.length ?? 0}
          </span>
        ),
      },
      {
        key: "ref_no",
        label: "Reference No.",
        content: selectedPlantTransfer.external_reference_no || "—",
      },
      {
        key: "remarks",
        label: "Remarks",
        content: selectedPlantTransfer.remarks || "—",
      },
    ];

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <AdminPanel
          title={`Plant Transfer: ${selectedPlantTransfer.document_no}`}
          description="Plant-to-plant transfer material details"
          onBack={backToList}
          headerActions={
            <TransferStatusPill status={selectedPlantTransfer.status || "OPEN"} />
          }
        >
          <div className="space-y-5 p-4">
            <TransferInfoGrid cells={summaryCells} />

            <div className="overflow-hidden rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                    <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                    <AdminTableHeadCell>Origin Plant</AdminTableHeadCell>
                    <AdminTableHeadCell>Destination Plant</AdminTableHeadCell>
                    <AdminTableHeadCell className="!text-left">Qty</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {plantItems.length ? (
                    plantItems.map((item) => (
                      <AdminTableBodyRow key={item.id} interactive={false}>
                        <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.material_code || item.material?.material_code || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.material_name || item.material?.material_name || item.material_description || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.from_bin_code || selectedPlantTransfer.plant_code || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.to_bin_code || plantMeta.destination_plant_code || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="py-2.5 !text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatQuantityWithUom(
                            item.quantity ?? item.planned_quantity,
                            item.uom,
                          )}
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    ))
                  ) : (
                    <AdminTableEmptyRow colSpan={5}>No material lines on this transfer order.</AdminTableEmptyRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </AdminPanel>
      </div>
    );
  }

  function exportList() {
    downloadXlsx(
      "plant-transfers.xlsx",
      ["Sr. No.", "Transfer No.", "Origin Plant", "Destination Plant", "Posting Date", "Items"],
      filteredTransfers.map((document, idx) => [
        idx + 1,
        document.document_no,
        document.plant_code || "—",
        document.meta_json?.destination_plant_code || "—",
        formatDate(document.posting_date),
        document.item_count ?? 1,
      ]),
      "Plant Transfers",
    );
  }

  // ==========================================
  // VIEW: MAIN LIST TABLE
  // ==========================================
  return (
    <AdminDataTable className="min-h-[20rem] flex-1">
      <TransferListToolbar
        placeholder="Search by Transfer No., Origin Plant, Destination Plant ..."
        search={search}
        onSearchChange={setSearch}
        filteredCount={filteredTransfers.length}
        totalCount={dateFilteredTransfers.length}
        onExport={exportList}
        canCreate={canConfirmTasks}
        createLabel="Plant to Plant Transfer"
        onCreate={startCreate}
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
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>Transfer No.</AdminTableHeadCell>
            <AdminTableHeadCell>Origin Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Destination Plant</AdminTableHeadCell>
            <AdminTableHeadCell>Posting Date</AdminTableHeadCell>
            <AdminTableHeadCell className="!text-left">Items</AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {filteredTransfers.length === 0 ? (
            <AdminTableEmptyRow colSpan={7}>
              <div className="py-8 text-center text-xs text-muted-foreground">
                No plant transfer records for your plant.
              </div>
            </AdminTableEmptyRow>
          ) : (
            paginatedTransfers.map((document, idx) => {
              return (
                <AdminTableBodyRow
                  key={document.id}
                  interactive={false}
                >
                  <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {document.plant_code || "—"}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {document.meta_json?.destination_plant_code || "—"}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {formatDate(document.posting_date)}
                  </AdminTableCell>
                  <AdminTableCell className="!text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    {document.item_count ?? 1}
                  </AdminTableCell>
                  <AdminTableCell>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        void openDocument(document);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              );
            })
          )}
        </TableBody>
      </Table>
      <AdminTablePagination
        page={page}
        totalPages={totalPages}
        total={filteredTransfers.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </AdminDataTable>
  );
}
