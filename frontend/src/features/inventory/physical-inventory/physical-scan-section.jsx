import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Layers,
  ListChecks,
  MapPin,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
  StatusFilterTabs,
} from "@/components/layout/list-page-ui";
import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import {
  MasterField,
  MasterFormActions,
  MasterFormGrid,
  MasterStepCard,
  masterInputClass,
} from "@/features/admin/components/master-setup-ui";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";
import { ScanPillButton } from "@/components/ui/scan-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { PdfPreviewDialog } from "@/components/reports/pdf-preview-dialog";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { downloadBlob, renderError } from "@/pages/workspace/workspace-helpers";
import { downloadXlsx } from "@/utils/excel-export";
import { getAllFieldsForReport, getDefaultSelectedFields } from "@/features/reports/report-field-definitions";
import { formatDateTime } from "@/pages/workspace/workspace-shared";
import { parseScannedQrText } from "@/utils/qr-scan-parser";

const TABS = [
  { key: "operations", label: "Operation" },
  { key: "reports", label: "Report" },
];

function formatReportDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

function downloadTextFile(filename, content, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function lineKey(line) {
  return `${line.bin_code}|${line.material_code}|${line.serial_number || ""}`;
}

function isDraftStatus(status) {
  const raw = String(status || "").toUpperCase();
  return raw === "DRAFT" || raw === "OPEN";
}

function formatScanStatus(status) {
  if (isDraftStatus(status)) return "Draft";
  const raw = String(status || "").toUpperCase();
  if (raw === "COMPLETED") return "Completed";
  return status || "—";
}

function scanStatusClass(status) {
  if (isDraftStatus(status)) return "bg-slate-100 text-slate-700 ring-1 ring-slate-300";
  if (String(status || "").toUpperCase() === "COMPLETED") {
    return "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300";
  }
  return "bg-muted text-foreground ring-1 ring-border";
}

function formatQtyDisplay(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, "");
}

function formatDiffDisplay(diff) {
  const n = Number(diff);
  if (!Number.isFinite(n) || n === 0) return "0";
  const abs = formatQtyDisplay(Math.abs(n));
  return n > 0 ? `+${abs}` : `-${abs}`;
}

