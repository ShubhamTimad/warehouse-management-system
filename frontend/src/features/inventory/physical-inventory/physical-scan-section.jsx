import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Download,
  Eye,
  Package,
  Play,
  Plus,
  RefreshCw,
  ScanLine,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import {
  AdminDataTable,
  AdminTableBodyRow,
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
  MasterFormGrid,
  MasterStepCard,
  masterInputClass,
} from "@/features/admin/components/master-setup-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { renderError } from "@/pages/workspace/workspace-helpers";
import { formatDate, formatDateTime } from "@/pages/workspace/workspace-shared";
import { parseScannedQrText } from "@/utils/qr-scan-parser";

const TABS = [
  { key: "operations", label: "Operations" },
  { key: "reports", label: "Reports" },
];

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

export function PhysicalScanSection({ activeWarehouseCode = "" }) {
  const [tab, setTab] = useState("operations");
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
  const [binsLoading, setBinsLoading] = useState(false);
  const [binMaterials, setBinMaterials] = useState([]);
  /** `${bin}|${material}` → { qty, uom } system stock snapshot while counting */
  const [systemQtyMap, setSystemQtyMap] = useState({});
  const [materialInput, setMaterialInput] = useState("");
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [qty, setQty] = useState("1");
  const [serialInput, setSerialInput] = useState("");
  const [pendingSerials, setPendingSerials] = useState([]);
  const [cameraTarget, setCameraTarget] = useState(null);

  const [reportSessionId, setReportSessionId] = useState("");
  const [reportPreview, setReportPreview] = useState(null);
  const [leftCompareId, setLeftCompareId] = useState("");
  const [rightCompareId, setRightCompareId] = useState("");
  const [comparePreview, setComparePreview] = useState(null);

  const binRef = useRef(null);
  const materialRef = useRef(null);
  const qtyRef = useRef(null);
  const serialRef = useRef(null);

  const warehouseCode = String(activeWarehouseCode || "").trim().toUpperCase();

  const completedSessions = useMemo(
    () => (history || []).filter((row) => String(row.status).toUpperCase() === "COMPLETED"),
    [history],
  );

  const sessionOptions = useMemo(
    () =>
      completedSessions.map((row) => ({
        value: row.id,
        label: `${row.session_no} · ${row.warehouse_code} · ${formatDate(row.started_at)} (${row.line_count || 0})`,
        searchText: `${row.session_no} ${row.warehouse_code}`,
      })),
    [completedSessions],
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
        const quantsRes = await api.get(`/warehouse/inventory/quants?${params}`, { auth: true });
        const quants = Array.isArray(quantsRes?.items)
          ? quantsRes.items
          : Array.isArray(quantsRes)
            ? quantsRes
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

        if (!cancelled) {
          setBins(Array.from(byBin.values()).sort((a, b) => a.bin_code.localeCompare(b.bin_code)));
        }
      } catch {
        if (!cancelled) setBins([]);
      } finally {
        if (!cancelled) setBinsLoading(false);
      }
    }
    void loadStockedBins();
    return () => {
      cancelled = true;
    };
  }, [storageLocationCode, selectedStorageLocationId, warehouseCode]);

  const binOptions = useMemo(
    () =>
      (bins || [])
        .map((bin) => {
          const code = String(bin.bin_code || "").trim().toUpperCase();
          if (!code) return null;
          const positions = Number(bin.stock_positions || 0);
          const qty = Number(bin.available_qty || 0);
          const qtyLabel = Number.isFinite(qty) ? qty.toFixed(qty % 1 ? 3 : 0) : "";
          return {
            value: code,
            label:
              positions > 0
                ? `${code} (${positions} mat · qty ${qtyLabel})`
                : code,
            searchText: `${code} ${bin.bin_name || ""}`,
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.value.localeCompare(b.value)),
    [bins],
  );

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

  async function startNewOperation() {
    if (!warehouseCode) {
      toast.error("Select an active warehouse first.");
      return;
    }
    if (working === "start") return;
    setWorking("start");
    try {
      const created = await api.post(
        "/warehouse/physical-scan/sessions",
        { warehouse_code: warehouseCode },
        { auth: true },
      );
      setOperation(created);
      resetScanInputs();
      setStorageLocationCode("");
      setView("count");
      setTab("operations");
      toast.success(`${created.session_no} saved as Draft`);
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
      toast.error("Only Draft operations can be continued. Use Preview for completed ones.");
      return;
    }
    setWorking(`continue-${row.id}`);
    try {
      const detail = await api.get(`/warehouse/physical-scan/sessions/${row.id}`, { auth: true });
      setOperation(detail);
      resetScanInputs();
      setStorageLocationCode("");
      setView("count");
      setTab("operations");
      void hydrateSystemQtyFromLines(detail);
      toast.success(`Continued ${detail.session_no}`);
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
    resetScanInputs();
  }

  async function resolveBin(raw) {
    if (!storageLocationCode) {
      toast.error("Select a storage location first.");
      return;
    }
    const clean = parseScannedQrText(raw || binCode, "BIN");
    if (!clean) {
      toast.error("Scan or enter a bin code.");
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
      const quantsRes = await api.get(`/warehouse/inventory/quants?${params}`, { auth: true });
      const quants = Array.isArray(quantsRes?.items)
        ? quantsRes.items
        : Array.isArray(quantsRes)
          ? quantsRes
          : [];

      const binSloc = String(
        quants[0]?.storage_location_code || "",
      )
        .trim()
        .toUpperCase();
      if (binSloc && binSloc !== storageLocationCode) {
        toast.error(`Bin ${clean} belongs to ${binSloc}, not selected SLoc ${storageLocationCode}.`);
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
      toast.success(`${material.material_code} counted → ${nextQty} ${material.uom || ""}`);
      return detail;
    } catch (err) {
      toast.error(renderError(err, "Failed to update count"));
      return null;
    } finally {
      setWorking(null);
    }
  }

  async function resolveMaterial(raw) {
    if (!activeBinCode) {
      toast.error("Scan a bin first.");
      return;
    }
    const clean = parseScannedQrText(raw || materialInput, "MATERIAL").toUpperCase();
    if (!clean) {
      toast.error("Scan or enter a material / serial code.");
      return;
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

    // Try serial lookup first
    try {
      setWorking("material");
      let serialHit = null;
      try {
        const serialRows = await api.get(
          `/warehouse/serials?search=${encodeURIComponent(clean)}&limit=20`,
          { auth: true },
        );
        const list = Array.isArray(serialRows)
          ? serialRows
          : Array.isArray(serialRows?.items)
            ? serialRows.items
            : [];
        serialHit =
          list.find((row) => {
            const sn = String(row.serial_number || row.serial_no || "")
              .trim()
              .toUpperCase();
            return sn && sn === clean;
          }) || null;
      } catch {
        serialHit = null;
      }

      const serialValue = String(
        serialHit?.serial_number || serialHit?.serial_no || "",
      )
        .trim()
        .toUpperCase();

      if (serialHit && serialValue && serialValue !== String(serialHit.material_code || "").toUpperCase()) {
        const matCode = String(serialHit.material_code || "").toUpperCase();
        const matName = serialHit.material_name || matCode;
        const uom = serialHit.uom || "EA";
        if (!matCode) {
          toast.error("Serial found but material is missing.");
          return;
        }
        const fromBinSerial = binMaterials.find((m) => m.material_code === matCode);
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
              available_qty: fromBin ? Number(fromBin.available_qty || 0) : 0,
            };
          }
        } catch {
          /* ignore */
        }
      }

      if (!material) {
        material = {
          material_code: clean,
          material_name: clean,
          uom: "EA",
          is_serial_managed: false,
          available_qty: 0,
        };
      } else if (fromBin) {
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
        toast.message(`${material.material_code} is serial-managed — scan SR No next`);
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

  function addPendingSerial(raw) {
    const clean = parseScannedQrText(raw || serialInput, "SERIAL").toUpperCase();
    if (!clean) {
      toast.error("Scan a serial number (SR No), not the material code.");
      return;
    }
    const matCode = String(selectedMaterial?.material_code || "").toUpperCase();
    if (matCode && clean === matCode) {
      toast.error("That is the material code. Scan the SR No (e.g. SN-000051).");
      setSerialInput("");
      return;
    }
    if (pendingSerials.includes(clean)) {
      toast.error(`Serial ${clean} already added`);
      return;
    }
    setPendingSerials((prev) => [...prev, clean]);
    setSerialInput("");
    setQty(String(pendingSerials.length + 1));
  }

  async function addLines(lines) {
    if (!operation?.id) {
      toast.error("Start or continue a Draft count first.");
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
      toast.success(`Added ${lines.length} line(s)`);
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
    if (!operation?.id || !line?.id) return;
    if (!window.confirm(`Remove ${line.material_code} from counted list? You can recount after.`)) {
      return;
    }
    setWorking(`remove-line-${line.id}`);
    try {
      const updated = await api.delete(
        `/warehouse/physical-scan/sessions/${operation.id}/lines/${line.id}`,
        { auth: true },
      );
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
      toast.success(`Removed ${line.material_code} — recount if needed`);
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
        toast.error("MAT-SER materials need SR No. Scan at least one serial.");
        return null;
      }
      const matCode = String(selectedMaterial.material_code || "").toUpperCase();
      const bad = pendingSerials.find((sn) => sn === matCode);
      if (bad) {
        toast.error("SR No cannot be the material code. Scan a real serial (e.g. SN-000051).");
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
      toast.error("Enter a whole quantity of at least 1.");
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
        toast.success(`${selectedMaterial.material_code} set to ${parsedQty}`);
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
          toast.error("Could not add pending item. Fix it, then Complete again.");
          return;
        }
        current = added;
        setWorking("complete");
      }

      if (!(current.lines || []).length) {
        toast.error(
          "Counted list is empty. Click Add to counted list first (after scanning SR / qty).",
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
      toast.success(`${updated.session_no} completed`);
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
        setReportPreview(null);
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

  async function openReport(sessionId) {
    if (!sessionId) return;
    setWorking("report");
    try {
      const detail = await api.get(`/warehouse/physical-scan/sessions/${sessionId}/report`, {
        auth: true,
      });
      setReportSessionId(sessionId);
      setReportPreview(detail);
      setComparePreview(null);
      setTab("reports");
    } catch (err) {
      toast.error(renderError(err, "Failed to load report"));
    } finally {
      setWorking(null);
    }
  }

  async function downloadReportCsv(sessionId) {
    if (!sessionId) return;
    try {
      const detail = await api.get(`/warehouse/physical-scan/sessions/${sessionId}/report`, {
        auth: true,
      });
      const header = [
        "Session No",
        "Warehouse",
        "Plant",
        "Status",
        "Bin",
        "Material",
        "Material Name",
        "Serial Number",
        "Quantity",
        "UOM",
        "Scanned At",
      ];
      const rows = (detail.lines || []).map((line) =>
        [
          detail.session_no,
          detail.warehouse_code,
          detail.plant_code || "",
          detail.status,
          line.bin_code,
          line.material_code,
          line.material_name || "",
          line.serial_number || "",
          line.quantity,
          line.uom,
          line.scanned_at || "",
        ]
          .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
          .join(","),
      );
      downloadTextFile(`${detail.session_no}-report.csv`, [header.join(","), ...rows].join("\n"));
    } catch (err) {
      toast.error(renderError(err, "Failed to download report"));
    }
  }

  async function runCompare() {
    if (!leftCompareId || !rightCompareId) {
      toast.error("Pick two completed sessions.");
      return;
    }
    if (leftCompareId === rightCompareId) {
      toast.error("Select two different sessions.");
      return;
    }
    setWorking("compare");
    try {
      const result = await api.get(
        `/warehouse/physical-scan/sessions/compare?left_id=${leftCompareId}&right_id=${rightCompareId}`,
        { auth: true },
      );
      setComparePreview(result);
      setReportPreview(null);
    } catch (err) {
      toast.error(renderError(err, "Failed to compare sessions"));
    } finally {
      setWorking(null);
    }
  }

  function downloadCompareCsv() {
    if (!comparePreview) return;
    const header = [
      "Left Session",
      "Right Session",
      "Bin",
      "Material",
      "Serial Number",
      "Left Qty",
      "Right Qty",
      "Qty Delta",
      "Side",
    ];
    const rows = (comparePreview.rows || []).map((row) =>
      [
        comparePreview.left_session.session_no,
        comparePreview.right_session.session_no,
        row.bin_code,
        row.material_code,
        row.serial_number || "",
        row.left_qty ?? "",
        row.right_qty ?? "",
        row.qty_delta ?? "",
        row.side,
      ]
        .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
        .join(","),
    );
    downloadTextFile(
      `compare-${comparePreview.left_session.session_no}-vs-${comparePreview.right_session.session_no}.csv`,
      [header.join(","), ...rows].join("\n"),
    );
  }

  function handleCameraScan(text) {
    const target = cameraTarget;
    setCameraTarget(null);
    if (target === "bin") void resolveBin(text);
    else if (target === "material") void resolveMaterial(text);
    else if (target === "serial") addPendingSerial(text);
  }

  const isCounting = Boolean(operation && isDraftStatus(operation.status) && view === "count");
  const draftOperations = useMemo(
    () => (history || []).filter((row) => isDraftStatus(row.status)),
    [history],
  );

  const countedQtyByMaterial = useMemo(() => {
    const map = new Map();
    (operation?.lines || []).forEach((line) => {
      const bin = String(line.bin_code || "").trim().toUpperCase();
      const mat = String(line.material_code || "").trim().toUpperCase();
      if (!bin || !mat) return;
      const key = `${bin}|${mat}`;
      map.set(key, (map.get(key) || 0) + Number(line.quantity || 0));
    });
    return map;
  }, [operation?.lines]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-border/70 bg-muted/30 p-1">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                if (item.key === "operations") setView("list");
              }}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-bold transition-colors",
                tab === item.key
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {warehouseCode ? (
            <span className="rounded-md bg-primary/10 px-2 py-1 font-mono text-xs font-semibold text-primary">
              WH: {warehouseCode}
            </span>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => void loadHistory()}
            disabled={historyLoading}
          >
            <RefreshCw className={cn("size-3.5", historyLoading && "animate-spin")} />
            Refresh
          </Button>
          {tab === "operations" && view === "list" ? (
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              disabled={working === "start" || !warehouseCode}
              onClick={() => void startNewOperation()}
            >
              <Plus className="size-3.5" />
              {working === "start" ? "Starting…" : "Start New Count"}
            </Button>
          ) : null}
        </div>
      </div>

      {tab === "operations" && view === "list" ? (
        <AdminDataTable
          title="Physical Inventory Operations"
          description="Start saves a Draft. Leave anytime — click Continue on a Draft to count again. Stock is never changed here."
          headerActions={
            draftOperations.length ? (
              <span className="text-xs font-semibold text-muted-foreground">
                {draftOperations.length} draft(s)
              </span>
            ) : null
          }
        >
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>PI No</AdminTableHeadCell>
                <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                <AdminTableHeadCell>Started</AdminTableHeadCell>
                <AdminTableHeadCell>Status</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">Lines</AdminTableHeadCell>
                <AdminTableHeadCell className="w-64">Actions</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {history.length ? (
                history.map((row) => (
                  <AdminTableBodyRow key={row.id}>
                    <AdminTableCell className="font-mono text-sm font-semibold">{row.session_no}</AdminTableCell>
                    <AdminTableCell className="font-mono text-xs">{row.warehouse_code}</AdminTableCell>
                    <AdminTableCell className="text-xs">{formatDateTime(row.started_at)}</AdminTableCell>
                    <AdminTableCell>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          scanStatusClass(row.status),
                        )}
                      >
                        {formatScanStatus(row.status)}
                      </span>
                    </AdminTableCell>
                    <AdminTableCell className="text-right tabular-nums">{row.line_count ?? 0}</AdminTableCell>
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
                            onClick={() => void openReport(row.id)}
                          >
                            <Eye className="size-3" />
                            Preview
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          className="gap-1"
                          onClick={() => void downloadReportCsv(row.id)}
                        >
                          <Download className="size-3" />
                          CSV
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          className="gap-1 text-rose-600 hover:text-rose-700"
                          disabled={working === `delete-${row.id}`}
                          onClick={() => void removeSession(row)}
                        >
                          <Trash2 className="size-3" />
                          Remove
                        </Button>
                      </div>
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={6}>
                  {historyLoading
                    ? "Loading…"
                    : "No operations yet. Click Start New Count to create a Draft."}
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
            description="Draft count — select SLoc + Bin → count materials. Leave anytime; continue later from the list. No stock adjust."
            onBack={backToList}
            headerActions={
              <span
                className={cn(
                  "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  scanStatusClass(operation.status),
                )}
              >
                Draft
              </span>
            }
          >
              <div className="space-y-4">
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
                    <MasterField label="Origin Storage Location" required>
                      <SearchableSelect
                        value={storageLocationCode}
                        placeholder="Select storage location"
                        searchPlaceholder="Search SLoc…"
                        onChange={(next) => {
                          setStorageLocationCode(next || "");
                          resetScanInputs();
                        }}
                        options={storageLocationOptions}
                      />
                    </MasterField>

                    <MasterField label="Origin Bin" required>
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
                            resetScanInputs();
                            return;
                          }
                          setBinCode(next);
                          void resolveBin(next);
                        }}
                        options={binOptions}
                      />
                    </MasterField>
                  </MasterFormGrid>

                  <div className="mt-4">
                    <MasterField label="Scan / type bin code">
                      <div className="flex gap-2">
                        <Input
                          ref={binRef}
                          value={binCode}
                          disabled={!storageLocationCode}
                          onChange={(e) => setBinCode(e.target.value.toUpperCase())}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void resolveBin(binCode);
                            }
                          }}
                          placeholder={
                            storageLocationCode
                              ? "Scan / type bin code"
                              : "Select storage location first"
                          }
                          className={cn(masterInputClass, "font-mono uppercase")}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          disabled={!storageLocationCode}
                          onClick={() => setCameraTarget("bin")}
                        >
                          <Camera className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="shrink-0"
                          disabled={!storageLocationCode || working === "bin"}
                          onClick={() => void resolveBin(binCode)}
                        >
                          <ScanLine className="size-4" />
                        </Button>
                      </div>
                    </MasterField>
                    {storageLocationCode && !binsLoading && binOptions.length === 0 ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        No bins with stock in this SLoc — scan / type a bin to count empty ones.
                      </p>
                    ) : storageLocationCode && binOptions.length > 0 ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        List shows bins with stock only. Scan / type for empty bins.
                      </p>
                    ) : null}
                  </div>
                </MasterStepCard>

                <MasterStepCard step={2} title="Count Materials">
                  <MasterFormGrid className="mb-4">
                    <MasterField label="Scan Material / SR">
                      <div className="flex gap-2">
                        <Input
                          ref={materialRef}
                          value={materialInput}
                          disabled={!activeBinCode}
                          onChange={(e) => setMaterialInput(e.target.value.toUpperCase())}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void resolveMaterial(materialInput);
                            }
                          }}
                          placeholder={
                            activeBinCode
                              ? "Scan material = +1 count (or enter SR)"
                              : "Select bin first"
                          }
                          className={cn(masterInputClass, "font-mono uppercase")}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          disabled={!activeBinCode}
                          onClick={() => setCameraTarget("material")}
                        >
                          <Camera className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="shrink-0"
                          disabled={!activeBinCode || working === "material" || working === "add"}
                          onClick={() => void resolveMaterial(materialInput)}
                        >
                          <Package className="size-4" />
                        </Button>
                      </div>
                    </MasterField>
                    <MasterField label="Active Bin">
                      <Input
                        readOnly
                        value={
                          activeBinCode
                            ? `${activeBinCode}${storageLocationCode ? ` · ${storageLocationCode}` : ""}`
                            : "—"
                        }
                        className={cn(masterInputClass, "font-mono")}
                      />
                    </MasterField>
                  </MasterFormGrid>

                  <div className={cn(!activeBinCode && "opacity-50 pointer-events-none")}>
                  {activeBinCode ? (
                    <div className="overflow-hidden rounded-md border border-border/60">
                      <Table>
                        <TableHeader>
                          <AdminTableHeaderRow>
                            <AdminTableHeadCell>Material</AdminTableHeadCell>
                            <AdminTableHeadCell>Name</AdminTableHeadCell>
                            <AdminTableHeadCell className="text-right">System</AdminTableHeadCell>
                            <AdminTableHeadCell className="w-24">Select</AdminTableHeadCell>
                          </AdminTableHeaderRow>
                        </TableHeader>
                        <TableBody>
                          {binMaterials.length ? (
                            binMaterials.map((mat) => (
                              <AdminTableBodyRow key={mat.material_code}>
                                <AdminTableCell className="font-mono text-xs font-semibold">
                                  {mat.material_code}
                                </AdminTableCell>
                                <AdminTableCell className="text-xs text-muted-foreground">
                                  {mat.material_name}
                                </AdminTableCell>
                                <AdminTableCell className="text-right font-mono text-xs">
                                  {formatQtyDisplay(mat.available_qty)} {mat.uom}
                                </AdminTableCell>
                                <AdminTableCell>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant={
                                      selectedMaterial?.material_code === mat.material_code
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
                            ))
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
                      Select origin SLoc and bin to see materials.
                    </p>
                  )}

                  {selectedMaterial ? (
                    <div className="mt-3 space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3">
                      <p className="font-mono text-sm font-bold">{selectedMaterial.material_code}</p>
                      <p className="text-xs text-muted-foreground">{selectedMaterial.material_name}</p>
                      {selectedMaterial.is_serial_managed ? (
                        <>
                          <div className="flex max-w-xl gap-2">
                            <Input
                              ref={serialRef}
                              value={serialInput}
                              onChange={(e) => setSerialInput(e.target.value.toUpperCase())}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addPendingSerial(serialInput);
                                }
                              }}
                              placeholder="Scan SR No…"
                              className={cn(masterInputClass, "font-mono uppercase")}
                            />
                            <Button type="button" variant="outline" size="sm" onClick={() => setCameraTarget("serial")}>
                              <Camera className="size-4" />
                            </Button>
                            <Button type="button" size="sm" onClick={() => addPendingSerial(serialInput)}>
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
                </MasterStepCard>

                <div className="flex flex-col items-end gap-1">
                  {!(operation.lines || []).length &&
                  !(selectedMaterial && pendingSerials.length) ? (
                    <p className="text-[11px] text-muted-foreground">
                      Add to counted list first, then Complete.
                    </p>
                  ) : null}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={backToList}>
                      Save draft & leave
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={resetScanInputs}>
                      Clear scans
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1"
                      disabled={working === "complete" || working === "add"}
                      onClick={() => void completeSession()}
                    >
                      <CheckCircle2 className="size-3.5" />
                      {working === "complete" ? "Completing…" : "Complete count"}
                    </Button>
                  </div>
                </div>
              </div>
          </AdminPanel>

          <AdminDataTable
            title="Counted Items"
            description={`${(operation.lines || []).length} counted line(s) · scan material = +1 · Remove to reset · Diff = Counted − System`}
            className="min-h-[12rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>#</AdminTableHeadCell>
                  <AdminTableHeadCell>Bin</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>SR No</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">System</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">Counted</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">Diff</AdminTableHeadCell>
                  <AdminTableHeadCell>Time</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-20">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {(operation.lines || []).length ? (
                  [...operation.lines].reverse().map((line, idx) => {
                    const key = `${String(line.bin_code || "").toUpperCase()}|${String(line.material_code || "").toUpperCase()}`;
                    const snap = systemQtyMap[key];
                    const hasSystem = Boolean(snap);
                    const systemQty = hasSystem ? Number(snap.qty) || 0 : 0;
                    const lineQty = Number(line.quantity || 0);
                    const isSerialLine = Boolean(String(line.serial_number || "").trim());
                    const materialCounted = Number(countedQtyByMaterial.get(key) || 0);
                    const comparedQty = isSerialLine ? materialCounted : lineQty;
                    const diff = hasSystem ? comparedQty - systemQty : null;
                    const hasVariance = hasSystem && Math.abs(diff) > 0.0001;
                    return (
                    <AdminTableBodyRow key={line.id || lineKey(line)}>
                      <AdminTableCell className="tabular-nums text-xs text-muted-foreground">
                        {(operation.lines || []).length - idx}
                      </AdminTableCell>
                      <AdminTableCell className="font-mono text-xs">{line.bin_code}</AdminTableCell>
                      <AdminTableCell>
                        <div className="font-mono text-xs font-semibold">{line.material_code}</div>
                        <div className="text-[11px] text-muted-foreground">{line.material_name}</div>
                      </AdminTableCell>
                      <AdminTableCell className="font-mono text-xs">{line.serial_number || "—"}</AdminTableCell>
                      <AdminTableCell className="text-right font-mono text-xs">
                        {hasSystem ? `${formatQtyDisplay(systemQty)} ${line.uom || snap?.uom || ""}` : "—"}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          "text-right font-mono text-xs font-semibold",
                          hasVariance && "text-rose-600",
                        )}
                      >
                        {formatQtyDisplay(lineQty)} {line.uom}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          "text-right font-mono text-xs font-bold",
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
                  <AdminTableEmptyRow colSpan={9}>No items counted yet. Add from the count form above.</AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>
      ) : null}

      {tab === "reports" ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <AdminPanel title="Count report" description="Preview and download one completed count">
            <div className="space-y-3">
              <SearchableSelect
                value={reportSessionId}
                options={sessionOptions}
                onChange={(next) => {
                  setReportSessionId(next || "");
                  if (next) void openReport(next);
                }}
                placeholder="Select completed count…"
                searchPlaceholder="Search PI no…"
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  disabled={!reportSessionId}
                  onClick={() => void openReport(reportSessionId)}
                >
                  <Eye className="size-3.5" />
                  Preview
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="gap-1"
                  disabled={!reportSessionId}
                  onClick={() => void downloadReportCsv(reportSessionId)}
                >
                  <Download className="size-3.5" />
                  Download CSV
                </Button>
              </div>
              {reportPreview ? (
                <div className="max-h-[28rem] space-y-2 overflow-y-auto rounded-md border border-border/60 p-3">
                  <p className="text-sm font-semibold">
                    {reportPreview.session_no} · {(reportPreview.lines || []).length} lines
                  </p>
                  {(reportPreview.lines || []).map((line) => (
                    <div key={line.id} className="flex justify-between gap-2 border-b border-border/40 py-1.5 text-xs last:border-0">
                      <div>
                        <div className="font-mono font-semibold">{line.bin_code} · {line.material_code}</div>
                        <div className="text-muted-foreground">{line.serial_number || "Standard / batch"}</div>
                      </div>
                      <div className="font-mono font-bold">
                        {line.quantity} {line.uom}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </AdminPanel>

          <AdminPanel title="Compare two counts" description="Diff between two completed PI counts">
            <div className="space-y-3">
              <SearchableSelect
                value={leftCompareId}
                options={sessionOptions}
                onChange={(next) => setLeftCompareId(next || "")}
                placeholder="Left count…"
                searchPlaceholder="Search PI no…"
              />
              <SearchableSelect
                value={rightCompareId}
                options={sessionOptions}
                onChange={(next) => setRightCompareId(next || "")}
                placeholder="Right count…"
                searchPlaceholder="Search PI no…"
              />
              <div className="flex gap-2">
                <Button type="button" size="sm" className="gap-1" onClick={() => void runCompare()} disabled={working === "compare"}>
                  <Eye className="size-3.5" />
                  Preview diff
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  disabled={!comparePreview}
                  onClick={downloadCompareCsv}
                >
                  <Download className="size-3.5" />
                  Download CSV
                </Button>
              </div>
              {comparePreview ? (
                <div className="max-h-[28rem] space-y-2 overflow-y-auto rounded-md border border-border/60 p-3">
                  <p className="text-sm font-semibold">
                    {comparePreview.left_session.session_no} vs {comparePreview.right_session.session_no}
                  </p>
                  {(comparePreview.rows || []).map((row) => (
                    <div key={row.key} className="grid grid-cols-[1fr_auto] gap-2 border-b border-border/40 py-1.5 text-xs last:border-0">
                      <div>
                        <div className="font-mono font-semibold">
                          {row.bin_code} · {row.material_code}
                          {row.serial_number ? ` · ${row.serial_number}` : ""}
                        </div>
                        <div className="text-muted-foreground">{row.side}</div>
                      </div>
                      <div className="text-right font-mono">
                        <div>L: {row.left_qty ?? "—"}</div>
                        <div>R: {row.right_qty ?? "—"}</div>
                        <div className="font-bold">Δ {row.qty_delta ?? "—"}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </AdminPanel>
        </div>
      ) : null}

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
