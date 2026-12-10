import { useEffect, useMemo, useRef, useState } from"react";
import {
  CheckCircle2,
  ChevronRight,
  Download,
  Lock,
  MapPin,
  Plus,
  QrCode,
  Search,
  Tag,
  Trash2,
  Truck,
  XCircle,
} from"lucide-react";
import {
  downloadXlsx,
  downloadCsv,
  matchesTransferDocumentSearch,
} from "@/features/transfer/transfer-shared";
import { TransferListToolbar } from"@/features/transfer/transfer-list-toolbar";
import { TransferInfoGrid, TransferStatusPill } from "@/features/transfer/transfer-document-detail";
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
import { Button } from"@/components/ui/button";
import { Input } from"@/components/ui/input";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { ScanPillButton } from"@/components/ui/scan-button";
import { SearchableSelect } from"@/components/ui/searchable-select";
import { cn } from"@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from"@/pages/workspace/workspace-shared";
import { toast } from"sonner";
import { api } from"@/lib/api";
import { parseScannedQrText } from"@/utils/qr-scan-parser";
import { scannerAudio } from"@/utils/audio-feedback";
import { CameraQrModal } from"@/components/camera/camera-qr-modal";

function normalizePlantCode(raw) {
  if (!raw) return "";
  const s = String(raw).trim().toUpperCase();
  if (s === "PL_TEST" || s === "TEST" || s === "PLANT_TEST") return "";
  if (s === "P01" || s === "P1" || s === "PLANT01" || s === "PLANT-01" || s === "PLANT-1") return "PLANT-01";
  if (s === "P02" || s === "P2" || s === "PLANT02" || s === "PLANT-02" || s === "PLANT-2") return "PLANT-02";
  if (s === "P03" || s === "P3" || s === "PLANT03" || s === "PLANT-03" || s === "PLANT-3") return "PLANT-03";
  return s;
}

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

function inferPlantFromWhCode(whCode) {
  if (!whCode) return "";
  const s = String(whCode).trim().toUpperCase();
  if (s.startsWith("WH-TEST-") || s.startsWith("TEST-") || s.startsWith("PL_TEST")) return "";
  if (s.startsWith("P01-") || s.startsWith("P1-") || s.startsWith("P01_") || s === "WH-MAIN" || s === "WH-RAW") return "PLANT-01";
  if (s.startsWith("P02-") || s.startsWith("P2-") || s.startsWith("P02_") || s.startsWith("WH-P2-") || s.startsWith("WH-P2")) return "PLANT-02";
  if (s.startsWith("P03-") || s.startsWith("P3-") || s.startsWith("P03_") || s.startsWith("WH-P3-") || s.startsWith("WH-P3")) return "PLANT-03";
  return "";
}

