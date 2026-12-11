import { AppSelect } from "@/components/ui/select";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  ArrowUpFromLine,
  Boxes,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Columns3,
  Compass,
  Copy,
  DoorOpen,
  Download,
  Eye,
  Filter,
  Footprints,
  Grid,
  Info,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  RotateCw,
  Route,
  Save,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Truck,
  Unlock,
  Warehouse as WarehouseIcon,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  generateRackWithBins,
  getWarehouseMapLayout,
  saveWarehouseMapLayout,
} from "@/features/admin/api/admin-portal-api";
import { buildBinStockSummaries } from "@/features/inventory/stock-utils";

// Canvas & Grid Constants
const GRID_SIZE = 20;
const CANVAS_WIDTH = 2600;
const CANVAS_HEIGHT = 2000;
const DEFAULT_RACK_WIDTH = 160;
const DEFAULT_RACK_HEIGHT = 70;

// Color themes for zones and elements
const COLOR_THEMES = {
  emerald: {
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/70",
    text: "text-emerald-700 dark:text-emerald-300",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    stripe: "#10b981",
  },
  blue: {
    bg: "bg-blue-500/10",
    border: "border-blue-500/70",
    text: "text-blue-700 dark:text-blue-300",
    badge: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
    stripe: "#3b82f6",
  },
  amber: {
    bg: "bg-amber-500/10",
    border: "border-amber-500/70",
    text: "text-amber-700 dark:text-amber-300",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    stripe: "#f59e0b",
  },
  purple: {
    bg: "bg-purple-500/10",
    border: "border-purple-500/70",
    text: "text-purple-700 dark:text-purple-300",
    badge: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
    stripe: "#a855f7",
  },
  cyan: {
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/70",
    text: "text-cyan-700 dark:text-cyan-300",
    badge: "bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300",
    stripe: "#06b6d4",
  },
  yellow: {
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/70",
    text: "text-yellow-700 dark:text-yellow-300",
    badge: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
    stripe: "#eab308",
  },
  slate: {
    bg: "bg-slate-500/10",
    border: "border-slate-500/70",
    text: "text-slate-700 dark:text-slate-300",
    badge: "bg-slate-100 text-slate-800 dark:bg-slate-950 dark:text-slate-300",
    stripe: "#64748b",
  },
};

/** Parse level and position from bin code (e.g. BIN-01-A01 -> { level: 'A', bay: 1 }) */
function parseBinCoordinates(binCode, index = 0, totalBins = 16) {
  if (!binCode) return { level: `L${Math.floor(index / 4) + 1}`, bay: (index % 4) + 1 };
  const clean = String(binCode).trim().toUpperCase();

  const match1 = clean.match(/[-_]?([A-Z])(\d{1,2})$/);
  if (match1) {
    return { level: match1[1], bay: parseInt(match1[2], 10) };
  }

  const match2 = clean.match(/[-_](\d{1,2})[-_](\d{1,2})$/);
  if (match2) {
    return { level: `L${parseInt(match2[1], 10)}`, bay: parseInt(match2[2], 10) };
  }

  const cols = 4;
  const rowIdx = Math.floor(index / cols);
  const colIdx = (index % cols) + 1;
  const letters = ["A", "B", "C", "D", "E", "F", "G", "H"];
  return { level: letters[rowIdx] || `L${rowIdx + 1}`, bay: colIdx };
}

/** Automatically layout racks into neat aisles if no custom positions are saved */
function autoLayoutRacks(racks = [], startX = 640, startY = 80) {
  const layout = {};
  const racksPerCol = 4;
  const colSpacingX = 240;
  const rowSpacingY = 110;

  racks.forEach((rack, idx) => {
    const col = Math.floor(idx / racksPerCol);
    const row = idx % racksPerCol;
    const aisleNum = Math.floor(col / 2) + 1;
    const isRightSide = col % 2 === 1;

    layout[rack.id] = {
      x: startX + col * colSpacingX + (isRightSide ? 20 : 0),
      y: startY + row * rowSpacingY,
      width: DEFAULT_RACK_WIDTH,
      height: DEFAULT_RACK_HEIGHT,
      orientation: "horizontal",
      aisle: `Aisle ${aisleNum}`,
    };
  });

  return layout;
}

/** Generate a realistic, full warehouse blueprint with S.L. zones, walking paths, docks, and staging */
function generateDefaultWarehouseBlueprint(storageLocations = [], racks = []) {
  const elements = [];

  // 1. Inbound Receiving Dock at top-left
  elements.push({
    id: "elem-dock-inbound",
    type: "dock_inbound",
    name: "Inbound Receiving Dock #1",
    code: "DOCK-IN-01",
    x: 60,
    y: 40,
    width: 260,
    height: 70,
    color: "emerald",
  });

  // 2. Putaway Staging Buffer below Inbound Dock
  elements.push({
    id: "elem-staging-inbound",
    type: "staging_area",
    name: "Inbound Staging & Pallet Buffer",
    code: "STAGE-IN",
    x: 60,
    y: 130,
    width: 260,
    height: 180,
    color: "amber",
  });

  // 3. Quality Inspection Desk next to Staging
  elements.push({
    id: "elem-qi-station",
    type: "inspection_area",
    name: "Quality Inspection Station (QI)",
    code: "QI-DESK",
    x: 60,
    y: 330,
    width: 260,
    height: 140,
    color: "cyan",
  });

  // 4. Warehouse Supervisor Office
  elements.push({
    id: "elem-office",
    type: "office",
    name: "Warehouse Manager Cabin",
    code: "OFFICE-01",
    x: 60,
    y: 490,
    width: 260,
    height: 130,
    color: "slate",
  });

  // 5. Main Pedestrian & Forklift Walking Aisle / Gangway (Vertical corridor)
  elements.push({
    id: "elem-walkway-main",
    type: "walking_area",
    name: "Main Forklift & Walking Gangway",
    code: "WALKWAY-MAIN",
    x: 350,
    y: 40,
    width: 140,
    height: 980,
    orientation: "vertical",
    color: "yellow",
  });

  // 6. Cross Walkway connecting aisles
  elements.push({
    id: "elem-walkway-cross",
    type: "walking_area",
    name: "Cross-Aisle Pedestrian Walkway",
    code: "WALKWAY-CROSS",
    x: 490,
    y: 520,
    width: 820,
    height: 80,
    orientation: "horizontal",
    color: "yellow",
  });

  // 7. Storage Location (S.L.) Zones based on real storage locations
  const slStartX = 510;
  const slStartY = 40;
  const slWidth = 780;
  const slHeight = 460;

  if (storageLocations.length > 0) {
    storageLocations.forEach((loc, idx) => {
      const slY = slStartY + idx * (slHeight + 100);
      elements.push({
        id: `elem-sl-${loc.id}`,
        type: "storage_location",
        name: loc.storage_location_name || loc.storage_location_code,
        code: loc.storage_location_code,
        storageLocationId: loc.id,
        x: slStartX,
        y: slY,
        width: slWidth,
        height: slHeight,
        color: idx % 3 === 0 ? "emerald" : idx % 3 === 1 ? "blue" : "purple",
      });
    });
  } else {
    // Default fallback SL zones
    elements.push({
      id: "elem-sl-default-1",
      type: "storage_location",
      name: "Raw Materials Storage Location (S.L.)",
      code: "SL-RAW",
      storageLocationId: null,
      x: slStartX,
      y: slStartY,
      width: slWidth,
      height: slHeight,
      color: "emerald",
    });
  }

  // 8. Outbound Shipping Dock at right side
  elements.push({
    id: "elem-dock-outbound",
    type: "dock_outbound",
    name: "Outbound Dispatch Dock #2",
    code: "DOCK-OUT-02",
    x: 1320,
    y: 40,
    width: 260,
    height: 70,
    color: "blue",
  });

  // 9. Packing & Labeling Station
  elements.push({
    id: "elem-packing-station",
    type: "packing_station",
    name: "Packing & Labeling Workstation",
    code: "PACK-01",
    x: 1320,
    y: 130,
    width: 260,
    height: 180,
    color: "purple",
  });

  // 10. Secondary walking path on the dispatch side
  elements.push({
    id: "elem-walkway-dispatch",
    type: "walking_area",
    name: "Dispatch Staging Walkway",
    code: "WALKWAY-DISP",
    x: 1320,
    y: 330,
    width: 260,
    height: 80,
    orientation: "horizontal",
    color: "yellow",
  });

  // 11. Concrete Pillars / Structural Columns
  elements.push({
    id: "elem-pillar-1",
    type: "pillar",
    name: "Column P-1",
    code: "P-1",
    x: 320,
    y: 280,
    width: 30,
    height: 30,
    color: "slate",
  });
  elements.push({
    id: "elem-pillar-2",
    type: "pillar",
    name: "Column P-2",
    code: "P-2",
    x: 320,
    y: 680,
    width: 30,
    height: 30,
    color: "slate",
  });

  return elements;
}