export function PhysicalScanSection({ activeWarehouseCode = "", reportsOnly = false, pdfOnly = false }) {
  const [tab, setTab] = useState(reportsOnly ? "reports" : "operations");
  const [view, setView] = useState("list"); // list | count
  const [operation, setOperation] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [working, setWorking] = useState(null);

  const [binCode, setBinCode] = useState("");
  const [activeBinCode, setActiveBinCode] = useState("");
  const [storageLocationCode, setStorageLocationCode] = useState("");
  const [storageLocations, setStorageLocations] = useState([]);
  const [bins, setBins] = useState([]);
  const [emptySlocBins, setEmptySlocBins] = useState([]);
  const [binsLoading, setBinsLoading] = useState(false);
  const [binMaterials, setBinMaterials] = useState([]);
  const [binSerials, setBinSerials] = useState([]);
  /** `${bin}|${material}` → { qty, uom } system stock snapshot while counting */
  const [systemQtyMap, setSystemQtyMap] = useState({});
  const [materialInput, setMaterialInput] = useState("");
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [qty, setQty] = useState("1");
  const [serialInput, setSerialInput] = useState("");
  const [pendingSerials, setPendingSerials] = useState([]);
  const [cameraTarget, setCameraTarget] = useState(null);

  const [reportSessionId, setReportSessionId] = useState("");
  const [reportPdfBlob, setReportPdfBlob] = useState(null);
  const [reportPdfTitle, setReportPdfTitle] = useState("");
  const [reportViewOpen, setReportViewOpen] = useState(false);
  const [downloadChoice, setDownloadChoice] = useState(null);
  const [scopeBinsModal, setScopeBinsModal] = useState(null);
  const [opsPage, setOpsPage] = useState(1);
  const [opsPageSize, setOpsPageSize] = useState(10);
  const [opsSearch, setOpsSearch] = useState("");
  const [repPage, setRepPage] = useState(1);
  const [repPageSize, setRepPageSize] = useState(10);

  // Create PI Count Session Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [modalSelectedSlocs, setModalSelectedSlocs] = useState([]);
  const [isSlocDropdownOpen, setIsSlocDropdownOpen] = useState(false);
  const [modalBinMode, setModalBinMode] = useState("specific"); // "all" | "specific"
  const [modalSelectedBins, setModalSelectedBins] = useState([]);
  const [modalBinSearch, setModalBinSearch] = useState("");
  const [modalRemarks, setModalRemarks] = useState("");
  const [modalAvailableBins, setModalAvailableBins] = useState([]);
  const [modalBinsLoading, setModalBinsLoading] = useState(false);

  const binRef = useRef(null);
  const materialRef = useRef(null);
  const qtyRef = useRef(null);
  const serialRef = useRef(null);
  const binAutoTimerRef = useRef(null);
  const lastAutoBinAttemptRef = useRef("");
  const resolveBinRef = useRef(null);
  const matAutoTimerRef = useRef(null);
  const lastAutoMatAttemptRef = useRef("");
  const resolveMaterialRef = useRef(null);

  const warehouseCode = String(operation?.warehouse_code || activeWarehouseCode || "").trim().toUpperCase();

  const completedSessions = useMemo(
    () => (history || []).filter((row) => String(row.status).toUpperCase() === "COMPLETED"),
    [history],
  );

  const opsTotalPages = Math.max(1, Math.ceil(history.length / opsPageSize));
  const safeOpsPage = Math.min(Math.max(1, opsPage), opsTotalPages);
  const pagedHistory = useMemo(
    () => history.slice((safeOpsPage - 1) * opsPageSize, safeOpsPage * opsPageSize),
    [history, safeOpsPage, opsPageSize],
  );

  const repTotalPages = Math.max(1, Math.ceil(completedSessions.length / repPageSize));
  const safeRepPage = Math.min(Math.max(1, repPage), repTotalPages);
  const pagedCompletedSessions = useMemo(
    () => completedSessions.slice((safeRepPage - 1) * repPageSize, safeRepPage * repPageSize),
    [completedSessions, safeRepPage, repPageSize],
  );

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams({ limit: "200" });
      if (warehouseCode) params.set("warehouse_code", warehouseCode);
      const rows = await api.get(`/warehouse/physical-scan/sessions?${params}`, { auth: true });
      setHistory(Array.isArray(rows) ? rows : []);
    } catch (err) {
      toast.error(renderError(err, "Failed to load scan history"));
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [warehouseCode]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    setOperation(null);
    setView("list");
    setBinCode("");
    setActiveBinCode("");
    setBinMaterials([]);
    setSystemQtyMap({});
    setMaterialInput("");
    setSelectedMaterial(null);
    setQty("1");
    setSerialInput("");
    setPendingSerials([]);
    setStorageLocationCode("");
    setOpsPage(1);
    setRepPage(1);
  }, [warehouseCode]);

  useEffect(() => {
    let cancelled = false;
    async function loadStorageLocationsForWarehouse() {
      if (!warehouseCode) {
        setStorageLocations([]);
        return;
      }
      try {
        // Prefer form-options (warehouse ops) — admin warehouses?limit=500 returns 422 (max 200).
        let warehouseId = null;
        try {
          const formOpts = await api.get("/warehouse/goods-receipts/form-options", {
            auth: true,
          });
          const whRows = Array.isArray(formOpts?.warehouses) ? formOpts.warehouses : [];
          const match = whRows.find(
            (w) =>
              String(w.warehouse_code || w.code || "")
                .trim()
                .toUpperCase() === warehouseCode,
          );
          warehouseId = match?.id || match?.warehouse_id || null;
        } catch {
          warehouseId = null;
        }

        if (!warehouseId) {
          const whRes = await api.get("/admin/warehouses?limit=200", { auth: true });
          const warehouses = Array.isArray(whRes?.items)
            ? whRes.items
            : Array.isArray(whRes)
              ? whRes
              : [];
          const warehouse = warehouses.find(
            (w) =>
              String(w.warehouse_code || w.code || "")
                .trim()
                .toUpperCase() === warehouseCode,
          );
          warehouseId = warehouse?.id || null;
        }

        if (!warehouseId) {
          // Last resort: load SLocs + warehouses and filter by code in the client.
          const [slRes, whRes] = await Promise.all([
            api.get("/admin/storage-locations?limit=500&is_active=true", { auth: true }),
            api.get("/admin/warehouses?limit=200", { auth: true }).catch(() => ({ items: [] })),
          ]);
          const slList = Array.isArray(slRes?.items) ? slRes.items : Array.isArray(slRes) ? slRes : [];
          const whList = Array.isArray(whRes?.items) ? whRes.items : Array.isArray(whRes) ? whRes : [];
          const whId = whList.find(
            (w) =>
              String(w.warehouse_code || w.code || "")
                .trim()
                .toUpperCase() === warehouseCode,
          )?.id;
          const filtered = whId
            ? slList.filter((sl) => String(sl.warehouse_id) === String(whId))
            : [];
          if (!cancelled) setStorageLocations(filtered);
          return;
        }

        const params = new URLSearchParams({
          warehouse_id: String(warehouseId),
          limit: "500",
          is_active: "true",
        });
        const slRes = await api.get(`/admin/storage-locations?${params}`, { auth: true });
        const list = Array.isArray(slRes?.items) ? slRes.items : Array.isArray(slRes) ? slRes : [];
        if (!cancelled) setStorageLocations(list);
      } catch {
        if (!cancelled) setStorageLocations([]);
      }
    }
    void loadStorageLocationsForWarehouse();
    return () => {
      cancelled = true;
    };
  }, [warehouseCode]);

  const storageLocationOptions = useMemo(() => {
    // Scoped to active warehouse via API warehouse_id filter.
    const map = new Map();
    (storageLocations || []).forEach((sl) => {
      const code = String(sl.storage_location_code || sl.code || "").trim().toUpperCase();
      if (!code) return;
      map.set(code, {
        value: code,
        label: `${code}${sl.storage_location_name || sl.name ? ` (${sl.storage_location_name || sl.name})` : ""}`,
        searchText: `${code} ${sl.storage_location_name || sl.name || ""}`,
        id: sl.id,
      });
    });
    return Array.from(map.values()).sort((a, b) => a.value.localeCompare(b.value));
  }, [storageLocations]);

  useEffect(() => {
    if (view !== "count") return;
    if (!storageLocationCode && storageLocationOptions.length === 1) {
      setStorageLocationCode(storageLocationOptions[0].value);
    }
  }, [view, storageLocationCode, storageLocationOptions]);

  const selectedStorageLocationId = useMemo(() => {
    if (!storageLocationCode) return "";
    const match = storageLocations.find(
      (sl) =>
        String(sl.storage_location_code || sl.code || "")
          .trim()
          .toUpperCase() === storageLocationCode,
    );
    return match?.id ? String(match.id) : "";
  }, [storageLocationCode, storageLocations]);

  useEffect(() => {
    if (!storageLocationCode) {
      setBins([]);
      setEmptySlocBins([]);
      setBinsLoading(false);
      return;
    }
    let cancelled = false;
    async function loadStockedBins() {
      setBinsLoading(true);
      try {
        const params = new URLSearchParams({
          only_positive: "true",
          limit: "2000",
        });
        if (warehouseCode) params.set("warehouse_code", warehouseCode);
        if (selectedStorageLocationId) {
          params.set("storage_location_id", selectedStorageLocationId);
        }

        const emptyParams = new URLSearchParams({
          storage_location_code: storageLocationCode,
          limit: "2000",
        });
        if (warehouseCode) emptyParams.set("warehouse_code", warehouseCode);
        if (selectedStorageLocationId) {
          emptyParams.set("storage_location_id", selectedStorageLocationId);
        }

        const [quantsRes, emptyRes] = await Promise.all([
          api.get(`/warehouse/inventory/quants?${params}`, { auth: true }),
          api
            .get(`/warehouse/inventory/empty-bins?${emptyParams}`, { auth: true })
            .catch(() => []),
        ]);
        const quants = Array.isArray(quantsRes?.items)
          ? quantsRes.items
          : Array.isArray(quantsRes)
            ? quantsRes
            : [];
        const emptyListRaw = Array.isArray(emptyRes?.items)
          ? emptyRes.items
          : Array.isArray(emptyRes)
            ? emptyRes
            : [];

        const byBin = new Map();
        quants.forEach((q) => {
          const sloc = String(q.storage_location_code || "")
            .trim()
            .toUpperCase();
          if (sloc && sloc !== storageLocationCode) return;
          const code = String(q.bin_code || "").trim().toUpperCase();
          if (!code) return;
          const existing = byBin.get(code);
          const qty = Number(q.available_qty || q.quantity || 0);
          if (existing) {
            existing.stock_positions += 1;
            existing.available_qty += Number.isFinite(qty) ? qty : 0;
            return;
          }
          byBin.set(code, {
            bin_code: code,
            bin_name: q.bin_name || code,
            stock_positions: 1,
            available_qty: Number.isFinite(qty) ? qty : 0,
          });
        });

        const matchingEmptyBins = emptyListRaw.filter((bin) => {
          const bSloc = String(bin.storage_location_code || "")
            .trim()
            .toUpperCase();
          return !bSloc || bSloc === storageLocationCode;
        });

        if (!cancelled) {
          setBins(Array.from(byBin.values()).sort((a, b) => a.bin_code.localeCompare(b.bin_code)));
          setEmptySlocBins(matchingEmptyBins);
        }
      } catch {
        if (!cancelled) {
          setBins([]);
          setEmptySlocBins([]);
        }
      } finally {
        if (!cancelled) setBinsLoading(false);
      }
    }
    void loadStockedBins();
    return () => {
      cancelled = true;
    };
  }, [storageLocationCode, selectedStorageLocationId, warehouseCode]);

  const binOptions = useMemo(() => {
    const allowedBins = (operation?.assigned_bins || []).map((b) => String(b).trim().toUpperCase());
    const hasAssigned = allowedBins.length > 0;

    const availableBinsMap = new Map();
    (bins || []).forEach((bin) => {
      const code = String(bin.bin_code || "").trim().toUpperCase();
      if (!code) return;
      if (hasAssigned && !allowedBins.includes(code)) return;
      const positions = Number(bin.stock_positions || 0);
      const qty = Number(bin.available_qty || 0);
      const qtyLabel = Number.isFinite(qty) ? qty.toFixed(qty % 1 ? 3 : 0) : "";
      availableBinsMap.set(code, {
        value: code,
        label:
          positions > 0
            ? `${code} (${positions} mat · qty ${qtyLabel})`
            : code,
        searchText: `${code} ${bin.bin_name || ""}`,
      });
    });

    if (hasAssigned) {
      const emptyInSlocMap = new Map();
      (emptySlocBins || []).forEach((bin) => {
        const bCode = String(bin.bin_code || "").trim().toUpperCase();
        if (bCode) emptyInSlocMap.set(bCode, bin);
      });

      allowedBins.forEach((bCode) => {
        if (!availableBinsMap.has(bCode) && emptyInSlocMap.has(bCode)) {
          const emptyBin = emptyInSlocMap.get(bCode);
          availableBinsMap.set(bCode, {
            value: bCode,
            label: `${bCode} (Assigned Bin)`,
            searchText: `${bCode} ${emptyBin?.bin_name || ""}`,
          });
        }
      });
    }

    return Array.from(availableBinsMap.values()).sort((a, b) => a.value.localeCompare(b.value));
  }, [bins, emptySlocBins, operation?.assigned_bins]);

  useEffect(() => {
    if (!activeBinCode) {
      setTimeout(() => binRef.current?.focus(), 120);
    } else if (selectedMaterial?.is_serial_managed) {
      setTimeout(() => serialRef.current?.focus(), 120);
    } else if (selectedMaterial) {
      setTimeout(() => qtyRef.current?.focus(), 120);
    } else {
      setTimeout(() => materialRef.current?.focus(), 120);
    }
  }, [activeBinCode, selectedMaterial]);

  const loadModalBins = useCallback(async (selectedSlocs = []) => {
    if (!warehouseCode) {
      setModalAvailableBins([]);
      return;
    }
    setModalBinsLoading(true);
    try {
      const params = new URLSearchParams({ limit: "2000" });
      if (warehouseCode) params.set("warehouse_code", warehouseCode);
      const quantsRes = await api.get(`/warehouse/inventory/quants?${params}`, { auth: true });
      const quants = Array.isArray(quantsRes?.items)
        ? quantsRes.items
        : Array.isArray(quantsRes)
          ? quantsRes
          : [];

      const targetSlocSet = new Set(
        (Array.isArray(selectedSlocs) ? selectedSlocs : [selectedSlocs])
          .filter(Boolean)
          .map((s) => s.trim().toUpperCase())
      );

      const byBin = new Map();
      quants.forEach((q) => {
        const qty = Number(q.available_qty ?? q.quantity ?? 0);
        if (!Number.isFinite(qty) || qty <= 0) return;

        const sloc = String(q.storage_location_code || "").trim().toUpperCase();
        if (targetSlocSet.size > 0 && !targetSlocSet.has(sloc)) return;
        const code = String(q.bin_code || "").trim().toUpperCase();
        if (!code) return;
        const existing = byBin.get(code);
        if (existing) {
          existing.stock_positions += 1;
          existing.available_qty += qty;
          return;
        }
        byBin.set(code, {
          bin_code: code,
          bin_name: q.bin_name || code,
          storage_location_code: sloc,
          stock_positions: 1,
          available_qty: qty,
        });
      });

      setModalAvailableBins(
        Array.from(byBin.values())
          .filter((b) => b.stock_positions > 0 && b.available_qty > 0)
          .sort((a, b) => a.bin_code.localeCompare(b.bin_code))
      );
    } catch (err) {
      console.error("Failed to load bins for modal", err);
      setModalAvailableBins([]);
    } finally {
      setModalBinsLoading(false);
    }
  }, [warehouseCode]);

  function handleOpenCreateModal() {
    if (!warehouseCode) {
      toast.error("Select an Active Warehouse First.");
      return;
    }
    setModalSelectedSlocs([]);
    setIsSlocDropdownOpen(false);
    setModalBinMode("specific");
    setModalSelectedBins([]);
    setModalBinSearch("");
    setModalRemarks("");
    setIsCreateModalOpen(true);
    void loadModalBins([]);
  }

  function handleToggleModalSloc(slocCode) {
    const code = slocCode.trim().toUpperCase();
    const next = modalSelectedSlocs.includes(code)
      ? modalSelectedSlocs.filter((c) => c !== code)
      : [...modalSelectedSlocs, code];
    setModalSelectedSlocs(next);
    void loadModalBins(next);
  }

  function handleSelectAllModalSlocs() {
    const all = storageLocationOptions.map((opt) => opt.value);
    setModalSelectedSlocs(all);
    void loadModalBins(all);
  }

  function handleClearModalSlocs() {
    setModalSelectedSlocs([]);
    void loadModalBins([]);
  }

  async function handleStartSessionWithBins(e) {
    e?.preventDefault?.();
    if (!warehouseCode) {
      toast.error("Select an Active Warehouse First.");
      return;
    }
    if (modalBinMode === "specific" && modalSelectedBins.length === 0) {
      toast.error("Please Select at Least One Bin for This Count, or Choose 'All Bins'.");
      return;
    }
    setWorking("start");
    try {
      const primarySloc =
        modalSelectedSlocs.length === 1
          ? modalSelectedSlocs[0]
          : modalSelectedSlocs.length > 1
            ? modalSelectedSlocs.join(", ")
            : undefined;
      const payload = {
        warehouse_code: warehouseCode,
        storage_location_code: primarySloc || undefined,
        bin_codes: modalBinMode === "specific" ? modalSelectedBins : undefined,
        remarks: modalRemarks || undefined,
      };
      const created = await api.post("/warehouse/physical-scan/sessions", payload, { auth: true });
      setOperation(created);
      resetScanInputs();
      setStorageLocationCode(modalSelectedSlocs[0] || created.storage_location_code || "");
      setView("count");
      setTab("operations");
      setIsCreateModalOpen(false);
      const binCountMsg = created.assigned_bins?.length
        ? ` (${created.assigned_bins.length} bins assigned)`
        : "";
      toast.success(`${created.session_no} Created${binCountMsg}`);
      void loadHistory();
    } catch (err) {
      toast.error(renderError(err, "Failed to start count"));
    } finally {
      setWorking(null);
    }
  }

  async function continueDraft(row) {
    if (!row?.id) return;
    if (!isDraftStatus(row.status)) {
      toast.error("Only Draft Operation Can Be Continued. Use Preview for Completed Ones.");
      return;
    }
    setWorking(`continue-${row.id}`);
    try {
      const detail = await api.get(`/warehouse/physical-scan/sessions/${row.id}`, { auth: true });
      setOperation(detail);
      resetScanInputs();
      setStorageLocationCode(detail.storage_location_code || "");
      setView("count");
      setTab("operations");
      void hydrateSystemQtyFromLines(detail);
      const binCountMsg = detail.assigned_bins?.length
        ? ` (${detail.assigned_bins.length} assigned bins)`
        : "";
      toast.success(`Continued ${detail.session_no}${binCountMsg}`);
    } catch (err) {
      toast.error(renderError(err, "Failed to open draft"));
    } finally {
      setWorking(null);
    }
  }

  function backToList() {
    setOperation(null);
    resetScanInputs();
    setStorageLocationCode("");
    setView("list");
    setTab("operations");
    void loadHistory();
  }

  function resetScanInputs() {
    setBinCode("");
    setActiveBinCode("");
    setBinMaterials([]);
    setBinSerials([]);
    setSystemQtyMap({});
    setMaterialInput("");
    setSelectedMaterial(null);
    setQty("1");
    setSerialInput("");
    setPendingSerials([]);
  }

  function ensureSystemQty(bin, material, qty, uom = "EA") {
    const key = `${String(bin || "").toUpperCase()}|${String(material || "").toUpperCase()}`;
    if (!key || key === "|") return;
    setSystemQtyMap((prev) => {
      if (prev[key]) return prev;
      return {
        ...prev,
        [key]: { qty: Number(qty) || 0, uom: uom || "EA" },
      };
    });
  }

  async function hydrateSystemQtyFromLines(detail) {
    const lines = detail?.lines || [];
    const bins = [
      ...new Set(
        lines
          .map((l) => String(l.bin_code || "").trim().toUpperCase())
          .filter(Boolean),
      ),
    ];
    if (!bins.length) return;
    const next = {};
    await Promise.all(
      bins.map(async (bin) => {
        try {
          const params = new URLSearchParams({
            bin_code: bin,
            limit: "500",
          });
          if (warehouseCode) params.set("warehouse_code", warehouseCode);
          const quantsRes = await api.get(`/warehouse/inventory/quants?${params}`, {
            auth: true,
          });
          const quants = Array.isArray(quantsRes?.items)
            ? quantsRes.items
            : Array.isArray(quantsRes)
              ? quantsRes
              : [];
          const byMat = new Map();
          quants.forEach((q) => {
            const mat = String(q.material_code || "").trim().toUpperCase();
            if (!mat) return;
            const qtyNum = Number(q.available_qty || 0);
            const existing = byMat.get(mat);
            if (existing) {
              existing.qty += qtyNum;
            } else {
              byMat.set(mat, { qty: qtyNum, uom: q.uom || "EA" });
            }
          });
          byMat.forEach((val, mat) => {
            next[`${bin}|${mat}`] = val;
          });
        } catch {
          /* ignore bin hydrate errors */
        }
      }),
    );
    lines.forEach((l) => {
      const bin = String(l.bin_code || "").trim().toUpperCase();
      const mat = String(l.material_code || "").trim().toUpperCase();
      if (!bin || !mat) return;
      const key = `${bin}|${mat}`;
      if (!next[key]) next[key] = { qty: 0, uom: l.uom || "EA" };
    });
    setSystemQtyMap((prev) => ({ ...prev, ...next }));
  }

  function clearLocationAndBin() {
    setStorageLocationCode("");
    lastAutoBinAttemptRef.current = "";
    resetScanInputs();
  }

  useEffect(() => {
    resolveBinRef.current = resolveBin;
    resolveMaterialRef.current = resolveMaterial;
  });

  useEffect(() => {
    if (!binCode.trim()) {
      lastAutoBinAttemptRef.current = "";
    }
  }, [binCode]);

  useEffect(() => {
    lastAutoBinAttemptRef.current = "";
  }, [storageLocationCode, operation?.id]);

  useEffect(() => {
    if (!materialInput.trim()) {
      lastAutoMatAttemptRef.current = "";
    }
  }, [materialInput]);

  useEffect(() => {
    lastAutoMatAttemptRef.current = "";
  }, [activeBinCode, operation?.id]);

  useEffect(() => {
    if (view !== "count" || !storageLocationCode || binsLoading) return;
    const rawTrimmed = (binCode || "").trim();
    if (!rawTrimmed || working === "bin") return;

    const clean = parseScannedQrText(rawTrimmed, "BIN").toUpperCase();
    if (!clean) return;
    if (clean === String(activeBinCode || "").trim().toUpperCase()) return;

    const attemptKey = `${storageLocationCode}:${clean}`;
    if (lastAutoBinAttemptRef.current === attemptKey) return;

    const isQrPayload = rawTrimmed.includes("|");
    const assignedUpper = (operation?.assigned_bins || [])
      .map((b) => String(b || "").trim().toUpperCase())
      .filter(Boolean);
    const hasAssigned = assignedUpper.length > 0;
    const knownCandidateBins = Array.from(
      new Set(
        (hasAssigned
          ? binOptions.map((opt) => String(opt.value || "").trim().toUpperCase())
          : [
            ...binOptions.map((opt) => String(opt.value || "").trim().toUpperCase()),
            ...(bins || []).map((b) => String(b.bin_code || "").trim().toUpperCase()),
            ...(emptySlocBins || []).map((b) => String(b.bin_code || "").trim().toUpperCase()),
          ]
        ).filter(Boolean),
      ),
    );
    const allKnown = hasAssigned
      ? knownCandidateBins
      : Array.from(new Set([...knownCandidateBins, ...assignedUpper]));

    const isExactMatch = knownCandidateBins.includes(clean);
    if (!isQrPayload && !isExactMatch) {
      return;
    }

    const hasLongerPrefix = allKnown.some(
      (code) => code.length > clean.length && code.startsWith(clean),
    );

    const delayMs = isQrPayload ? 150 : hasLongerPrefix ? 900 : 250;
    const timerId = window.setTimeout(() => {
      lastAutoBinAttemptRef.current = attemptKey;
      void resolveBinRef.current?.(rawTrimmed);
    }, delayMs);
    binAutoTimerRef.current = timerId;

    return () => {
      window.clearTimeout(timerId);
    };
  }, [
    view,
    storageLocationCode,
    binsLoading,
    binCode,
    activeBinCode,
    working,
    binOptions,
    bins,
    emptySlocBins,
    operation?.assigned_bins,
  ]);

  useEffect(() => {
    if (view !== "count" || !activeBinCode) return;
    const rawTrimmed = (materialInput || "").trim();
    if (!rawTrimmed || working === "material" || working === "add") return;

    const isQrPayload = rawTrimmed.includes("|");
    const cleanMat = parseScannedQrText(rawTrimmed, "MATERIAL").toUpperCase();
    const cleanSerial = acceptAnySerial(rawTrimmed);
    if (!cleanMat && !cleanSerial) return;

    const selectedMatUpper = String(selectedMaterial?.material_code || "").trim().toUpperCase();
    if (selectedMaterial?.is_serial_managed && cleanMat === selectedMatUpper) {
      return;
    }

    const attemptKey = `${activeBinCode}:${rawTrimmed.toUpperCase()}`;
    if (lastAutoMatAttemptRef.current === attemptKey) return;

    const knownMaterials = Array.from(
      new Set(
        (binMaterials || [])
          .map((m) => String(m.material_code || "").trim().toUpperCase())
          .filter(Boolean),
      ),
    );
    const knownSerials = Array.from(
      new Set(
        (binSerials || [])
          .filter(isActiveSerialRow)
          .filter(
            (s) =>
              !selectedMaterial?.is_serial_managed ||
              String(s.material_code || "").trim().toUpperCase() === selectedMatUpper,
          )
          .map(serialCodeOf)
          .filter(Boolean),
      ),
    );

    const isMatMatch = Boolean(cleanMat && knownMaterials.includes(cleanMat));
    const isSerialMatch = Boolean(cleanSerial && knownSerials.includes(cleanSerial));
    const isExactMatch = isMatMatch || isSerialMatch;
    if (!isQrPayload && !isExactMatch) {
      return;
    }

    const matchedCode = isSerialMatch ? cleanSerial : cleanMat;
    const allKnown = [...knownMaterials, ...knownSerials];
    const hasLongerPrefix = allKnown.some(
      (code) => code.length > matchedCode.length && code.startsWith(matchedCode),
    );

    const delayMs = isQrPayload ? 150 : hasLongerPrefix ? 900 : 250;
    const timerId = window.setTimeout(() => {
      lastAutoMatAttemptRef.current = attemptKey;
      void resolveMaterialRef.current?.(rawTrimmed);
    }, delayMs);
    matAutoTimerRef.current = timerId;

    return () => {
      window.clearTimeout(timerId);
    };
  }, [
    view,
    activeBinCode,
    materialInput,
    selectedMaterial,
    binMaterials,
    binSerials,
    working,
  ]);

  async function resolveBin(raw) {
    if (!storageLocationCode) {
      toast.error("Select a Storage Location First.");
      return;
    }
    const clean = parseScannedQrText(raw || binCode, "BIN");
    if (!clean) {
      toast.error("Scan or Enter a Bin Code.");
      return;
    }

    const allowedBins = (operation?.assigned_bins || []).map((b) => String(b).trim().toUpperCase());
    if (allowedBins.length > 0 && !allowedBins.includes(clean)) {
      toast.error(
        `Bin "${clean}" is not part of this Physical Inventory count (${operation?.session_no || "PI"}). Allowed bins: ${allowedBins.join(", ")}`
      );
      return;
    }
    setWorking("bin");
    try {
      const params = new URLSearchParams({
        bin_code: clean,
        only_positive: "true",
        limit: "200",
      });
      if (warehouseCode) params.set("warehouse_code", warehouseCode);
      const [quantsRes, serialsRes] = await Promise.all([
        api.get(`/warehouse/inventory/quants?${params}`, { auth: true }),
        api
          .get(`/warehouse/serials?bin_code=${encodeURIComponent(clean)}&limit=500`, {
            auth: true,
          })
          .catch(() => []),
      ]);
      const quants = Array.isArray(quantsRes?.items)
        ? quantsRes.items
        : Array.isArray(quantsRes)
          ? quantsRes
          : [];
      const serialListRaw = Array.isArray(serialsRes)
        ? serialsRes
        : Array.isArray(serialsRes?.items)
          ? serialsRes.items
          : [];
      const activeBinSerials = serialListRaw.filter((s) => {
        const st = String(s.status || "").trim().toUpperCase();
        if (["ISSUED", "CONSUMED", "CANCELLED", "SCRAPPED"].includes(st)) return false;
        const sBin = String(s.bin_code || s.current_bin_code || "").trim().toUpperCase();
        if (sBin && sBin !== clean) return false;
        const sWh = String(s.warehouse_code || "").trim().toUpperCase();
        if (warehouseCode && sWh && sWh !== String(warehouseCode).trim().toUpperCase()) {
          return false;
        }
        return true;
      });

      const binSloc = String(
        quants[0]?.storage_location_code || "",
      )
        .trim()
        .toUpperCase();
      if (binSloc && binSloc !== storageLocationCode) {
        toast.error(`Bin ${clean} Belongs to ${binSloc}, Not Selected SLoc ${storageLocationCode}.`);
        return;
      }

      const materialsMap = new Map();
      quants.forEach((q) => {
        const code = String(q.material_code || "").trim().toUpperCase();
        if (!code) return;
        const existing = materialsMap.get(code);
        const qtyNum = Number(q.available_qty || 0);
        if (existing) {
          existing.available_qty += qtyNum;
          return;
        }
        materialsMap.set(code, {
          material_code: code,
          material_name: q.material_name || code,
          uom: q.uom || "EA",
          is_serial_managed: Boolean(q.is_serial_managed),
          available_qty: qtyNum,
        });
      });
      setActiveBinCode(clean);
      setBinCode(clean);
      const materials = Array.from(materialsMap.values());
      setBinMaterials(materials);
      setBinSerials(activeBinSerials);
      setSystemQtyMap((prev) => {
        const next = { ...prev };
        materials.forEach((m) => {
          next[`${clean}|${m.material_code}`] = {
            qty: Number(m.available_qty || 0),
            uom: m.uom || "EA",
          };
        });
        return next;
      });
      setSelectedMaterial(null);
      setMaterialInput("");
      setPendingSerials([]);
      setQty("1");
      toast.success(
        materialsMap.size
          ? `Bin ${clean} ready · ${materialsMap.size} material(s)`
          : `Bin ${clean} ready · no system stock (you can still scan materials)`,
      );
    } catch (err) {
      toast.error(renderError(err, "Failed to load bin"));
    } finally {
      setWorking(null);
    }
  }

  function findBatchLine(bin, material) {
    const binU = String(bin || "").trim().toUpperCase();
    const matU = String(material || "").trim().toUpperCase();
    return (operation?.lines || []).find(
      (line) =>
        String(line.bin_code || "").toUpperCase() === binU &&
        String(line.material_code || "").toUpperCase() === matU &&
        !String(line.serial_number || "").trim(),
    );
  }

  function isBatchAlreadyCounted(bin, material) {
    return Boolean(findBatchLine(bin, material));
  }

  async function refreshOperation(sessionId) {
    const detail = await api.get(`/warehouse/physical-scan/sessions/${sessionId}`, {
      auth: true,
    });
    setOperation(detail);
    void loadHistory();
    return detail;
  }

  /** Each batch material scan = +1 on Counted Items (create or increase same row). */
  async function bumpBatchCountByScan(material, delta = 1) {
    if (!operation?.id || !activeBinCode || !material?.material_code) return null;
    const amount = Math.max(1, Math.floor(Number(delta) || 1));
    ensureSystemQty(
      activeBinCode,
      material.material_code,
      Number(material.available_qty || 0),
      material.uom || "EA",
    );
    setWorking("add");
    try {
      await api.post(
        `/warehouse/physical-scan/sessions/${operation.id}/lines`,
        {
          bin_code: activeBinCode,
          material_code: material.material_code,
          material_name: material.material_name,
          uom: material.uom || "EA",
          quantity: amount,
        },
        { auth: true },
      );
      const detail = await refreshOperation(operation.id);
      const line = (detail?.lines || []).find(
        (row) =>
          String(row.bin_code || "").toUpperCase() === String(activeBinCode).toUpperCase() &&
          String(row.material_code || "").toUpperCase() ===
          String(material.material_code).toUpperCase() &&
          !String(row.serial_number || "").trim(),
      );
      const nextQty = Number(line?.quantity || amount);
      setSelectedMaterial(material);
      setQty(String(nextQty));
      setMaterialInput("");
      toast.success(`${material.material_code} Counted → ${nextQty} ${material.uom || ""}`);
      return detail;
    } catch (err) {
      toast.error(renderError(err, "Failed to update count"));
      return null;
    } finally {
      setWorking(null);
    }
  }

  function isActiveSerialRow(row) {
    const st = String(row?.status || "").trim().toUpperCase();
    return !["ISSUED", "CONSUMED", "CANCELLED", "SCRAPPED"].includes(st);
  }

  function serialCodeOf(row) {
    return String(row?.serial_number || row?.serial_no || "").trim().toUpperCase();
  }

  async function verifySerialInActiveBin(cleanSerial, expectedMaterialCode = null) {
    const targetBin = String(activeBinCode || "").trim().toUpperCase();
    const expectedMat = expectedMaterialCode
      ? String(expectedMaterialCode).trim().toUpperCase()
      : null;

    const alreadyCounted = (operation?.lines || []).some(
      (line) => String(line.serial_number || "").trim().toUpperCase() === cleanSerial,
    );
    if (alreadyCounted) {
      return {
        ok: false,
        isSerial: true,
        error: `SR No. "${cleanSerial}" is already counted in this session.`,
      };
    }

    // 1. Check loaded serials in this bin first
    const localHit = binSerials.find(
      (row) => serialCodeOf(row) === cleanSerial && isActiveSerialRow(row),
    );
    if (localHit) {
      const hitMat = String(localHit.material_code || "").trim().toUpperCase();
      if (expectedMat && hitMat && hitMat !== expectedMat) {
        return {
          ok: false,
          isSerial: true,
          error: `SR No. "${cleanSerial}" belongs to material ${hitMat}, not ${expectedMat}.`,
        };
      }
      return { ok: true, isSerial: true, serial: localHit };
    }

    // 2. Query server to distinguish "in another bin / issued" vs "not found"
    let serialHit = null;
    try {
      const serialRows = await api.get(
        `/warehouse/serials?search=${encodeURIComponent(cleanSerial)}&limit=20`,
        { auth: true },
      );
      const list = Array.isArray(serialRows)
        ? serialRows
        : Array.isArray(serialRows?.items)
          ? serialRows.items
          : [];
      serialHit = list.find((row) => serialCodeOf(row) === cleanSerial) || null;
    } catch {
      serialHit = null;
    }

    if (!serialHit) {
      return {
        ok: false,
        isSerial: false,
        error: `SR No. "${cleanSerial}" is not in bin ${targetBin}.`,
      };
    }

    const hitWh = String(serialHit.warehouse_code || "").trim().toUpperCase();
    const activeWh = String(warehouseCode || "").trim().toUpperCase();
    if (activeWh && hitWh && hitWh !== activeWh) {
      return {
        ok: false,
        isSerial: true,
        error: `SR No. "${cleanSerial}" belongs to warehouse ${hitWh}, not ${activeWh}.`,
      };
    }

    if (!isActiveSerialRow(serialHit)) {
      return {
        ok: false,
        isSerial: true,
        error: `SR No. "${cleanSerial}" is ${serialHit.status} and not in bin ${targetBin}.`,
      };
    }

    const actualBin = String(serialHit.bin_code || serialHit.current_bin_code || "")
      .trim()
      .toUpperCase();
    if (actualBin !== targetBin) {
      return {
        ok: false,
        isSerial: true,
        error: `SR No. "${cleanSerial}" is NOT in bin ${targetBin}${actualBin ? ` (located in bin ${actualBin})` : " (no bin assigned)"}.`,
      };
    }

    const hitMat = String(serialHit.material_code || "").trim().toUpperCase();
    if (expectedMat && hitMat !== expectedMat) {
      return {
        ok: false,
        isSerial: true,
        error: `SR No. "${cleanSerial}" belongs to material ${hitMat}, not ${expectedMat}.`,
      };
    }

    return { ok: true, isSerial: true, serial: serialHit };
  }

  async function resolveMaterial(raw) {
    if (!activeBinCode) {
      toast.error("Scan a Bin First.");
      return;
    }
    const clean = parseScannedQrText(raw || materialInput, "MATERIAL").toUpperCase();
    if (!clean) {
      toast.error("Scan or Enter a Material / Serial Code.");
      return;
    }

    if (selectedMaterial?.is_serial_managed) {
      const matCode = String(selectedMaterial.material_code || "").toUpperCase();
      const serialText = acceptAnySerial(raw || materialInput);
      if (serialText && serialText !== matCode) {
        await addPendingSerial(serialText);
        setMaterialInput("");
        return;
      }
    }

    // Batch material already selected: each scan +1 on counted list (or pending qty before first add).
    const selectedCode = String(selectedMaterial?.material_code || "").toUpperCase();
    if (
      selectedMaterial &&
      !selectedMaterial.is_serial_managed &&
      selectedCode &&
      selectedCode === clean
    ) {
      await bumpBatchCountByScan(selectedMaterial, 1);
      return;
    }

    // Try serial lookup first (must belong to activeBinCode and active warehouse)
    try {
      setWorking("material");
      const serialInputClean = acceptAnySerial(raw || materialInput) || clean;
      const serialCheck = await verifySerialInActiveBin(serialInputClean);

      if (serialCheck.ok && serialCheck.serial) {
        const serialHit = serialCheck.serial;
        const serialValue = serialCodeOf(serialHit);
        const matCode = String(serialHit.material_code || "").trim().toUpperCase();
        const matName = serialHit.material_name || matCode;
        const fromBinSerial = binMaterials.find((m) => m.material_code === matCode);
        const uom = serialHit.uom || fromBinSerial?.uom || "EA";
        if (!matCode) {
          toast.error("Serial Found but Material Is Missing.");
          return;
        }
        ensureSystemQty(
          activeBinCode,
          matCode,
          fromBinSerial ? Number(fromBinSerial.available_qty || 0) : 0,
          uom,
        );
        setWorking(null);
        await addLines([
          {
            bin_code: activeBinCode,
            material_code: matCode,
            material_name: matName,
            uom,
            quantity: 1,
            serial_number: serialValue,
          },
        ]);
        setMaterialInput("");
        return;
      }

      if (serialCheck.isSerial) {
        toast.error(serialCheck.error);
        setMaterialInput("");
        return;
      }

      const fromBin = binMaterials.find((m) => m.material_code === clean);
      let material = fromBin;
      if (!material) {
        try {
          const mats = await api.get(
            `/warehouse/materials?search=${encodeURIComponent(clean)}&limit=20`,
            { auth: true },
          );
          const list = Array.isArray(mats?.items) ? mats.items : Array.isArray(mats) ? mats : [];
          const exact = list.find(
            (m) => String(m.material_code || "").toUpperCase() === clean,
          );
          if (exact) {
            material = {
              material_code: String(exact.material_code).toUpperCase(),
              material_name: exact.material_name || exact.material_code,
              uom: exact.base_uom || "EA",
              is_serial_managed: Boolean(exact.is_serial_managed),
              available_qty: 0,
            };
          }
        } catch {
          /* ignore */
        }
      } else {
        try {
          const mats = await api.get(
            `/warehouse/materials?search=${encodeURIComponent(clean)}&limit=20`,
            { auth: true },
          );
          const list = Array.isArray(mats?.items) ? mats.items : Array.isArray(mats) ? mats : [];
          const exact = list.find(
            (m) => String(m.material_code || "").toUpperCase() === clean,
          );
          if (exact) {
            material = {
              ...material,
              is_serial_managed: Boolean(
                exact.is_serial_managed || material.is_serial_managed,
              ),
              material_name: exact.material_name || material.material_name,
              uom: exact.base_uom || material.uom,
              available_qty: Number(fromBin.available_qty || 0),
            };
          }
        } catch {
          /* keep quant flags */
        }
      }

      if (!material) {
        toast.error(`Material or SR No. "${clean}" Not Found in Bin ${activeBinCode}.`);
        setMaterialInput("");
        return;
      }

      ensureSystemQty(
        activeBinCode,
        material.material_code,
        fromBin ? Number(fromBin.available_qty || 0) : 0,
        material.uom || "EA",
      );

      if (material.is_serial_managed) {
        setSelectedMaterial(material);
        setMaterialInput(material.material_code);
        setPendingSerials([]);
        setQty("0");
        toast.message(`${material.material_code} Is Serial-Managed — Scan SR No in Bin ${activeBinCode}`);
        return;
      }

      // Batch: every scan from this field adds +1 to Counted Items.
      setWorking(null);
      await bumpBatchCountByScan(material, 1);
    } catch (err) {
      toast.error(renderError(err, "Failed to resolve material"));
    } finally {
      setWorking(null);
    }
  }

  function acceptAnySerial(raw) {
    const text = String(raw || "").trim();
    if (!text) return "";
    const parsed = parseScannedQrText(text, "SERIAL");
    return String(parsed || text).trim().toUpperCase();
  }

  async function addPendingSerial(raw) {
    const clean = acceptAnySerial(raw || serialInput);
    if (!clean) {
      toast.error("Enter or Scan a Valid SR No.");
      return;
    }
    if (pendingSerials.includes(clean)) {
      toast.error(`SR No. ${clean} Already Added`);
      return;
    }
    const check = await verifySerialInActiveBin(clean, selectedMaterial?.material_code);
    if (!check.ok) {
      toast.error(check.error || `SR No. "${clean}" is not in bin ${activeBinCode}.`);
      return;
    }
    setPendingSerials((prev) => [...prev, clean]);
    setSerialInput("");
    setQty(String(pendingSerials.length + 1));
  }

  async function addLines(lines) {
    if (!operation?.id) {
      toast.error("Start or Continue a Draft Count First.");
      return null;
    }
    setWorking("add");
    try {
      let updated = operation;
      for (const line of lines) {
        ensureSystemQty(
          line.bin_code,
          line.material_code,
          0,
          line.uom || "EA",
        );
        updated = await api.post(
          `/warehouse/physical-scan/sessions/${operation.id}/lines`,
          line,
          { auth: true },
        );
      }
      // Always re-fetch detail so Counted Items shows every line (including the latest).
      try {
        const detail = await api.get(
          `/warehouse/physical-scan/sessions/${operation.id}`,
          { auth: true },
        );
        if (detail?.id) updated = detail;
      } catch {
        /* keep last POST body */
      }
      setOperation(updated);
      toast.success(`Added ${lines.length} Line(s)`);
      setSelectedMaterial(null);
      setMaterialInput("");
      setPendingSerials([]);
      setQty("1");
      void loadHistory();
      return updated;
    } catch (err) {
      toast.error(renderError(err, "Failed to add scan line"));
      return null;
    } finally {
      setWorking(null);
    }
  }

  async function removeCountedLine(line) {
    const lineIds = (line?.line_ids || [line?.id]).filter(Boolean);
    if (!operation?.id || !lineIds.length) return;
    if (!window.confirm(`Remove ${line.material_code} from counted list? You can recount after.`)) {
      return;
    }
    setWorking(`remove-line-${lineIds[0]}`);
    try {
      let updated = operation;
      for (const lineId of lineIds) {
        updated = await api.delete(
          `/warehouse/physical-scan/sessions/${operation.id}/lines/${lineId}`,
          { auth: true },
        );
      }
      let next = updated;
      try {
        const detail = await api.get(
          `/warehouse/physical-scan/sessions/${operation.id}`,
          { auth: true },
        );
        if (detail?.id) next = detail;
      } catch {
        /* keep delete response */
      }
      setOperation(next);
      toast.success(`Removed ${line.material_code} — Recount If Needed`);
      void loadHistory();
    } catch (err) {
      toast.error(renderError(err, "Failed to remove counted line"));
    } finally {
      setWorking(null);
    }
  }

  async function confirmMaterialCount() {
    if (!selectedMaterial || !activeBinCode) return null;
    if (selectedMaterial.is_serial_managed) {
      if (!pendingSerials.length) {
        toast.error("MAT-SER Materials Need SR No. Scan at Least One Serial.");
        return null;
      }
      return addLines(
        pendingSerials.map((sn) => ({
          bin_code: activeBinCode,
          material_code: selectedMaterial.material_code,
          material_name: selectedMaterial.material_name,
          uom: selectedMaterial.uom || "EA",
          quantity: 1,
          serial_number: sn,
        })),
      );
    }
    const parsedQty = Math.floor(Number(qty));
    if (!Number.isFinite(parsedQty) || parsedQty < 1) {
      toast.error("Enter a Whole Quantity of at Least 1.");
      return null;
    }
    const existing = findBatchLine(activeBinCode, selectedMaterial.material_code);
    if (existing?.id) {
      // Type a full qty → replace counted amount (not +qty again).
      setWorking("add");
      try {
        await api.patch(
          `/warehouse/physical-scan/sessions/${operation.id}/lines/${existing.id}`,
          { quantity: parsedQty },
          { auth: true },
        );
        const detail = await refreshOperation(operation.id);
        toast.success(`${selectedMaterial.material_code} Set to ${parsedQty}`);
        setSelectedMaterial(null);
        setMaterialInput("");
        setQty("1");
        return detail;
      } catch (err) {
        toast.error(renderError(err, "Failed to update counted qty"));
        return null;
      } finally {
        setWorking(null);
      }
    }
    return addLines([
      {
        bin_code: activeBinCode,
        material_code: selectedMaterial.material_code,
        material_name: selectedMaterial.material_name,
        uom: selectedMaterial.uom || "EA",
        quantity: parsedQty,
      },
    ]);
  }

  async function completeSession() {
    if (!operation?.id) return;
    if (working === "complete" || working === "add") return;

    setWorking("complete");
    try {
      let current = operation;

      const hasPendingSerial =
        selectedMaterial?.is_serial_managed && pendingSerials.length > 0;
      const hasPendingQty =
        selectedMaterial &&
        !selectedMaterial.is_serial_managed &&
        Math.floor(Number(qty)) >= 1;

      if (selectedMaterial && activeBinCode && (hasPendingSerial || hasPendingQty)) {
        // Temporarily clear working so addLines can run
        setWorking(null);
        const added = await confirmMaterialCount();
        if (!added) {
          toast.error("Could Not Add Pending Item. Fix It, Then Complete Again.");
          return;
        }
        current = added;
        setWorking("complete");
      }

      if (!(current.lines || []).length) {
        toast.error("Counted List Is Empty. Click Add to Counted List First (After Scanning SR / Qty).",
        );
        return;
      }

      const updated = await api.post(
        `/warehouse/physical-scan/sessions/${current.id}/complete`,
        {},
        { auth: true },
      );
      setOperation(null);
      resetScanInputs();
      setStorageLocationCode("");
      setView("list");
      toast.success(`${updated.session_no} Completed`);
      void loadHistory();
      setTab("operations");
    } catch (err) {
      toast.error(renderError(err, "Failed to complete count"));
    } finally {
      setWorking(null);
    }
  }

  async function removeSession(row) {
    if (!row?.id) return;
    const lines = Number(row.line_count || 0);
    const ok = window.confirm(
      `Remove ${row.session_no}?\n\nThis deletes:\n• The PI draft/count record\n• ${lines} counted line(s)\n\nThis does NOT change stock, bins, or materials.`,
    );
    if (!ok) return;
    setWorking(`delete-${row.id}`);
    try {
      const result = await api.delete(`/warehouse/physical-scan/sessions/${row.id}`, {
        auth: true,
      });
      if (operation?.id === row.id) {
        setOperation(null);
        resetScanInputs();
        setStorageLocationCode("");
        setView("list");
      }
      if (reportSessionId === row.id) {
        setReportSessionId("");
        closeReportPreview();
      }
      toast.success(
        `${result?.session_no || row.session_no} removed` +
        (result?.lines_removed != null ? ` · ${result.lines_removed} line(s)` : ""),
      );
      void loadHistory();
    } catch (err) {
      toast.error(renderError(err, "Failed to remove"));
    } finally {
      setWorking(null);
    }
  }

  function closeReportPreview() {
    setReportViewOpen(false);
    setReportPdfBlob(null);
  }

  async function openReport(sessionId, sessionNo = "") {
    if (!sessionId) return;
    setWorking("report");
    try {
      const blob = await api.download(`/warehouse/physical-scan/sessions/${sessionId}/report.pdf`, {
        auth: true,
      });
      const pdfBlob = blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
      setReportPdfBlob(pdfBlob);
      setReportSessionId(sessionId);
      setReportPdfTitle(sessionNo || "PI report");
      setReportViewOpen(true);
      setTab("reports");
    } catch (err) {
      toast.error(renderError(err, "Failed to load PDF preview"));
    } finally {
      setWorking(null);
    }
  }

  async function downloadReportXlsx(sessionId) {
    if (!sessionId) return;
    try {
      const detail = await api.get(`/warehouse/physical-scan/sessions/${sessionId}/report`, {
        auth: true,
      });
      const params = new URLSearchParams({
        warehouse_code: detail.warehouse_code || warehouseCode || "",
        pi_no: detail.session_no || "",
        limit: "5000",
      });
      const rowsData = await api.get(`/warehouse/reports/physical-inventory?${params}`, {
        auth: true,
      });
      const rowsList = Array.isArray(rowsData) ? rowsData : [];
      const activeKeys = getDefaultSelectedFields("pi");
      const defMap = new Map(getAllFieldsForReport("pi").map((f) => [f.key, f]));
      const selectedDefs = activeKeys.map((k) => defMap.get(k)).filter(Boolean);
      const header = selectedDefs.map((f) => f.label);
      const rows = rowsList.map((row) =>
        selectedDefs.map((f) => {
          const val = row?.[f.key];
          if (val === null || val === undefined || val === "") return "";
          if (f.type === "date") {
            const s = String(val).slice(0, 10);
            const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
            return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
          }
          if (f.type === "number") {
            const num = Number(val);
            return Number.isFinite(num) ? num : String(val);
          }
          return String(val);
        }),
      );
      downloadXlsx(`${detail.session_no}-report.xlsx`, header, rows, "Physical Inventory");
    } catch (err) {
      toast.error(renderError(err, "Failed to download report"));
    }
  }

  async function handleDownloadChoice(format) {
    const choice = downloadChoice;
    setDownloadChoice(null);
    if (!choice?.sessionId) return;
    if (format === "xlsx" || format === "csv") await downloadReportXlsx(choice.sessionId);
    else await downloadReportPdf(choice.sessionId);
  }

  async function downloadReportPdf(sessionId) {
    if (!sessionId) return;
    try {
      const blob = await api.download(`/warehouse/physical-scan/sessions/${sessionId}/report.pdf`, {
        auth: true,
      });
      downloadBlob(blob, "physical-inventory-report.pdf");
    } catch (err) {
      toast.error(renderError(err, "Failed to download PDF"));
    }
  }

  function handleCameraScan(text) {
    const target = cameraTarget;
    setCameraTarget(null);
    if (target === "bin") void resolveBin(text);
    else if (target === "material") void resolveMaterial(text);
    else if (target === "serial") void addPendingSerial(text);
  }

  const isCounting = Boolean(operation && isDraftStatus(operation.status) && view === "count");
  const draftOperations = useMemo(
    () => (history || []).filter((row) => isDraftStatus(row.status)),
    [history],
  );

  const filteredModalBins = useMemo(() => {
    if (!modalBinSearch.trim()) return modalAvailableBins;
    const q = modalBinSearch.trim().toLowerCase();
    return modalAvailableBins.filter(
      (b) =>
        b.bin_code.toLowerCase().includes(q) ||
        (b.bin_name && b.bin_name.toLowerCase().includes(q)) ||
        (b.storage_location_code && b.storage_location_code.toLowerCase().includes(q))
    );
  }, [modalAvailableBins, modalBinSearch]);

  const countedGroups = useMemo(() => {
    const groups = new Map();
    (operation?.lines || []).forEach((line) => {
      const bin = String(line.bin_code || "").trim().toUpperCase();
      const mat = String(line.material_code || "").trim().toUpperCase();
      if (!bin || !mat) return;
      const key = `${bin}|${mat}`;
      const current = groups.get(key);
      const scannedAt = line.scanned_at || null;
      const sn = String(line.serial_number || "").trim().toUpperCase();
      if (!current) {
        groups.set(key, {
          key,
          id: line.id,
          line_ids: line.id ? [line.id] : [],
          serial_numbers: sn ? [sn] : [],
          bin_code: line.bin_code,
          material_code: line.material_code,
          material_name: line.material_name || "",
          uom: line.uom || "",
          quantity: Number(line.quantity || 0),
          scanned_at: scannedAt,
        });
        return;
      }
      current.quantity += Number(line.quantity || 0);
      if (line.id) current.line_ids.push(line.id);
      if (sn && !current.serial_numbers.includes(sn)) current.serial_numbers.push(sn);
      if (!current.material_name && line.material_name) current.material_name = line.material_name;
      if (scannedAt && (!current.scanned_at || scannedAt > current.scanned_at)) {
        current.scanned_at = scannedAt;
      }
    });
    return [...groups.values()].reverse();
  }, [operation?.lines]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {!reportsOnly ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusFilterTabs
            value={tab}
            onValueChange={(next) => {
              setTab(next);
              if (next === "operations") setView("list");
            }}
            items={TABS.map((item) => ({ id: item.key, label: item.label }))}
            className="flex-1"
          />
          {tab === "operations" && view === "list" ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                disabled={working === "start" || !warehouseCode}
                onClick={handleOpenCreateModal}
              >
                <Plus className="size-3.5" />
                {working === "start" ? "Starting…" : "Start New Count"}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "operations" && view === "list" ? (
        <AdminDataTable
          footer={
            <AdminTablePagination
              page={safeOpsPage}
              totalPages={opsTotalPages}
              total={history.length}
              pageSize={opsPageSize}
              onPageChange={setOpsPage}
              onPageSizeChange={setOpsPageSize}
              itemLabel="Operation"
              loading={historyLoading}
            />
          }
        >
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="relative min-w-[14rem] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                value={opsSearch}
                onChange={(e) => {
                  setOpsSearch(e.target.value);
                  setOpsPage(1);
                }}
                placeholder="Search by PI No., Warehouse, Scope / Bin, Status..."
                className="h-9 bg-background pl-9 text-sm shadow-none"
              />
            </div>
          </div>
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>PI No.</AdminTableHeadCell>
                <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                <AdminTableHeadCell>Date/Time</AdminTableHeadCell>
                <AdminTableHeadCell>Scope / Bin</AdminTableHeadCell>
                <AdminTableHeadCell>Status</AdminTableHeadCell>
                <AdminTableHeadCell className="!text-left">Line Item</AdminTableHeadCell>
                <AdminTableHeadCell className="w-64">Action</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {historyLoading ? (
                <AdminTableEmptyRow colSpan={7}>
                  <PageLoader className="min-h-32" />
                </AdminTableEmptyRow>
              ) : pagedHistory.length ? (
                pagedHistory.map((row) => (
                  <AdminTableBodyRow key={row.id}>
                    <AdminTableCell className="text-sm font-semibold">{row.session_no}</AdminTableCell>
                    <AdminTableCell className="text-xs">{row.warehouse_code}</AdminTableCell>
                    <AdminTableCell className="text-xs">{formatDateTime(row.started_at)}</AdminTableCell>
                    <AdminTableCell className="text-xs">
                      {row.assigned_bins && row.assigned_bins.length > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setScopeBinsModal({
                              sessionNo: row.session_no,
                              warehouseCode: row.warehouse_code,
                              storageLocationCode: row.storage_location_code,
                              bins: row.assigned_bins,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 transition-colors hover:bg-blue-100 hover:border-blue-300"
                          title={`Click to view assigned bins (${row.assigned_bins.length})`}
                        >
                          <ListChecks className="size-3 text-blue-600 shrink-0" />
                          {row.assigned_bins.length} Bin{row.assigned_bins.length > 1 ? "s" : ""}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          <Layers className="size-3 text-slate-500 shrink-0" />
                          All Bins
                        </span>
                      )}
                    </AdminTableCell>
                    <AdminTableCell>
                      <span
                        className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          scanStatusClass(row.status),
                        )}
                      >
                        {formatScanStatus(row.status)}
                      </span>
                    </AdminTableCell>
                    <AdminTableCell className="text-left tabular-nums">{row.line_count ?? 0}</AdminTableCell>
                    <AdminTableCell>
                      <div className="flex flex-wrap gap-1">
                        {isDraftStatus(row.status) ? (
                          <Button
                            type="button"
                            size="xs"
                            className="gap-1"
                            disabled={working === `continue-${row.id}`}
                            onClick={() => void continueDraft(row)}
                          >
                            <Play className="size-3" />
                            Continue
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            className="gap-1"
                            onClick={() => void openReport(row.id, row.session_no)}
                          >
                            <Eye className="size-3" />
                            Preview
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          className="text-rose-600 hover:text-rose-700"
                          aria-label="Remove"
                          title="Remove"
                          disabled={working === `delete-${row.id}`}
                          onClick={() => void removeSession(row)}
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={7}>
                  No operations yet. Click Start New Count to create a Draft.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      ) : null}

      {tab === "operations" && isCounting ? (
        <div className="flex flex-col gap-4">
          <AdminPanel
            title={operation.session_no}
            description="Draft Count — Select SLoc + Bin → Count Materials. Leave Anytime; Continue Later from the List. No Stock Adjust."
            onBack={backToList}
            headerActions={
              <span
                className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  scanStatusClass(operation.status),
                )}
              >
                Draft
              </span>
            }
          >
            <div className="space-y-4">
              {operation.assigned_bins && operation.assigned_bins.length > 0 ? (() => {
                const countedBinSet = new Set(
                  (operation?.lines || [])
                    .map((line) => String(line.bin_code || "").trim().toUpperCase())
                    .filter(Boolean),
                );
                const slocBinSet = new Set(binOptions.map((opt) => opt.value));
                const filterBySloc = Boolean(storageLocationCode) && !binsLoading;
                const countedCount = operation.assigned_bins.filter((b) =>
                  countedBinSet.has(String(b || "").trim().toUpperCase()),
                ).length;

                return (
                  <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 dark:border-blue-900/50 dark:bg-blue-950/20 px-4 py-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                        <MapPin className="size-3.5 text-blue-600 dark:text-blue-400" aria-hidden />
                        <span>Assigned Bin</span>
                      </div>
                      <span className="inline-flex items-center rounded-full border border-blue-200 bg-background px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:border-blue-800 dark:text-blue-300 tabular-nums">
                        {countedCount} / {operation.assigned_bins.length} Counted
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {operation.assigned_bins.map((rawBin) => {
                        const code = String(rawBin || "").trim().toUpperCase();
                        const isActive = activeBinCode === code;
                        const isCounted = countedBinSet.has(code);
                        const inSelectedSloc = !filterBySloc || slocBinSet.has(code);
                        return (
                          <button
                            key={code}
                            type="button"
                            disabled={!storageLocationCode || !inSelectedSloc || working === "bin"}
                            onClick={() => {
                              if (binAutoTimerRef.current) {
                                window.clearTimeout(binAutoTimerRef.current);
                              }
                              lastAutoBinAttemptRef.current = `${storageLocationCode}:${code}`;
                              setBinCode(code);
                              void resolveBin(code);
                            }}
                            title={
                              !storageLocationCode
                                ? "Select Origin Storage Location first"
                                : inSelectedSloc
                                  ? `Select bin ${code}`
                                  : `Not in ${storageLocationCode}`
                            }
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold transition-colors",
                              isActive
                                ? "border-blue-600 bg-blue-600 text-white shadow-2xs"
                                : isCounted
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                                  : "border-border/80 bg-background text-foreground hover:bg-muted/60",
                              (!storageLocationCode || !inSelectedSloc) &&
                              "cursor-not-allowed opacity-50 hover:bg-background",
                            )}
                          >
                            {isCounted && !isActive ? (
                              <Check className="size-3 shrink-0" aria-hidden />
                            ) : null}
                            <span>{code}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })() : null}
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                <MasterStepCard
                  step={1}
                  title="Scan Location"
                  action={
                    storageLocationCode || activeBinCode ? (
                      <button
                        type="button"
                        className="text-xs font-medium text-blue-600 hover:underline"
                        onClick={clearLocationAndBin}
                      >
                        Clear
                      </button>
                    ) : null
                  }
                >
                  <MasterFormGrid>
                    <MasterField label="Storage Location" required>
                      <SearchableSelect
                        value={storageLocationCode}
                        placeholder="Select Storage Location"
                        searchPlaceholder="Search SLoc…"
                        onChange={(next) => {
                          setStorageLocationCode(next || "");
                          resetScanInputs();
                        }}
                        options={storageLocationOptions}
                      />
                    </MasterField>

                    <MasterField label="Bin" required>
                      <SearchableSelect
                        value={activeBinCode || binCode}
                        disabled={!storageLocationCode || binsLoading}
                        placeholder={
                          !storageLocationCode
                            ? "Select SLoc first"
                            : binsLoading
                              ? "Loading stocked bins…"
                              : "Select bin with stock"
                        }
                        searchPlaceholder="Search stocked bin…"
                        mono
                        onChange={(next) => {
                          if (!next) {
                            lastAutoBinAttemptRef.current = "";
                            resetScanInputs();
                            return;
                          }
                          if (binAutoTimerRef.current) {
                            window.clearTimeout(binAutoTimerRef.current);
                          }
                          lastAutoBinAttemptRef.current = `${storageLocationCode}:${String(next).trim().toUpperCase()}`;
                          setBinCode(next);
                          void resolveBin(next);
                        }}
                        options={binOptions}
                      />
                    </MasterField>
                  </MasterFormGrid>

                  <div className="mt-4">
                    <MasterField label="Scan Bin Code">
                      <div className="flex items-center gap-2">
                        <Input
                          ref={binRef}
                          value={binCode}
                          disabled={!storageLocationCode}
                          onChange={(e) => setBinCode(e.target.value.toUpperCase())}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (binAutoTimerRef.current) {
                                window.clearTimeout(binAutoTimerRef.current);
                              }
                              const trimmed = (binCode || "").trim().toUpperCase();
                              if (trimmed && storageLocationCode) {
                                lastAutoBinAttemptRef.current = `${storageLocationCode}:${trimmed}`;
                              }
                              void resolveBin(binCode);
                            }
                          }}
                          placeholder=""
                          className={cn(masterInputClass, "min-w-0 flex-1 font-mono uppercase")}
                        />
                        <ScanPillButton
                          onClick={() => setCameraTarget("bin")}
                          disabled={!storageLocationCode}
                        />
                      </div>
                    </MasterField>
                    {working === "bin" ? (
                      <p className="mt-1 text-xs font-medium text-muted-foreground">
                        Validating bin...
                      </p>
                    ) : null}
                    {storageLocationCode && !binsLoading && binOptions.length === 0 ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                      </p>
                    ) : storageLocationCode && binOptions.length > 0 ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                      </p>
                    ) : null}
                  </div>
                </MasterStepCard>

                <MasterStepCard step={2} title="Count Materials">
                  <div className="mb-4">
                    <MasterField label="Scan Material / SR NO.">
                      <div className="flex items-center gap-2">
                        <Input
                          ref={materialRef}
                          value={materialInput}
                          disabled={!activeBinCode}
                          onChange={(e) => setMaterialInput(e.target.value.toUpperCase())}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (matAutoTimerRef.current) {
                                window.clearTimeout(matAutoTimerRef.current);
                              }
                              const trimmed = (materialInput || "").trim().toUpperCase();
                              if (trimmed && activeBinCode) {
                                lastAutoMatAttemptRef.current = `${activeBinCode}:${trimmed}`;
                              }
                              void resolveMaterial(materialInput);
                            }
                          }}
                          placeholder=""
                          className={cn(masterInputClass, "min-w-0 flex-1 font-mono uppercase")}
                        />
                        <ScanPillButton
                          onClick={() => setCameraTarget("material")}
                          disabled={!activeBinCode}
                        />
                      </div>
                      {working === "material" || working === "add" ? (
                        <p className="mt-1 text-xs font-medium text-muted-foreground">
                          Validating material...
                        </p>
                      ) : null}
                    </MasterField>
                  </div>

                  <div className={cn(!activeBinCode && "opacity-50 pointer-events-none")}>
                    {activeBinCode ? (
                      <div className="overflow-hidden rounded-md border border-border/60">
                        <Table>
                          <TableHeader>
                            <AdminTableHeaderRow>
                              <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                              <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                              <AdminTableHeadCell className="!text-left">System</AdminTableHeadCell>
                              <AdminTableHeadCell className="w-24">Select</AdminTableHeadCell>
                            </AdminTableHeaderRow>
                          </TableHeader>
                          <TableBody>
                            {binMaterials.length ? (
                              binMaterials.map((mat) => {
                                const matCodeUpper = String(mat.material_code || "").trim().toUpperCase();
                                const activeBinUpper = String(activeBinCode || "").trim().toUpperCase();
                                const isSelected =
                                  Boolean(matCodeUpper) &&
                                  String(selectedMaterial?.material_code || "").trim().toUpperCase() ===
                                  matCodeUpper;
                                const isCountedInBin =
                                  Boolean(activeBinUpper && matCodeUpper) &&
                                  (operation?.lines || []).some(
                                    (line) =>
                                      String(line.bin_code || "").trim().toUpperCase() === activeBinUpper &&
                                      String(line.material_code || "").trim().toUpperCase() === matCodeUpper &&
                                      Number(line.quantity || 0) > 0,
                                  );
                                const isCountStarted = isSelected || isCountedInBin;
                                return (
                                  <AdminTableBodyRow
                                    key={mat.material_code}
                                    data-state={isCountStarted ? "selected" : undefined}
                                    className={cn(isCountStarted && "dark:!bg-blue-950/40")}
                                  >
                                    <AdminTableCell className="text-xs font-semibold">
                                      {mat.material_code}
                                    </AdminTableCell>
                                    <AdminTableCell className="text-xs text-muted-foreground">
                                      {mat.material_name}
                                    </AdminTableCell>
                                    <AdminTableCell className="text-left text-xs">
                                      {formatQtyDisplay(mat.available_qty)} {mat.uom}
                                    </AdminTableCell>
                                    <AdminTableCell>
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant={
                                          isSelected
                                            ? "default"
                                            : "outline"
                                        }
                                        onClick={() => {
                                          void (async () => {
                                            let serialManaged = Boolean(mat.is_serial_managed);
                                            try {
                                              const mats = await api.get(
                                                `/warehouse/materials?search=${encodeURIComponent(mat.material_code)}&limit=20`,
                                                { auth: true },
                                              );
                                              const list = Array.isArray(mats?.items)
                                                ? mats.items
                                                : Array.isArray(mats)
                                                  ? mats
                                                  : [];
                                              const exact = list.find(
                                                (m) =>
                                                  String(m.material_code || "").toUpperCase() ===
                                                  mat.material_code,
                                              );
                                              if (exact?.is_serial_managed) serialManaged = true;
                                            } catch {
                                              /* keep quant flag */
                                            }
                                            const next = {
                                              ...mat,
                                              is_serial_managed: serialManaged,
                                              available_qty: Number(mat.available_qty || 0),
                                            };
                                            if (!serialManaged) {
                                              await bumpBatchCountByScan(next, 1);
                                              return;
                                            }
                                            setSelectedMaterial(next);
                                            setMaterialInput(mat.material_code);
                                            setPendingSerials([]);
                                            setQty("0");
                                            toast.message(
                                              `${mat.material_code} needs SR No — scan serial next`,
                                            );
                                          })();
                                        }}
                                      >
                                        Count
                                      </Button>
                                    </AdminTableCell>
                                  </AdminTableBodyRow>
                                );
                              })
                            ) : (
                              <AdminTableEmptyRow colSpan={4}>
                                No system stock in this bin — scan material / SR to count.
                              </AdminTableEmptyRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                      </p>
                    )}

                    {selectedMaterial ? (
                      <div className="mt-3 space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3">
                        <p className="text-sm font-bold">{selectedMaterial.material_code}</p>
                        <p className="text-xs text-muted-foreground">{selectedMaterial.material_name}</p>
                        {selectedMaterial.is_serial_managed ? (
                          <>
                            <div className="text-[11px] font-medium text-muted-foreground">
                              SR Nos in bin {activeBinCode}:{" "}
                              <span className="font-semibold text-foreground">
                                {
                                  binSerials.filter(
                                    (s) =>
                                      String(s.material_code || "").trim().toUpperCase() ===
                                      String(selectedMaterial.material_code || "").trim().toUpperCase(),
                                  ).length
                                }
                              </span>
                            </div>
                            <div className="flex max-w-xl gap-2">
                              <Input
                                ref={serialRef}
                                value={serialInput}
                                onChange={(e) => setSerialInput(e.target.value.toUpperCase())}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void addPendingSerial(serialInput);
                                  }
                                }}
                                placeholder={`Scan or type SR No in ${activeBinCode}…`}
                                className={cn(masterInputClass, "font-mono uppercase")}
                              />
                              <ScanPillButton onClick={() => setCameraTarget("serial")} />
                              <Button type="button" size="sm" onClick={() => void addPendingSerial(serialInput)}>
                                Add SR
                              </Button>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {pendingSerials.map((sn) => (
                                <span
                                  key={sn}
                                  className="inline-flex items-center gap-1 rounded bg-background px-2 py-0.5 font-mono text-[11px] ring-1 ring-border"
                                >
                                  {sn}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPendingSerials((prev) => prev.filter((item) => item !== sn))
                                    }
                                  >
                                    <Trash2 className="size-3 text-muted-foreground" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold">Qty</span>
                              <Input
                                ref={qtyRef}
                                type="number"
                                min={1}
                                step={1}
                                value={qty}
                                onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ""))}
                                className="h-9 w-28 font-mono text-sm"
                              />
                              <span className="text-xs text-muted-foreground">{selectedMaterial.uom || "EA"}</span>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              Scan Material again = +1. Or type full qty here and Add (sets total). Remove to reset.
                            </p>
                          </div>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          className="gap-1"
                          disabled={working === "add"}
                          onClick={() => void confirmMaterialCount()}
                        >
                          <CheckCircle2 className="size-3.5" />
                          Add to counted list
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  <MasterFormActions>
                    <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                      {!(operation.lines || []).length &&
                        !(selectedMaterial && pendingSerials.length) ? (
                        <p className="mr-auto text-xs text-muted-foreground">
                          Add to counted list first, then submit.
                        </p>
                      ) : null}
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button type="button" variant="outline" className="h-9" onClick={backToList}>
                          Save
                        </Button>
                        <Button type="button" variant="outline" className="h-9" onClick={resetScanInputs}>
                          Clear scans
                        </Button>
                        <Button
                          type="button"
                          className="h-9 gap-1"
                          disabled={working === "complete" || working === "add"}
                          onClick={() => void completeSession()}
                        >
                          <CheckCircle2 className="size-3.5" />
                          {working === "complete" ? "Submitting…" : "Submit Physical Inventory"}
                        </Button>
                      </div>
                    </div>
                  </MasterFormActions>
                </MasterStepCard>
              </div>
            </div>
          </AdminPanel>

          <AdminDataTable
            title="Counted Item"
            description={`${countedGroups.length} material(s) · serial scan increases count · Remove to reset · Diff = Counted − System`}
            className="min-h-[12rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Bin</AdminTableHeadCell>
                  <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">System</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Counted</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Diff</AdminTableHeadCell>
                  <AdminTableHeadCell>Time</AdminTableHeadCell>
                  <AdminTableHeadCell>Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {countedGroups.length ? (
                  countedGroups.map((line, idx) => {
                    const snap = systemQtyMap[line.key];
                    const hasSystem = Boolean(snap);
                    const systemQty = hasSystem ? Number(snap.qty) || 0 : 0;
                    const countedQty = Number(line.quantity || 0);
                    const diff = hasSystem ? countedQty - systemQty : null;
                    const hasVariance = hasSystem && Math.abs(diff) > 0.0001;
                    return (
                      <AdminTableBodyRow key={line.key}>
                        <AdminTableCell className="tabular-nums text-xs text-muted-foreground">
                          {countedGroups.length - idx}
                        </AdminTableCell>
                        <AdminTableCell className="text-xs">{line.bin_code}</AdminTableCell>
                        <AdminTableCell>
                          <div className="text-xs font-semibold">{line.material_code}</div>
                          <div className="text-[11px] text-muted-foreground">{line.material_name}</div>
                          {line.serial_numbers?.length ? (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {line.serial_numbers.map((sn) => (
                                <span
                                  key={sn}
                                  className="inline-flex rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground"
                                >
                                  {sn}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </AdminTableCell>
                        <AdminTableCell className="text-left text-xs">
                          {hasSystem ? `${formatQtyDisplay(systemQty)} ${line.uom || snap?.uom || ""}` : "—"}
                        </AdminTableCell>
                        <AdminTableCell
                          className={cn("text-left text-xs font-semibold",
                            hasVariance && "text-rose-600",
                          )}
                        >
                          {formatQtyDisplay(countedQty)} {line.uom}
                        </AdminTableCell>
                        <AdminTableCell
                          className={cn("text-left text-xs font-bold",
                            hasVariance ? "text-rose-600" : "text-muted-foreground",
                          )}
                        >
                          {hasSystem ? formatDiffDisplay(diff) : "—"}
                        </AdminTableCell>
                        <AdminTableCell className="text-xs text-muted-foreground">
                          {line.scanned_at ? formatDateTime(line.scanned_at) : "—"}
                        </AdminTableCell>
                        <AdminTableCell>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            className="gap-1 text-rose-600 hover:text-rose-700"
                            disabled={working === `remove-line-${line.id}`}
                            onClick={() => void removeCountedLine(line)}
                          >
                            <Trash2 className="size-3" />
                            Remove
                          </Button>
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={8}>No Item Counted Yet. Add from the Count Form Above.</AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>
      ) : null}

      {tab === "reports" ? (
        <div className="flex flex-col gap-4">
          <AdminDataTable
            footer={
              <AdminTablePagination
                page={safeRepPage}
                totalPages={repTotalPages}
                total={completedSessions.length}
                pageSize={repPageSize}
                onPageChange={setRepPage}
                onPageSizeChange={setRepPageSize}
                itemLabel="Report"
                loading={historyLoading}
              />
            }
          >
            <div className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="relative min-w-[14rem] flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={opsSearch}
                  onChange={(e) => {
                    setOpsSearch(e.target.value);
                    setRepPage(1);
                  }}
                  placeholder="Search by PI No., Warehouse, Status..."
                  className="h-9 bg-background pl-9 text-sm shadow-none"
                />
              </div>
            </div>
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>PI No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Date/Time</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">Line Item</AdminTableHeadCell>
                  <AdminTableHeadCell>Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {historyLoading ? (
                  <AdminTableEmptyRow colSpan={6}>
                    <PageLoader className="min-h-32" />
                  </AdminTableEmptyRow>
                ) : pagedCompletedSessions.length ? (
                  pagedCompletedSessions.map((row) => (
                    <AdminTableBodyRow key={row.id}>
                      <AdminTableCell className="text-sm font-semibold">{row.session_no}</AdminTableCell>
                      <AdminTableCell className="text-xs">{row.warehouse_code}</AdminTableCell>
                      <AdminTableCell className="text-xs">{formatDateTime(row.started_at)}</AdminTableCell>
                      <AdminTableCell>
                        <span
                          className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            scanStatusClass(row.status),
                          )}
                        >
                          {formatScanStatus(row.status)}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell className="text-left tabular-nums">{row.line_count ?? 0}</AdminTableCell>
                      <AdminTableCell>
                        <div className="flex flex-col items-start gap-1">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            className="h-7 min-w-24 border-sky-500 text-sky-600 hover:bg-sky-50"
                            disabled={working === "report"}
                            onClick={() => void openReport(row.id, row.session_no)}
                          >
                            <Eye className="size-3" />
                            Preview
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            className="h-7 min-w-24 border-emerald-500 text-emerald-600 hover:bg-emerald-50"
                            onClick={() =>
                              setDownloadChoice({
                                kind: "session",
                                sessionId: row.id,
                                sessionNo: row.session_no,
                              })
                            }
                          >
                            <Download className="size-3" />
                            Download
                          </Button>
                        </div>
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={6}>No Completed PI Report Yet.</AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>
      ) : null}

      <PdfPreviewDialog
        open={reportViewOpen}
        title={reportPdfTitle || "PI report"}
        blob={reportPdfBlob}
        onClose={closeReportPreview}
      />

      <Dialog open={Boolean(downloadChoice)} onOpenChange={(open) => !open && setDownloadChoice(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Download</DialogTitle>
            <DialogDescription>
              {pdfOnly
                ? `Download PDF for ${downloadChoice?.sessionNo || "this PI report"}.`
                : `Choose XLSX or PDF for ${downloadChoice?.sessionNo || "this PI report"}.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {pdfOnly ? null : (
              <Button type="button" className="gap-1" onClick={() => void handleDownloadChoice("xlsx")}>
                <Download className="size-3.5" />
                XLSX
              </Button>
            )}
            <Button type="button" variant="outline" className="gap-1" onClick={() => void handleDownloadChoice("pdf")}>
              <Download className="size-3.5" />
              PDF
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(scopeBinsModal)} onOpenChange={(open) => !open && setScopeBinsModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <MapPin className="size-4 text-blue-600 shrink-0" />
              <span>Assigned Bins</span>
              {scopeBinsModal?.sessionNo ? (
                <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                  {scopeBinsModal.sessionNo}
                </span>
              ) : null}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {scopeBinsModal?.bins?.length || 0} bin{(scopeBinsModal?.bins?.length || 0) === 1 ? "" : "s"} in scope
              {scopeBinsModal?.warehouseCode ? ` · WH: ${scopeBinsModal.warehouseCode}` : ""}
              {scopeBinsModal?.storageLocationCode ? ` · SLoc: ${scopeBinsModal.storageLocationCode}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-64 overflow-y-auto rounded-lg border border-border/70 bg-muted/20 p-3">
            <div className="flex flex-wrap gap-2">
              {(scopeBinsModal?.bins || []).map((bin) => (
                <span
                  key={bin}
                  className="inline-flex items-center gap-1.5 rounded-md border border-blue-200/80 bg-background px-2.5 py-1 font-mono text-xs font-semibold text-foreground shadow-2xs"
                >
                  <MapPin className="size-3 text-blue-600 shrink-0" />
                  {String(bin || "").trim().toUpperCase()}
                </span>
              ))}
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={() => setScopeBinsModal(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create PI Count Session Dialog */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="flex max-h-[90vh] w-full flex-col overflow-hidden p-0 sm:max-w-2xl md:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-blue-600 text-white font-semibold text-xs shadow-xs">
                PI
              </span>
              Start Physical Inventory Count
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Create a new Physical Inventory count session. Select specific storage locations and bins to restrict counting, or count the entire warehouse.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleStartSessionWithBins} className="space-y-4 flex-1 overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Active Warehouse
                </label>
                <div className="flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800">
                  {warehouseCode || "—"}
                </div>
              </div>

              {/* Multi-Select Storage Locations */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Storage Locations {modalSelectedSlocs.length > 0 ? `(${modalSelectedSlocs.length} Selected)` : "(All)"}
                  </label>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={handleSelectAllModalSlocs}
                      className="text-blue-600 hover:underline font-medium cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={handleClearModalSlocs}
                      className="text-slate-500 hover:underline font-medium cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsSlocDropdownOpen((prev) => !prev)}
                    className="flex min-h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-1 min-w-0 pr-2">
                      {modalSelectedSlocs.length === 0 ? (
                        <span className="text-slate-500">All Storage Location (Warehouse-Wide)</span>
                      ) : (
                        modalSelectedSlocs.map((sloc) => (
                          <span
                            key={sloc}
                            className="inline-flex items-center gap-1 rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700"
                          >
                            {sloc}
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleModalSloc(sloc);
                              }}
                              className="hover:text-blue-900 rounded-full cursor-pointer"
                            >
                              <X className="size-3" />
                            </span>
                          </span>
                        ))
                      )}
                    </div>
                    <ChevronDown className={cn("size-4 text-slate-400 shrink-0 transition-transform", isSlocDropdownOpen && "rotate-180")} />
                  </button>

                  {isSlocDropdownOpen ? (
                    <div className="absolute z-50 mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 shadow-xl space-y-1 max-h-48 overflow-y-auto">
                      {storageLocationOptions.length === 0 ? (
                        <div className="p-3 text-center text-xs text-slate-400">
                          No storage locations found for {warehouseCode}.
                        </div>
                      ) : (
                        storageLocationOptions.map((opt) => {
                          const isChecked = modalSelectedSlocs.includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              className={cn(
                                "flex items-center gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer hover:bg-slate-50 transition-colors select-none",
                                isChecked && "bg-blue-50 font-semibold text-blue-900"
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleModalSloc(opt.value)}
                                className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                              />
                              <span className="font-mono">{opt.value}</span>
                              {opt.label && opt.label !== opt.value ? (
                                <span className="text-slate-500 font-sans font-normal truncate">
                                  {opt.label.replace(opt.value, "").trim()}
                                </span>
                              ) : null}
                            </label>
                          );
                        })
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Count Scope (Bin Selection)
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalBinMode("specific")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer",
                    modalBinMode === "specific"
                      ? "bg-white text-blue-700 shadow-xs border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <ListChecks className="size-4 text-blue-600" />
                  Select Specific Bins ({modalSelectedBins.length})
                </button>
                <button
                  type="button"
                  onClick={() => setModalBinMode("all")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer",
                    modalBinMode === "all"
                      ? "bg-white text-blue-700 shadow-xs border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Layers className="size-4 text-slate-600" />
                  All Bins in Scope
                </button>
              </div>
            </div>

            {modalBinMode === "specific" ? (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[14rem]">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                    <Input
                      value={modalBinSearch}
                      onChange={(e) => setModalBinSearch(e.target.value)}
                      placeholder="Search by Bin Code, Location..."
                      className="pl-8 h-8 text-xs bg-white"
                    />
                    {modalBinSearch ? (
                      <button
                        type="button"
                        onClick={() => setModalBinSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const allCodes = filteredModalBins.map((b) => b.bin_code);
                        setModalSelectedBins((prev) => Array.from(new Set([...prev, ...allCodes])));
                      }}
                      className="text-[11px] font-semibold text-blue-600 hover:underline px-1.5 py-1 cursor-pointer"
                    >
                      Select All ({filteredModalBins.length})
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setModalSelectedBins([])}
                      className="text-[11px] font-semibold text-slate-500 hover:underline px-1.5 py-1 cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                {/* Bins Checkbox List */}
                <div className="max-h-56 overflow-y-auto space-y-1 rounded-lg border border-slate-200 bg-white p-1.5 divide-y divide-slate-100">
                  {modalBinsLoading ? (
                    <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                      <RefreshCw className="size-4 animate-spin text-blue-600" />
                      Loading bins for warehouse {warehouseCode}...
                    </div>
                  ) : filteredModalBins.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      No bins with inventory found for the selected storage location(s).
                    </div>
                  ) : (
                    filteredModalBins.map((b) => {
                      const isSelected = modalSelectedBins.includes(b.bin_code);
                      return (
                        <div
                          key={b.bin_code}
                          onClick={() => {
                            setModalSelectedBins((prev) =>
                              prev.includes(b.bin_code)
                                ? prev.filter((code) => code !== b.bin_code)
                                : [...prev, b.bin_code]
                            );
                          }}
                          className={cn(
                            "flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors text-xs select-none",
                            isSelected
                              ? "bg-blue-50/90 border border-blue-200 text-blue-950 font-medium"
                              : "hover:bg-slate-50 text-slate-700"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => { }}
                              className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 pointer-events-none"
                            />
                            <div className="min-w-0 font-mono font-bold text-xs truncate">
                              {b.bin_code}
                            </div>
                            {b.storage_location_code ? (
                              <span className="text-[10px] font-sans font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                                {b.storage_location_code}
                              </span>
                            ) : null}
                          </div>

                          <div className="shrink-0 text-right text-[11px] text-slate-500">
                            {b.stock_positions > 0 ? (
                              <span className="font-semibold text-emerald-700">
                                {b.stock_positions} mat · qty {b.available_qty}
                              </span>
                            ) : (
                              <span className="text-slate-400">Empty Bin</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center justify-between pt-1 text-xs text-slate-600 px-1">
                  <span>
                    <strong className="text-blue-700">{modalSelectedBins.length}</strong> of{" "}
                    {modalAvailableBins.length} Bin Selected
                  </span>
                  {modalSelectedBins.length === 0 ? (
                    <span className="text-amber-600 text-[11px] font-medium">
                      Select at least 1 bin to continue
                    </span>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">Count All Bins</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  This count session will allow counting all stocked and empty bins across{" "}
                  {modalSelectedSlocs.length > 0
                    ? `storage location${modalSelectedSlocs.length > 1 ? "s" : ""} ${modalSelectedSlocs.join(", ")}`
                    : `warehouse ${warehouseCode}`}.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Remarks / Count Note (Optional)
              </label>
              <Input
                value={modalRemarks}
                onChange={(e) => setModalRemarks(e.target.value)}
                placeholder="e.g. Q3 Cold Storage Audit"
                className="h-9 text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreateModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  working === "start" ||
                  (modalBinMode === "specific" && modalSelectedBins.length === 0)
                }
                className="bg-blue-600 hover:bg-blue-700 font-semibold gap-1.5"
              >
                {working === "start" ? (
                  <RefreshCw className="size-3.5 animate-spin mr-1" />
                ) : (
                  <Plus className="size-3.5 mr-1" />
                )}
                Start PI Count
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {cameraTarget ? (
        <CameraQrModal
          key={cameraTarget}
          title={
            cameraTarget === "bin"
              ? "Scan Bin QR"
              : cameraTarget === "serial"
                ? "Scan Serial Number"
                : "Scan Material / Serial"
          }
          onClose={() => setCameraTarget(null)}
          onResult={handleCameraScan}
        />
      ) : null}
    </div>
  );
}