export function WarehouseTransferInboundView({
  warehouseTransfers = [],
  warehouseTransferSourceCandidates = [],
  selectedWarehouseTransfer,
  selectedWarehouseTransferItems = [],
  allWarehouses = [],
  allPlants = [],
  allStorageLocations = [],
  emptyBins = [],
  activeWarehouseCode ="",
  allowedPlantCodes = null,
  allowedWarehouseCodes = null,
  canConfirmTasks,
  working,
  onOpenDocument,
  onStartNewTransfer,
  onSubmitWarehouseTransfer,
  onViewChange,
  startInCreate = false,
  listTitle ="Warehouse-to-Warehouse Transfers",
  listDescription ="Manage inter-facility warehouse transfer orders, dispatch in-transit goods, and receive inbound stock",
  showTransferTypeTabs = false,
  plantTransfers = [],
  initialFromDate = "",
  initialToDate = "",
}) {
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState(initialFromDate || "");
  const [toDate, setToDate] = useState(initialToDate || "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [transferTypeTab, setTransferTypeTab] = useState("warehouse"); // 'warehouse' | 'plant'
  const [stage, setStage] = useState("list"); // 'list' | 'create' | 'detail'

  useEffect(() => {
    setPage(1);
  }, [search, fromDate, toDate, transferTypeTab]);

  useEffect(() => {
    if (initialFromDate !== undefined) setFromDate(initialFromDate || "");
    if (initialToDate !== undefined) setToDate(initialToDate || "");
  }, [initialFromDate, initialToDate]);

  function isPlantTransferDocument(doc) {
    if (!doc) return false;
    const srcPlant = (doc.plant_code ||"").trim().toUpperCase();
    const destPlant = (doc.meta_json?.destination_plant_code ||"").trim().toUpperCase();
    const op = (doc.meta_json?.operation ||"").toLowerCase();
    const transferType = (doc.meta_json?.transfer_type ||"").toUpperCase();
    if (op ==="plant_transfer" || transferType ==="PLANT") return true;
    if (srcPlant && destPlant && srcPlant !== destPlant) return true;
    return false;
  }

  // ==========================================
  // CREATION WIZARD STATE (3 STEPS)
  // ==========================================
  // Cascading Selection State
  const [selectedSourceWarehouse, setSelectedSourceWarehouse] = useState(activeWarehouseCode ||"");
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

  const [selectedDestinationWarehouse, setSelectedDestinationWarehouse] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [creationFeedback, setCreationFeedback] = useState(null);

  // SR Location Finder State
  const [srLookupQuery, setSrLookupQuery] = useState("");
  const [srLookupResult, setSrLookupResult] = useState(null);
  const [srLookupLoading, setSrLookupLoading] = useState(false);

  const [cameraScanTarget, setCameraScanTarget] = useState(null);

  // Auto-focus Input Refs
  const sourceBinInputRef = useRef(null);
  const serialScanInputRef = useRef(null);

  // Auto-dismiss alert feedback after 3 seconds
  useEffect(() => {
    if (!creationFeedback) return;
    const timer = setTimeout(() => setCreationFeedback(null), 3000);
    return () => clearTimeout(timer);
  }, [creationFeedback]);

  const [internalPlants, setInternalPlants] = useState([]);
  const [internalWarehouses, setInternalWarehouses] = useState([]);
  const [internalStorageLocations, setInternalStorageLocations] = useState([]);
  const [internalQuants, setInternalQuants] = useState([]);

  useEffect(() => {
    api
      .get("/org-units?type=PLANT&limit=500", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalPlants(list);
      })
      .catch(() => {});

    api
      .get("/admin/warehouses?limit=200", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalWarehouses(list);
      })
      .catch(() => {});

    api
      .get("/admin/storage-locations?limit=200", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalStorageLocations(list);
      })
      .catch(() => {});

    api
      .get("/warehouse/inventory/quants?only_positive=true&limit=1000", { auth: true })
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        if (list.length > 0) setInternalQuants(list);
      })
      .catch(() => {});
  }, []);

  const combinedPlants = useMemo(() => {
    const map = new Map();
    const isTestPlant = (code, name) => {
      const c = String(code || "").trim().toUpperCase();
      const n = String(name || "").trim().toLowerCase();
      return c === "PL_TEST" || c === "TEST" || c === "PLANT_TEST" || n.includes("test plant");
    };
    const addP = (code, id, name) => {
      if (isTestPlant(code, name)) return;
      const c = normalizePlantCode(code);
      if (c && !map.has(c)) map.set(c, { code: c, id });
      if (id != null) map.set(String(id), { code: c, id });
    };
    (allPlants || []).forEach((p) => addP(p.plant_code || p.code, p.id, p.plant_name || p.name));
    (internalPlants || []).forEach((p) => addP(p.plant_code || p.code, p.id, p.plant_name || p.name));
    addP("PLANT-01", 1);
    addP("PLANT-02", 3);
    return map;
  }, [allPlants, internalPlants]);

  const resolveWarehousePlant = (wh) => {
    if (!wh) return "";
    if (typeof wh === "string") {
      const code = wh.trim().toUpperCase();
      const allWhs = [...(allWarehouses || []), ...(internalWarehouses || [])];
      const matched = allWhs.find(
        (w) => String(w.warehouse_code || w.code || "").trim().toUpperCase() === code
      );
      if (matched) return resolveWarehousePlant(matched);
      const inferred = inferPlantFromWhCode(code);
      if (inferred) return inferred;
      return "";
    }
    const whCode = String(wh.warehouse_code || wh.code || "").trim().toUpperCase();
    if (wh.plant_code) return normalizePlantCode(wh.plant_code);
    if (wh.plant?.code) return normalizePlantCode(wh.plant.code);
    if (wh.plant?.plant_code) return normalizePlantCode(wh.plant.plant_code);
    if (wh.plant_id != null && combinedPlants.has(String(wh.plant_id))) {
      return combinedPlants.get(String(wh.plant_id)).code;
    }
    const inferred = inferPlantFromWhCode(whCode);
    if (inferred) return inferred;
    return "";
  };

  // Resolve plant for a warehouse from catalog
  const warehousePlantByCode = useMemo(() => {
    const map = new Map();
    const register = (code, plantCode) => {
      const wh = String(code || "").trim().toUpperCase();
      const plant = normalizePlantCode(plantCode) || inferPlantFromWhCode(wh);
      if (wh && plant && !map.has(wh)) map.set(wh, plant);
    };

    (allWarehouses || []).forEach((w) => {
      register(w.warehouse_code || w.code, resolveWarehousePlant(w));
    });
    (internalWarehouses || []).forEach((w) => {
      register(w.warehouse_code || w.code, resolveWarehousePlant(w));
    });
    return map;
  }, [allWarehouses, internalWarehouses, combinedPlants]);

  const warehouseInUserPlantScope = (code) => {
    const wh = String(code || "").trim().toUpperCase();
    if (!wh) return false;
    if (wh.startsWith("WH-TEST-") || wh.startsWith("TEST-") || wh.startsWith("PL_TEST")) return false;
    
    // Always allow active header warehouse
    if (activeWarehouseCode && wh === String(activeWarehouseCode).trim().toUpperCase()) {
      return true;
    }

    if (allowedWarehouseCodes && allowedWarehouseCodes.size > 0 && !allowedWarehouseCodes.has(wh)) {
      return false;
    }
    if (allowedPlantCodes && allowedPlantCodes.size > 0) {
      const plant = normalizePlantCode(warehousePlantByCode.get(wh) || resolveWarehousePlant(wh) || inferPlantFromWhCode(wh));
      if (plant) {
        const hasPlant = Array.from(allowedPlantCodes).some(
          (p) => normalizePlantCode(p) === plant
        );
        if (!hasPlant) return false;
      }
    }
    return true;
  };

  // Resolve the user's active/operating plant context
  const currentPlantInfo = useMemo(() => {
    const activeWh = (activeWarehouseCode || selectedSourceWarehouse || "").trim().toUpperCase();
    const plantCode =
      normalizePlantCode(warehousePlantByCode.get(activeWh)) ||
      normalizePlantCode(warehousePlantByCode.get(String(selectedSourceWarehouse || "").trim().toUpperCase())) ||
      resolveWarehousePlant(activeWh) ||
      inferPlantFromWhCode(activeWh) || "";
    const matchedWh = [...(allWarehouses || []), ...(internalWarehouses || [])].find(
      (w) => (w.warehouse_code || w.code || "").trim().toUpperCase() === activeWh,
    );
    const plantId = matchedWh?.plant_id ? String(matchedWh.plant_id) : null;
    return { plantId, plantCode };
  }, [
    activeWarehouseCode,
    selectedSourceWarehouse,
    allWarehouses,
    internalWarehouses,
    warehousePlantByCode,
  ]);

  // Origin warehouses: only warehouses under the user's assigned plants
  const sourceWarehouseOptions = useMemo(() => {
    const map = new Map();
    const addWh = (code, name) => {
      const c = (code || "").trim().toUpperCase();
      if (c && warehouseInUserPlantScope(c) && !map.has(c)) {
        map.set(c, {
          warehouse_code: c,
          code: c,
          name: name || c,
          warehouse_name: name || c,
          plant_code: normalizePlantCode(warehousePlantByCode.get(c) || resolveWarehousePlant(c) || inferPlantFromWhCode(c)) || "",
        });
      }
    };
    if (activeWarehouseCode) {
      addWh(activeWarehouseCode, activeWarehouseCode);
    }
    (allWarehouses || []).forEach((w) =>
      addWh(w.warehouse_code || w.code, w.name || w.warehouse_name),
    );
    (internalWarehouses || []).forEach((w) =>
      addWh(w.warehouse_code || w.code, w.name || w.warehouse_name),
    );
    (warehouseTransferSourceCandidates || []).forEach((q) => {
      if (q.warehouse_code) addWh(q.warehouse_code, q.warehouse_name || q.warehouse_code);
    });
    (internalQuants || []).forEach((q) => {
      if (q.warehouse_code) addWh(q.warehouse_code, q.warehouse_name || q.warehouse_code);
    });

    // Guaranteed fallback if empty
    if (map.size === 0) {
      const fallbackWh = (code, name) => {
        const c = (code || "").trim().toUpperCase();
        if (c && !c.startsWith("WH-TEST-") && !c.startsWith("TEST-") && !c.startsWith("PL_TEST") && !map.has(c)) {
          map.set(c, {
            warehouse_code: c,
            code: c,
            name: name || c,
            warehouse_name: name || c,
            plant_code: normalizePlantCode(warehousePlantByCode.get(c) || resolveWarehousePlant(c) || inferPlantFromWhCode(c)) || "",
          });
        }
      };
      if (activeWarehouseCode) fallbackWh(activeWarehouseCode, activeWarehouseCode);
      (allWarehouses || []).forEach((w) => fallbackWh(w.warehouse_code || w.code, w.name || w.warehouse_name));
      (internalWarehouses || []).forEach((w) => fallbackWh(w.warehouse_code || w.code, w.name || w.warehouse_name));
    }

    return Array.from(map.values());
  }, [
    activeWarehouseCode,
    allWarehouses,
    internalWarehouses,
    warehouseTransferSourceCandidates,
    internalQuants,
    allowedPlantCodes,
    allowedWarehouseCodes,
    warehousePlantByCode,
  ]);

  useEffect(() => {
    const active = String(activeWarehouseCode ||"").trim().toUpperCase();
    const current = String(selectedSourceWarehouse ||"").trim().toUpperCase();
    const codes = new Set(
      sourceWarehouseOptions.map((w) => String(w.warehouse_code || w.code ||"").trim().toUpperCase()),
    );
    if (current && codes.has(current)) return;
    if (active && codes.has(active)) {
      setSelectedSourceWarehouse(active);
      return;
    }
    const first = sourceWarehouseOptions[0];
    setSelectedSourceWarehouse(
      first ? String(first.warehouse_code || first.code ||"").trim().toUpperCase() :"",
    );
  }, [activeWarehouseCode, selectedSourceWarehouse, sourceWarehouseOptions]);

  // Derived Storage Locations strictly for Selected Origin Warehouse
  const sourceStorageLocationOptions = useMemo(() => {
    const targetWhCode = (selectedSourceWarehouse ||"").trim().toUpperCase();
    if (!targetWhCode) return [];

    // Find warehouse ID for selected warehouse code
    const allWhs = [...(allWarehouses || []), ...(internalWarehouses || [])];
    const matchedWh = allWhs.find(
      (w) => (w.warehouse_code || w.code ||"").trim().toUpperCase() === targetWhCode,
    );
    const targetWhId = matchedWh?.id ? String(matchedWh.id) : null;

    const map = new Map();

    const addSLoc = (code, name) => {
      const sloc = (code ||"").trim().toUpperCase();
      if (sloc && !map.has(sloc)) {
        map.set(sloc, { code: sloc, name: name || sloc });
      }
    };

    // 1. From allStorageLocations / internalStorageLocations
    [...(allStorageLocations || []), ...(internalStorageLocations || [])].forEach((sl) => {
      const slWhCode = (sl.warehouse_code || sl.warehouse?.warehouse_code ||"").trim().toUpperCase();
      const slWhId = sl.warehouse_id ? String(sl.warehouse_id) : null;

      const isWhMatch =
        (slWhCode && slWhCode === targetWhCode) ||
        (targetWhId && slWhId && slWhId === targetWhId);

      if (isWhMatch) {
        addSLoc(sl.storage_location_code || sl.code, sl.storage_location_name || sl.name);
      }
    });

    // 2. From warehouseTransferSourceCandidates & internalQuants (active stock quants)
    [...(warehouseTransferSourceCandidates || []), ...(internalQuants || [])].forEach((q) => {
      const qWhCode = (q.warehouse_code ||"").trim().toUpperCase();
      let qSloc = (q.storage_location_code ||"").trim().toUpperCase();
      if (!qSloc) {
        if (q.bin_code?.startsWith("BIN-COLD")) qSloc ="SL-COLD";
        else if (q.bin_code?.startsWith("BIN-FG")) qSloc ="SL-FG";
        else if (q.bin_code?.startsWith("BIN-RAW")) qSloc ="SL-RAW";
        else if (q.bin_code?.startsWith("BIN-PKG")) qSloc ="SL-PKG";
      }
      if ((!qWhCode || qWhCode === targetWhCode) && qSloc) {
        addSLoc(qSloc, q.storage_location_name || qSloc);
      }
    });

    // 3. From emptyBins
    (emptyBins || []).forEach((b) => {
      const bWhCode = (b.warehouse_code ||"").trim().toUpperCase();
      if (bWhCode === targetWhCode && b.storage_location_code) {
        addSLoc(b.storage_location_code, b.storage_location_name || b.storage_location_code);
      }
    });

    return Array.from(map.values());
  }, [selectedSourceWarehouse, allWarehouses, internalWarehouses, allStorageLocations, internalStorageLocations, warehouseTransferSourceCandidates, internalQuants, emptyBins]);

  // Derived source bins filtered strictly by WH + SL
  const sourceBinOptions = useMemo(() => {
    const targetWhCode = (selectedSourceWarehouse ||"").trim().toUpperCase();
    const targetSLoc = (selectedSourceSLoc ||"").trim().toUpperCase();
    if (!targetWhCode) return [];

    const uniqueQuants = new Map();
    const addQuant = (quant) => {
      if (!quant?.bin_code || Number.parseFloat(quant.available_qty || 0) <= 0) return;
      const key =
        quant.id ||
        `${quant.bin_code}|${quant.material_code}|${quant.batch_code ||""}|${quant.su_no ||""}`;
      if (!uniqueQuants.has(String(key))) uniqueQuants.set(String(key), quant);
    };
    (warehouseTransferSourceCandidates || []).forEach(addQuant);
    (internalQuants || []).forEach(addQuant);

    const binsMap = new Map();
    uniqueQuants.forEach((quant) => {
      const qWh = (quant.warehouse_code ||"").trim().toUpperCase();
      let qSloc = (quant.storage_location_code ||"").trim().toUpperCase();
      if (!qSloc) {
        if (quant.bin_code.startsWith("BIN-COLD")) qSloc ="SL-COLD";
        else if (quant.bin_code.startsWith("BIN-FG")) qSloc ="SL-FG";
        else if (quant.bin_code.startsWith("BIN-RAW")) qSloc ="SL-RAW";
        else if (quant.bin_code.startsWith("BIN-PKG")) qSloc ="SL-PKG";
      }

      if (qWh && targetWhCode && qWh !== targetWhCode) return;
      if (targetSLoc && qSloc && qSloc !== targetSLoc) return;

      const materialCode = (quant.material_code ||"").trim().toUpperCase();
      if (!binsMap.has(quant.bin_code)) {
        binsMap.set(quant.bin_code, {
          bin_code: quant.bin_code,
          warehouse_code: quant.warehouse_code || targetWhCode,
          warehouse_name: quant.warehouse_name,
          storage_location_code: qSloc || targetSLoc,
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
      item_count: bin.materials.size,
    }));
  }, [warehouseTransferSourceCandidates, internalQuants, selectedSourceWarehouse, selectedSourceSLoc]);

  // Source Bin Meta Context
  const selectedSourceBinMeta = useMemo(() => {
    if (!selectedSourceBin) return null;
    return (
      sourceBinOptions.find((b) => b.bin_code === selectedSourceBin) ||
      sourceQuants[0] ||
      null
    );
  }, [selectedSourceBin, sourceBinOptions, sourceQuants]);

  const sourceWarehouseCode = useMemo(() => {
    return (selectedSourceWarehouse || selectedSourceBinMeta?.warehouse_code || activeWarehouseCode ||"WH-MAIN").trim().toUpperCase();
  }, [selectedSourceWarehouse, selectedSourceBinMeta, activeWarehouseCode]);

  // Available target warehouses: strictly other warehouses in same plant as source
  const availableTargetWarehouses = useMemo(() => {
    const src = (sourceWarehouseCode || "").trim().toUpperCase();
    const sourcePlant = resolveWarehousePlant(src) || "PLANT-01";
    const map = new Map();

    const addWarehouse = (code, name, plantCode, plantId) => {
      const c = (code || "").trim().toUpperCase();
      if (!c || c === src) return;
      const plant = normalizePlantCode(plantCode) || resolveWarehousePlant(c) || (plantId != null && combinedPlants.has(String(plantId)) ? combinedPlants.get(String(plantId)).code : "") || inferPlantFromWhCode(c);
      
      // STRICT FILTER: Destination warehouse MUST belong to the exact same plant as source warehouse
      if (!plant || plant !== sourcePlant) return;

      if (!map.has(c)) {
        map.set(c, {
          warehouse_code: c,
          code: c,
          name: name || c,
          warehouse_name: name || c,
          plant_code: plant,
        });
      }
    };

    (allWarehouses || []).forEach((w) => {
      addWarehouse(w.warehouse_code || w.code, w.name || w.warehouse_name, w.plant_code || w.plant?.code, w.plant_id);
    });
    (internalWarehouses || []).forEach((w) => {
      addWarehouse(w.warehouse_code || w.code, w.name || w.warehouse_name, w.plant_code || w.plant?.code, w.plant_id);
    });
    (emptyBins || []).forEach((b) => {
      if (b.warehouse_code) {
        addWarehouse(b.warehouse_code, b.warehouse_name || b.warehouse_code, b.plant_code, b.plant_id);
      }
    });
    (warehouseTransferSourceCandidates || []).forEach((q) => {
      if (q.warehouse_code) {
        addWarehouse(q.warehouse_code, q.warehouse_name || q.warehouse_code, q.plant_code, q.plant_id);
      }
    });

    return Array.from(map.values());
  }, [
    allWarehouses,
    internalWarehouses,
    emptyBins,
    warehouseTransferSourceCandidates,
    sourceWarehouseCode,
    combinedPlants,
  ]);

  // Filter transfers for main table
  const scopedTransfers = useMemo(() => {
    if (!showTransferTypeTabs) return warehouseTransfers || [];
    return transferTypeTab ==="plant" ? plantTransfers || [] : warehouseTransfers || [];
  }, [showTransferTypeTabs, transferTypeTab, warehouseTransfers, plantTransfers]);

  const warehouseTransferCount = useMemo(
    () => (warehouseTransfers || []).length,
    [warehouseTransfers],
  );
  const plantTransferCount = useMemo(() => (plantTransfers || []).length, [plantTransfers]);

  const sortedTransfers = useMemo(() => {
    return [...scopedTransfers].sort((left, right) => {
      const leftDate = left.posting_date ??"";
      const rightDate = right.posting_date ??"";
      if (leftDate !== rightDate) return rightDate.localeCompare(leftDate);
      return (left.document_no ||"").localeCompare(right.document_no ||"");
    });
  }, [scopedTransfers]);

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

  // ----------------------------------------------------
  // Creation Flow Handlers
  // ----------------------------------------------------
  function startCreate() {
    setSelectedSourceBin("");
    setSourceQuants([]);
    setAvailableSerials([]);
    setLockedTransferItems([]);
    setIsListLocked(false);
    setSelectedDestinationWarehouse("");
    setReferenceNo("");
    setRemarks("");
    setCreationFeedback(null);
    onStartNewTransfer?.();
    setStage("create");
    onViewChange?.("create","Dispatch Warehouse Transfer");
  }

  useEffect(() => {
    if (startInCreate) {
      startCreate();
    }
    // Open the 3-step form when this page is opened from Transfer Order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startInCreate]);

  function backToList() {
    setStage("list");
    onViewChange?.("list", null);
  }

  async function openDocument(document) {
    if (!document) return;
    setStage("detail");
    onViewChange?.("detail", `Warehouse Transfer: ${document.document_no}`);

    try {
      await onOpenDocument?.(document);
    } catch {
      setStage("list");
      onViewChange?.("list", null);
    }
  }

  async function handleSourceBinSelect(binCode) {
    const cleanBin = (binCode ||"").trim().toUpperCase();
    if (!cleanBin) return;

    setSelectedSourceBin(cleanBin);
    setSourceQuantsLoading(true);
    setCreationFeedback(null);

    try {
      const [quants, serials] = await Promise.all([
        api.get(`/warehouse/inventory/quants?bin_code=${encodeURIComponent(cleanBin)}&only_positive=true&limit=200`, {
          auth: true,
        }),
        api.get(`/warehouse/serials?bin_code=${encodeURIComponent(cleanBin)}&limit=500`, { auth: true }).catch(() => []),
      ]);

      setSourceQuants(quants || []);
      setAvailableSerials(serials || []);

      const initialMap = {};
      (quants || []).forEach((q) => {
        initialMap[q.id] = String(q.available_qty || 1);
      });
      setQuantDraftQtyMap(initialMap);

      if (!quants || quants.length === 0) {
        setCreationFeedback({
          type:"error",
          text: `No available stock found in source bin ${cleanBin}.`,
        });
      } else {
        scannerAudio.playSuccess();
        setCreationFeedback({
          type:"success",
          text: `Source bin ${cleanBin} loaded. Now pick or scan material items.`,
        });
      }
    } catch (err) {
      setSourceQuants([]);
      setAvailableSerials([]);
      setCreationFeedback({
        type:"error",
        text: err?.message ||"Failed to load stock for source bin.",
      });
    } finally {
      setSourceQuantsLoading(false);
    }
  }

  // SR Location Finder Helper
  async function handleLookupSrLocation(query) {
    const clean = parseScannedQrText(query,"SERIAL").trim().toUpperCase();
    if (!clean) return;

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
          material_code: match.material_code ||"—",
          bin_code: match.current_bin_code || match.bin_code ||"Unassigned",
          batch_code: match.batch_code ||"—",
        });
      } else {
        setSrLookupResult({
          found: false,
          serial_number: clean,
          message: `SR No."${clean}" not found in active records.`,
        });
      }
    } catch {
      setSrLookupResult({ found: false, serial_number: clean, message: `SR No."${clean}" not found.` });
    } finally {
      setSrLookupLoading(false);
    }
  }

  // Add Quant or Serial to Outbound Manifest
  function addQuantToTransferList(quant, requestedQty = null, serialNo = null) {
    if (!quant) return false;

    const available = Number.parseFloat(quant.available_qty || 0);
    const sn = serialNo ? serialNo.trim().toUpperCase() : null;

    let targetQty = 1;
    if (!sn && !quant.is_serial_managed) {
      const draftVal = quantDraftQtyMap[quant.id];
      const parsed = requestedQty !== null ? Number.parseFloat(requestedQty) : draftVal ? Number.parseFloat(draftVal) : available;
      targetQty = isNaN(parsed) || parsed <= 0 ? available : Math.min(parsed, available);
    }

    const currentAdded = lockedTransferItems
      .filter((i) => i.quant_id === quant.id || i.material_code === quant.material_code)
      .reduce((sum, i) => sum + Number.parseFloat(i.transfer_qty || 1), 0);

    const neededQty = sn ? 1 : targetQty;
    if (currentAdded + neededQty > available) {
      scannerAudio.playError();
      const remaining = Math.max(0, available - currentAdded);
      setCreationFeedback({
        type:"error",
        text: `QUANTITY EXCEEDED: Cannot add ${sn ? `SR No ${sn}` : `${neededQty} ${quant.uom}`}. Only ${remaining} ${quant.uom} available in bin for ${quant.material_code}.`,
      });
      return false;
    }

    const isDuplicate = lockedTransferItems.some(
      (item) => item.quant_id === quant.id && (sn ? item.serial_number === sn : !item.serial_number),
    );

    if (isDuplicate) {
      scannerAudio.playError();
      setCreationFeedback({
        type:"error",
        text: `DUPLICATE REJECTED: Serial / Material ${sn || quant.material_code} is already in the transfer manifest.`,
      });
      return false;
    }

    const newItem = {
      id: `${quant.id}_${sn ||"nosn"}_${Date.now()}`,
      quant_id: quant.id,
      material_code: quant.material_code,
      material_name: quant.material_name,
      batch_code: quant.batch_code || null,
      su_no: quant.su_no || null,
      serial_number: sn,
      from_bin_code: selectedSourceBin,
      available_qty: available,
      transfer_qty: sn ? 1 : targetQty,
      uom: quant.uom ||"EA",
      is_serial_managed: Boolean(quant.is_serial_managed || sn),
    };

    setLockedTransferItems((prev) => [...prev, newItem]);
    scannerAudio.playSuccess();
    setCreationFeedback({
      type:"success",
      text: `ADDED: ${newItem.material_code} ${sn ? `(SR No: ${sn})` : `(Qty: ${targetQty} ${newItem.uom})`} to outbound manifest.`,
    });
    return true;
  }

  // Serial barcode scanner handler
  async function handleSerialScan(rawInput) {
    if (!rawInput.trim()) return;
    const clean = parseScannedQrText(rawInput,"SERIAL").trim().toUpperCase();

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
            (s.current_bin_code || s.bin_code ||"").toUpperCase() === selectedSourceBin.trim().toUpperCase(),
        );
        if (match) {
          const targetQuant =
            (match.material_code && sourceQuants.find((q) => q.material_code === match.material_code)) ||
            serialQuant ||
            sourceQuants[0];
          addQuantToTransferList(targetQuant, 1, clean);
          setSerialScanInput("");
          return;
        }
      }
    } catch {
      // ignore
    }

    scannerAudio.playError();
    setCreationFeedback({
      type:"error",
      text: `REJECTED: Code / SR No."${clean}" does NOT belong to source bin ${selectedSourceBin}.`,
    });
    setSerialScanInput("");
  }

  // Step 3: Dispatch Order
  async function handleDispatchTransfer() {
    if (!selectedSourceBin) {
      toast.error("Please select a source bin.");
      return;
    }
    if (lockedTransferItems.length === 0) {
      toast.error("Please pick or scan at least one material/serial to transfer.");
      return;
    }
    if (!selectedDestinationWarehouse) {
      toast.error("Please select a destination warehouse.");
      return;
    }

    // Aggregate items by (material_code, batch_code, su_no)
    const aggregatedMap = new Map();
    const allSerials = [];

    lockedTransferItems.forEach((item) => {
      const key = `${item.material_code}_${item.batch_code ||""}_${item.su_no ||""}`;
      const qty = Number(item.transfer_qty || 1);
      if (item.serial_number) {
        allSerials.push(item.serial_number);
      }
      if (!aggregatedMap.has(key)) {
        aggregatedMap.set(key, {
          material_code: item.material_code,
          quantity: qty,
          uom: item.uom,
          from_bin_code: selectedSourceBin,
          batch_code: item.batch_code || undefined,
          su_no: item.su_no || undefined,
        });
      } else {
        const existing = aggregatedMap.get(key);
        existing.quantity += qty;
      }
    });

    try {
      setCreationFeedback(null);
      await onSubmitWarehouseTransfer?.({
        from_bin_code: selectedSourceBin,
        destination_warehouse_code: selectedDestinationWarehouse,
        items: Array.from(aggregatedMap.values()),
        serial_numbers: allSerials,
        reference_no: referenceNo.trim() || undefined,
        remarks: remarks.trim() || undefined,
      });
      toast.success("Transfer order dispatched in-transit to destination warehouse.");
      backToList();
    } catch (err) {
      setCreationFeedback({
        type:"error",
        text: err?.message ||"Failed to dispatch warehouse transfer order.",
      });
    }
  }

  function exportList() {
    downloadXlsx(
      "warehouse-transfers.xlsx",
      ["Transfer No.", "Status", "Origin Warehouse", "Dest Warehouse", "Posting Date", "Items"],
      filteredTransfers.map((document) => [
        document.document_no,
        document.status,
        document.warehouse_code ?? "",
        document.meta_json?.destination_warehouse_code ?? "",
        formatDate(document.posting_date),
        document.item_count,
      ]),
      "Warehouse Transfers",
    );
  }

  // ==========================================
  // VIEW: 3-STEP DISPATCH ORDER CREATION
  // ==========================================
  if (stage ==="create") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <AdminPanel
          title="Dispatch Warehouse-to-Warehouse Transfer"
          description="Create and dispatch a multi-item transfer order from your warehouse to another warehouse"
          onBack={backToList}
          headerActions={
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
              Phase 1: Outbound Dispatch Order (3 Steps)
            </span>
          }
        >
          <div className="space-y-4 p-4">
            {/* Feedback Alert */}
            {creationFeedback ? (
              <div
                className={cn("flex items-center justify-between gap-2 text-sm font-semibold p-3 rounded-lg border shadow-xs transition-all",
                  creationFeedback.type ==="error"
                    ?"border-destructive/40 bg-destructive/15 text-destructive animate-pulse"
                    :"border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300",
                )}
              >
                <div className="flex items-center gap-2">
                  {creationFeedback.type ==="error" ? (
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
                    ?"border-primary bg-primary text-primary-foreground shadow-xs"
                    :"border-border/60 bg-muted/40 text-muted-foreground",
                )}
              >
                1. Scan Source Bin
              </div>
              <div
                className={cn("rounded-md border py-2 px-1 transition-all",
                  selectedSourceBin && !isListLocked
                    ?"border-primary bg-primary text-primary-foreground shadow-xs"
                    :"border-border/60 bg-muted/40 text-muted-foreground",
                )}
              >
                2. Scan / Add Items ({lockedTransferItems.length})
              </div>
              <div
                className={cn("rounded-md border py-2 px-1 transition-all",
                  isListLocked
                    ?"border-amber-500 bg-amber-500 text-white shadow-xs"
                    :"border-border/60 bg-muted/40 text-muted-foreground",
                )}
              >
                3. Destination WH & Dispatch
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
                    Origin WH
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
                    searchPlaceholder="Search warehouse…"
                    onChange={(next) => {
                      setSelectedSourceWarehouse(next);
                      setSelectedSourceSLoc("");
                      setSelectedSourceBin("");
                      setSourceQuants([]);
                      setLockedTransferItems([]);
                    }}
                    options={sourceWarehouseOptions.map((wh) => ({
                      value: wh.warehouse_code,
                      label: `${wh.warehouse_code}${wh.warehouse_name ? ` (${wh.warehouse_name})` :""}`,
                      searchText: `${wh.warehouse_code} ${wh.warehouse_name ||""}`,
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
                        ?"Select Origin Warehouse first..."
                        :"-- Choose Storage Location --"
                    }
                    searchPlaceholder="Search storage location…"
                    onChange={(next) => {
                      setSelectedSourceSLoc(next);
                      setSelectedSourceBin("");
                      setSourceQuants([]);
                      setLockedTransferItems([]);
                    }}
                    options={sourceStorageLocationOptions.map((sl) => ({
                      value: sl.code,
                      label: `${sl.code}${sl.name && sl.name !== sl.code ? ` (${sl.name})` :""}`,
                      searchText: `${sl.code} ${sl.name ||""}`,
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
                        if (e.key ==="Enter" && selectedSourceBin.trim()) {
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
                        ?"Select Storage Location to view bins..."
                        : sourceBinOptions.length === 0
                          ?"No active stock in this Storage Location"
                          : `Select source bin (${sourceBinOptions.length} available)...`
                    }
                    searchPlaceholder="Search source bin…"
                    mono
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

                {/* Source Context Summary */}
                {selectedSourceBinMeta ? (
                  <div className="grid gap-1.5 rounded-lg bg-muted/40 p-2.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Origin Warehouse</span>
                      <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                        {sourceWarehouseCode ||"WH-MAIN"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Storage Location</span>
                      <span className="font-semibold">{selectedSourceBinMeta?.storage_location_code || selectedSourceSLoc ||"—"}</span>
                    </div>
                  </div>
                ) : null}

                {/* SR Finder */}
                <div className="space-y-2 pt-2 border-t border-border/40">
                  <p className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    Search SR No. Location
                  </p>
                  <div className="flex gap-2">
                    <Input
                      value={srLookupQuery}
                      onChange={(e) => {
                        setSrLookupQuery(e.target.value);
                        if (!e.target.value.trim()) setSrLookupResult(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key ==="Enter") {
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
                    ?"flex h-full max-h-[min(36rem,calc(100vh-14rem))] min-h-0 flex-col gap-3"
                    :"space-y-3",
                  (!selectedSourceBin || isListLocked) &&"opacity-75",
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
                          if (e.key ==="Enter") {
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
                          key={quant.id}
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

                {/* Transfer List Display */}
                <div
                  className={cn("space-y-2 pt-2 border-t",
                    isListLocked &&"flex min-h-0 flex-1 flex-col",
                  )}
                >
                  <div className="flex shrink-0 items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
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
                          setCreationFeedback({
                            type:"success",
                            text: `Manifest locked with ${lockedTransferItems.length} item(s). Now select target warehouse.`,
                          });
                        }}
                      >
                        <Lock className="h-3 w-3" /> Lock
                      </Button>
                    ) : null}
                  </div>

                  <div
                    className={cn("space-y-1.5 overflow-y-auto overscroll-contain",
                      isListLocked ?"min-h-0 flex-1" :"max-h-56",
                    )}
                  >
                    {lockedTransferItems.map((item) => (
                      <div
                        key={item.id}
                        className={cn("flex items-center justify-between gap-2 rounded-md border p-2 text-xs",
                          isListLocked ?"border-amber-300 bg-amber-50/50 dark:bg-amber-950/20" :"border-border bg-background",
                        )}
                      >
                        <div>
                          <span className="font-bold">{item.material_code}</span>
                          <p className="text-[10px] font-semibold text-primary">
                            {item.serial_number ? `SR No: ${item.serial_number}` : item.batch_code ? `Batch: ${item.batch_code}` :"Standard Stock"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs">
                            {item.transfer_qty} {item.uom}
                          </span>
                          {!isListLocked ? (
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-destructive p-1"
                              onClick={() => setLockedTransferItems((prev) => prev.filter((i) => i.id !== item.id))}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                    {lockedTransferItems.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic py-2">No items added to transfer list yet.</p>
                    ) : null}
                  </div>
                </div>
              </section>

              {/* STEP 3: TARGET WAREHOUSE & DISPATCH */}
              <section
                className={cn("space-y-3 rounded-lg border border-border/60 p-3 bg-card shadow-2xs transition-all",
                  !isListLocked &&"opacity-50",
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                      3
                    </span>
                    Destination Warehouse & Dispatch
                  </p>
                  {selectedDestinationWarehouse ? (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      WH: {selectedDestinationWarehouse}
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">
                    Destination Warehouse 
                  </label>
                  <SearchableSelect
                    value={selectedDestinationWarehouse}
                    disabled={!isListLocked}
                    placeholder="-- Choose destination warehouse --"
                    searchPlaceholder="Search destination warehouse…"
                    onChange={(next) => setSelectedDestinationWarehouse(next)}
                    options={availableTargetWarehouses.map((wh) => ({
                      value: wh.warehouse_code || wh.code,
                      label: `${wh.warehouse_code || wh.code}${wh.name || wh.warehouse_name ? ` (${wh.name || wh.warehouse_name})` :""}`,
                      searchText: `${wh.warehouse_code || wh.code} ${wh.name || wh.warehouse_name ||""}`,
                    }))}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">Reference No.</label>
                  <Input
                    placeholder="e.g. WB-99214..."
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    disabled={!isListLocked}
                    className="h-8 text-xs font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase text-muted-foreground">Dispatch Remarks</label>
                  <Input
                    placeholder="e.g. Inter-facility truck dispatch..."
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
                      isListLocked && selectedDestinationWarehouse
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-muted text-muted-foreground",
                    )}
                    disabled={
                      !isListLocked ||
                      !selectedDestinationWarehouse ||
                      lockedTransferItems.length === 0 ||
                      working === "submit-warehouse-transfer"
                    }
                    onClick={handleDispatchTransfer}
                  >
                    <Truck className="h-4 w-4" />
                    {working === "submit-warehouse-transfer"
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
            title={cameraScanTarget ==="source-bin" ?"Scan Source Bin QR" :"Scan Serial Barcode (SR No.)"}
            onClose={() => setCameraScanTarget(null)}
            onResult={(val) => {
              const target = cameraScanTarget;
              setCameraScanTarget(null);
              if (!val) return;
              if (target ==="source-bin") {
                const parsed = parseScannedQrText(val,"BIN");
                handleSourceBinSelect(parsed);
              } else if (target ==="source-serial") {
                handleSerialScan(val);
              }
            }}
          />
        ) : null}
      </div>
    );
  }

  // ==========================================
  // DETAIL VIEW
  // ==========================================
  if (stage ==="detail" && selectedWarehouseTransfer) {
    const whMeta = selectedWarehouseTransfer.meta_json || {};
    const plantDoc = isPlantTransferDocument(selectedWarehouseTransfer);
    const originHeader = plantDoc ? "Origin Plant" : "Origin Warehouse";
    const destHeader = plantDoc ? "Destination Plant" : "Destination Warehouse";
    const originFallback = plantDoc
      ? selectedWarehouseTransfer.plant_code
      : selectedWarehouseTransfer.warehouse_code;
    const destFallback = plantDoc
      ? whMeta.destination_plant_code
      : whMeta.destination_warehouse_code;
    const summaryCells = [
      {
        key: "doc_no",
        label: "Transfer No.",
        content: selectedWarehouseTransfer.document_no || "—",
      },
      {
        key: "origin_wh",
        label: "Origin Warehouse",
        content: selectedWarehouseTransfer.warehouse_code || "WH-MAIN",
        subtext: selectedWarehouseTransfer.warehouse_name || null,
      },
      {
        key: "dest_wh",
        label: "Destination Warehouse",
        content: whMeta.destination_warehouse_code || "WH-DEST",
        subtext: whMeta.destination_warehouse_name || null,
      },
      {
        key: "posting_date",
        label: "Posting Date",
        content: formatDate(selectedWarehouseTransfer.posting_date),
      },
      {
        key: "status",
        label: "Status",
        content: <TransferStatusPill status={selectedWarehouseTransfer.status || "OPEN"} />,
      },
      {
        key: "origin_plant",
        label: "Origin Plant",
        content: selectedWarehouseTransfer.plant_code || "—",
      },
      {
        key: "dest_plant",
        label: "Destination Plant",
        content: whMeta.destination_plant_code || "—",
      },
      {
        key: "line_items",
        label: "Line Items",
        content: (
          <span className="tabular-nums">
            {selectedWarehouseTransfer.item_count ?? selectedWarehouseTransferItems.length ?? 0}
          </span>
        ),
      },
      {
        key: "ref_no",
        label: "Reference No.",
        content: selectedWarehouseTransfer.external_reference_no || "—",
      },
      {
        key: "remarks",
        label: "Remarks",
        content: selectedWarehouseTransfer.remarks || "—",
      },
    ];

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <AdminPanel
          title={`Warehouse Transfer: ${selectedWarehouseTransfer.document_no}`}
          description="Warehouse-to-warehouse transfer material details"
          onBack={backToList}
        >
          <div className="space-y-5 p-4">
            <TransferInfoGrid cells={summaryCells} />

            <div className="overflow-hidden rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                    <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                    <AdminTableHeadCell>{originHeader}</AdminTableHeadCell>
                    <AdminTableHeadCell>{destHeader}</AdminTableHeadCell>
                    <AdminTableHeadCell className="!text-left">Qty</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {selectedWarehouseTransferItems.length ? (
                    selectedWarehouseTransferItems.map((item) => (
                      <AdminTableBodyRow key={item.id} interactive={false}>
                        <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.material_code || item.material?.material_code || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.material_name || item.material?.material_name || item.material_description || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.from_bin_code || originFallback || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.to_bin_code || destFallback || "—"}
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

  // ==========================================
  // MAIN TABLE LIST VIEW
  // ==========================================
  return (
    <AdminDataTable className="min-h-[20rem] flex-1">
      <TransferListToolbar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by Transfer No., Origin Warehouse, Destination Warehouse ..."
        filteredCount={filteredTransfers.length}
        totalCount={dateFilteredTransfers.length}
        onExport={exportList}
        canCreate={canConfirmTasks && !showTransferTypeTabs}
        onCreate={startCreate}
        createLabel="WH-to-WH Transfer"
        fromDate={fromDate}
        toDate={toDate}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onClearDateFilter={() => {
          setFromDate("");
          setToDate("");
        }}
      />
      {showTransferTypeTabs ? (
            <div className="flex items-center gap-2 border-b border-border/60 bg-muted/20 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setTransferTypeTab("warehouse")}
                className={cn("rounded-xl px-4 py-1 text-sm font-semibold transition-all shadow-xs",
                  transferTypeTab ==="warehouse"
                    ?"bg-blue-600 text-white shadow-sm"
                    :"border border-border/80 bg-background text-foreground hover:bg-muted/50",
                )}
              >
                WH Transfer ({warehouseTransferCount})
              </button>
              <button
                type="button"
                onClick={() => setTransferTypeTab("plant")}
                className={cn("rounded-xl px-4 py-1 text-sm font-semibold transition-all shadow-xs",
                  transferTypeTab ==="plant"
                    ?"bg-blue-600 text-white shadow-sm"
                    :"border border-border/80 bg-background text-foreground hover:bg-muted/50",
                )}
              >
                Plant Transfer ({plantTransferCount})
              </button>
            </div>
          ) : null}

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Transfer No.</AdminTableHeadCell>
                  <AdminTableHeadCell>
                    {showTransferTypeTabs && transferTypeTab ==="plant" ?"Origin Plant" :"Origin Warehouse"}
                  </AdminTableHeadCell>
                  <AdminTableHeadCell>
                    {showTransferTypeTabs && transferTypeTab ==="plant" ?"Destination Plant" :"Destination Warehouse"}
                  </AdminTableHeadCell>
                  <AdminTableHeadCell>Posting Date</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Items</AdminTableHeadCell>
                  <AdminTableHeadCell>Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredTransfers.length === 0 ? (
                  <AdminTableEmptyRow colSpan={7}>
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      {showTransferTypeTabs
                        ? transferTypeTab ==="plant"
                          ?"No plant transfer orders destined to your assigned warehouse."
                          :"No warehouse transfer orders destined to your assigned warehouse."
                        :"No transfer orders for your assigned plant / warehouse."}
                    </div>
                  </AdminTableEmptyRow>
                ) : (
                  paginatedTransfers.map((document, idx) => {
                    const plantDoc = isPlantTransferDocument(document);
                    const fromCode = plantDoc
                      ? document.plant_code ||"—"
                      : document.warehouse_code ||"—";
                    const toCode = plantDoc
                      ? document.meta_json?.destination_plant_code ||"—"
                      : document.meta_json?.destination_warehouse_code ||"—";

                    return (
                      <AdminTableBodyRow
                        key={document.id}
                        interactive={false}
                      >
                        <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                          {(page - 1) * pageSize + idx + 1}
                        </AdminTableCell>
                        <AdminTableCell>
                          {document.document_no}
                        </AdminTableCell>
                        <AdminTableCell>
                          {fromCode}
                        </AdminTableCell>
                        <AdminTableCell>
                          {toCode}
                        </AdminTableCell>
                        <AdminTableCell>
                          {formatDate(document.posting_date)}
                        </AdminTableCell>
                        <AdminTableCell>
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
