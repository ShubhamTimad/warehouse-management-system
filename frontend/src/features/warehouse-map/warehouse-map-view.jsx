import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Boxes,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Download,
  Eye,
  Filter,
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
  Pencil,
  Plus,
  RefreshCw,
  RotateCw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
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

// Grid configuration
const GRID_SIZE = 20;
const CANVAS_WIDTH = 2400;
const CANVAS_HEIGHT = 1800;
const DEFAULT_RACK_WIDTH = 160;
const DEFAULT_RACK_HEIGHT = 70;

/** Parse level and position from bin code (e.g. BIN-01-A01 -> { level: 'A', bay: 1 }) */
function parseBinCoordinates(binCode, index = 0, totalBins = 16) {
  if (!binCode) return { level: `L${Math.floor(index / 4) + 1}`, bay: (index % 4) + 1 };
  const clean = String(binCode).trim().toUpperCase();

  // Pattern 1: ends with letter then 1-2 digits (e.g. -A01, -B04)
  const match1 = clean.match(/[-_]?([A-Z])(\d{1,2})$/);
  if (match1) {
    return { level: match1[1], bay: parseInt(match1[2], 10) };
  }

  // Pattern 2: ends with 2 numbers (e.g. -01-02)
  const match2 = clean.match(/[-_](\d{1,2})[-_](\d{1,2})$/);
  if (match2) {
    return { level: `L${parseInt(match2[1], 10)}`, bay: parseInt(match2[2], 10) };
  }

  // Fallback: 4 positions per level
  const cols = 4;
  const rowIdx = Math.floor(index / cols);
  const colIdx = (index % cols) + 1;
  const letters = ["A", "B", "C", "D", "E", "F", "G", "H"];
  return { level: letters[rowIdx] || `L${rowIdx + 1}`, bay: colIdx };
}