export function WarehouseMapView({
  activeWarehouseCode,
  availableWarehouses = [],
  inventoryQuants = [],
  emptyBins = [],
  canManageRacks = true,
  onNavigateToBinStock,
}) {
  // Selected warehouse
  const [selectedWarehouseCode, setSelectedWarehouseCode] = useState(
    activeWarehouseCode || (availableWarehouses[0]?.code ?? "")
  );

  // Loaded raw data
  const [loading, setLoading] = useState(true);
  const [racks, setRacks] = useState([]);
  const [bins, setBins] = useState([]);
  const [storageLocations, setStorageLocations] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState("ALL");

  // Layout positions & elements
  // Racks: { [rackId]: { x, y, width, height, orientation, aisle } }
  const [rackPositions, setRackPositions] = useState({});
  // Floor Elements (S.L., walkways, docks, staging, etc.)
  const [floorElements, setFloorElements] = useState([]);

  // Modes & UI State
  const [isDesignMode, setIsDesignMode] = useState(false);
  const [hasUnsavedLayout, setHasUnsavedLayout] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);

  // Layer Visibility Toggles
  const [layers, setLayers] = useState({
    storageLocations: true,
    walkways: true,
    docksAndStaging: true,
    racks: true,
  });

  // Search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [occupancyFilter, setOccupancyFilter] = useState("ALL"); // 'ALL' | 'EMPTY' | 'OCCUPIED'

  // Canvas Viewport (pan & zoom)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Dragging active item in Design Mode
  const [activeDragItem, setActiveDragItem] = useState(null); // { type: 'rack'|'floorElement', id: string }
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Selected element for editing properties / resizing
  const [selectedFloorElementId, setSelectedFloorElementId] = useState(null);
  const [elementBeingEdited, setElementBeingEdited] = useState(null);

  // Modals & Drill-downs
  const [selectedRackForElevation, setSelectedRackForElevation] = useState(null);
  const [isAddRackOpen, setIsAddRackOpen] = useState(false);
  const [isAddElementModalOpen, setIsAddElementModalOpen] = useState(false);

  const canvasRef = useRef(null);
  const isDraggingCanvasRef = useRef(false);
  const panStartRef = useRef({ mouseX: 0, mouseY: 0, panX: 0, panY: 0 });
  const hasMovedRef = useRef(false);
  const hasAutoFittedRef = useRef(false);
  const touchStartRef = useRef(null);
  const touchDistRef = useRef(null);

  // Sync warehouse code with parent
  useEffect(() => {
    if (activeWarehouseCode) {
      setSelectedWarehouseCode(activeWarehouseCode);
    }
  }, [activeWarehouseCode]);

  const currentWarehouse = useMemo(() => {
    return (
      availableWarehouses.find((wh) => wh.code === selectedWarehouseCode) ||
      availableWarehouses[0] ||
      null
    );
  }, [availableWarehouses, selectedWarehouseCode]);

  // Load masters & layout for selected warehouse
  const loadWarehouseData = useCallback(async () => {
    setLoading(true);
    try {
      const [racksRes, binsRes, locsRes] = await Promise.all([
        api.get("/admin/racks?limit=500", { auth: true }).catch(() => ({ items: [] })),
        api.get("/admin/bins?limit=1000", { auth: true }).catch(() => ({ items: [] })),
        api.get("/admin/storage-locations?limit=200", { auth: true }).catch(() => ({ items: [] })),
      ]);

      const allRacks = Array.isArray(racksRes?.items) ? racksRes.items : [];
      const allBins = Array.isArray(binsRes?.items) ? binsRes.items : [];
      const allLocs = Array.isArray(locsRes?.items) ? locsRes.items : [];

      const whId = currentWarehouse?.id;
      const whCode = currentWarehouse?.code;

      const filteredLocs = allLocs.filter(
        (loc) =>
          !whId ||
          loc.warehouse_id === whId ||
          loc.warehouse?.code === whCode ||
          loc.warehouse_code === whCode
      );
      const locIdSet = new Set(filteredLocs.map((l) => l.id));

      const filteredRacks = allRacks.filter(
        (rk) =>
          locIdSet.has(rk.storage_location_id) ||
          rk.warehouse?.code === whCode ||
          (!whId && allRacks.length > 0)
      );

      const rackIdSet = new Set(filteredRacks.map((r) => r.id));
      const filteredBins = allBins.filter(
        (b) =>
          (b.rack_id && rackIdSet.has(b.rack_id)) ||
          locIdSet.has(b.storage_location_id) ||
          b.warehouse?.code === whCode
      );

      setStorageLocations(filteredLocs);
      setRacks(filteredRacks);
      setBins(filteredBins);

      // Load saved 2D layout coordinates & floor elements
      let loadedRacks = null;
      let loadedElements = null;

      if (whId) {
        try {
          const layoutRes = await getWarehouseMapLayout(whId);
          if (layoutRes?.racks && Object.keys(layoutRes.racks).length > 0) {
            loadedRacks = layoutRes.racks;
          }
          if (Array.isArray(layoutRes?.floorElements) && layoutRes.floorElements.length > 0) {
            loadedElements = layoutRes.floorElements;
          }
        } catch {
          // fallback
        }
      }

      if ((!loadedRacks || !loadedElements) && whCode) {
        const local = localStorage.getItem(`wms_map_layout_v2_${whCode}`);
        if (local) {
          try {
            const parsed = JSON.parse(local);
            if (parsed.racks && !loadedRacks) loadedRacks = parsed.racks;
            if (parsed.floorElements && !loadedElements) loadedElements = parsed.floorElements;
          } catch {
            // ignore parse err
          }
        }
      }

      // If no custom floor elements exist, generate standard warehouse blueprint elements!
      const defaultElements = generateDefaultWarehouseBlueprint(filteredLocs, filteredRacks);
      const finalElements = loadedElements && loadedElements.length > 0 ? loadedElements : defaultElements;

      // Ensure every rack has coordinates
      const baseLayout = autoLayoutRacks(filteredRacks, 540, 70);
      const mergedRacks = { ...baseLayout, ...(loadedRacks || {}) };

      filteredRacks.forEach((rk) => {
        if (!mergedRacks[rk.id]) {
          mergedRacks[rk.id] = baseLayout[rk.id] || {
            x: 540,
            y: 70,
            width: DEFAULT_RACK_WIDTH,
            height: DEFAULT_RACK_HEIGHT,
            orientation: "horizontal",
          };
        }
      });

      setRackPositions(mergedRacks);
      setFloorElements(finalElements);
      setHasUnsavedLayout(false);
    } catch {
      toast.error("Failed to Load Warehouse Layout");
    } finally {
      setLoading(false);
    }
  }, [currentWarehouse]);

  useEffect(() => {
    loadWarehouseData();
  }, [loadWarehouseData]);

  // Map bin stock summaries from live quants
  const binStockMap = useMemo(() => {
    const summaries = buildBinStockSummaries(inventoryQuants);
    const map = new Map();
    summaries.forEach((sum) => {
      map.set(sum.binCode?.toUpperCase(), sum);
      if (sum.binId) map.set(sum.binId, sum);
    });
    return map;
  }, [inventoryQuants]);

  // Compute metrics per rack (total bins, occupied bins, occupancy %)
  const rackMetrics = useMemo(() => {
    const metrics = {};
    racks.forEach((rack) => {
      const rackBins = bins.filter((b) => b.rack_id === rack.id);
      let occupiedCount = 0;
      rackBins.forEach((b) => {
        const stock = binStockMap.get(b.bin_code?.toUpperCase());
        if (stock && stock.totalAvailableQty > 0) {
          occupiedCount++;
        }
      });

      const totalBins = rackBins.length;
      const pct = totalBins > 0 ? Math.round((occupiedCount / totalBins) * 100) : 0;

      metrics[rack.id] = {
        totalBins,
        occupiedCount,
        emptyCount: totalBins - occupiedCount,
        pct,
        status: totalBins === 0 ? "empty" : pct === 0 ? "available" : pct < 80 ? "partial" : "full",
      };
    });
    return metrics;
  }, [racks, bins, binStockMap]);

  // Overall warehouse summary stats
  const warehouseStats = useMemo(() => {
    let totalBinsCount = bins.length;
    let occupiedBinsCount = 0;

    bins.forEach((b) => {
      const stock = binStockMap.get(b.bin_code?.toUpperCase());
      if (stock && stock.totalAvailableQty > 0) {
        occupiedBinsCount++;
      }
    });

    const emptyBinsCount = totalBinsCount - occupiedBinsCount;
    const utilizationPct = totalBinsCount > 0 ? Math.round((occupiedBinsCount / totalBinsCount) * 100) : 0;

    return {
      totalRacks: racks.length,
      totalBins: totalBinsCount,
      occupiedBins: occupiedBinsCount,
      emptyBins: emptyBinsCount,
      utilizationPct,
    };
  }, [racks, bins, binStockMap]);

  // Filtered racks based on location, occupancy, and search query
  const displayedRacks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return racks.filter((rack) => {
      if (selectedLocationId !== "ALL" && rack.storage_location_id !== selectedLocationId) {
        return false;
      }

      const m = rackMetrics[rack.id] || { totalBins: 0, occupiedCount: 0, emptyCount: 0 };

      if (occupancyFilter === "EMPTY" && m.occupiedCount > 0) return false;
      if (occupancyFilter === "OCCUPIED" && m.occupiedCount === 0) return false;

      if (q) {
        const codeMatch = rack.rack_code.toLowerCase().includes(q);
        const nameMatch = rack.rack_name?.toLowerCase().includes(q);
        if (codeMatch || nameMatch) return true;

        const rackBins = bins.filter((b) => b.rack_id === rack.id);
        const hasMatchingBin = rackBins.some((b) => {
          if (b.bin_code.toLowerCase().includes(q)) return true;
          const stock = binStockMap.get(b.bin_code?.toUpperCase());
          if (stock?.materialsList?.some((mat) => mat.toLowerCase().includes(q))) return true;
          return false;
        });

        if (hasMatchingBin) return true;
        return false;
      }

      return true;
    });
  }, [racks, bins, selectedLocationId, occupancyFilter, searchQuery, rackMetrics, binStockMap]);

  // Save layout coordinates to backend and local storage
  async function handleSaveLayout() {
    setSavingLayout(true);
    try {
      const payload = {
        racks: rackPositions,
        floorElements: floorElements,
        gridSettings: { gridSize: GRID_SIZE, canvasWidth: CANVAS_WIDTH, canvasHeight: CANVAS_HEIGHT },
      };

      if (currentWarehouse?.id) {
        await saveWarehouseMapLayout(currentWarehouse.id, payload);
      }
      if (currentWarehouse?.code) {
        localStorage.setItem(`wms_map_layout_v2_${currentWarehouse.code}`, JSON.stringify(payload));
      }

      setHasUnsavedLayout(false);
      toast.success("Full Warehouse Floor Layout Saved!");
    } catch {
      toast.error("Failed to Save Layout to Server (Saved Locally)");
    } finally {
      setSavingLayout(false);
    }
  }

  // 1-Click: Reset to Default Blueprint
  function handleGenerateBlueprint() {
    const defaultElements = generateDefaultWarehouseBlueprint(storageLocations, racks);
    const defaultRacks = autoLayoutRacks(racks, 540, 70);
    setFloorElements(defaultElements);
    setRackPositions(defaultRacks);
    setHasUnsavedLayout(true);
    toast.success("Standard Warehouse Blueprint Generated with S.L. Zones, Walking Paths, and Docks! Click 'Save Layout' to Keep.");
  }

  // Rotate rack or floor element
  function handleRotateRack(rackId, event) {
    event?.stopPropagation();
    setRackPositions((prev) => {
      const current = prev[rackId] || { x: 80, y: 80, width: DEFAULT_RACK_WIDTH, height: DEFAULT_RACK_HEIGHT };
      const isHoriz = (current.orientation || "horizontal") === "horizontal";
      return {
        ...prev,
        [rackId]: {
          ...current,
          orientation: isHoriz ? "vertical" : "horizontal",
          width: isHoriz ? DEFAULT_RACK_HEIGHT : DEFAULT_RACK_WIDTH,
          height: isHoriz ? DEFAULT_RACK_WIDTH : DEFAULT_RACK_HEIGHT,
        },
      };
    });
    setHasUnsavedLayout(true);
  }

  function handleRotateFloorElement(elementId, event) {
    event?.stopPropagation();
    setFloorElements((prev) =>
      prev.map((elem) => {
        if (elem.id !== elementId) return elem;
        const isHoriz = (elem.orientation || "horizontal") === "horizontal";
        return {
          ...elem,
          orientation: isHoriz ? "vertical" : "horizontal",
          width: elem.height,
          height: elem.width,
        };
      })
    );
    setHasUnsavedLayout(true);
  }

  // Directional Pan helper
  function handlePanBy(deltaX, deltaY) {
    setPan((p) => ({
      x: p.x + deltaX,
      y: p.y + deltaY,
    }));
  }

  // Zoom controls
  function handleZoomIn() {
    setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))));
  }

  function handleZoomOut() {
    setZoom((z) => Math.max(0.3, Number((z - 0.15).toFixed(2))));
  }

  function handleResetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  // Fit whole floor plan into current screen view
  const handleFitToScreen = useCallback(() => {
    if (!canvasRef.current) return;
    const { clientWidth, clientHeight } = canvasRef.current;
    if (clientWidth <= 0 || clientHeight <= 0) return;

    const allX = [];
    const allY = [];

    floorElements.forEach((el) => {
      allX.push(el.x, el.x + el.width);
      allY.push(el.y, el.y + el.height);
    });

    Object.values(rackPositions).forEach((pos) => {
      allX.push(pos.x, pos.x + (pos.width || DEFAULT_RACK_WIDTH));
      allY.push(pos.y, pos.y + (pos.height || DEFAULT_RACK_HEIGHT));
    });

    if (allX.length === 0 || allY.length === 0) {
      setZoom(1);
      setPan({ x: 40, y: 40 });
      return;
    }

    const minX = Math.min(...allX);
    const maxX = Math.max(...allX);
    const minY = Math.min(...allY);
    const maxY = Math.max(...allY);

    const contentWidth = Math.max(600, maxX - minX + 120);
    const contentHeight = Math.max(400, maxY - minY + 120);

    const scaleX = (clientWidth - 60) / contentWidth;
    const scaleY = (clientHeight - 60) / contentHeight;
    const fitZoom = Math.min(1.2, Math.max(0.3, Math.min(scaleX, scaleY)));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const fitPanX = Math.round(clientWidth / 2 - centerX * fitZoom);
    const fitPanY = Math.round(clientHeight / 2 - centerY * fitZoom);

    setZoom(Number(fitZoom.toFixed(2)));
    setPan({ x: fitPanX, y: fitPanY });
  }, [floorElements, rackPositions]);

  // Auto-fit to screen once data is initially loaded
  useEffect(() => {
    if (!loading && (racks.length > 0 || floorElements.length > 0) && !hasAutoFittedRef.current) {
      hasAutoFittedRef.current = true;
      const timer = setTimeout(() => {
        handleFitToScreen();
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [loading, racks.length, floorElements.length, handleFitToScreen]);

  // Natural 2D mouse wheel & trackpad scrolling
  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const onWheel = (e) => {
      e.preventDefault();

      if (e.ctrlKey || e.metaKey) {
        // Pinch-to-zoom or Ctrl+Wheel zoom towards pointer
        const rect = canvasEl.getBoundingClientRect();
        const cursorX = e.clientX - rect.left;
        const cursorY = e.clientY - rect.top;

        const zoomDelta = e.deltaY < 0 ? 0.08 : -0.08;
        setZoom((prevZoom) => {
          const nextZoom = Math.min(2.5, Math.max(0.25, Number((prevZoom + zoomDelta).toFixed(2))));
          if (nextZoom === prevZoom) return prevZoom;

          const scaleChange = nextZoom / prevZoom;
          setPan((prevPan) => ({
            x: Math.round(cursorX - (cursorX - prevPan.x) * scaleChange),
            y: Math.round(cursorY - (cursorY - prevPan.y) * scaleChange),
          }));
          return nextZoom;
        });
      } else {
        // Natural 2D scroll / pan: mouse wheel up/down, trackpad 2-finger swipe
        const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
        const dy = e.shiftKey ? 0 : e.deltaY;

        setPan((prevPan) => ({
          x: Math.round(prevPan.x - dx),
          y: Math.round(prevPan.y - dy),
        }));
      }
    };

    canvasEl.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvasEl.removeEventListener("wheel", onWheel);
    };
  }, []);

  // Window drag listeners for seamless panning and element dragging without dropping
  useEffect(() => {
    function handleWindowMouseMove(event) {
      if (isDraggingCanvasRef.current) {
        const dx = event.clientX - panStartRef.current.mouseX;
        const dy = event.clientY - panStartRef.current.mouseY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          hasMovedRef.current = true;
        }
        setPan({
          x: panStartRef.current.panX + dx,
          y: panStartRef.current.panY + dy,
        });
      } else if (activeDragItem && isDesignMode) {
        const rawX = (event.clientX - pan.x) / zoom - dragOffset.x;
        const rawY = (event.clientY - pan.y) / zoom - dragOffset.y;
        const snappedX = Math.max(20, Math.min(CANVAS_WIDTH - 200, Math.round(rawX / GRID_SIZE) * GRID_SIZE));
        const snappedY = Math.max(20, Math.min(CANVAS_HEIGHT - 120, Math.round(rawY / GRID_SIZE) * GRID_SIZE));

        if (activeDragItem.type === "rack") {
          setRackPositions((prev) => ({
            ...prev,
            [activeDragItem.id]: {
              ...(prev[activeDragItem.id] || {}),
              x: snappedX,
              y: snappedY,
            },
          }));
        } else if (activeDragItem.type === "floorElement") {
          setFloorElements((prev) =>
            prev.map((elem) => (elem.id === activeDragItem.id ? { ...elem, x: snappedX, y: snappedY } : elem))
          );
        }
        setHasUnsavedLayout(true);
      }
    }

    function handleWindowMouseUp() {
      if (isDraggingCanvasRef.current) {
        isDraggingCanvasRef.current = false;
        setIsPanning(false);
      }
      setActiveDragItem(null);
    }

    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
    };
  }, [activeDragItem, isDesignMode, pan, zoom, dragOffset]);

  // Keyboard navigation (Arrow keys to pan, +/- to zoom, 0 to fit screen)
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.target.closest("input, select, textarea")) return;

      const step = e.shiftKey ? 160 : 60;
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setPan((p) => ({ ...p, y: p.y + step }));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setPan((p) => ({ ...p, y: p.y - step }));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setPan((p) => ({ ...p, x: p.x + step }));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setPan((p) => ({ ...p, x: p.x - step }));
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === "0" || e.key === "f" || e.key === "F") {
        e.preventDefault();
        handleFitToScreen();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleFitToScreen]);

  // Touch gesture support (tablets / iPad)
  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      touchStartRef.current = {
        x: e.touches[0].clientX - pan.x,
        y: e.touches[0].clientY - pan.y,
      };
    } else if (e.touches.length === 2) {
      touchDistRef.current = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 1 && touchStartRef.current) {
      setPan({
        x: Math.round(e.touches[0].clientX - touchStartRef.current.x),
        y: Math.round(e.touches[0].clientY - touchStartRef.current.y),
      });
    } else if (e.touches.length === 2 && touchDistRef.current) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = dist / touchDistRef.current;
      if (Math.abs(factor - 1) > 0.03) {
        setZoom((prevZoom) => Math.min(2.5, Math.max(0.25, Number((prevZoom * factor).toFixed(2)))));
        touchDistRef.current = dist;
      }
    }
  };

  const handleTouchEnd = () => {
    touchStartRef.current = null;
    touchDistRef.current = null;
  };

  // Canvas Pan handlers
  function handleCanvasMouseDown(event) {
    if (event.button !== 0 && event.button !== 1) return;

    if (
      event.target.closest("button") ||
      event.target.closest("input") ||
      event.target.closest("select") ||
      event.target.closest("textarea") ||
      event.target.closest("[data-no-pan='true']")
    ) {
      return;
    }

    if (isDesignMode) {
      if (
        event.target.closest("[data-rack-item='true']") ||
        event.target.closest("[data-floor-elem='true']")
      ) {
        return;
      }
    }

    setIsPanning(true);
    isDraggingCanvasRef.current = true;
    hasMovedRef.current = false;
    panStartRef.current = {
      mouseX: event.clientX,
      mouseY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setSelectedFloorElementId(null);
  }

  function handleCanvasMouseMove(event) {
    // Window listener handles dragging for smoothness
  }

  function handleCanvasMouseUp() {
    if (isDraggingCanvasRef.current) {
      isDraggingCanvasRef.current = false;
      setIsPanning(false);
    }
    setActiveDragItem(null);
  }

  // Start dragging a rack
  function handleRackMouseDown(rackId, event) {
    if (!isDesignMode) return;
    event.stopPropagation();
    const pos = rackPositions[rackId] || { x: 80, y: 80 };
    const mouseX = (event.clientX - pan.x) / zoom;
    const mouseY = (event.clientY - pan.y) / zoom;

    setActiveDragItem({ type: "rack", id: rackId });
    setDragOffset({
      x: mouseX - pos.x,
      y: mouseY - pos.y,
    });
    setSelectedFloorElementId(null);
  }

  // Start dragging a floor element (S.L., walkway, dock, etc.)
  function handleFloorElementMouseDown(elem, event) {
    if (!isDesignMode) return;
    event.stopPropagation();
    const mouseX = (event.clientX - pan.x) / zoom;
    const mouseY = (event.clientY - pan.y) / zoom;

    setActiveDragItem({ type: "floorElement", id: elem.id });
    setSelectedFloorElementId(elem.id);
    setDragOffset({
      x: mouseX - elem.x,
      y: mouseY - elem.y,
    });
  }

  // Add new floor element handler
  function handleAddFloorElement(newElement) {
    const viewCenterX = Math.round((-pan.x + 400) / zoom / GRID_SIZE) * GRID_SIZE;
    const viewCenterY = Math.round((-pan.y + 250) / zoom / GRID_SIZE) * GRID_SIZE;

    const elemWithPos = {
      ...newElement,
      id: `elem-${Date.now()}`,
      x: Math.max(40, viewCenterX),
      y: Math.max(40, viewCenterY),
    };

    setFloorElements((prev) => [...prev, elemWithPos]);
    setSelectedFloorElementId(elemWithPos.id);
    setHasUnsavedLayout(true);
    setIsAddElementModalOpen(false);
    toast.success(`Added ${newElement.name} to Warehouse Floor`);
  }

  // Delete floor element
  function handleDeleteFloorElement(elementId, event) {
    event?.stopPropagation();
    setFloorElements((prev) => prev.filter((el) => el.id !== elementId));
    if (selectedFloorElementId === elementId) setSelectedFloorElementId(null);
    setHasUnsavedLayout(true);
    toast.info("Floor Element Removed");
  }

  // Update floor element properties
  function handleUpdateFloorElement(updated) {
    setFloorElements((prev) => prev.map((el) => (el.id === updated.id ? updated : el)));
    setElementBeingEdited(null);
    setHasUnsavedLayout(true);
    toast.success("Updated Element Properties");
  }

  // Handle created rack from Add Rack modal
  function handleRackCreated({ rack, bins: newBins }) {
    setRacks((prev) => [rack, ...prev]);
    setBins((prev) => [...newBins, ...prev]);

    const viewCenterX = Math.round((-pan.x + 500) / zoom / GRID_SIZE) * GRID_SIZE;
    const viewCenterY = Math.round((-pan.y + 250) / zoom / GRID_SIZE) * GRID_SIZE;

    setRackPositions((prev) => ({
      ...prev,
      [rack.id]: {
        x: Math.max(40, viewCenterX),
        y: Math.max(40, viewCenterY),
        width: DEFAULT_RACK_WIDTH,
        height: DEFAULT_RACK_HEIGHT,
        orientation: "horizontal",
        aisle: "New Aisle",
      },
    }));

    setHasUnsavedLayout(true);
    setIsAddRackOpen(false);
    toast.success(`Rack ${rack.rack_code} and ${newBins.length} Bins Generated!`);
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[600px] border border-border/70 rounded-xl bg-card overflow-hidden shadow-sm">
      {/* 1. Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border/60 bg-muted/30">
        {/* Left: Warehouse Selector & Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Warehouse Dropdown */}
          <div className="flex items-center gap-1.5 bg-background border border-border/70 rounded-lg px-2.5 py-1 shadow-xs">
            <WarehouseIcon className="size-4 text-primary" />
            <span className="text-xs font-semibold text-muted-foreground">WH:</span>
            <AppSelect
              value={selectedWarehouseCode}
              onChange={(e) => setSelectedWarehouseCode(e.target.value)}
              className="h-7 border-none bg-transparent text-xs font-bold text-foreground focus:outline-none cursor-pointer"
            >
              {availableWarehouses.map((wh) => (
                <option key={wh.code} value={wh.code}>
                  {wh.code} {wh.name ? `— ${wh.name}` : ""}
                </option>
              ))}
            </AppSelect>
          </div>

          {/* Storage Location Filter */}
          {storageLocations.length > 0 && (
            <div className="flex items-center gap-1.5 bg-background border border-border/70 rounded-lg px-2.5 py-1 shadow-xs">
              <Building2 className="size-3.5 text-muted-foreground" />
              <AppSelect
                value={selectedLocationId}
                onChange={(e) => setSelectedLocationId(e.target.value)}
                className="h-7 border-none bg-transparent text-xs font-medium text-foreground focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Storage Locations ({storageLocations.length})</option>
                {storageLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.storage_location_name || loc.storage_location_code}
                  </option>
                ))}
              </AppSelect>
            </div>
          )}

          {/* Search Bar */}
          <div className="relative min-w-[13rem]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search by Rack, Bin, Material, S.L. Zone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs bg-background border-border/70"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            )}
          </div>

          {/* Occupancy Filter Chips */}
          <div className="hidden lg:flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/50 text-xs">
            <button
              type="button"
              onClick={() => setOccupancyFilter("ALL")}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors",
                occupancyFilter === "ALL" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              All Racks ({racks.length})
            </button>
            <button
              type="button"
              onClick={() => setOccupancyFilter("OCCUPIED")}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1.5",
                occupancyFilter === "OCCUPIED" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="size-2 rounded-full bg-blue-500" />
              Occupied
            </button>
            <button
              type="button"
              onClick={() => setOccupancyFilter("EMPTY")}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1.5",
                occupancyFilter === "EMPTY" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="size-2 rounded-full bg-emerald-500" />
              Empty
            </button>
          </div>
        </div>

        {/* Right: Layers Toggle, Mode Switcher & Save */}
        <div className="flex items-center gap-2">
          {/* Layer Visibility Filters */}
          <div className="hidden xl:flex items-center gap-1 bg-background border border-border/70 rounded-lg px-2 py-1 text-xs">
            <span className="text-[11px] font-bold text-muted-foreground mr-1 flex items-center gap-1">
              <Layers className="size-3" /> Layers:
            </span>
            <button
              type="button"
              onClick={() => setLayers((l) => ({ ...l, storageLocations: !l.storageLocations }))}
              className={cn(
                "px-2 py-0.5 rounded text-[11px] font-semibold border transition-all",
                layers.storageLocations ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300" : "opacity-40 border-transparent text-muted-foreground"
              )}
            >
              S.L. Zones
            </button>
            <button
              type="button"
              onClick={() => setLayers((l) => ({ ...l, walkways: !l.walkways }))}
              className={cn(
                "px-2 py-0.5 rounded text-[11px] font-semibold border transition-all",
                layers.walkways ? "bg-yellow-500/10 border-yellow-500/40 text-yellow-700 dark:text-yellow-300" : "opacity-40 border-transparent text-muted-foreground"
              )}
            >
              Walkways
            </button>
            <button
              type="button"
              onClick={() => setLayers((l) => ({ ...l, docksAndStaging: !l.docksAndStaging }))}
              className={cn(
                "px-2 py-0.5 rounded text-[11px] font-semibold border transition-all",
                layers.docksAndStaging ? "bg-blue-500/10 border-blue-500/40 text-blue-700 dark:text-blue-300" : "opacity-40 border-transparent text-muted-foreground"
              )}
            >
              Docks & Staging
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-0.5 bg-background border border-border/70 rounded-lg p-0.5 shadow-xs">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={handleZoomOut}
              title="Zoom Out"
            >
              <ZoomOut className="size-3.5" />
            </Button>
            <span className="text-[11px] font-semibold text-muted-foreground px-1.5 min-w-[2.5rem] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={handleZoomIn}
              title="Zoom In"
            >
              <ZoomIn className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={handleResetView}
              title="Reset View (100%)"
            >
              <RefreshCw className="size-3" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-primary hover:text-primary font-bold"
              onClick={handleFitToScreen}
              title="Fit Whole Warehouse Floor to Screen (Key: 0)"
            >
              <Maximize2 className="size-3.5" />
            </Button>
          </div>

          {/* Mode Switcher */}
          {canManageRacks && (
            <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/50">
              <Button
                type="button"
                variant={!isDesignMode ? "default" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs gap-1.5 font-semibold"
                onClick={() => {
                  setIsDesignMode(false);
                  setSelectedFloorElementId(null);
                }}
              >
                <Eye className="size-3.5" />
                View Map
              </Button>
              <Button
                type="button"
                variant={isDesignMode ? "default" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs gap-1.5 font-semibold"
                onClick={() => setIsDesignMode(true)}
              >
                <Pencil className="size-3.5" />
                Design Map
              </Button>
            </div>
          )}

          {/* Design Mode Toolbox Actions */}
          {isDesignMode && (
            <>
              {/* Add Floor Element Dropdown Button */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold bg-background"
                onClick={() => setIsAddElementModalOpen(true)}
              >
                <Plus className="size-3.5 text-primary" />
                Add Floor Element
              </Button>

              {/* Add Rack & Generate Bins */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold bg-background"
                onClick={() => setIsAddRackOpen(true)}
              >
                <LayoutGrid className="size-3.5 text-primary" />
                Add Rack & Bins
              </Button>

              {/* 1-Click: Generate Full Blueprint */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold text-primary border-primary/40 bg-primary/5 hover:bg-primary/10"
                onClick={handleGenerateBlueprint}
                title="Generate Standard Full Warehouse Blueprint with S.L. Zones, Aisles, and Docks"
              >
                <Sparkles className="size-3.5" />
                Auto-Blueprint
              </Button>

              {/* Save Layout Button */}
              <Button
                type="button"
                size="sm"
                disabled={!hasUnsavedLayout || savingLayout}
                className={cn(
                  "h-8 gap-1.5 text-xs font-semibold",
                  hasUnsavedLayout ? "bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse" : ""
                )}
                onClick={handleSaveLayout}
              >
                {savingLayout ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {savingLayout ? "Saving..." : hasUnsavedLayout ? "Save Layout *" : "Layout Saved"}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 2. Stats Bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/50 bg-background text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <LayoutGrid className="size-3.5 text-primary" />
            <strong className="text-foreground">{warehouseStats.totalRacks}</strong> Racks
          </span>
          <span className="flex items-center gap-1.5">
            <Boxes className="size-3.5 text-primary" />
            <strong className="text-foreground">{warehouseStats.totalBins}</strong> Bins Total
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-blue-500" />
            <strong className="text-foreground">{warehouseStats.occupiedBins}</strong> Occupied
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500" />
            <strong className="text-foreground">{warehouseStats.emptyBins}</strong> Empty
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            Utilization:
            <strong className={cn(
              warehouseStats.utilizationPct > 80 ? "text-amber-600" : "text-emerald-600"
            )}>
              {warehouseStats.utilizationPct}%
            </strong>
          </span>
          <span className="flex items-center gap-1.5 border-l pl-3 text-muted-foreground/80">
            <Layers className="size-3.5 text-emerald-600" />
            <strong>{floorElements.filter((e) => e.type === "storage_location").length}</strong> S.L. Zones
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground/80">
            <Footprints className="size-3.5 text-amber-600" />
            <strong>{floorElements.filter((e) => e.type === "walking_area").length}</strong> Walkways
          </span>
        </div>

        <div className="flex items-center gap-3">
          {isDesignMode ? (
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
              <Move className="size-3" />
              Design Mode: Drag elements & racks • Click on any zone to resize or edit
            </span>
          ) : (
            <span className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Info className="size-3" />
              Scroll wheel / trackpad to move &bull; Drag canvas to pan &bull; Arrow keys &bull; Click any rack to inspect
            </span>
          )}
        </div>
      </div>

      {/* 3. Main Interactive 2D Canvas */}
      <div
        ref={canvasRef}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={cn(
          "relative flex-1 w-full overflow-hidden select-none",
          isPanning ? "cursor-grabbing" : isDesignMode ? "cursor-default" : "cursor-grab",
          "bg-slate-50 dark:bg-slate-950"
        )}
        style={{
          backgroundImage: `
            radial-gradient(circle, rgba(148, 163, 184, 0.25) 1px, transparent 1px)
          `,
          backgroundSize: `${GRID_SIZE * zoom}px ${GRID_SIZE * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {loading ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/60 backdrop-blur-xs z-20">
            <Loader2 className="size-8 text-primary animate-spin" />
            <p className="text-sm font-medium text-foreground">Loading Warehouse Floor Map &amp; Layout...</p>
          </div>
        ) : null}

        {/* Scaled & Panned Canvas Viewport */}
        <div
          className="absolute origin-top-left transition-transform duration-75 ease-out"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
          }}
        >
          {/* Warehouse Floor Boundary Outline */}
          <div className="absolute inset-0 border-2 border-dashed border-border/80 rounded-3xl pointer-events-none">
            <div className="absolute top-4 left-6 flex items-center gap-2 bg-background/90 backdrop-blur-xs px-3 py-1.5 rounded-lg border border-border shadow-xs">
              <WarehouseIcon className="size-4 text-primary" />
              <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                {currentWarehouse?.name || currentWarehouse?.code || "Warehouse Floor Plan"}
              </span>
              <span className="text-[10px] text-muted-foreground">({CANVAS_WIDTH}m × {CANVAS_HEIGHT}m Grid)</span>
            </div>
          </div>

          {/* LAYER 1: STORAGE LOCATION (S.L.) ZONES */}
          {layers.storageLocations &&
            floorElements
              .filter((e) => e.type === "storage_location")
              .map((elem) => {
                const theme = COLOR_THEMES[elem.color] || COLOR_THEMES.emerald;
                const isSelected = selectedFloorElementId === elem.id && isDesignMode;

                // Count racks situated inside this zone
                const containedRacksCount = racks.filter((r) => {
                  const pos = rackPositions[r.id];
                  if (!pos) return false;
                  return (
                    pos.x >= elem.x &&
                    pos.x + (pos.width || DEFAULT_RACK_WIDTH) <= elem.x + elem.width &&
                    pos.y >= elem.y &&
                    pos.y + (pos.height || DEFAULT_RACK_HEIGHT) <= elem.y + elem.height
                  );
                }).length;

                return (
                  <div
                    key={elem.id}
                    data-floor-elem="true"
                    onMouseDown={(e) => handleFloorElementMouseDown(elem, e)}
                    className={cn(
                      "absolute rounded-2xl border-2 border-dashed p-3 transition-all duration-150 flex flex-col justify-between z-5",
                      theme.bg,
                      theme.border,
                      isSelected ? "ring-2 ring-primary ring-offset-2 shadow-xl z-25 cursor-move" : isDesignMode ? "cursor-move hover:ring-2 hover:ring-primary/40" : ""
                    )}
                    style={{
                      left: elem.x,
                      top: elem.y,
                      width: elem.width,
                      height: elem.height,
                    }}
                  >
                    {/* S.L. Zone Header */}
                    <div className="flex items-center justify-between gap-2 pointer-events-none">
                      <div className="flex items-center gap-2 bg-background/90 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-border shadow-xs pointer-events-auto">
                        <Layers className={cn("size-3.5", theme.text)} />
                        <span className="font-bold text-xs text-foreground tracking-tight">
                          [{elem.code || "S.L."}] {elem.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-medium">
                          • {containedRacksCount} Racks inside
                        </span>
                      </div>

                      {/* Design Actions */}
                      {isDesignMode && isSelected && (
                        <div className="flex items-center gap-1 bg-background/90 p-1 rounded-lg border border-border shadow-xs pointer-events-auto">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setElementBeingEdited(elem);
                            }}
                            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                            title="Edit Properties"
                          >
                            <Pencil className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFloorElement(elem.id, e)}
                            className="p-1 rounded text-destructive hover:bg-destructive/10"
                            title="Delete S.L. Zone"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* S.L. Zone Watermark */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none">
                      <span className="text-5xl font-black uppercase tracking-widest text-foreground">
                        {elem.code || elem.name}
                      </span>
                    </div>

                    {/* Resize Gripper in Design Mode */}
                    {isDesignMode && isSelected && (
                      <FloorElementResizeHandles
                        element={elem}
                        onChange={(updated) => {
                          setFloorElements((prev) =>
                            prev.map((el) => (el.id === updated.id ? updated : el))
                          );
                          setHasUnsavedLayout(true);
                        }}
                      />
                    )}
                  </div>
                );
              })}

          {/* LAYER 2: FLOOR WALKING AREAS & GANGWAYS */}
          {layers.walkways &&
            floorElements
              .filter((e) => e.type === "walking_area")
              .map((elem) => {
                const isVertical = elem.orientation === "vertical";
                const isSelected = selectedFloorElementId === elem.id && isDesignMode;

                return (
                  <div
                    key={elem.id}
                    data-floor-elem="true"
                    onMouseDown={(e) => handleFloorElementMouseDown(elem, e)}
                    className={cn(
                      "absolute rounded-lg border overflow-hidden transition-all duration-150 z-6 flex items-center justify-center",
                      "bg-yellow-500/10 border-yellow-500/60 shadow-xs",
                      isSelected ? "ring-2 ring-primary ring-offset-2 z-25 cursor-move" : isDesignMode ? "cursor-move hover:ring-2 hover:ring-primary/40" : ""
                    )}
                    style={{
                      left: elem.x,
                      top: elem.y,
                      width: elem.width,
                      height: elem.height,
                    }}
                  >
                    {/* Industrial Yellow/Black Safety Hatched Hazard Borders */}
                    <div
                      className="absolute inset-x-0 top-0 h-2 opacity-80 pointer-events-none"
                      style={{
                        background:
                          "repeating-linear-gradient(45deg, #eab308, #eab308 8px, #1e293b 8px, #1e293b 16px)",
                      }}
                    />
                    <div
                      className="absolute inset-x-0 bottom-0 h-2 opacity-80 pointer-events-none"
                      style={{
                        background:
                          "repeating-linear-gradient(45deg, #eab308, #eab308 8px, #1e293b 8px, #1e293b 16px)",
                      }}
                    />

                    {/* Walkway Content / Center Path Marker */}
                    <div className="flex flex-col items-center justify-center gap-1 px-2 text-center pointer-events-none">
                      <div className="flex items-center gap-1.5 text-yellow-700 dark:text-yellow-400 font-bold text-xs uppercase tracking-wider">
                        <Footprints className="size-4 animate-bounce" />
                        <span>{elem.name}</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        WALKING CLEARANCE • KEEP AISLE CLEAR
                      </span>
                    </div>

                    {/* Design Controls */}
                    {isDesignMode && isSelected && (
                      <div className="absolute top-2 right-2 flex items-center gap-1 bg-background/95 p-1 rounded-md border border-border shadow-xs pointer-events-auto">
                        <button
                          type="button"
                          onClick={(e) => handleRotateFloorElement(elem.id, e)}
                          className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                          title="Rotate 90°"
                        >
                          <RotateCw className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteFloorElement(elem.id, e)}
                          className="p-1 rounded text-destructive hover:bg-destructive/10"
                          title="Delete Walkway"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    )}

                    {isDesignMode && isSelected && (
                      <FloorElementResizeHandles
                        element={elem}
                        onChange={(updated) => {
                          setFloorElements((prev) =>
                            prev.map((el) => (el.id === updated.id ? updated : el))
                          );
                          setHasUnsavedLayout(true);
                        }}
                      />
                    )}
                  </div>
                );
              })}

          {/* LAYER 3: DOCKS, STAGING, AND OPERATIONAL STATIONS */}
          {layers.docksAndStaging &&
            floorElements
              .filter(
                (e) =>
                  e.type !== "storage_location" &&
                  e.type !== "walking_area"
              )
              .map((elem) => {
                const isSelected = selectedFloorElementId === elem.id && isDesignMode;

                // Render customized cards based on element type
                return (
                  <div
                    key={elem.id}
                    data-floor-elem="true"
                    onMouseDown={(e) => handleFloorElementMouseDown(elem, e)}
                    className={cn(
                      "absolute rounded-xl border-2 p-3 transition-all duration-150 z-7 flex flex-col justify-between",
                      elem.type === "dock_inbound" && "bg-emerald-500/10 border-emerald-500/80 shadow-emerald-500/10",
                      elem.type === "dock_outbound" && "bg-blue-500/10 border-blue-500/80 shadow-blue-500/10",
                      elem.type === "staging_area" && "bg-amber-500/10 border-amber-500/80 shadow-amber-500/10",
                      elem.type === "inspection_area" && "bg-cyan-500/10 border-cyan-500/80 shadow-cyan-500/10",
                      elem.type === "packing_station" && "bg-purple-500/10 border-purple-500/80 shadow-purple-500/10",
                      elem.type === "office" && "bg-slate-500/10 border-slate-500/80 shadow-slate-500/10",
                      elem.type === "pillar" && "bg-slate-800 border-slate-900 rounded-lg",
                      isSelected ? "ring-2 ring-primary ring-offset-2 z-25 cursor-move shadow-xl" : isDesignMode ? "cursor-move hover:ring-2 hover:ring-primary/40" : ""
                    )}
                    style={{
                      left: elem.x,
                      top: elem.y,
                      width: elem.width,
                      height: elem.height,
                    }}
                  >
                    {/* Element Header */}
                    <div className="flex items-center justify-between gap-1 pointer-events-none">
                      <div className="flex items-center gap-1.5 overflow-hidden">
                        {elem.type === "dock_inbound" && <Truck className="size-4 text-emerald-600 shrink-0" />}
                        {elem.type === "dock_outbound" && <Truck className="size-4 text-blue-600 shrink-0" />}
                        {elem.type === "staging_area" && <Boxes className="size-4 text-amber-600 shrink-0" />}
                        {elem.type === "inspection_area" && <ShieldCheck className="size-4 text-cyan-600 shrink-0" />}
                        {elem.type === "packing_station" && <PackageCheck className="size-4 text-purple-600 shrink-0" />}
                        {elem.type === "office" && <Building2 className="size-4 text-slate-600 shrink-0" />}
                        {elem.type === "pillar" && <Square className="size-3 text-slate-400 shrink-0" />}

                        <span className="font-bold text-xs text-foreground truncate">
                          {elem.name}
                        </span>
                      </div>

                      {/* Design Actions */}
                      {isDesignMode && isSelected && (
                        <div className="flex items-center gap-1 bg-background/95 p-1 rounded-md border border-border shadow-xs pointer-events-auto">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setElementBeingEdited(elem);
                            }}
                            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                            title="Edit Properties"
                          >
                            <Pencil className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFloorElement(elem.id, e)}
                            className="p-1 rounded text-destructive hover:bg-destructive/10"
                            title="Delete Element"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Specific Subtitle / Icon Watermark */}
                    <div className="text-[10px] text-muted-foreground/80 font-mono mt-1 pointer-events-none">
                      {elem.type === "dock_inbound" && "RECEIVING BAY • INWARD GOODS"}
                      {elem.type === "dock_outbound" && "SHIPPING BAY • OUTWARD DISPATCH"}
                      {elem.type === "staging_area" && "PALLET MARSHALLING & BUFFER"}
                      {elem.type === "inspection_area" && "QI QUALITY CONTROL WORKBENCH"}
                      {elem.type === "packing_station" && "PACKAGING, WEIGHING & BARCODES"}
                      {elem.type === "office" && "DISPATCH DESK & WMS CONTROL"}
                    </div>

                    {isDesignMode && isSelected && (
                      <FloorElementResizeHandles
                        element={elem}
                        onChange={(updated) => {
                          setFloorElements((prev) =>
                            prev.map((el) => (el.id === updated.id ? updated : el))
                          );
                          setHasUnsavedLayout(true);
                        }}
                      />
                    )}
                  </div>
                );
              })}

          {/* LAYER 4: RACKS & BINS */}
          {layers.racks &&
            displayedRacks.map((rack) => {
              const pos = rackPositions[rack.id] || {
                x: 540,
                y: 80,
                width: DEFAULT_RACK_WIDTH,
                height: DEFAULT_RACK_HEIGHT,
                orientation: "horizontal",
              };
              const metrics = rackMetrics[rack.id] || { totalBins: 0, occupiedCount: 0, emptyCount: 0, pct: 0 };
              const isDragging = activeDragItem?.type === "rack" && activeDragItem?.id === rack.id;
              const isVertical = pos.orientation === "vertical";

              const isFull = metrics.pct >= 80;
              const isPart = metrics.pct > 0 && metrics.pct < 80;
              const isEmpty = metrics.pct === 0;

              const cardBorderColor = isFull
                ? "border-amber-500/90 hover:border-amber-600 shadow-amber-500/10"
                : isPart
                ? "border-blue-500/90 hover:border-blue-600 shadow-blue-500/10"
                : "border-emerald-500/90 hover:border-emerald-600 shadow-emerald-500/10";

              const badgeBg = isFull
                ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                : isPart
                ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";

              return (
                <div
                  key={rack.id}
                  data-rack-item="true"
                  onMouseDown={(e) => handleRackMouseDown(rack.id, e)}
                  onClick={() => {
                    if (!isDesignMode && !hasMovedRef.current) {
                      setSelectedRackForElevation(rack);
                    }
                  }}
                  className={cn(
                    "absolute rounded-xl border-2 bg-card p-2 shadow-sm transition-all duration-150 flex flex-col justify-between z-10",
                    cardBorderColor,
                    isDesignMode ? "cursor-move ring-offset-2 hover:ring-2 hover:ring-primary/40" : "cursor-pointer hover:scale-[1.02] hover:shadow-md",
                    isDragging ? "opacity-70 scale-105 z-30 shadow-2xl ring-2 ring-primary" : ""
                  )}
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: pos.width || (isVertical ? DEFAULT_RACK_HEIGHT : DEFAULT_RACK_WIDTH),
                    height: pos.height || (isVertical ? DEFAULT_RACK_WIDTH : DEFAULT_RACK_HEIGHT),
                  }}
                >
                  {/* Rack Header: Code & Rotate Button */}
                  <div className="flex items-center justify-between gap-1 pointer-events-none">
                    <div className="flex items-center gap-1.5 overflow-hidden">
                      <span className="font-bold text-xs text-foreground tracking-tight truncate">
                        {rack.rack_code}
                      </span>
                      {pos.aisle && (
                        <span className="text-[10px] text-muted-foreground/70 hidden sm:inline">
                          • {pos.aisle}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 pointer-events-auto">
                      <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0", badgeBg)}>
                        {metrics.occupiedCount}/{metrics.totalBins}
                      </span>

                      {isDesignMode && (
                        <button
                          type="button"
                          onClick={(e) => handleRotateRack(rack.id, e)}
                          className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                          title="Rotate Rack"
                        >
                          <RotateCw className="size-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mini Shelf Level Visualization Lines */}
                  <div className="grid grid-cols-4 gap-1 my-1 pointer-events-none">
                    {[...Array(4)].map((_, i) => {
                      const shelfOccupied = metrics.occupiedCount > i * 4;
                      return (
                        <div
                          key={i}
                          className={cn(
                            "h-1.5 rounded-sm",
                            shelfOccupied
                              ? isFull
                                ? "bg-amber-500"
                                : "bg-blue-500"
                              : "bg-emerald-500/30 dark:bg-emerald-500/20"
                          )}
                          title={`Shelf ${i + 1}`}
                        />
                      );
                    })}
                  </div>

                  {/* Footer details */}
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground truncate pointer-events-none">
                    <span className="truncate">{rack.rack_name || "Standard Rack"}</span>
                    <span className="font-semibold text-foreground/80 shrink-0">{metrics.pct}%</span>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Floating Canvas Legend & Floor Info */}
        <div className="absolute bottom-3 left-3 bg-card/90 backdrop-blur-xs border border-border/70 rounded-xl p-3 shadow-md text-xs space-y-2 pointer-events-auto z-20 max-w-sm">
          <div className="text-[11px] font-bold text-foreground flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Compass className="size-3.5 text-primary" />
              Warehouse Blueprint Legend
            </span>
            <span className="text-[10px] text-muted-foreground">Interactive 2D</span>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-emerald-500/20 border border-emerald-500" />
              S.L. Zone / Empty Rack
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-blue-500 border border-blue-600" />
              Occupied Rack
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-yellow-500/30 border border-yellow-500" />
              Walking / Forklift Path
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-amber-500/30 border border-amber-500" />
              Staging / Buffer Area
            </span>
          </div>
        </div>

        {/* Floating Pan & Zoom HUD in Bottom-Right */}
        <div className="absolute bottom-3 right-3 flex flex-col items-end gap-2 pointer-events-auto z-20">
          {/* Directional Arrow Navigation Pad */}
          <div className="bg-card/95 backdrop-blur-xs border border-border/70 rounded-xl p-1.5 shadow-md flex flex-col items-center gap-0.5">
            <button
              type="button"
              onClick={() => handlePanBy(0, 120)}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Pan Up (ArrowUp)"
            >
              <ArrowUp className="size-3.5" />
            </button>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => handlePanBy(120, 0)}
                className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                title="Pan Left (ArrowLeft)"
              >
                <ArrowLeft className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFitToScreen}
                className="p-1.5 rounded-md hover:bg-muted text-primary hover:text-primary transition-colors font-bold cursor-pointer"
                title="Fit to Screen (Key: 0)"
              >
                <Maximize2 className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handlePanBy(-120, 0)}
                className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                title="Pan Right (ArrowRight)"
              >
                <ArrowRight className="size-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => handlePanBy(0, -120)}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Pan Down (ArrowDown)"
            >
              <ArrowDown className="size-3.5" />
            </button>
          </div>

          {/* Quick Zoom Bar */}
          <div className="flex items-center gap-1 bg-card/95 backdrop-blur-xs border border-border/70 rounded-xl p-1 shadow-md">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={handleZoomOut}
              title="Zoom Out (-)"
            >
              <ZoomOut className="size-3.5" />
            </Button>
            <button
              type="button"
              onClick={handleResetView}
              className="text-[11px] font-bold text-foreground px-1.5 py-0.5 rounded hover:bg-muted transition-colors min-w-[2.75rem] text-center"
              title="Reset to 100%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={handleZoomIn}
              title="Zoom in (+)"
            >
              <ZoomIn className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Subtle Horizontal & Vertical Scrollbar Indicators */}
        <div className="absolute right-1 top-2 bottom-2 w-1.5 bg-black/5 dark:bg-white/5 rounded-full pointer-events-none z-15 overflow-hidden">
          <div
            className="w-full bg-slate-400/60 dark:bg-slate-500/60 rounded-full transition-all duration-75"
            style={{
              height: `${Math.max(15, Math.min(100, (600 / (CANVAS_HEIGHT * zoom)) * 100))}%`,
              transform: `translateY(${Math.max(0, Math.min(450, (-pan.y / (CANVAS_HEIGHT * zoom)) * 500))}px)`,
            }}
          />
        </div>
        <div className="absolute bottom-1 left-2 right-2 h-1.5 bg-black/5 dark:bg-white/5 rounded-full pointer-events-none z-15 overflow-hidden">
          <div
            className="h-full bg-slate-400/60 dark:bg-slate-500/60 rounded-full transition-all duration-75"
            style={{
              width: `${Math.max(15, Math.min(100, (800 / (CANVAS_WIDTH * zoom)) * 100))}%`,
              transform: `translateX(${Math.max(0, Math.min(700, (-pan.x / (CANVAS_WIDTH * zoom)) * 800))}px)`,
            }}
          />
        </div>
      </div>

      {/* 4. Rack Elevation & Bin Matrix Drill-Down Modal */}
      {selectedRackForElevation && (
        <RackElevationModal
          rack={selectedRackForElevation}
          bins={bins.filter((b) => b.rack_id === selectedRackForElevation.id)}
          binStockMap={binStockMap}
          onClose={() => setSelectedRackForElevation(null)}
          onNavigateToBinStock={onNavigateToBinStock}
        />
      )}

      {/* 5. Add Rack & Generate Bins Modal */}
      {isAddRackOpen && (
        <AddRackWithBinsModal
          storageLocations={storageLocations}
          onClose={() => setIsAddRackOpen(false)}
          onCreated={handleRackCreated}
        />
      )}

      {/* 6. Add Floor Element Modal (S.L., Walkway, Dock, Staging, etc.) */}
      {isAddElementModalOpen && (
        <AddFloorElementModal
          storageLocations={storageLocations}
          onClose={() => setIsAddElementModalOpen(false)}
          onAdd={handleAddFloorElement}
        />
      )}

      {/* 7. Edit Floor Element Properties Modal */}
      {elementBeingEdited && (
        <EditFloorElementModal
          element={elementBeingEdited}
          storageLocations={storageLocations}
          onClose={() => setElementBeingEdited(null)}
          onSave={handleUpdateFloorElement}
        />
      )}
    </div>
  );
}

/** Resize Handles Component for Selected Floor Elements */
function FloorElementResizeHandles({ element, onChange }) {
  function handleResize(deltaW, deltaH, e) {
    e.stopPropagation();
    onChange({
      ...element,
      width: Math.max(60, Math.min(1200, element.width + deltaW)),
      height: Math.max(40, Math.min(1000, element.height + deltaH)),
    });
  }

  return (
    <div
      className="absolute bottom-1 right-1 flex items-center gap-1 bg-background/95 border border-border rounded px-1 py-0.5 shadow-xs text-[10px] text-muted-foreground pointer-events-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => handleResize(-GRID_SIZE * 2, 0, e)}
        className="px-1 hover:text-foreground font-bold"
        title="Decrease Width"
      >
        -W
      </button>
      <button
        type="button"
        onClick={(e) => handleResize(GRID_SIZE * 2, 0, e)}
        className="px-1 hover:text-foreground font-bold"
        title="Increase Width"
      >
        +W
      </button>
      <span className="text-border">|</span>
      <button
        type="button"
        onClick={(e) => handleResize(0, -GRID_SIZE * 2, e)}
        className="px-1 hover:text-foreground font-bold"
        title="Decrease Height"
      >
        -H
      </button>
      <button
        type="button"
        onClick={(e) => handleResize(0, GRID_SIZE * 2, e)}
        className="px-1 hover:text-foreground font-bold"
        title="Increase Height"
      >
        +H
      </button>
    </div>
  );
}

/** Rack Front Elevation & Bin Matrix Drill-Down Modal */
function RackElevationModal({ rack, bins, binStockMap, onClose, onNavigateToBinStock }) {
  const matrix = useMemo(() => {
    const levelMap = new Map();

    bins.forEach((bin, idx) => {
      const coords = parseBinCoordinates(bin.bin_code, idx, bins.length);
      const level = coords.level;
      if (!levelMap.has(level)) {
        levelMap.set(level, []);
      }
      levelMap.get(level).push({ bin, coords });
    });

    const sortedLevels = Array.from(levelMap.keys()).sort((a, b) => b.localeCompare(a));

    return sortedLevels.map((lvl) => {
      const rowBins = levelMap.get(lvl).sort((a, b) => a.coords.bay - b.coords.bay);
      return { level: lvl, bins: rowBins };
    });
  }, [bins]);

  const totalBins = bins.length;
  let occupiedBins = 0;
  bins.forEach((b) => {
    const stock = binStockMap.get(b.bin_code?.toUpperCase());
    if (stock && stock.totalAvailableQty > 0) occupiedBins++;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs animate-in fade-in-0">
      <div className="relative w-full max-w-4xl rounded-2xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-lg border border-primary/20">
              {rack.rack_code?.slice(0, 3)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-foreground">{rack.rack_code}</h2>
                <Badge variant="outline" className="text-xs">
                  {rack.rack_name || "Standard Rack"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Front Elevation View • {occupiedBins} of {totalBins} bins occupied (
                {totalBins > 0 ? Math.round((occupiedBins / totalBins) * 100) : 0}% utilization)
              </p>
            </div>
          </div>

          <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        {/* Modal Body: Elevation Matrix */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {matrix.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              No bins are currently assigned to this rack.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between border-b pb-2">
                <span>Shelf Level & Bin Matrix (Top Shelf to Ground)</span>
                <span>Click Any Bin to View Inventory</span>
              </div>

              {matrix.map((row) => (
                <div key={row.level} className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-muted flex items-center justify-center font-bold text-xs text-foreground shrink-0 border border-border">
                    {row.level}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-4 gap-2.5 flex-1">
                    {row.bins.map(({ bin }) => {
                      const stock = binStockMap.get(bin.bin_code?.toUpperCase());
                      const isOccupied = stock && stock.totalAvailableQty > 0;

                      return (
                        <div
                          key={bin.id}
                          onClick={() => {
                            onNavigateToBinStock?.(bin.bin_code);
                            onClose();
                          }}
                          className={cn(
                            "group relative p-3 rounded-xl border transition-all duration-150 cursor-pointer flex flex-col justify-between min-h-[5.5rem]",
                            isOccupied
                              ? "bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/60 hover:border-blue-400 hover:shadow-md"
                              : "bg-muted/20 border-border/60 hover:border-emerald-400 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/20"
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                              {bin.bin_code}
                            </span>
                            <span
                              className={cn(
                                "size-2 rounded-full",
                                isOccupied ? "bg-blue-500 animate-pulse" : "bg-emerald-500"
                              )}
                              title={isOccupied ? "Occupied" : "Empty"}
                            />
                          </div>

                          {isOccupied ? (
                            <div className="space-y-0.5 mt-1">
                              <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 truncate">
                                {stock.materialsList?.join(", ")}
                              </p>
                              <p className="text-[11px] text-muted-foreground font-medium">
                                Qty: <strong className="text-foreground">{stock.totalAvailableQty}</strong>
                              </p>
                            </div>
                          ) : (
                            <div className="text-[11px] text-muted-foreground/70 italic mt-1">
                              Empty Bin
                            </div>
                          )}

                          <div className="text-[10px] text-primary font-medium opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 mt-1">
                            View Stock <ChevronRight className="size-3" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-border bg-muted/20 text-xs text-muted-foreground">
          <span>{rack.description || "Standard warehouse storage rack"}</span>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

/** "Add Floor Element" Modal (S.L., Walking Area, Docks, Staging, QI, Packing) */
function AddFloorElementModal({ storageLocations = [], onClose, onAdd }) {
  const [selectedType, setSelectedType] = useState("storage_location");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [storageLocationId, setStorageLocationId] = useState(storageLocations[0]?.id || "");
  const [color, setColor] = useState("emerald");
  const [width, setWidth] = useState(500);
  const [height, setHeight] = useState(380);
  const [orientation, setOrientation] = useState("horizontal");

  // Presets based on selected type
  function handleSelectType(type) {
    setSelectedType(type);
    if (type === "storage_location") {
      const firstLoc = storageLocations[0];
      setName(firstLoc ? firstLoc.storage_location_name || firstLoc.storage_location_code : "Storage Location (S.L.)");
      setCode(firstLoc ? firstLoc.storage_location_code : "SL-01");
      setWidth(600);
      setHeight(420);
      setColor("emerald");
    } else if (type === "walking_area") {
      setName("Pedestrian & Forklift Walkway");
      setCode("WALKWAY-01");
      setWidth(120);
      setHeight(600);
      setOrientation("vertical");
      setColor("yellow");
    } else if (type === "dock_inbound") {
      setName("Inbound Receiving Dock");
      setCode("DOCK-IN-01");
      setWidth(260);
      setHeight(70);
      setColor("emerald");
    } else if (type === "dock_outbound") {
      setName("Outbound Dispatch Dock");
      setCode("DOCK-OUT-01");
      setWidth(260);
      setHeight(70);
      setColor("blue");
    } else if (type === "staging_area") {
      setName("Pallet Staging & Buffer Area");
      setCode("STAGE-01");
      setWidth(280);
      setHeight(180);
      setColor("amber");
    } else if (type === "inspection_area") {
      setName("Quality Inspection Desk (QI)");
      setCode("QI-01");
      setWidth(260);
      setHeight(140);
      setColor("cyan");
    } else if (type === "packing_station") {
      setName("Packing & Dispatch Station");
      setCode("PACK-01");
      setWidth(260);
      setHeight(160);
      setColor("purple");
    } else if (type === "office") {
      setName("Warehouse Office Cabin");
      setCode("OFFICE");
      setWidth(240);
      setHeight(140);
      setColor("slate");
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please Enter a Name");
      return;
    }

    onAdd({
      type: selectedType,
      name: name.trim(),
      code: code.trim().toUpperCase(),
      storageLocationId: selectedType === "storage_location" ? storageLocationId : null,
      color,
      width: Number(width),
      height: Number(height),
      orientation,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs animate-in fade-in-0">
      <div className="relative w-full max-w-xl rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        <form onSubmit={handleSubmit}>
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
            <div>
              <h2 className="text-base font-bold text-foreground">Add Floor Element</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Place Storage Location (S.L.) zones, walkways, docks, or operational areas on the map.
              </p>
            </div>
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onClose}>
              <X className="size-4" />
            </Button>
          </div>

          <div className="p-6 space-y-4">
            {/* Element Type Selector Grid */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Element Category</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectType("storage_location")}
                  className={cn(
                    "p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all",
                    selectedType === "storage_location"
                      ? "bg-emerald-500/10 border-emerald-500 ring-2 ring-emerald-500/30"
                      : "bg-muted/30 hover:bg-muted border-border"
                  )}
                >
                  <Layers className="size-4 text-emerald-600" />
                  <span className="font-bold text-xs">S.L. Zone</span>
                  <span className="text-[10px] text-muted-foreground">Storage Location</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectType("walking_area")}
                  className={cn(
                    "p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all",
                    selectedType === "walking_area"
                      ? "bg-yellow-500/10 border-yellow-500 ring-2 ring-yellow-500/30"
                      : "bg-muted/30 hover:bg-muted border-border"
                  )}
                >
                  <Footprints className="size-4 text-yellow-600" />
                  <span className="font-bold text-xs">Walkway</span>
                  <span className="text-[10px] text-muted-foreground">Floor Walking Area</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectType("dock_inbound")}
                  className={cn(
                    "p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all",
                    selectedType === "dock_inbound"
                      ? "bg-emerald-500/10 border-emerald-500 ring-2 ring-emerald-500/30"
                      : "bg-muted/30 hover:bg-muted border-border"
                  )}
                >
                  <Truck className="size-4 text-emerald-600" />
                  <span className="font-bold text-xs">Inbound Dock</span>
                  <span className="text-[10px] text-muted-foreground">Receiving Bay</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectType("staging_area")}
                  className={cn(
                    "p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all",
                    selectedType === "staging_area"
                      ? "bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/30"
                      : "bg-muted/30 hover:bg-muted border-border"
                  )}
                >
                  <Boxes className="size-4 text-amber-600" />
                  <span className="font-bold text-xs">Staging Buffer</span>
                  <span className="text-[10px] text-muted-foreground">Floor Buffer</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSelectType("dock_outbound")}
                  className={cn(
                    "p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all",
                    selectedType === "dock_outbound"
                      ? "bg-blue-500/10 border-blue-500 ring-2 ring-blue-500/30"
                      : "bg-muted/30 hover:bg-muted border-border"
                  )}
                >
                  <Truck className="size-4 text-blue-600" />
                  <span className="font-bold text-xs">Outbound Dock</span>
                  <span className="text-[10px] text-muted-foreground">Dispatch Bay</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectType("inspection_area")}
                  className={cn(
                    "p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all",
                    selectedType === "inspection_area"
                      ? "bg-cyan-500/10 border-cyan-500 ring-2 ring-cyan-500/30"
                      : "bg-muted/30 hover:bg-muted border-border"
                  )}
                >
                  <ShieldCheck className="size-4 text-cyan-600" />
                  <span className="font-bold text-xs">QI Station</span>
                  <span className="text-[10px] text-muted-foreground">Quality Check</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectType("packing_station")}
                  className={cn(
                    "p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all",
                    selectedType === "packing_station"
                      ? "bg-purple-500/10 border-purple-500 ring-2 ring-purple-500/30"
                      : "bg-muted/30 hover:bg-muted border-border"
                  )}
                >
                  <PackageCheck className="size-4 text-purple-600" />
                  <span className="font-bold text-xs">Packing Desk</span>
                  <span className="text-[10px] text-muted-foreground">Weigh & Label</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectType("office")}
                  className={cn(
                    "p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all",
                    selectedType === "office"
                      ? "bg-slate-500/10 border-slate-500 ring-2 ring-slate-500/30"
                      : "bg-muted/30 hover:bg-muted border-border"
                  )}
                >
                  <Building2 className="size-4 text-slate-600" />
                  <span className="font-bold text-xs">Cabin / Office</span>
                  <span className="text-[10px] text-muted-foreground">Manager Room</span>
                </button>
              </div>
            </div>

            {/* Element Name & Code */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Element Name</label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Raw Material S.L."
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Short Code</label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SL-RAW"
                  className="font-mono uppercase text-xs"
                />
              </div>
            </div>

            {/* If Storage Location, select linked SL */}
            {selectedType === "storage_location" && storageLocations.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Link to Database Storage Location (S.L.)
                </label>
                <AppSelect
                  value={storageLocationId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setStorageLocationId(id);
                    const found = storageLocations.find((l) => l.id === id);
                    if (found) {
                      setName(found.storage_location_name || found.storage_location_code);
                      setCode(found.storage_location_code);
                    }
                  }}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs font-medium text-foreground focus:outline-none"
                >
                  {storageLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.storage_location_name || loc.storage_location_code} ({loc.storage_location_code})
                    </option>
                  ))}
                </AppSelect>
              </div>
            )}

            {/* Dimensions */}
            <div className="grid grid-cols-3 gap-3 p-3 rounded-xl border border-border/70 bg-muted/20">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Width (px)</label>
                <Input
                  type="number"
                  step="20"
                  min="40"
                  max="1600"
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Height (px)</label>
                <Input
                  type="number"
                  step="20"
                  min="30"
                  max="1400"
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Theme Color</label>
                <AppSelect
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
                >
                  <option value="emerald">Emerald Green</option>
                  <option value="blue">Sky Blue</option>
                  <option value="amber">Amber / Orange</option>
                  <option value="yellow">Hazard Yellow</option>
                  <option value="purple">Purple</option>
                  <option value="cyan">Cyan / Teal</option>
                  <option value="slate">Industrial Slate</option>
                </AppSelect>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-3.5 border-t border-border bg-muted/30">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" className="gap-1.5 font-bold">
              <Plus className="size-3.5" />
              Add to Floor Map
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Edit Floor Element Properties Modal */
function EditFloorElementModal({ element, storageLocations = [], onClose, onSave }) {
  const [name, setName] = useState(element.name || "");
  const [code, setCode] = useState(elem.code || "");
  const [storageLocationId, setStorageLocationId] = useState(element.storageLocationId || "");
  const [color, setColor] = useState(element.color || "emerald");
  const [width, setWidth] = useState(element.width || 400);
  const [height, setHeight] = useState(element.height || 300);

  function handleSubmit(e) {
    e.preventDefault();
    onSave({
      ...element,
      name: name.trim(),
      code: code.trim().toUpperCase(),
      storageLocationId: element.type === "storage_location" ? storageLocationId : null,
      color,
      width: Number(width),
      height: Number(height),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs animate-in fade-in-0">
      <div className="relative w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
            <div>
              <h2 className="text-base font-bold text-foreground">Edit Floor Element</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Customize Label, Dimensions, and Color.</p>
            </div>
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onClose}>
              <X className="size-4" />
            </Button>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Name</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} className="text-xs" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Short Code</label>
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono text-xs" />
              </div>
            </div>

            {element.type === "storage_location" && storageLocations.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Linked Database Storage Location</label>
                <AppSelect
                  value={storageLocationId}
                  onChange={(e) => setStorageLocationId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs font-medium"
                >
                  <option value="">(None)</option>
                  {storageLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.storage_location_name || loc.storage_location_code} ({loc.storage_location_code})
                    </option>
                  ))}
                </AppSelect>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 p-3 rounded-xl border border-border/70 bg-muted/20">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Width (px)</label>
                <Input
                  type="number"
                  step="20"
                  min="40"
                  max="1600"
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Height (px)</label>
                <Input
                  type="number"
                  step="20"
                  min="30"
                  max="1400"
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Color</label>
                <AppSelect
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
                >
                  <option value="emerald">Emerald Green</option>
                  <option value="blue">Sky Blue</option>
                  <option value="amber">Amber</option>
                  <option value="yellow">Yellow</option>
                  <option value="purple">Purple</option>
                  <option value="cyan">Cyan</option>
                  <option value="slate">Slate</option>
                </AppSelect>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between px-6 py-3.5 border-t border-border bg-muted/30">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" className="gap-1.5 font-bold">
              <Check className="size-3.5" />
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** "Add Rack & Generate Bins" Modal ("Create Map / Make Map") */
function AddRackWithBinsModal({ storageLocations = [], onClose, onCreated }) {
  const [rackCode, setRackCode] = useState("");
  const [rackName, setRackName] = useState("");
  const [storageLocationId, setStorageLocationId] = useState(storageLocations[0]?.id || "");
  const [description, setDescription] = useState("");
  const [levelsCount, setLevelsCount] = useState(4);
  const [baysCount, setBaysCount] = useState(4);
  const [saving, setSaving] = useState(false);

  const levelsList = useMemo(() => {
    const letters = ["A", "B", "C", "D", "E", "F", "G", "H"];
    return letters.slice(0, Math.min(levelsCount, 8));
  }, [levelsCount]);

  const totalBinsCount = levelsList.length * baysCount;

  const sampleBins = useMemo(() => {
    const code = rackCode.trim().toUpperCase() || "RK01";
    const samples = [];
    levelsList.slice(0, 2).forEach((lvl) => {
      for (let bay = 1; bay <= Math.min(baysCount, 3); bay++) {
        samples.push(`BIN-${code}-${lvl}${String(bay).padStart(2, "0")}`);
      }
    });
    return samples;
  }, [rackCode, levelsList, baysCount]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!rackCode.trim()) {
      toast.error("Please Enter a Rack Code (e.g. RK-A01)");
      return;
    }
    if (!storageLocationId) {
      toast.error("Please Select a Storage Location");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        rack_code: rackCode.trim().toUpperCase(),
        rack_name: rackName.trim() || `Rack ${rackCode.trim().toUpperCase()}`,
        storage_location_id: storageLocationId,
        description: description.trim() || null,
        levels: levelsList,
        bays_per_level: Number(baysCount),
      };

      const res = await generateRackWithBins(payload);
      onCreated(res);
    } catch (err) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to generate rack and bins";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs animate-in fade-in-0">
      <div className="relative w-full max-w-xl rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        <form onSubmit={handleCreate}>
          <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
            <div>
              <h2 className="text-base font-bold text-foreground">Add Rack & Generate Bins</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Define rack dimensions to automatically create the rack and its matrix of storage bins.
              </p>
            </div>
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onClose}>
              <X className="size-4" />
            </Button>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Rack Code <span className="text-destructive">*</span>
                </label>
                <Input
                  required
                  placeholder="e.g. RK-A01"
                  value={rackCode}
                  onChange={(e) => setRackCode(e.target.value.toUpperCase())}
                  className="font-mono uppercase text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Rack Name</label>
                <Input
                  placeholder="e.g. Aisle 1 West"
                  value={rackName}
                  onChange={(e) => setRackName(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Storage Location <span className="text-destructive">*</span>
              </label>
              <AppSelect
                required
                value={storageLocationId}
                onChange={(e) => setStorageLocationId(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs font-medium text-foreground focus:outline-none"
              >
                <option value="">Select Storage Location</option>
                {storageLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.storage_location_name || loc.storage_location_code} ({loc.storage_location_code})
                  </option>
                ))}
              </AppSelect>
            </div>

            <div className="p-4 rounded-xl border border-border/80 bg-muted/20 space-y-3">
              <span className="text-xs font-bold text-foreground block">
                Matrix Dimensions ({totalBinsCount} Bins Total)
              </span>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium">
                    Number of Shelf Levels (A, B, C...)
                  </label>
                  <AppSelect
                    value={levelsCount}
                    onChange={(e) => setLevelsCount(Number(e.target.value))}
                    className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-semibold"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} Levels ({["A", "B", "C", "D", "E", "F", "G", "H"].slice(0, n).join(", ")})
                      </option>
                    ))}
                  </AppSelect>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium">
                    Positions / Bays per Level
                  </label>
                  <AppSelect
                    value={baysCount}
                    onChange={(e) => setBaysCount(Number(e.target.value))}
                    className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-semibold"
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} Bays ({Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, "0")).join(", ")})
                      </option>
                    ))}
                  </AppSelect>
                </div>
              </div>

              <div className="pt-2 border-t border-border/50 text-xs">
                <span className="text-[11px] text-muted-foreground">Sample Bins to Be Created:</span>
                <div className="flex flex-wrap gap-1.5 mt-1 font-mono text-[11px] text-primary">
                  {sampleBins.map((s) => (
                    <span key={s} className="px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20">
                      {s}
                    </span>
                  ))}
                  {totalBinsCount > sampleBins.length && (
                    <span className="text-muted-foreground self-center">
                      + {totalBinsCount - sampleBins.length} more...
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Description (Optional)</label>
              <Input
                placeholder="e.g. Standard 4-Tier Pallet Rack for Raw Materials"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between px-6 py-3.5 border-t border-border bg-muted/30">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving} className="gap-1.5 font-bold">
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              {saving ? "Generating..." : `Create Rack & Generate ${totalBinsCount} Bins`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