/** Automatically layout racks into neat aisles if no custom positions are saved */
function autoLayoutRacks(racks = []) {
  const layout = {};
  const racksPerCol = 4;
  const colSpacingX = 260; // horizontal spacing between aisle columns
  const rowSpacingY = 120; // vertical spacing between rack rows
  const startX = 80;
  const startY = 80;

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

  // Layout positions: { [rackId]: { x, y, width, height, orientation, aisle } }
  const [rackPositions, setRackPositions] = useState({});
  const [isDesignMode, setIsDesignMode] = useState(false);
  const [hasUnsavedLayout, setHasUnsavedLayout] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);

  // Search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [occupancyFilter, setOccupancyFilter] = useState("ALL"); // 'ALL' | 'EMPTY' | 'OCCUPIED'

  // Canvas Viewport (pan & zoom)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Dragging a rack in Design Mode
  const [draggingRackId, setDraggingRackId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Modals & Drill-downs
  const [selectedRackForElevation, setSelectedRackForElevation] = useState(null);
  const [isAddRackOpen, setIsAddRackOpen] = useState(false);

  const canvasRef = useRef(null);

  // Keep selectedWarehouseCode in sync with workspace dropdown
  useEffect(() => {
    if (activeWarehouseCode) {
      setSelectedWarehouseCode(activeWarehouseCode);
    }
  }, [activeWarehouseCode]);

  // Current warehouse object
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

      // Filter by current warehouse if warehouse is known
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

      // Load saved 2D layout coordinates
      let loadedLayout = null;
      if (whId) {
        try {
          const layoutRes = await getWarehouseMapLayout(whId);
          if (layoutRes?.racks && Object.keys(layoutRes.racks).length > 0) {
            loadedLayout = layoutRes.racks;
          }
        } catch {
          // fallback to localStorage
        }
      }

      if (!loadedLayout && whCode) {
        const local = localStorage.getItem(`wms_map_layout_${whCode}`);
        if (local) {
          try {
            loadedLayout = JSON.parse(local);
          } catch {
            loadedLayout = null;
          }
        }
      }

      // If no custom layout exists yet, auto-arrange into clean aisles
      const baseLayout = autoLayoutRacks(filteredRacks);
      const mergedLayout = { ...baseLayout, ...(loadedLayout || {}) };

      // Ensure every rack has coordinates
      filteredRacks.forEach((rk) => {
        if (!mergedLayout[rk.id]) {
          mergedLayout[rk.id] = baseLayout[rk.id] || {
            x: 80,
            y: 80,
            width: DEFAULT_RACK_WIDTH,
            height: DEFAULT_RACK_HEIGHT,
            orientation: "horizontal",
          };
        }
      });

      setRackPositions(mergedLayout);
      setHasUnsavedLayout(false);
    } catch (err) {
      toast.error("Failed to load warehouse map data");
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
      // Storage location filter
      if (selectedLocationId !== "ALL" && rack.storage_location_id !== selectedLocationId) {
        return false;
      }

      const m = rackMetrics[rack.id] || { totalBins: 0, occupiedCount: 0, emptyCount: 0 };

      // Occupancy filter
      if (occupancyFilter === "EMPTY" && m.occupiedCount > 0) return false;
      if (occupancyFilter === "OCCUPIED" && m.occupiedCount === 0) return false;

      // Search filter: check rack code, rack name, or contained bins / materials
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
        gridSettings: { gridSize: GRID_SIZE, canvasWidth: CANVAS_WIDTH, canvasHeight: CANVAS_HEIGHT },
      };

      if (currentWarehouse?.id) {
        await saveWarehouseMapLayout(currentWarehouse.id, payload);
      }
      if (currentWarehouse?.code) {
        localStorage.setItem(`wms_map_layout_${currentWarehouse.code}`, JSON.stringify(rackPositions));
      }

      setHasUnsavedLayout(false);
      toast.success("Map layout saved successfully!");
    } catch {
      toast.error("Failed to save layout to server (saved locally)");
    } finally {
      setSavingLayout(false);
    }
  }

  // Auto-arrange all racks into tidy aisles
  function handleAutoArrange() {
    const fresh = autoLayoutRacks(racks);
    setRackPositions(fresh);
    setHasUnsavedLayout(true);
    toast.info("Racks arranged into standard aisles. Click 'Save Layout' to keep.");
  }

  // Rotate rack between horizontal and vertical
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

  // Canvas Pan handlers
  function handleCanvasMouseDown(event) {
    // Only pan if clicking on empty canvas background (not on a rack)
    if (event.target === canvasRef.current || event.target.tagName === "svg" || event.target.classList.contains("map-canvas-bg")) {
      setIsPanning(true);
      setDragStart({ x: event.clientX - pan.x, y: event.clientY - pan.y });
    }
  }

  function handleCanvasMouseMove(event) {
    if (isPanning) {
      setPan({
        x: event.clientX - dragStart.x,
        y: event.clientY - dragStart.y,
      });
    } else if (draggingRackId && isDesignMode) {
      // Snap to GRID_SIZE
      const rawX = (event.clientX - pan.x) / zoom - dragOffset.x;
      const rawY = (event.clientY - pan.y) / zoom - dragOffset.y;
      const snappedX = Math.max(20, Math.min(CANVAS_WIDTH - 200, Math.round(rawX / GRID_SIZE) * GRID_SIZE));
      const snappedY = Math.max(20, Math.min(CANVAS_HEIGHT - 120, Math.round(rawY / GRID_SIZE) * GRID_SIZE));

      setRackPositions((prev) => ({
        ...prev,
        [draggingRackId]: {
          ...(prev[draggingRackId] || {}),
          x: snappedX,
          y: snappedY,
        },
      }));
      setHasUnsavedLayout(true);
    }
  }

  function handleCanvasMouseUp() {
    setIsPanning(false);
    setDraggingRackId(null);
  }

  // Start dragging a rack in Design Mode
  function handleRackMouseDown(rackId, event) {
    if (!isDesignMode) return;
    event.stopPropagation();
    const pos = rackPositions[rackId] || { x: 80, y: 80 };
    const mouseX = (event.clientX - pan.x) / zoom;
    const mouseY = (event.clientY - pan.y) / zoom;

    setDraggingRackId(rackId);
    setDragOffset({
      x: mouseX - pos.x,
      y: mouseY - pos.y,
    });
  }

  // Zoom controls
  function handleZoomIn() {
    setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))));
  }

  function handleZoomOut() {
    setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))));
  }

  function handleResetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  // Handle created rack from Add Rack modal
  function handleRackCreated({ rack, bins: newBins }) {
    setRacks((prev) => [rack, ...prev]);
    setBins((prev) => [...newBins, ...prev]);

    // Position new rack near top-center of current view
    const viewCenterX = Math.round((-pan.x + 300) / zoom / GRID_SIZE) * GRID_SIZE;
    const viewCenterY = Math.round((-pan.y + 200) / zoom / GRID_SIZE) * GRID_SIZE;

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
    toast.success(`Rack ${rack.rack_code} and ${newBins.length} bins generated!`);
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[600px] border border-border/70 rounded-xl bg-card overflow-hidden shadow-sm">
      {/* 1. Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border/60 bg-muted/30">
        {/* Left: Warehouse Selector & Location Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Warehouse Dropdown */}
          <div className="flex items-center gap-1.5 bg-background border border-border/70 rounded-lg px-2.5 py-1 shadow-xs">
            <WarehouseIcon className="size-4 text-primary" />
            <span className="text-xs font-semibold text-muted-foreground">WH:</span>
            <select
              value={selectedWarehouseCode}
              onChange={(e) => setSelectedWarehouseCode(e.target.value)}
              className="h-7 border-none bg-transparent text-xs font-bold text-foreground focus:outline-none cursor-pointer"
            >
              {availableWarehouses.map((wh) => (
                <option key={wh.code} value={wh.code}>
                  {wh.code} {wh.name ? `— ${wh.name}` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Storage Location Filter */}
          {storageLocations.length > 0 && (
            <div className="flex items-center gap-1.5 bg-background border border-border/70 rounded-lg px-2.5 py-1 shadow-xs">
              <Building2 className="size-3.5 text-muted-foreground" />
              <select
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
              </select>
            </div>
          )}

          {/* Search Bar */}
          <div className="relative min-w-[13rem]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search rack, bin (A01), material..."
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
          <div className="hidden sm:flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/50 text-xs">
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

        {/* Right: Mode Toggle (View / Design) & Actions */}
        <div className="flex items-center gap-2">
          {/* Zoom controls */}
          <div className="flex items-center gap-0.5 bg-background border border-border/70 rounded-lg p-0.5 shadow-xs">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={handleZoomOut}
              title="Zoom out"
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
              title="Zoom in"
            >
              <ZoomIn className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={handleResetView}
              title="Reset view (100%)"
            >
              <RefreshCw className="size-3" />
            </Button>
          </div>

          {/* Design Mode Toggle */}
          {canManageRacks && (
            <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/50">
              <Button
                type="button"
                variant={!isDesignMode ? "default" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs gap-1.5"
                onClick={() => setIsDesignMode(false)}
              >
                <Eye className="size-3.5" />
                View Map
              </Button>
              <Button
                type="button"
                variant={isDesignMode ? "default" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs gap-1.5"
                onClick={() => setIsDesignMode(true)}
              >
                <Pencil className="size-3.5" />
                Design Map
              </Button>
            </div>
          )}

          {/* Design Mode specific buttons */}
          {isDesignMode && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold"
                onClick={handleAutoArrange}
                title="Arrange racks into standard aisle columns"
              >
                <Grid className="size-3.5" />
                Auto-Arrange
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold"
                onClick={() => setIsAddRackOpen(true)}
              >
                <Plus className="size-3.5" />
                Add Rack & Bins
              </Button>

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
        </div>

        <div className="flex items-center gap-3">
          {isDesignMode ? (
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
              <Move className="size-3" />
              Design Mode: Drag racks to reposition • Click ↻ to rotate
            </span>
          ) : (
            <span className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Info className="size-3" />
              Click any rack to inspect shelf levels and bin contents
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
            <p className="text-sm font-medium text-foreground">Loading warehouse layout & bins...</p>
          </div>
        ) : displayedRacks.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-center p-6 z-10">
            <div className="size-14 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
              <LayoutGrid className="size-7" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">No racks found</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1">
                {racks.length === 0
                  ? "This warehouse does not have any racks configured yet. Click 'Add Rack & Bins' to create your first visual rack!"
                  : "No racks match your current search or filter criteria."}
              </p>
            </div>
            {canManageRacks && racks.length === 0 && (
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  setIsDesignMode(true);
                  setIsAddRackOpen(true);
                }}
              >
                <Plus className="size-4" />
                Add First Rack & Generate Bins
              </Button>
            )}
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
          {/* Warehouse Floor Boundary */}
          <div className="absolute inset-0 border-2 border-dashed border-border/70 rounded-2xl pointer-events-none">
            <div className="absolute top-3 left-4 text-xs font-bold text-muted-foreground/60 uppercase tracking-wider">
              {currentWarehouse?.name || currentWarehouse?.code || "Warehouse Floor Plan"}
            </div>
          </div>

          {/* Render All Racks */}
          {displayedRacks.map((rack) => {
            const pos = rackPositions[rack.id] || {
              x: 80,
              y: 80,
              width: DEFAULT_RACK_WIDTH,
              height: DEFAULT_RACK_HEIGHT,
              orientation: "horizontal",
            };
            const metrics = rackMetrics[rack.id] || { totalBins: 0, occupiedCount: 0, emptyCount: 0, pct: 0 };
            const isDragging = draggingRackId === rack.id;
            const isVertical = pos.orientation === "vertical";

            // Status color classes
            const isFull = metrics.pct >= 80;
            const isPart = metrics.pct > 0 && metrics.pct < 80;
            const isEmpty = metrics.pct === 0;

            const cardBorderColor = isFull
              ? "border-amber-500/80 hover:border-amber-600 shadow-amber-500/10"
              : isPart
              ? "border-blue-500/80 hover:border-blue-600 shadow-blue-500/10"
              : "border-emerald-500/80 hover:border-emerald-600 shadow-emerald-500/10";

            const badgeBg = isFull
              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              : isPart
              ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";

            return (
              <div
                key={rack.id}
                onMouseDown={(e) => handleRackMouseDown(rack.id, e)}
                onClick={() => {
                  if (!isDesignMode) {
                    setSelectedRackForElevation(rack);
                  }
                }}
                className={cn(
                  "absolute rounded-lg border-2 bg-card p-2 shadow-sm transition-all duration-150 flex flex-col justify-between",
                  cardBorderColor,
                  isDesignMode ? "cursor-move ring-offset-2 hover:ring-2 hover:ring-primary/40" : "cursor-pointer hover:scale-[1.02] hover:shadow-md",
                  isDragging ? "opacity-70 scale-105 z-30 shadow-xl ring-2 ring-primary" : "z-10"
                )}
                style={{
                  left: pos.x,
                  top: pos.y,
                  width: pos.width || (isVertical ? DEFAULT_RACK_HEIGHT : DEFAULT_RACK_WIDTH),
                  height: pos.height || (isVertical ? DEFAULT_RACK_WIDTH : DEFAULT_RACK_HEIGHT),
                }}
              >
                {/* Rack Header: Code & Rotate Button */}
                <div className="flex items-center justify-between gap-1">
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

                  <div className="flex items-center gap-1">
                    {/* Occupancy Badge */}
                    <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0", badgeBg)}>
                      {metrics.occupiedCount}/{metrics.totalBins}
                    </span>

                    {/* Rotate button in Design Mode */}
                    {isDesignMode && (
                      <button
                        type="button"
                        onClick={(e) => handleRotateRack(rack.id, e)}
                        className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                        title="Rotate Rack (Horizontal / Vertical)"
                      >
                        <RotateCw className="size-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Mini Shelf Level Visualization Lines */}
                <div className="grid grid-cols-4 gap-1 my-1">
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
                <div className="flex items-center justify-between text-[10px] text-muted-foreground truncate">
                  <span className="truncate">{rack.rack_name || "Standard Rack"}</span>
                  <span className="font-semibold text-foreground/80 shrink-0">{metrics.pct}%</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Floating Canvas Legend */}
        <div className="absolute bottom-3 left-3 bg-card/90 backdrop-blur-xs border border-border/70 rounded-lg p-2.5 shadow-sm text-xs space-y-1.5 pointer-events-auto z-20">
          <div className="text-[11px] font-bold text-foreground flex items-center gap-1">
            <Compass className="size-3 text-primary" />
            Rack Heatmap Legend
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-emerald-500 border border-emerald-600" />
              Empty (0%)
            </span>
            <span className="flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-blue-500 border border-blue-600" />
              Partially Full
            </span>
            <span className="flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-amber-500 border border-amber-600" />
              Nearly Full (80%+)
            </span>
          </div>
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
    </div>
  );
}

/** Rack Front Elevation & Bin Matrix Drill-Down Modal */
function RackElevationModal({ rack, bins, binStockMap, onClose, onNavigateToBinStock }) {
  // Group bins by parsed Level & Bay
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

    // Sort levels top-to-bottom (e.g. D, C, B, A or descending)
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
                <span>Click any bin to view inventory</span>
              </div>

              {matrix.map((row) => (
                <div key={row.level} className="flex items-center gap-3">
                  {/* Level Label Badge */}
                  <div className="size-9 rounded-lg bg-muted flex items-center justify-center font-bold text-xs text-foreground shrink-0 border border-border">
                    {row.level}
                  </div>

                  {/* Bin Cells for this Level */}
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
                          {/* Bin Code & Status */}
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

                          {/* Content summary */}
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

                          {/* Hover action prompt */}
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

/** "Add Rack & Generate Bins" Modal ("Create Map / Make Map") */
function AddRackWithBinsModal({ storageLocations = [], onClose, onCreated }) {
  const [rackCode, setRackCode] = useState("");
  const [rackName, setRackName] = useState("");
  const [storageLocationId, setStorageLocationId] = useState(storageLocations[0]?.id || "");
  const [description, setDescription] = useState("");
  const [levelsCount, setLevelsCount] = useState(4); // default 4 levels: A, B, C, D
  const [baysCount, setBaysCount] = useState(4); // default 4 bays: 01, 02, 03, 04
  const [saving, setSaving] = useState(false);

  // Generate levels list (e.g. ['A', 'B', 'C', 'D'])
  const levelsList = useMemo(() => {
    const letters = ["A", "B", "C", "D", "E", "F", "G", "H"];
    return letters.slice(0, Math.min(levelsCount, 8));
  }, [levelsCount]);

  const totalBinsCount = levelsList.length * baysCount;

  // Real-time preview sample bin codes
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
      toast.error("Please enter a Rack Code (e.g. RK-A01)");
      return;
    }
    if (!storageLocationId) {
      toast.error("Please select a Storage Location");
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
          {/* Header */}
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

          {/* Form Content */}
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
              <select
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
              </select>
            </div>

            {/* Shelf & Bay Dimensions */}
            <div className="p-4 rounded-xl border border-border/80 bg-muted/20 space-y-3">
              <span className="text-xs font-bold text-foreground block">
                Matrix Dimensions ({totalBinsCount} Bins Total)
              </span>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium">
                    Number of Shelf Levels (A, B, C...)
                  </label>
                  <select
                    value={levelsCount}
                    onChange={(e) => setLevelsCount(Number(e.target.value))}
                    className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-semibold"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} Levels ({["A", "B", "C", "D", "E", "F", "G", "H"].slice(0, n).join(", ")})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium">
                    Positions / Bays per Level
                  </label>
                  <select
                    value={baysCount}
                    onChange={(e) => setBaysCount(Number(e.target.value))}
                    className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-semibold"
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} Bays ({Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, "0")).join(", ")})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Sample Code Preview */}
              <div className="pt-2 border-t border-border/50 text-xs">
                <span className="text-[11px] text-muted-foreground">Sample Bins to be created:</span>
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
                placeholder="e.g. Standard 4-tier pallet rack for raw materials"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          {/* Footer Actions */}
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
