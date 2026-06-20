import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/auth-context";
import { ApiError, api } from "../lib/api";
import { hasAnyPermission, hasPermission, WORKSPACE_MODULES } from "../lib/permissions";
import type {
  BinTransferConfirmRequest,
  BinTransferCreateRequest,
  EmptyBinPublic,
  GoodsReceiptCreateRequest,
  GoodsReceiptFormOptionsPublic,
  ImportResult,
  InventoryQuantPublic,
  PlantTransferConfirmRequest,
  PlantTransferCreateRequest,
  WarehouseTaskScanResponse,
  PendingLabelItemPublic,
  PhysicalInventoryDocumentPublic,
  PhysicalInventoryItemPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
  WarehouseLabelPublic,
  WarehouseTaskPublic,
} from "../types/api";

const WORKSPACE_PAGE_KEYS = [
  "overview",
  "goods-receipts",
  "label-print",
  "reprint",
  "putaway",
  "stock-view",
  "empty-bins",
  "bin-transfer",
  "plant-transfer",
  "storage-location-transfer",
  "issue-documents",
  "issue-execution",
  "return-reservation",
  "return-order",
  "supplier-return",
  "physical-documents",
  "physical-counts",
] as const;

type WorkspacePageKey = (typeof WORKSPACE_PAGE_KEYS)[number];
type WorkspaceTab = "overview" | "inbound" | "stock" | "transfer" | "issue" | "return" | "physical";
type FlashState = { type: "success" | "error"; text: string } | null;
type MenuGroupKey = "overview" | Exclude<WorkspaceTab, "overview">;

interface WorkspaceMenuItem {
  key: WorkspacePageKey;
  label: string;
  hint: string;
  pageKey: WorkspacePageKey;
  visible: boolean;
  badge?: number | string;
}

interface WorkspaceMenuGroup {
  key: MenuGroupKey;
  label: string;
  hint: string;
  visible: boolean;
  badge?: number | string;
  items: WorkspaceMenuItem[];
}

interface WorkspacePageMeta {
  groupKey: MenuGroupKey;
  title: string;
  description: string;
}

interface GoodsReceiptLineDraft {
  rowKey: string;
  material_code: string;
  material_name: string;
  material_description: string;
  base_uom: string;
  material_group: string;
  is_batch_managed: boolean;
  is_serial_managed: boolean;
  batch_code: string;
  su_no: string;
  from_bin_code: string;
  quantity: string;
  uom: string;
  movement_code: string;
  item_text: string;
}

interface GoodsReceiptFormState {
  document_no: string;
  posting_date: string;
  document_date: string;
  plant_code: string;
  warehouse_code: string;
  supplier_code: string;
  po_reference_no: string;
  remarks: string;
  items: GoodsReceiptLineDraft[];
}

interface OccupiedBinSummary {
  key: string;
  binCode: string;
  warehouseCode: string;
  storageTypeCode: string;
  stockPositions: number;
  materialCount: number;
}

interface LabelPrintTarget {
  documentNo: string;
  itemId: string;
  lineNo: string;
  materialCode: string;
  materialName: string;
  batchCode: string | null;
  suNo: string | null;
  quantity: string;
  uom: string;
  poNumber: string;
  requestedBy: string;
  supplierCode: string;
  supplierName: string;
  grDate: string;
  labelDate: string;
  labelTime: string;
  qrPayload: string;
}

const WORKSPACE_PAGE_META: Record<WorkspacePageKey, WorkspacePageMeta> = {
  overview: {
    groupKey: "overview",
    title: "Operational command center",
    description: "Use the collapsible sidebar to open each warehouse page directly based on role permissions.",
  },
  "goods-receipts": {
    groupKey: "inbound",
    title: "Goods Received List",
    description: "Review GR documents posted against PO with movement type 101 before label print and PutAway.",
  },
  "label-print": {
    groupKey: "inbound",
    title: "Label Print",
    description: "Print warehouse labels directly from the selected goods received item.",
  },
  reprint: {
    groupKey: "inbound",
    title: "Label Reprint",
    description: "Submit controlled reprints only when the original label is missing, damaged, or unreadable.",
  },
  putaway: {
    groupKey: "inbound",
    title: "PutAway",
    description: "Move received goods from the receiving area to the proper warehouse storage bin.",
  },
  "stock-view": {
    groupKey: "stock",
    title: "Stock Available in Bin",
    description: "Review stock that becomes available in the bin after PutAway confirmation.",
  },
  "empty-bins": {
    groupKey: "stock",
    title: "Empty Bins",
    description: "Inspect free warehouse bins and open capacity across the active plant and warehouse structure.",
  },
  "bin-transfer": {
    groupKey: "transfer",
    title: "Bin to Bin Transfer",
    description: "Search stock by material, select source stock, and move quantity from one warehouse bin to another.",
  },
  "plant-transfer": {
    groupKey: "transfer",
    title: "Plant to Plant Transfer",
    description: "Search stock by material, select destination plant bin, and move quantity across plants.",
  },
  "storage-location-transfer": {
    groupKey: "transfer",
    title: "Storage Location Transfer",
    description: "Track the planned storage-location-to-storage-location transfer flow while backend support is pending.",
  },
  "issue-documents": {
    groupKey: "issue",
    title: "Issue Against Reservation / Order",
    description: "Review warehouse demand documents and create issue tasks from reservations or order demand.",
  },
  "issue-execution": {
    groupKey: "issue",
    title: "Issue Execution",
    description: "Confirm picks from source bins and complete issue tasks from the desktop operator view.",
  },
  "return-reservation": {
    groupKey: "return",
    title: "Return Against Reservation",
    description: "Review reservation return documents currently exposed by the operations API.",
  },
  "return-order": {
    groupKey: "return",
    title: "Return Against Order",
    description: "Review order return documents and their current warehouse processing status.",
  },
  "supplier-return": {
    groupKey: "return",
    title: "Supplier Return",
    description: "Review vendor return documents raised against received stock.",
  },
  "physical-documents": {
    groupKey: "physical",
    title: "Physical Inventory Documents",
    description: "Open physical inventory sessions and review count readiness across warehouses.",
  },
  "physical-counts": {
    groupKey: "physical",
    title: "Physical Count & Verify",
    description: "Count stock, review variances, and verify physical inventory items from the desktop drawer.",
  },
};

function isWorkspacePageKey(value: string | null): value is WorkspacePageKey {
  return value !== null && (WORKSPACE_PAGE_KEYS as readonly string[]).includes(value);
}

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString();
}

function formatTime(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function readMetaText(meta: Record<string, unknown> | null | undefined, key: string): string | null {
  const value = meta?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function buildLabelQrMatrix(value: string, size = 25): boolean[][] {
  const matrix = Array.from({ length: size }, () => Array.from({ length: size }, () => false));

  const placeFinder = (top: number, left: number) => {
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        const border = row === 0 || row === 6 || col === 0 || col === 6;
        const center = row >= 2 && row <= 4 && col >= 2 && col <= 4;
        matrix[top + row][left + col] = border || center;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const inFinderZone =
        (row < 8 && col < 8) ||
        (row < 8 && col >= size - 8) ||
        (row >= size - 8 && col < 8);
      if (inFinderZone) {
        continue;
      }

      const bit =
        (((hash >>> ((row + col) % 24)) & 1) ^
          ((row * 13 + col * 7 + value.length) % 2) ^
          ((row * col) % 3 === 0 ? 1 : 0)) === 1;
      matrix[row][col] = bit;
    }
  }

  return matrix;
}

function LabelQrPreview({ value }: { value: string }) {
  const matrix = buildLabelQrMatrix(value);
  return (
    <svg viewBox={`0 0 ${matrix.length} ${matrix.length}`} role="img" aria-label="Label QR preview">
      <rect width={matrix.length} height={matrix.length} fill="#ffffff" />
      {matrix.flatMap((row, rowIndex) =>
        row.map((cell, columnIndex) =>
          cell ? (
            <rect
              key={`${rowIndex}-${columnIndex}`}
              x={columnIndex}
              y={rowIndex}
              width={1}
              height={1}
              fill="#101018"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

function renderError(caught: unknown, fallback: string): string {
  if (caught instanceof ApiError) {
    return caught.message;
  }

  if (caught instanceof Error) {
    return caught.message;
  }

  return fallback;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function normalizeStatus(status: string | null | undefined): string {
  if (!status) {
    return "Unknown";
  }

  return status.replace(/_/g, " ");
}

function statusTone(status: string | null | undefined): "success" | "warning" | "danger" | "active" | "neutral" {
  const normalized = (status ?? "").toLowerCase();

  if (
    normalized.includes("completed") ||
    normalized.includes("verified") ||
    normalized.includes("stored") ||
    normalized.includes("counted") ||
    normalized.includes("active")
  ) {
    return "success";
  }

  if (normalized.includes("open") || normalized.includes("in_progress") || normalized.includes("created")) {
    return "active";
  }

  if (normalized.includes("pending") || normalized.includes("partial") || normalized.includes("draft")) {
    return "warning";
  }

  if (normalized.includes("blocked") || normalized.includes("cancel") || normalized.includes("error")) {
    return "danger";
  }

  return "neutral";
}

function StatusBadge({ status }: { status: string | null | undefined }) {
  return <span className={`status-badge status-badge--${statusTone(status)}`}>{normalizeStatus(status)}</span>;
}

function todayInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

function createGoodsReceiptLine(rowKey: string): GoodsReceiptLineDraft {
  return {
    rowKey,
    material_code: "",
    material_name: "",
    material_description: "",
    base_uom: "",
    material_group: "",
    is_batch_managed: false,
    is_serial_managed: false,
    batch_code: "",
    su_no: "",
    from_bin_code: "",
    quantity: "",
    uom: "EA",
    movement_code: "WMSD-101",
    item_text: "",
  };
}

function createGoodsReceiptFormState(): GoodsReceiptFormState {
  const today = todayInputValue();
  return {
    document_no: "",
    posting_date: today,
    document_date: today,
    plant_code: "",
    warehouse_code: "",
    supplier_code: "",
    po_reference_no: "",
    remarks: "",
    items: [createGoodsReceiptLine(`line-${Date.now()}`)],
  };
}

export function WarehouseWorkspacePage() {
  const auth = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = auth.permissions;
  const [flash, setFlash] = useState<FlashState>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Record<MenuGroupKey, boolean>>({
    overview: true,
    inbound: true,
    stock: false,
    transfer: false,
    issue: false,
    return: false,
    physical: false,
  });

  const [goodsReceipts, setGoodsReceipts] = useState<WarehouseDocumentPublic[]>([]);
  const [selectedGoodsReceipt, setSelectedGoodsReceipt] = useState<WarehouseDocumentPublic | null>(null);
  const [goodsReceiptItems, setGoodsReceiptItems] = useState<WarehouseDocumentItemPublic[]>([]);
  const [selectedGoodsReceiptItem, setSelectedGoodsReceiptItem] = useState<WarehouseDocumentItemPublic | null>(null);
  const [goodsReceiptImportFile, setGoodsReceiptImportFile] = useState<File | null>(null);
  const [goodsReceiptImportResult, setGoodsReceiptImportResult] = useState<ImportResult | null>(null);
  const [goodsReceiptImportInputKey, setGoodsReceiptImportInputKey] = useState(0);
  const [isGoodsReceiptCreateOpen, setIsGoodsReceiptCreateOpen] = useState(false);
  const [goodsReceiptFormOptions, setGoodsReceiptFormOptions] = useState<GoodsReceiptFormOptionsPublic | null>(null);
  const [goodsReceiptForm, setGoodsReceiptForm] = useState<GoodsReceiptFormState>(() => createGoodsReceiptFormState());
  const [pendingPrintItems, setPendingPrintItems] = useState<PendingLabelItemPublic[]>([]);
  const [selectedPrintItem, setSelectedPrintItem] = useState<PendingLabelItemPublic | null>(null);
  const [printCopies, setPrintCopies] = useState(1);
  const [printerName, setPrinterName] = useState("");
  const [isLabelPreviewOpen, setIsLabelPreviewOpen] = useState(false);
  const [labelPreviewStamp, setLabelPreviewStamp] = useState<string | null>(null);

  const [labels, setLabels] = useState<WarehouseLabelPublic[]>([]);
  const [selectedLabel, setSelectedLabel] = useState<WarehouseLabelPublic | null>(null);
  const [reprintCopies, setReprintCopies] = useState(1);
  const [reprintReason, setReprintReason] = useState("");

  const [issueOrders, setIssueOrders] = useState<WarehouseDocumentPublic[]>([]);
  const [issueReservations, setIssueReservations] = useState<WarehouseDocumentPublic[]>([]);
  const [selectedIssueDocument, setSelectedIssueDocument] = useState<WarehouseDocumentPublic | null>(null);
  const [tasks, setTasks] = useState<WarehouseTaskPublic[]>([]);
  const [selectedTask, setSelectedTask] = useState<WarehouseTaskPublic | null>(null);
  const [taskPriority, setTaskPriority] = useState("MEDIUM");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [putawayConfirmQty, setPutawayConfirmQty] = useState("");
  const [putawayStorageUnitId, setPutawayStorageUnitId] = useState("");
  const [putawayDestinationBinId, setPutawayDestinationBinId] = useState("");
  const [putawayDestinationBinCode, setPutawayDestinationBinCode] = useState("");
  const [putawayDestinationBinInput, setPutawayDestinationBinInput] = useState("");
  const [putawayFeedback, setPutawayFeedback] = useState<FlashState>(null);
  const [issueConfirmQty, setIssueConfirmQty] = useState("");
  const [issueStorageUnitId, setIssueStorageUnitId] = useState("");

  const [inventoryQuants, setInventoryQuants] = useState<InventoryQuantPublic[]>([]);
  const [emptyBins, setEmptyBins] = useState<EmptyBinPublic[]>([]);

  const [physicalDocs, setPhysicalDocs] = useState<PhysicalInventoryDocumentPublic[]>([]);
  const [selectedPhysicalDoc, setSelectedPhysicalDoc] = useState<PhysicalInventoryDocumentPublic | null>(null);
  const [physicalItems, setPhysicalItems] = useState<PhysicalInventoryItemPublic[]>([]);
  const [selectedPhysicalItem, setSelectedPhysicalItem] = useState<PhysicalInventoryItemPublic | null>(null);
  const [countedQty, setCountedQty] = useState("");
  const [countRemarks, setCountRemarks] = useState("");
  const [verifyRemarks, setVerifyRemarks] = useState("");

  const [returnOrders, setReturnOrders] = useState<WarehouseDocumentPublic[]>([]);
  const [returnReservations, setReturnReservations] = useState<WarehouseDocumentPublic[]>([]);
  const [supplierReturns, setSupplierReturns] = useState<WarehouseDocumentPublic[]>([]);
  const [binTransfers, setBinTransfers] = useState<WarehouseDocumentPublic[]>([]);
  const [plantTransfers, setPlantTransfers] = useState<WarehouseDocumentPublic[]>([]);
  const [selectedBinTransfer, setSelectedBinTransfer] = useState<WarehouseDocumentPublic | null>(null);
  const [selectedBinTransferItems, setSelectedBinTransferItems] = useState<WarehouseDocumentItemPublic[]>([]);
  const [binTransferMaterialQuery, setBinTransferMaterialQuery] = useState("");
  const [selectedBinTransferQuantId, setSelectedBinTransferQuantId] = useState("");
  const [binTransferQuantity, setBinTransferQuantity] = useState("");
  const [binTransferFromBinCode, setBinTransferFromBinCode] = useState("");
  const [binTransferToBinCode, setBinTransferToBinCode] = useState("");
  const [binTransferReferenceNo, setBinTransferReferenceNo] = useState("");
  const [binTransferRemarks, setBinTransferRemarks] = useState("");
  const [binTransferFeedback, setBinTransferFeedback] = useState<FlashState>(null);
  const [selectedPlantTransfer, setSelectedPlantTransfer] = useState<WarehouseDocumentPublic | null>(null);
  const [selectedPlantTransferItems, setSelectedPlantTransferItems] = useState<WarehouseDocumentItemPublic[]>([]);
  const [plantTransferMaterialQuery, setPlantTransferMaterialQuery] = useState("");
  const [selectedPlantTransferQuantId, setSelectedPlantTransferQuantId] = useState("");
  const [plantTransferQuantity, setPlantTransferQuantity] = useState("");
  const [plantTransferFromBinCode, setPlantTransferFromBinCode] = useState("");
  const [plantTransferToBinCode, setPlantTransferToBinCode] = useState("");
  const [plantTransferReferenceNo, setPlantTransferReferenceNo] = useState("");
  const [plantTransferRemarks, setPlantTransferRemarks] = useState("");
  const [plantTransferFeedback, setPlantTransferFeedback] = useState<FlashState>(null);

  const canViewLabels = hasPermission(permissions, "warehouse_ops.labels.view");
  const canPrintLabels = hasPermission(permissions, "warehouse_ops.labels.print");
  const canReprintLabels = hasPermission(permissions, "warehouse_ops.labels.reprint");
  const canViewTasks = hasPermission(permissions, "warehouse_ops.tasks.view");
  const canScanTasks = hasPermission(permissions, "warehouse_ops.tasks.scan");
  const canConfirmTasks = hasPermission(permissions, "warehouse_ops.tasks.confirm");
  const canViewInventory = hasPermission(permissions, "warehouse_ops.inventory.view");
  const canViewPhysical = hasPermission(permissions, "warehouse_ops.physical_inventory.view");
  const canCountPhysical = hasPermission(permissions, "warehouse_ops.physical_inventory.count");
  const canVerifyPhysical = hasPermission(permissions, "warehouse_ops.physical_inventory.verify");

  const availableModules = useMemo(
    () =>
      WORKSPACE_MODULES.filter((module) =>
        hasAnyPermission(
          permissions,
          module.permissions.length ? module.permissions : ["warehouse_ops.tasks.view"],
        ),
      ),
    [permissions],
  );

  const putawayTasks = useMemo(
    () => tasks.filter((task) => task.task_type === "PUTAWAY"),
    [tasks],
  );

  const issueExecutionTasks = useMemo(
    () => tasks.filter((task) => task.task_type !== "PUTAWAY"),
    [tasks],
  );

  const activePutawayTask = useMemo(
    () => (selectedTask?.task_type === "PUTAWAY" ? selectedTask : putawayTasks[0] ?? null),
    [putawayTasks, selectedTask],
  );

  const activeIssueTask = useMemo(
    () => (selectedTask && selectedTask.task_type !== "PUTAWAY" ? selectedTask : issueExecutionTasks[0] ?? null),
    [issueExecutionTasks, selectedTask],
  );

  const availablePutawayBins = useMemo(() => {
    if (!activePutawayTask?.warehouse_code) {
      return emptyBins;
    }

    const sameWarehouseBins = emptyBins.filter((bin) => bin.warehouse_code === activePutawayTask.warehouse_code);
    return sameWarehouseBins.length > 0 ? sameWarehouseBins : emptyBins;
  }, [activePutawayTask?.warehouse_code, emptyBins]);

  const selectedPutawayBin = useMemo(
    () =>
      emptyBins.find((bin) => bin.bin_id === putawayDestinationBinId) ??
      emptyBins.find((bin) => bin.bin_code === putawayDestinationBinCode) ??
      null,
    [emptyBins, putawayDestinationBinCode, putawayDestinationBinId],
  );

  const selectedBinTransferQuant = useMemo(
    () => inventoryQuants.find((quant) => quant.id === selectedBinTransferQuantId) ?? null,
    [inventoryQuants, selectedBinTransferQuantId],
  );

  const selectedPlantTransferQuant = useMemo(
    () => inventoryQuants.find((quant) => quant.id === selectedPlantTransferQuantId) ?? null,
    [inventoryQuants, selectedPlantTransferQuantId],
  );

  const goodsReceiptPlants = goodsReceiptFormOptions?.plants ?? [];
  const goodsReceiptSuppliers = goodsReceiptFormOptions?.suppliers ?? [];
  const goodsReceiptMaterials = goodsReceiptFormOptions?.materials ?? [];
  const goodsReceiptWarehouses = useMemo(
    () =>
      (goodsReceiptFormOptions?.warehouses ?? []).filter(
        (warehouse) =>
          !goodsReceiptForm.plant_code ||
          warehouse.plant_code === goodsReceiptForm.plant_code,
      ),
    [goodsReceiptForm.plant_code, goodsReceiptFormOptions?.warehouses],
  );
  const goodsReceiptBins = useMemo(
    () =>
      (goodsReceiptFormOptions?.bins ?? []).filter(
        (bin) =>
          (!goodsReceiptForm.plant_code || bin.plant_code === goodsReceiptForm.plant_code) &&
          (!goodsReceiptForm.warehouse_code || bin.warehouse_code === goodsReceiptForm.warehouse_code),
      ),
    [goodsReceiptForm.plant_code, goodsReceiptForm.warehouse_code, goodsReceiptFormOptions?.bins],
  );
  const goodsReceiptMaterialMap = useMemo(
    () => new Map(goodsReceiptMaterials.map((material) => [material.material_code, material])),
    [goodsReceiptMaterials],
  );

  const transferSourceCandidates = useMemo(() => {
    const normalizedQuery = binTransferMaterialQuery.trim().toLowerCase();
    const candidates = inventoryQuants
      .filter((quant) => quant.bin_code && Number.parseFloat(quant.available_qty) > 0)
      .sort((left, right) => {
        const codeCompare = left.material_code.localeCompare(right.material_code);
        if (codeCompare !== 0) {
          return codeCompare;
        }

        return Number.parseFloat(right.available_qty) - Number.parseFloat(left.available_qty);
      });

    if (!normalizedQuery) {
      return candidates.slice(0, 8);
    }

    const exactCodeMatches = candidates.filter((quant) => quant.material_code.toLowerCase() === normalizedQuery);
    const partialMatches = candidates.filter((quant) => {
      const haystack = [
        quant.material_code,
        quant.material_name,
        quant.bin_code ?? "",
        quant.batch_code ?? "",
        quant.su_no ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });

    return [...exactCodeMatches, ...partialMatches.filter((quant) => quant.material_code.toLowerCase() !== normalizedQuery)]
      .filter((quant, index, rows) => rows.findIndex((row) => row.id === quant.id) === index)
      .slice(0, 12);
  }, [binTransferMaterialQuery, inventoryQuants]);

  const plantTransferSourceCandidates = useMemo(() => {
    const normalizedQuery = plantTransferMaterialQuery.trim().toLowerCase();
    const candidates = inventoryQuants
      .filter((quant) => quant.bin_code && Number.parseFloat(quant.available_qty) > 0)
      .sort((left, right) => {
        const codeCompare = left.material_code.localeCompare(right.material_code);
        if (codeCompare !== 0) {
          return codeCompare;
        }

        return Number.parseFloat(right.available_qty) - Number.parseFloat(left.available_qty);
      });

    if (!normalizedQuery) {
      return candidates.slice(0, 8);
    }

    const exactCodeMatches = candidates.filter((quant) => quant.material_code.toLowerCase() === normalizedQuery);
    const partialMatches = candidates.filter((quant) => {
      const haystack = [
        quant.material_code,
        quant.material_name,
        quant.bin_code ?? "",
        quant.batch_code ?? "",
        quant.su_no ?? "",
        quant.plant_code ?? "",
        quant.warehouse_code ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });

    return [...exactCodeMatches, ...partialMatches.filter((quant) => quant.material_code.toLowerCase() !== normalizedQuery)]
      .filter((quant, index, rows) => rows.findIndex((row) => row.id === quant.id) === index)
      .slice(0, 12);
  }, [inventoryQuants, plantTransferMaterialQuery]);

  const knownTransferBins = useMemo(() => {
    const bins = new Map<
      string,
      {
        bin_code: string;
        bin_name: string | null;
        plant_code: string | null;
        plant_name: string | null;
        warehouse_code: string | null;
        warehouse_name: string | null;
        storage_type_code: string | null;
      }
    >();

    emptyBins.forEach((bin) => {
      bins.set(bin.bin_code, {
        bin_code: bin.bin_code,
        bin_name: bin.bin_name,
        plant_code: bin.plant_code,
        plant_name: bin.plant_name,
        warehouse_code: bin.warehouse_code,
        warehouse_name: bin.warehouse_name,
        storage_type_code: bin.storage_type_code,
      });
    });

    inventoryQuants.forEach((quant) => {
      if (!quant.bin_code || bins.has(quant.bin_code)) {
        return;
      }

      bins.set(quant.bin_code, {
        bin_code: quant.bin_code,
        bin_name: null,
        plant_code: quant.plant_code,
        plant_name: quant.plant_name,
        warehouse_code: quant.warehouse_code,
        warehouse_name: quant.warehouse_name,
        storage_type_code: quant.storage_type_code,
      });
    });

    return bins;
  }, [emptyBins, inventoryQuants]);

  const suggestedTransferBins = useMemo(() => {
    if (!selectedBinTransferQuant?.warehouse_code) {
      return emptyBins.slice(0, 6);
    }

    const sameWarehouseBins = emptyBins.filter(
      (bin) => bin.warehouse_code === selectedBinTransferQuant.warehouse_code,
    );
    if (sameWarehouseBins.length > 0) {
      return sameWarehouseBins.slice(0, 6);
    }

    const samePlantBins = emptyBins.filter(
      (bin) => bin.plant_code === selectedBinTransferQuant.plant_code,
    );
    return (samePlantBins.length > 0 ? samePlantBins : emptyBins).slice(0, 6);
  }, [emptyBins, selectedBinTransferQuant?.plant_code, selectedBinTransferQuant?.warehouse_code]);

  const suggestedPlantTransferBins = useMemo(() => {
    if (!selectedPlantTransferQuant?.plant_code) {
      return emptyBins.slice(0, 6);
    }

    const crossPlantBins = emptyBins.filter(
      (bin) => bin.plant_code && bin.plant_code !== selectedPlantTransferQuant.plant_code,
    );
    return (crossPlantBins.length > 0 ? crossPlantBins : emptyBins).slice(0, 6);
  }, [emptyBins, selectedPlantTransferQuant?.plant_code]);

  const selectedPlantTransferDestination = useMemo(() => {
    const normalizedCode = plantTransferToBinCode.trim().toUpperCase();
    if (!normalizedCode) {
      return null;
    }
    return knownTransferBins.get(normalizedCode) ?? null;
  }, [knownTransferBins, plantTransferToBinCode]);

  const occupiedBinSummaries = useMemo<OccupiedBinSummary[]>(() => {
    const grouped = new Map<
      string,
      {
        key: string;
        binCode: string;
        warehouseCode: string;
        storageTypeCode: string;
        stockPositions: number;
        materialCodes: Set<string>;
      }
    >();

    inventoryQuants.forEach((quant) => {
      if (!quant.bin_code) {
        return;
      }

      const key = `${quant.warehouse_code ?? "-"}::${quant.bin_code}`;
      const current =
        grouped.get(key) ??
        {
          key,
          binCode: quant.bin_code,
          warehouseCode: quant.warehouse_code ?? "-",
          storageTypeCode: quant.storage_type_code ?? "-",
          stockPositions: 0,
          materialCodes: new Set<string>(),
        };

      current.stockPositions += 1;
      current.materialCodes.add(quant.material_code);
      grouped.set(key, current);
    });

    return Array.from(grouped.values())
      .map((entry) => ({
        key: entry.key,
        binCode: entry.binCode,
        warehouseCode: entry.warehouseCode,
        storageTypeCode: entry.storageTypeCode,
        stockPositions: entry.stockPositions,
        materialCount: entry.materialCodes.size,
      }))
      .sort((left, right) => right.stockPositions - left.stockPositions || left.binCode.localeCompare(right.binCode));
  }, [inventoryQuants]);

  const issueDocuments = useMemo(
    () => [...issueOrders, ...issueReservations],
    [issueOrders, issueReservations],
  );

  const occupiedBinCount = occupiedBinSummaries.length;
  const totalKnownBinCount = useMemo(() => {
    const keys = new Set<string>();

    emptyBins.forEach((bin) => {
      keys.add(`${bin.warehouse_code}::${bin.bin_code}`);
    });
    occupiedBinSummaries.forEach((bin) => {
      keys.add(bin.key);
    });

    return keys.size;
  }, [emptyBins, occupiedBinSummaries]);

  const warehouseCoverageCount = useMemo(() => {
    const warehouses = new Set<string>();

    inventoryQuants.forEach((quant) => {
      if (quant.warehouse_code) {
        warehouses.add(quant.warehouse_code);
      }
    });
    emptyBins.forEach((bin) => {
      if (bin.warehouse_code) {
        warehouses.add(bin.warehouse_code);
      }
    });

    return warehouses.size;
  }, [emptyBins, inventoryQuants]);

  const overviewMetrics = useMemo(
    () => [
      { label: "GR items pending print", value: pendingPrintItems.length },
      { label: "PutAway tasks", value: putawayTasks.length },
      { label: "Issue execution tasks", value: issueExecutionTasks.length },
      { label: "PI documents", value: physicalDocs.length },
      ...(canViewInventory
        ? [
            { label: "Empty bins available", value: emptyBins.length },
            { label: "Bins in use", value: occupiedBinCount },
          ]
        : []),
    ],
    [
      canViewInventory,
      emptyBins.length,
      issueExecutionTasks.length,
      occupiedBinCount,
      pendingPrintItems.length,
      physicalDocs.length,
      putawayTasks.length,
    ],
  );

  useEffect(() => {
    void loadWorkspaceData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activePutawayTask) {
      setPutawayConfirmQty("");
      setPutawayStorageUnitId("");
      setPutawayDestinationBinId("");
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinInput("");
      setPutawayFeedback(null);
      return;
    }

    setPutawayConfirmQty(
      activePutawayTask.confirmed_qty !== "0" ? activePutawayTask.confirmed_qty : activePutawayTask.planned_qty,
    );
    setPutawayStorageUnitId(activePutawayTask.storage_unit_id ?? "");
    setPutawayDestinationBinId(activePutawayTask.to_bin_id ?? "");
    setPutawayDestinationBinCode(activePutawayTask.to_bin_code ?? "");
    setPutawayDestinationBinInput(activePutawayTask.to_bin_code ?? "");
    setPutawayFeedback(null);
  }, [activePutawayTask]);

  useEffect(() => {
    if (!activeIssueTask) {
      setIssueConfirmQty("");
      setIssueStorageUnitId("");
      return;
    }

    setIssueConfirmQty(activeIssueTask.confirmed_qty !== "0" ? activeIssueTask.confirmed_qty : activeIssueTask.planned_qty);
    setIssueStorageUnitId(activeIssueTask.storage_unit_id ?? "");
  }, [activeIssueTask]);

  useEffect(() => {
    if (!selectedBinTransferQuant) {
      setBinTransferQuantity("");
      setBinTransferFromBinCode("");
      setBinTransferToBinCode("");
      return;
    }

    setBinTransferQuantity("");
    setBinTransferFromBinCode(selectedBinTransferQuant.bin_code ?? "");
    setBinTransferToBinCode("");
    setBinTransferFeedback(null);
  }, [selectedBinTransferQuant?.id]);

  useEffect(() => {
    if (!selectedPlantTransferQuant) {
      setPlantTransferQuantity("");
      setPlantTransferFromBinCode("");
      setPlantTransferToBinCode("");
      return;
    }

    setPlantTransferQuantity("");
    setPlantTransferFromBinCode(selectedPlantTransferQuant.bin_code ?? "");
    setPlantTransferToBinCode("");
    setPlantTransferFeedback(null);
  }, [selectedPlantTransferQuant?.id]);

  async function loadWorkspaceData() {
    setLoading(true);
    setFlash(null);

    try {
      const results = await Promise.allSettled([
        loadLabelData(),
        loadTaskData(),
        loadInventoryData(),
        loadPhysicalData(),
        loadTransferData(),
      ]);

      const failed = results.find((result) => result.status === "rejected");
      if (failed && failed.status === "rejected") {
        setFlash({
          type: "error",
          text: renderError(failed.reason, "One or more workspace panels failed to load."),
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadLabelData() {
    if (!canViewLabels) {
      return;
    }

    const [pending, labelRows, receiptRows] = await Promise.all([
      api.get<PendingLabelItemPublic[]>("/warehouse/labels/pending-print?limit=200", { auth: true }),
      api.get<WarehouseLabelPublic[]>("/warehouse/labels?limit=200", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/goods-receipts?limit=100", { auth: true }),
    ]);

    setPendingPrintItems(pending);
    setLabels(labelRows);
    setGoodsReceipts(receiptRows);
    setSelectedPrintItem((current) => current ?? pending[0] ?? null);
    setSelectedLabel((current) => current ?? labelRows[0] ?? null);

    const nextGoodsReceipt =
      receiptRows.find((document) => document.id === selectedGoodsReceipt?.id) ?? receiptRows[0] ?? null;
    if (!nextGoodsReceipt) {
      setSelectedGoodsReceipt(null);
      setGoodsReceiptItems([]);
      setSelectedGoodsReceiptItem(null);
      return;
    }

    const receiptItems = await api.get<WarehouseDocumentItemPublic[]>(
      `/warehouse/goods-receipts/${nextGoodsReceipt.id}/items`,
      { auth: true },
    );
    setSelectedGoodsReceipt(nextGoodsReceipt);
    setGoodsReceiptItems(receiptItems);
    setSelectedGoodsReceiptItem(
      receiptItems.find((item) => item.id === selectedGoodsReceiptItem?.id)
        ?? receiptItems[0]
        ?? null,
    );
  }

  async function openGoodsReceiptCreateModal() {
    setWorking("goods-receipt-form-options");
    setFlash(null);

    try {
      const options = await api.get<GoodsReceiptFormOptionsPublic>(
        "/warehouse/goods-receipts/form-options",
        { auth: true },
      );
      const defaultPlant = options.plants[0]?.code ?? "";
      const defaultWarehouse =
        options.warehouses.find((warehouse) => warehouse.plant_code === defaultPlant)?.warehouse_code ?? "";
      const defaultBin =
        options.bins.find((bin) => bin.plant_code === defaultPlant && bin.warehouse_code === defaultWarehouse)?.bin_code
        ?? "";

      setGoodsReceiptFormOptions(options);
      setGoodsReceiptForm({
        ...createGoodsReceiptFormState(),
        plant_code: defaultPlant,
        warehouse_code: defaultWarehouse,
        supplier_code: options.suppliers[0]?.supplier_code ?? "",
        items: [
          {
            ...createGoodsReceiptLine(`line-${Date.now()}`),
            from_bin_code: defaultBin,
          },
        ],
      });
      setIsGoodsReceiptCreateOpen(true);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load the GR creation form."),
      });
    } finally {
      setWorking(null);
    }
  }

  function closeGoodsReceiptCreateModal() {
    setIsGoodsReceiptCreateOpen(false);
    setGoodsReceiptForm(createGoodsReceiptFormState());
  }

  function updateGoodsReceiptForm<K extends keyof GoodsReceiptFormState>(key: K, value: GoodsReceiptFormState[K]) {
    setGoodsReceiptForm((current) => {
      if (key === "plant_code") {
        const nextPlantCode = String(value);
        const nextWarehouse =
          (goodsReceiptFormOptions?.warehouses ?? []).find((warehouse) => warehouse.plant_code === nextPlantCode)
            ?.warehouse_code ?? "";
        return {
          ...current,
          plant_code: nextPlantCode,
          warehouse_code: nextWarehouse,
          items: current.items.map((item) => ({
            ...item,
            from_bin_code: "",
          })),
        };
      }

      if (key === "warehouse_code") {
        return {
          ...current,
          warehouse_code: String(value),
          items: current.items.map((item) => ({
            ...item,
            from_bin_code: "",
          })),
        };
      }

      return {
        ...current,
        [key]: value,
      };
    });
  }

  function updateGoodsReceiptLine(
    rowKey: string,
    field: keyof GoodsReceiptLineDraft,
    value: string | boolean,
  ) {
    setGoodsReceiptForm((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.rowKey !== rowKey) {
          return item;
        }

        const nextItem: GoodsReceiptLineDraft = {
          ...item,
          [field]: value,
        } as GoodsReceiptLineDraft;

        if (field === "material_code") {
          const normalizedCode = String(value).toUpperCase();
          nextItem.material_code = normalizedCode;
          const matchedMaterial = goodsReceiptMaterialMap.get(normalizedCode);
          if (matchedMaterial) {
            nextItem.material_name = matchedMaterial.material_name;
            nextItem.material_description = matchedMaterial.material_description ?? "";
            nextItem.base_uom = matchedMaterial.base_uom;
            nextItem.material_group = matchedMaterial.material_group ?? "";
            nextItem.is_batch_managed = matchedMaterial.is_batch_managed;
            nextItem.is_serial_managed = matchedMaterial.is_serial_managed;
            if (!nextItem.uom) {
              nextItem.uom = matchedMaterial.base_uom;
            }
          }
        }

        if (field === "base_uom" && !nextItem.uom) {
          nextItem.uom = String(value).toUpperCase();
        }

        if (typeof value === "string") {
          if (field === "uom") {
            nextItem.uom = value.toUpperCase();
          } else if (field === "movement_code") {
            nextItem.movement_code = value.toUpperCase();
          } else if (field === "batch_code") {
            nextItem.batch_code = value.toUpperCase();
          } else if (field === "su_no") {
            nextItem.su_no = value.toUpperCase();
          } else if (field === "from_bin_code") {
            nextItem.from_bin_code = value.toUpperCase();
          } else if (field === "material_group") {
            nextItem.material_group = value.toUpperCase();
          }
        }

        return nextItem;
      }),
    }));
  }

  function addGoodsReceiptLine() {
    setGoodsReceiptForm((current) => ({
      ...current,
      items: [...current.items, createGoodsReceiptLine(`line-${Date.now()}-${current.items.length + 1}`)],
    }));
  }

  function removeGoodsReceiptLine(rowKey: string) {
    setGoodsReceiptForm((current) => ({
      ...current,
      items:
        current.items.length > 1
          ? current.items.filter((item) => item.rowKey !== rowKey)
          : current.items,
    }));
  }

  async function handleCreateGoodsReceipt() {
    if (!goodsReceiptForm.plant_code || !goodsReceiptForm.warehouse_code || !goodsReceiptForm.supplier_code) {
      setFlash({
        type: "error",
        text: "Plant, warehouse, and supplier are required for GR creation.",
      });
      return;
    }

    if (!goodsReceiptForm.po_reference_no.trim()) {
      setFlash({
        type: "error",
        text: "PO / reference number is required.",
      });
      return;
    }

    if (!goodsReceiptForm.items.some((item) => item.material_code.trim() && item.quantity.trim())) {
      setFlash({
        type: "error",
        text: "Add at least one GR line with material code and quantity.",
      });
      return;
    }

    const payload: GoodsReceiptCreateRequest = {
      document_no: goodsReceiptForm.document_no.trim() || null,
      posting_date: goodsReceiptForm.posting_date,
      document_date: goodsReceiptForm.document_date || null,
      plant_code: goodsReceiptForm.plant_code,
      warehouse_code: goodsReceiptForm.warehouse_code,
      supplier_code: goodsReceiptForm.supplier_code,
      po_reference_no: goodsReceiptForm.po_reference_no.trim(),
      remarks: goodsReceiptForm.remarks.trim() || null,
      items: goodsReceiptForm.items
        .filter((item) => item.material_code.trim() && item.quantity.trim())
        .map((item) => ({
        material_code: item.material_code.trim().toUpperCase(),
        material_name: item.material_name.trim() || null,
        material_description: item.material_description.trim() || null,
        base_uom: item.base_uom.trim().toUpperCase() || null,
        material_group: item.material_group.trim().toUpperCase() || null,
        is_batch_managed: item.is_batch_managed,
        is_serial_managed: item.is_serial_managed,
        batch_code: item.batch_code.trim().toUpperCase() || null,
        su_no: item.su_no.trim().toUpperCase() || null,
        from_bin_code: item.from_bin_code.trim().toUpperCase() || null,
        quantity: item.quantity,
        uom: item.uom.trim().toUpperCase(),
        movement_code: item.movement_code.trim().toUpperCase() || "WMSD-101",
        item_text: item.item_text.trim() || null,
      })),
    };

    setWorking("goods-receipt-create");
    setFlash(null);

    try {
      const created = await api.post<WarehouseDocumentPublic>(
        "/warehouse/goods-receipts",
        payload,
        { auth: true },
      );
      await loadLabelData();
      const refreshed = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/goods-receipts/${created.id}/items`,
        { auth: true },
      );
      setSelectedGoodsReceipt(created);
      setGoodsReceiptItems(refreshed);
      setSelectedGoodsReceiptItem(refreshed[0] ?? null);
      setFlash({
        type: "success",
        text: `${created.document_no} created successfully.`,
      });
      closeGoodsReceiptCreateModal();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to create the goods receipt."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleDownloadGoodsReceiptTemplate() {
    setWorking("goods-receipt-template");
    setFlash(null);

    try {
      const blob = await api.download("/warehouse/goods-receipts/import-template", { auth: true });
      downloadBlob(blob, "goods_receipt_import_template.xlsx");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to download the GR import template."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleImportGoodsReceipts() {
    if (!goodsReceiptImportFile) {
      setFlash({
        type: "error",
        text: "Choose an Excel file before importing GR data.",
      });
      return;
    }

    setWorking("goods-receipt-import");
    setFlash(null);
    setGoodsReceiptImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", goodsReceiptImportFile);

      const result = await api.post<ImportResult>(
        "/warehouse/goods-receipts/import",
        formData,
        { auth: true },
      );

      setGoodsReceiptImportResult(result);
      setGoodsReceiptImportFile(null);
      setGoodsReceiptImportInputKey((value) => value + 1);

      if (result.summary.success_count > 0) {
        const failedSuffix =
          result.summary.failed_count > 0
            ? ` ${result.summary.failed_count} row(s) failed validation.`
            : "";
        setFlash({
          type: "success",
          text: `Imported ${result.summary.success_count} GR row(s).${failedSuffix}`,
        });
        await loadLabelData();
        return;
      }

      setFlash({
        type: "error",
        text: "No GR rows were imported. Review the validation errors below.",
      });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to import the GR Excel file."),
      });
    } finally {
      setWorking(null);
    }
  }

  function openLabelPreview() {
    if (!printTarget) {
      return;
    }

    setLabelPreviewStamp(new Date().toISOString());
    setIsLabelPreviewOpen(true);
  }

  function closeLabelPreview() {
    setIsLabelPreviewOpen(false);
  }

  async function loadTaskData() {
    if (!hasAnyPermission(permissions, ["warehouse_ops.tasks.view"])) {
      return;
    }

    const [orderDocs, reservationDocs, taskRows] = await Promise.all([
      api.get<WarehouseDocumentPublic[]>("/warehouse/issues/orders?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/issues/reservations?limit=100", { auth: true }),
      api.get<WarehouseTaskPublic[]>("/warehouse/tasks?limit=200", { auth: true }),
    ]);

    setIssueOrders(orderDocs);
    setIssueReservations(reservationDocs);
    setTasks(taskRows);
    setSelectedIssueDocument((current) => current ?? orderDocs[0] ?? reservationDocs[0] ?? null);
    setSelectedTask((current) => {
      if (!taskRows.length) {
        return null;
      }

      if (!current) {
        return taskRows[0];
      }

      return taskRows.find((task) => task.id === current.id) ?? taskRows[0];
    });
  }

  async function loadInventoryData() {
    if (!hasAnyPermission(permissions, ["warehouse_ops.inventory.view"])) {
      return;
    }

    const [quants, bins] = await Promise.all([
      api.get<InventoryQuantPublic[]>("/warehouse/inventory/quants?limit=200", { auth: true }),
      api.get<EmptyBinPublic[]>("/warehouse/inventory/empty-bins?limit=200", { auth: true }),
    ]);

    setInventoryQuants(quants);
    setEmptyBins(bins);
  }

  async function loadPhysicalData() {
    if (!hasAnyPermission(permissions, ["warehouse_ops.physical_inventory.view"])) {
      return;
    }

    const docs = await api.get<PhysicalInventoryDocumentPublic[]>(
      "/warehouse/physical-inventory/documents?limit=100",
      { auth: true },
    );

    setPhysicalDocs(docs);
    const nextDoc = selectedPhysicalDoc ?? docs[0] ?? null;
    setSelectedPhysicalDoc(nextDoc);

    if (nextDoc) {
      const items = await api.get<PhysicalInventoryItemPublic[]>(
        `/warehouse/physical-inventory/documents/${nextDoc.id}/items`,
        { auth: true },
      );
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
      if (items[0]) {
        setCountedQty(items[0].counted_qty ?? items[0].book_qty);
      }
    }
  }

  async function loadTransferData() {
    if (!hasAnyPermission(permissions, ["warehouse_ops.tasks.view"])) {
      return;
    }

    const [orders, reservations, suppliers, bins, plants] = await Promise.all([
      api.get<WarehouseDocumentPublic[]>("/warehouse/returns/orders?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/returns/reservations?limit=100", {
        auth: true,
      }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/supplier-returns?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/transfers/bin-to-bin?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/transfers/plant-to-plant?limit=100", {
        auth: true,
      }),
    ]);

    setReturnOrders(orders);
    setReturnReservations(reservations);
    setSupplierReturns(suppliers);
    setBinTransfers(bins);
    setPlantTransfers(plants);

    const nextBinTransfer =
      bins.find((document) => document.id === selectedBinTransfer?.id) ??
      bins[0] ??
      null;
    const nextPlantTransfer =
      plants.find((document) => document.id === selectedPlantTransfer?.id) ??
      plants[0] ??
      null;

    setSelectedBinTransfer(nextBinTransfer);
    setSelectedPlantTransfer(nextPlantTransfer);

    const [binItems, plantItems] = await Promise.all([
      nextBinTransfer
        ? api.get<WarehouseDocumentItemPublic[]>(
            `/warehouse/transfers/bin-to-bin/${nextBinTransfer.id}/items`,
            { auth: true },
          )
        : Promise.resolve([]),
      nextPlantTransfer
        ? api.get<WarehouseDocumentItemPublic[]>(
            `/warehouse/transfers/plant-to-plant/${nextPlantTransfer.id}/items`,
            { auth: true },
          )
        : Promise.resolve([]),
    ]);

    setSelectedBinTransferItems(binItems);
    setSelectedPlantTransferItems(plantItems);
  }

  function selectBinTransferSource(quant: InventoryQuantPublic) {
    setSelectedBinTransferQuantId(quant.id);
    setBinTransferMaterialQuery(quant.material_code);
    setBinTransferFromBinCode(quant.bin_code ?? "");
    setBinTransferToBinCode("");
    setBinTransferReferenceNo("");
    setBinTransferRemarks("");
    setBinTransferFeedback(null);
  }

  function handleSelectTransferMaterial() {
    if (!transferSourceCandidates.length) {
      setBinTransferFeedback({
        type: "error",
        text: "No stock position matches the entered material or bin search.",
      });
      return;
    }

    selectBinTransferSource(transferSourceCandidates[0]);
  }

  async function handleOpenBinTransferDocument(document: WarehouseDocumentPublic) {
    setWorking(`bin-transfer-${document.id}`);
    setBinTransferFeedback(null);

    try {
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/transfers/bin-to-bin/${document.id}/items`,
        { auth: true },
      );
    setSelectedBinTransfer(document);
    setSelectedBinTransferItems(items);
  } catch (caught) {
    setBinTransferFeedback({
      type: "error",
        text: renderError(caught, "Unable to load the bin transfer document."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSubmitBinTransfer() {
    if (!selectedBinTransferQuant) {
      setBinTransferFeedback({
        type: "error",
        text: "Select a source stock position before creating the transfer.",
      });
      return;
    }

    const normalizedQuantity = binTransferQuantity.trim();
    const normalizedFromBin = binTransferFromBinCode.trim().toUpperCase();
    const normalizedToBin = binTransferToBinCode.trim().toUpperCase();
    const parsedQuantity = Number.parseFloat(normalizedQuantity);

    if (!normalizedQuantity || Number.isNaN(parsedQuantity) || parsedQuantity <= 0) {
      setBinTransferFeedback({
        type: "error",
        text: "Enter a valid transfer quantity greater than zero.",
      });
      return;
    }

    if (!normalizedFromBin) {
      setBinTransferFeedback({
        type: "error",
        text: "Source bin is required.",
      });
      return;
    }

    if (!normalizedToBin) {
      setBinTransferFeedback({
        type: "error",
        text: "Destination bin is required.",
      });
      return;
    }

    if (normalizedFromBin === normalizedToBin) {
      setBinTransferFeedback({
        type: "error",
        text: "Source bin and destination bin cannot be the same.",
      });
      return;
    }

    const knownDestinationBin = knownTransferBins.get(normalizedToBin) ?? null;
    if (
      knownDestinationBin &&
      selectedBinTransferQuant.plant_code &&
      knownDestinationBin.plant_code !== selectedBinTransferQuant.plant_code
    ) {
      setBinTransferFeedback({
        type: "error",
        text: "Bin-to-bin transfer must remain within the same plant.",
      });
      return;
    }

    if (
      knownDestinationBin &&
      selectedBinTransferQuant.warehouse_code &&
      knownDestinationBin.warehouse_code !== selectedBinTransferQuant.warehouse_code
    ) {
      setBinTransferFeedback({
        type: "error",
        text: "Bin-to-bin transfer must remain within the same warehouse.",
      });
      return;
    }

    setWorking("submit-bin-transfer");
    setBinTransferFeedback(null);

    try {
      const createPayload: BinTransferCreateRequest = {
        warehouse_code: selectedBinTransferQuant.warehouse_code ?? undefined,
        movement_code: "WMSD-311",
        external_reference_no: binTransferReferenceNo.trim() || undefined,
        remarks: binTransferRemarks.trim() || undefined,
        items: [
          {
            material_code: selectedBinTransferQuant.material_code,
            quantity: normalizedQuantity,
            uom: selectedBinTransferQuant.uom,
            from_bin_code: normalizedFromBin,
            to_bin_code: normalizedToBin,
            batch_code: selectedBinTransferQuant.batch_code ?? undefined,
            su_no: selectedBinTransferQuant.su_no ?? undefined,
            item_text:
              `Transfer ${selectedBinTransferQuant.material_code} from ${normalizedFromBin} to ${normalizedToBin}`,
          },
        ],
      };

      const created = await api.post<WarehouseDocumentPublic>(
        "/warehouse/transfers/bin-to-bin",
        createPayload,
        { auth: true },
      );

      const confirmPayload: BinTransferConfirmRequest = {
        remarks: binTransferRemarks.trim() || `Transfer posted from ${normalizedFromBin} to ${normalizedToBin}`,
      };

      const confirmed = await api.post<WarehouseDocumentPublic>(
        `/warehouse/transfers/bin-to-bin/${created.id}/confirm`,
        confirmPayload,
        { auth: true },
      );

      const [items] = await Promise.all([
        api.get<WarehouseDocumentItemPublic[]>(
          `/warehouse/transfers/bin-to-bin/${confirmed.id}/items`,
          { auth: true },
        ),
        loadTransferData(),
        loadInventoryData(),
      ]);

      setSelectedBinTransfer(confirmed);
      setSelectedBinTransferItems(items);
      setBinTransferQuantity("");
      setBinTransferToBinCode("");
      setBinTransferReferenceNo("");
      setBinTransferRemarks("");
      setBinTransferFeedback({
        type: "success",
        text: `${confirmed.document_no} posted successfully. Stock moved from ${normalizedFromBin} to ${normalizedToBin}.`,
      });
    } catch (caught) {
      setBinTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to submit the bin transfer."),
      });
    } finally {
      setWorking(null);
    }
  }

  function selectPlantTransferSource(quant: InventoryQuantPublic) {
    setSelectedPlantTransferQuantId(quant.id);
    setPlantTransferMaterialQuery(quant.material_code);
    setPlantTransferFromBinCode(quant.bin_code ?? "");
    setPlantTransferToBinCode("");
    setPlantTransferReferenceNo("");
    setPlantTransferRemarks("");
    setPlantTransferFeedback(null);
  }

  function handleSelectPlantTransferMaterial() {
    if (!plantTransferSourceCandidates.length) {
      setPlantTransferFeedback({
        type: "error",
        text: "No stock position matches the entered material or bin search.",
      });
      return;
    }

    selectPlantTransferSource(plantTransferSourceCandidates[0]);
  }

  async function handleOpenPlantTransferDocument(document: WarehouseDocumentPublic) {
    setWorking(`plant-transfer-${document.id}`);
    setPlantTransferFeedback(null);

    try {
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/transfers/plant-to-plant/${document.id}/items`,
        { auth: true },
      );
      setSelectedPlantTransfer(document);
      setSelectedPlantTransferItems(items);
    } catch (caught) {
      setPlantTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to load the plant transfer document."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleSubmitPlantTransfer() {
    if (!selectedPlantTransferQuant) {
      setPlantTransferFeedback({
        type: "error",
        text: "Select a source stock position before creating the transfer.",
      });
      return;
    }

    const normalizedQuantity = plantTransferQuantity.trim();
    const normalizedFromBin = plantTransferFromBinCode.trim().toUpperCase();
    const normalizedToBin = plantTransferToBinCode.trim().toUpperCase();
    const parsedQuantity = Number.parseFloat(normalizedQuantity);

    if (!normalizedQuantity || Number.isNaN(parsedQuantity) || parsedQuantity <= 0) {
      setPlantTransferFeedback({
        type: "error",
        text: "Enter a valid transfer quantity greater than zero.",
      });
      return;
    }

    if (!normalizedFromBin) {
      setPlantTransferFeedback({
        type: "error",
        text: "Source bin is required.",
      });
      return;
    }

    if (!normalizedToBin) {
      setPlantTransferFeedback({
        type: "error",
        text: "Destination bin is required.",
      });
      return;
    }

    if (normalizedFromBin === normalizedToBin) {
      setPlantTransferFeedback({
        type: "error",
        text: "Source bin and destination bin cannot be the same.",
      });
      return;
    }

    const knownDestinationBin = knownTransferBins.get(normalizedToBin) ?? null;
    if (
      knownDestinationBin &&
      selectedPlantTransferQuant.plant_code &&
      knownDestinationBin.plant_code === selectedPlantTransferQuant.plant_code
    ) {
      setPlantTransferFeedback({
        type: "error",
        text: "Plant-to-plant transfer must move stock to a different plant.",
      });
      return;
    }

    setWorking("submit-plant-transfer");
    setPlantTransferFeedback(null);

    try {
      const createPayload: PlantTransferCreateRequest = {
        source_warehouse_code: selectedPlantTransferQuant.warehouse_code ?? undefined,
        destination_warehouse_code: knownDestinationBin?.warehouse_code ?? undefined,
        movement_code: "WMSD-351",
        external_reference_no: plantTransferReferenceNo.trim() || undefined,
        remarks: plantTransferRemarks.trim() || undefined,
        items: [
          {
            material_code: selectedPlantTransferQuant.material_code,
            quantity: normalizedQuantity,
            uom: selectedPlantTransferQuant.uom,
            from_bin_code: normalizedFromBin,
            to_bin_code: normalizedToBin,
            batch_code: selectedPlantTransferQuant.batch_code ?? undefined,
            su_no: selectedPlantTransferQuant.su_no ?? undefined,
            item_text:
              `Transfer ${selectedPlantTransferQuant.material_code} from ${normalizedFromBin} to ${normalizedToBin}`,
          },
        ],
      };

      const created = await api.post<WarehouseDocumentPublic>(
        "/warehouse/transfers/plant-to-plant",
        createPayload,
        { auth: true },
      );

      const confirmPayload: PlantTransferConfirmRequest = {
        remarks:
          plantTransferRemarks.trim() ||
          `Plant transfer posted from ${selectedPlantTransferQuant.plant_code ?? normalizedFromBin} to ${knownDestinationBin?.plant_code ?? normalizedToBin}`,
      };

      const confirmed = await api.post<WarehouseDocumentPublic>(
        `/warehouse/transfers/plant-to-plant/${created.id}/confirm`,
        confirmPayload,
        { auth: true },
      );

      const [items] = await Promise.all([
        api.get<WarehouseDocumentItemPublic[]>(
          `/warehouse/transfers/plant-to-plant/${confirmed.id}/items`,
          { auth: true },
        ),
        loadTransferData(),
        loadInventoryData(),
      ]);

      setSelectedPlantTransfer(confirmed);
      setSelectedPlantTransferItems(items);
      setPlantTransferQuantity("");
      setPlantTransferToBinCode("");
      setPlantTransferReferenceNo("");
      setPlantTransferRemarks("");
      setPlantTransferFeedback({
        type: "success",
        text:
          `${confirmed.document_no} posted successfully. Stock moved from ${normalizedFromBin} ` +
          `to ${normalizedToBin}${knownDestinationBin?.plant_code ? ` in ${knownDestinationBin.plant_code}` : ""}.`,
      });
    } catch (caught) {
      setPlantTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to submit the plant transfer."),
      });
    } finally {
      setWorking(null);
    }
  }

  function focusTask(task: WarehouseTaskPublic) {
    setSelectedTask(task);
    setPutawayFeedback(null);
  }

  function selectPutawayBin(bin: EmptyBinPublic) {
    setPutawayDestinationBinId(bin.bin_id);
    setPutawayDestinationBinCode(bin.bin_code);
    setPutawayDestinationBinInput(bin.bin_code);
    setPutawayFeedback({
      type: "success",
      text: `${bin.bin_code} selected for PutAway in ${bin.storage_type_name}.`,
    });
  }

  async function handleValidatePutawayBin() {
    if (!activePutawayTask) {
      return;
    }

    const normalizedCode = putawayDestinationBinInput.trim().toUpperCase();
    if (!normalizedCode) {
      setPutawayFeedback({ type: "error", text: "Enter or scan a destination bin code first." });
      return;
    }

    const suggestedMatch = availablePutawayBins.find((bin) => bin.bin_code === normalizedCode);
    if (suggestedMatch) {
      selectPutawayBin(suggestedMatch);
      return;
    }

    const knownBin = emptyBins.find((bin) => bin.bin_code === normalizedCode);
    if (knownBin) {
      selectPutawayBin(knownBin);
      return;
    }

    if (!canScanTasks) {
      setPutawayFeedback({
        type: "error",
        text: "This bin is not in the suggested list. Use a listed bin or enable task scan permission.",
      });
      return;
    }

    setWorking("scan-putaway-bin");
    setPutawayFeedback(null);

    try {
      const response = await api.post<WarehouseTaskScanResponse>(
        `/warehouse/tasks/${activePutawayTask.id}/scan`,
        {
          scan_type: "BIN",
          scan_value: normalizedCode,
        },
        { auth: true },
      );

      if (!response.valid || response.matched_entity?.type !== "bin" || !response.matched_entity.id) {
        throw new Error(response.message || "The scanned bin code is not valid.");
      }

      setPutawayDestinationBinId(response.matched_entity.id);
      setPutawayDestinationBinCode(response.matched_entity.code ?? normalizedCode);
      setPutawayDestinationBinInput(response.matched_entity.code ?? normalizedCode);
      setPutawayFeedback({
        type: "success",
        text: `${response.matched_entity.code ?? normalizedCode} validated for PutAway.`,
      });
    } catch (caught) {
      setPutawayFeedback({
        type: "error",
        text: renderError(caught, "Unable to validate the destination bin."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleOpenGoodsReceipt(document: WarehouseDocumentPublic) {
    setWorking(`goods-receipt-${document.id}`);
    setFlash(null);

    try {
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/goods-receipts/${document.id}/items`,
        { auth: true },
      );
      setSelectedGoodsReceipt(document);
      setGoodsReceiptItems(items);
      setSelectedGoodsReceiptItem(items[0] ?? null);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load goods receipt items."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handlePrintLabels() {
    const documentId = selectedGoodsReceiptItem?.document_id ?? selectedPrintItem?.document_id;
    const itemId = selectedGoodsReceiptItem?.id ?? selectedPrintItem?.item_id;

    if (!documentId || !itemId) {
      return false;
    }

    setWorking("print-labels");
    setFlash(null);

    try {
      await api.post(
        "/warehouse/labels/print",
        {
          document_id: documentId,
          item_ids: [itemId],
          copies: printCopies,
          printer_name: printerName.trim() || null,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Labels queued for printing." });
      await loadLabelData();
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to print labels."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handlePrintPreviewAction() {
    const isQueued = await handlePrintLabels();
    if (!isQueued) {
      return;
    }

    window.print();
    setIsLabelPreviewOpen(false);
  }

  async function handleReprintLabel() {
    if (!selectedLabel) {
      return;
    }

    setWorking("reprint-label");
    setFlash(null);

    try {
      await api.post(
        "/warehouse/labels/reprint",
        {
          label_no: selectedLabel.label_no,
          reason: reprintReason.trim(),
          copies: reprintCopies,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Reprint request submitted." });
      await loadLabelData();
      setReprintReason("");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to reprint the label."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateTasks() {
    if (!selectedIssueDocument) {
      return;
    }

    setWorking("create-tasks");
    setFlash(null);

    try {
      await api.post(
        `/warehouse/issues/${selectedIssueDocument.id}/tasks`,
        {
          assigned_to_user_id: auth.user?.id ?? null,
          priority: taskPriority,
          due_at: taskDueAt ? new Date(taskDueAt).toISOString() : null,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Issue tasks created." });
      await loadTaskData();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to create issue tasks."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmPutawayTask() {
    if (!activePutawayTask) {
      return;
    }

    setWorking("confirm-putaway");
    setFlash(null);
    setPutawayFeedback(null);

    try {
      if (!putawayDestinationBinId) {
        throw new Error("Select or scan the destination bin before confirming PutAway.");
      }

      await api.post(
        `/warehouse/putaway/tasks/${activePutawayTask.id}/confirm`,
        {
          destination_bin_id: putawayDestinationBinId,
          storage_unit_id: putawayStorageUnitId.trim() || null,
          confirmed_qty: Number(putawayConfirmQty),
        },
        { auth: true },
      );

      setFlash({ type: "success", text: "PutAway confirmed." });
      await loadTaskData();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to confirm PutAway."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmIssueTask() {
    if (!activeIssueTask) {
      return;
    }

    setWorking("confirm-issue");
    setFlash(null);

    try {
      if (!activeIssueTask.from_bin_id) {
        throw new Error("This issue task does not have a source bin assigned yet.");
      }

      await api.post(
        `/warehouse/tasks/${activeIssueTask.id}/confirm-pick`,
        {
          source_bin_id: activeIssueTask.from_bin_id,
          storage_unit_id: issueStorageUnitId.trim() || null,
          confirmed_qty: Number(issueConfirmQty),
        },
        { auth: true },
      );

      setFlash({ type: "success", text: "Issue task confirmed." });
      await loadTaskData();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to confirm the issue task."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleOpenPhysicalDoc(document: PhysicalInventoryDocumentPublic) {
    setWorking(`pi-doc-${document.id}`);
    setFlash(null);

    try {
      const items = await api.get<PhysicalInventoryItemPublic[]>(
        `/warehouse/physical-inventory/documents/${document.id}/items`,
        { auth: true },
      );
      setSelectedPhysicalDoc(document);
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
      setCountedQty(items[0]?.counted_qty ?? items[0]?.book_qty ?? "");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load physical inventory items."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleGeneratePiItems() {
    if (!selectedPhysicalDoc) {
      return;
    }

    setWorking("generate-pi-items");
    setFlash(null);

    try {
      const items = await api.post<PhysicalInventoryItemPublic[]>(
        `/warehouse/physical-inventory/documents/${selectedPhysicalDoc.id}/generate-items`,
        undefined,
        { auth: true },
      );
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
      setFlash({ type: "success", text: "Physical inventory items generated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to generate physical inventory items."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCountItem() {
    if (!selectedPhysicalItem) {
      return;
    }

    setWorking("count-pi-item");
    setFlash(null);

    try {
      await api.post(
        `/warehouse/physical-inventory/items/${selectedPhysicalItem.id}/count`,
        {
          counted_qty: Number(countedQty),
          remarks: countRemarks.trim() || null,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Count captured." });
      if (selectedPhysicalDoc) {
        await handleOpenPhysicalDoc(selectedPhysicalDoc);
      }
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to count the inventory item."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleVerifyItem() {
    if (!selectedPhysicalItem) {
      return;
    }

    setWorking("verify-pi-item");
    setFlash(null);

    try {
      await api.post(
        `/warehouse/physical-inventory/items/${selectedPhysicalItem.id}/verify`,
        {
          remarks: verifyRemarks.trim() || null,
        },
        { auth: true },
      );
      setFlash({ type: "success", text: "Inventory item verified." });
      if (selectedPhysicalDoc) {
        await handleOpenPhysicalDoc(selectedPhysicalDoc);
      }
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to verify the inventory item."),
      });
    } finally {
      setWorking(null);
    }
  }

  const printTarget = useMemo<LabelPrintTarget | null>(() => {
    const previewMoment = labelPreviewStamp ?? new Date().toISOString();

    if (selectedGoodsReceiptItem) {
      const documentNo = selectedGoodsReceipt?.document_no ?? selectedGoodsReceiptItem.document_no ?? "-";
      const poNumber =
        selectedGoodsReceipt?.external_reference_no
        ?? readMetaText(selectedGoodsReceipt?.meta_json, "po_number")
        ?? "-";
      const requestedBy =
        readMetaText(selectedGoodsReceipt?.meta_json, "requested_by")
        ?? auth.user?.full_name
        ?? "-";
      const supplierCode = selectedGoodsReceipt?.supplier_code ?? readMetaText(selectedGoodsReceipt?.meta_json, "supplier_code") ?? "-";
      const supplierName = selectedGoodsReceipt?.supplier_name ?? readMetaText(selectedGoodsReceipt?.meta_json, "supplier_name") ?? "-";
      const grDateRaw = selectedGoodsReceipt?.posting_date ?? selectedGoodsReceipt?.document_date ?? null;
      const quantity = selectedGoodsReceiptItem.open_quantity ?? selectedGoodsReceiptItem.quantity;

      return {
        documentNo,
        itemId: selectedGoodsReceiptItem.id,
        lineNo: selectedGoodsReceiptItem.external_item_ref ?? String(selectedGoodsReceiptItem.line_no),
        materialCode: selectedGoodsReceiptItem.material_code,
        materialName: selectedGoodsReceiptItem.material_name,
        batchCode: selectedGoodsReceiptItem.batch_code,
        suNo: selectedGoodsReceiptItem.su_no,
        quantity,
        uom: selectedGoodsReceiptItem.uom,
        poNumber,
        requestedBy,
        supplierCode,
        supplierName,
        grDate: formatDate(grDateRaw),
        labelDate: formatDate(previewMoment),
        labelTime: formatTime(previewMoment),
        qrPayload: [
          documentNo,
          selectedGoodsReceiptItem.material_code,
          quantity,
          selectedGoodsReceiptItem.uom,
          selectedGoodsReceiptItem.batch_code ?? "",
          selectedGoodsReceiptItem.su_no ?? "",
        ].join("|"),
      };
    }

    if (selectedPrintItem) {
      const document = goodsReceipts.find((receipt) => receipt.id === selectedPrintItem.document_id) ?? null;
      const documentNo = selectedPrintItem.document_no;
      const poNumber = document?.external_reference_no ?? readMetaText(document?.meta_json, "po_number") ?? "-";
      const requestedBy = readMetaText(document?.meta_json, "requested_by") ?? auth.user?.full_name ?? "-";
      const supplierCode = document?.supplier_code ?? readMetaText(document?.meta_json, "supplier_code") ?? "-";
      const supplierName = document?.supplier_name ?? readMetaText(document?.meta_json, "supplier_name") ?? "-";
      const grDateRaw = document?.posting_date ?? document?.document_date ?? null;
      const quantity = selectedPrintItem.open_quantity ?? selectedPrintItem.quantity;

      return {
        documentNo,
        itemId: selectedPrintItem.item_id,
        lineNo: String(selectedPrintItem.line_no),
        materialCode: selectedPrintItem.material_code,
        materialName: selectedPrintItem.material_name,
        batchCode: selectedPrintItem.batch_code,
        suNo: selectedPrintItem.su_no,
        quantity,
        uom: selectedPrintItem.uom,
        poNumber,
        requestedBy,
        supplierCode,
        supplierName,
        grDate: formatDate(grDateRaw),
        labelDate: formatDate(previewMoment),
        labelTime: formatTime(previewMoment),
        qrPayload: [
          documentNo,
          selectedPrintItem.material_code,
          quantity,
          selectedPrintItem.uom,
          selectedPrintItem.batch_code ?? "",
          selectedPrintItem.su_no ?? "",
        ].join("|"),
      };
    }

    return null;
  }, [auth.user?.full_name, goodsReceipts, labelPreviewStamp, selectedGoodsReceipt, selectedGoodsReceiptItem, selectedPrintItem]);

  useEffect(() => {
    if (!printTarget && isLabelPreviewOpen) {
      setIsLabelPreviewOpen(false);
    }
  }, [isLabelPreviewOpen, printTarget]);

  const menuGroups = useMemo<WorkspaceMenuGroup[]>(
    () => {
      const groups: WorkspaceMenuGroup[] = [
      {
        key: "overview",
        label: "Overview",
        hint: "Command center and queue snapshot",
        visible: true,
        items: [],
      },
      {
        key: "inbound",
        label: "Inbound Process",
        hint: "GR list, label print, reprint, and PutAway",
        visible: canViewLabels || canViewTasks,
        badge: goodsReceipts.length,
        items: [
          {
            key: "goods-receipts",
            label: "Goods Received List",
            hint: "Goods received against PO",
            pageKey: "goods-receipts",
            visible: canViewLabels,
            badge: goodsReceipts.length,
          },
          {
            key: "label-print",
            label: "Label Print",
            hint: canPrintLabels ? "Print from selected GR item" : "Read-only queue",
            pageKey: "label-print",
            visible: canViewLabels,
            badge: pendingPrintItems.length,
          },
          {
            key: "reprint",
            label: "Reprint",
            hint: "Lost or damaged label",
            pageKey: "reprint",
            visible: canReprintLabels,
            badge: labels.length,
          },
          {
            key: "putaway",
            label: "PutAway",
            hint: canConfirmTasks
              ? (canScanTasks ? "Scan / confirm destination bin" : "Confirm destination bin")
              : "View open tasks",
            pageKey: "putaway",
            visible: canViewTasks,
            badge: putawayTasks.length,
          },
        ],
      },
      {
        key: "stock",
        label: "Stock Available in Bin",
        hint: "Warehouse stock and empty bins",
        visible: canViewInventory,
        badge: inventoryQuants.length,
        items: [
          {
            key: "stock-view",
            label: "Stock in Bin",
            hint: "Available quantities",
            pageKey: "stock-view",
            visible: canViewInventory,
            badge: inventoryQuants.length,
          },
          {
            key: "empty-bins",
            label: "Empty Bins",
            hint: "Free bin capacity",
            pageKey: "empty-bins",
            visible: canViewInventory,
            badge: emptyBins.length,
          },
        ],
      },
      {
        key: "transfer",
        label: "Transfer Operations",
        hint: "Internal warehouse movement documents",
        visible: canViewTasks,
        badge: binTransfers.length + plantTransfers.length,
        items: [
          {
            key: "bin-transfer",
            label: "Bin to Bin Transfer",
            hint: "Internal bin movement",
            pageKey: "bin-transfer",
            visible: canViewTasks,
            badge: binTransfers.length,
          },
          {
            key: "plant-transfer",
            label: "Plant to Plant Transfer",
            hint: "Cross-plant transfer",
            pageKey: "plant-transfer",
            visible: canViewTasks,
            badge: plantTransfers.length,
          },
          {
            key: "storage-location-transfer",
            label: "Storage Location Transfer",
            hint: "Planned in backend",
            pageKey: "storage-location-transfer",
            visible: canViewTasks,
            badge: "Planned",
          },
        ],
      },
      {
        key: "issue",
        label: "Issue Process",
        hint: "Reservations, orders, and pick confirmation",
        visible: canViewTasks,
        badge: issueDocuments.length,
        items: [
          {
            key: "issue-documents",
            label: "Issue Against Reservation / Order",
            hint: canConfirmTasks ? "Create tasks" : "View demand documents",
            pageKey: "issue-documents",
            visible: canViewTasks,
            badge: issueDocuments.length,
          },
          {
            key: "issue-execution",
            label: "Issue Execution",
            hint: canConfirmTasks
              ? (canScanTasks ? "Scan / confirm picks" : "Confirm picks")
              : "View task queue",
            pageKey: "issue-execution",
            visible: canViewTasks,
            badge: issueExecutionTasks.length,
          },
        ],
      },
      {
        key: "return",
        label: "Return Process",
        hint: "Reservation, order, and supplier returns",
        visible: canViewTasks,
        badge: returnOrders.length + returnReservations.length + supplierReturns.length,
        items: [
          {
            key: "return-reservation",
            label: "Return Against Reservation",
            hint: "Reservation returns",
            pageKey: "return-reservation",
            visible: canViewTasks,
            badge: returnReservations.length,
          },
          {
            key: "return-order",
            label: "Return Against Order",
            hint: "Order returns",
            pageKey: "return-order",
            visible: canViewTasks,
            badge: returnOrders.length,
          },
          {
            key: "supplier-return",
            label: "Supplier Return",
            hint: "Vendor return documents",
            pageKey: "supplier-return",
            visible: canViewTasks,
            badge: supplierReturns.length,
          },
        ],
      },
      {
        key: "physical",
        label: "Physical Inventory",
        hint: "Count and verify stock differences",
        visible: canViewPhysical,
        badge: physicalDocs.length,
        items: [
          {
            key: "physical-documents",
            label: "PI Documents",
            hint: "Count sessions",
            pageKey: "physical-documents",
            visible: canViewPhysical,
            badge: physicalDocs.length,
          },
          {
            key: "physical-counts",
            label: "Count & Verify",
            hint: canVerifyPhysical ? "Count and verify items" : "Counting view",
            pageKey: "physical-counts",
            visible: canViewPhysical,
            badge: physicalItems.length,
          },
        ],
      },
      ];

      return groups
        .filter((group) => group.visible)
        .map((group) => ({ ...group, items: group.items.filter((item) => item.visible) }));
    },
    [
      canConfirmTasks,
      canPrintLabels,
      canReprintLabels,
      canViewInventory,
      canViewLabels,
      canViewPhysical,
      canViewTasks,
      canVerifyPhysical,
      emptyBins.length,
      goodsReceipts.length,
      issueDocuments.length,
      issueExecutionTasks.length,
      inventoryQuants.length,
      labels.length,
      pendingPrintItems.length,
      physicalDocs.length,
      physicalItems.length,
      plantTransfers.length,
      putawayTasks.length,
      returnOrders.length,
      returnReservations.length,
      supplierReturns.length,
      binTransfers.length,
    ],
  );

  const visiblePageKeys = useMemo<WorkspacePageKey[]>(
    () => ["overview", ...menuGroups.flatMap((group) => group.items.map((item) => item.pageKey))],
    [menuGroups],
  );

  const pageParam = searchParams.get("page");
  const requestedPage = isWorkspacePageKey(pageParam) ? pageParam : "overview";
  const activePage = visiblePageKeys.includes(requestedPage) ? requestedPage : "overview";
  const activePageMeta = WORKSPACE_PAGE_META[activePage];
  const activeTab = activePageMeta.groupKey;
  const activeModule = activeTab === "overview" ? null : availableModules.find((module) => module.key === activeTab) ?? null;
  const activeGroupLabel = menuGroups.find((group) => group.key === activeTab)?.label ?? "Overview";
  const pageHeading = activePage === "overview" ? "Dashboard" : activePageMeta.title;
  const stockMaterialCount = new Set(inventoryQuants.map((quant) => quant.material_code)).size;
  const visiblePageCount = menuGroups.reduce(
    (total, group) => total + (group.key === "overview" ? 1 : group.items.length),
    0,
  );

  useEffect(() => {
    if (requestedPage === activePage) {
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    if (activePage === "overview") {
      nextParams.delete("page");
    } else {
      nextParams.set("page", activePage);
    }
    setSearchParams(nextParams, { replace: true });
  }, [activePage, requestedPage, searchParams, setSearchParams]);

  function pageForGroup(groupKey: MenuGroupKey): WorkspacePageKey {
    if (groupKey === "overview") {
      return "overview";
    }

    const group = menuGroups.find((candidate) => candidate.key === groupKey);
    return group?.items[0]?.pageKey ?? "overview";
  }

  function openWorkspacePage(pageKey: WorkspacePageKey) {
    const nextParams = new URLSearchParams(searchParams);
    if (pageKey === "overview") {
      nextParams.delete("page");
    } else {
      nextParams.set("page", pageKey);
    }

    setExpandedGroups((current) => ({
      ...current,
      [WORKSPACE_PAGE_META[pageKey].groupKey]: true,
    }));
    setSearchParams(nextParams);
  }

  function handleMenuGroupClick(groupKey: MenuGroupKey) {
    openWorkspacePage(pageForGroup(groupKey));
    if (groupKey === "overview") {
      return;
    }

    setExpandedGroups((current) => ({
      ...current,
      [groupKey]: activeTab === groupKey ? !current[groupKey] : true,
    }));
  }
  if (loading) {
    return (
      <main className="screen-center">
        <div className="loading-panel">
          <span className="dot-pulse" />
          <p>Loading warehouse workspace...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="workspace-web-shell">
      <div className="shell-layout workspace-shell-layout">
        <aside className="shell-sidebar workspace-sidebar workspace-shell-sidebar">
          <div>
            <div className="sidebar-brand">
              <span className="workspace-brand-mark">WMS</span>
              <div>
                <strong>Warehouse Management</strong>
                {/* <p>Permission-based warehouse web menu</p> */}
              </div>
            </div>

            <nav className="workspace-menu">
              {menuGroups.map((group) => (
                <div
                  key={group.key}
                  className={expandedGroups[group.key] ? "workspace-menu-group" : "workspace-menu-group collapsed"}
                >
                  <button
                    type="button"
                    className={activeTab === group.key ? "workspace-menu-button active" : "workspace-menu-button"}
                    onClick={() => handleMenuGroupClick(group.key)}
                    aria-expanded={group.items.length ? expandedGroups[group.key] : undefined}
                  >
                    <div className="workspace-menu-button-content">
                      <span>{group.label}</span>
                      {group.badge !== undefined ? <strong>{group.badge}</strong> : null}
                      <small>{group.hint}</small>
                    </div>
                    {group.items.length ? (
                      <span className="workspace-menu-chevron">{expandedGroups[group.key] ? "v" : ">"}</span>
                    ) : null}
                  </button>

                  {group.items.length && expandedGroups[group.key] ? (
                    <div className="workspace-submenu">
                      {group.items.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          className={activePage === item.pageKey ? "workspace-submenu-item active" : "workspace-submenu-item"}
                          onClick={() => openWorkspacePage(item.pageKey)}
                        >
                          <span>{item.label}</span>
                          {item.badge !== undefined ? <strong>{item.badge}</strong> : null}
                          <small>{item.hint}</small>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </nav>
          </div>

          <div className="sidebar-footer">
            <div className="user-mini-card">
              <strong>{auth.user?.full_name ?? "Warehouse user"}</strong>
              <span>{auth.user?.role ?? "Warehouse operator"}</span>
              <span>{auth.user?.org_unit ?? "Takeda"}</span>
            </div>
            {auth.canOpenAdmin ? (
              <Link className="secondary-button sidebar-link" to="/admin">
                Open admin panel
              </Link>
            ) : null}
            <button type="button" className="secondary-button sidebar-action" onClick={() => void loadWorkspaceData()}>
              Refresh data
            </button>
            <button type="button" className="ghost-button sidebar-action" onClick={() => auth.logout()}>
              Sign out
            </button>
          </div>
        </aside>

        <section className="shell-content workspace-content-shell">
          <header className="workspace-page-bar">
            <div className="workspace-page-bar-copy">
              <span className="workspace-page-kicker">{activeGroupLabel}</span>
              <h1>{pageHeading}</h1>
            </div>
            <div className="workspace-page-bar-meta">
              <span className="workspace-page-chip">{visiblePageCount} visible pages</span>
              <span className="workspace-page-user">{auth.user?.full_name ?? "Warehouse user"}</span>
            </div>
          </header>

          {flash ? (
            <div className={flash.type === "error" ? "form-error" : "inline-note"}>{flash.text}</div>
          ) : null}

          {/* <section className="workspace-stage-header">
            <div>
              <span className="eyebrow">Selected area</span>
              <h2>{activePageMeta.title}</h2>
            </div>
            <p>{activePageMeta.description}</p>
          </section> */}

          <section className="workspace-stage">
        {activePage === "overview" ? (
          <div className="desktop-stack">
            {/* <article className="desktop-panel">
              <div className="panel-head">
                <h5>Warehouse dashboard</h5>
                <span className="table-caption">Role-based access summary</span>
              </div>
              <div className="desktop-grid desktop-grid--triple">
                <div className="support-card">
                  <span>Visible pages</span>
                  <strong>{visiblePageCount}</strong>
                  <p>Sidebar pages available to this signed-in warehouse user.</p>
                </div>
                <div className="support-card">
                  <span>Label actions</span>
                  <strong>{canViewLabels ? (canPrintLabels ? "Enabled" : "View only") : "Hidden"}</strong>
                  <p>Goods receipt and label pages are shown only when label permissions exist.</p>
                </div>
                <div className="support-card">
                  <span>Task execution</span>
                  <strong>{canConfirmTasks ? "Enabled" : canViewTasks ? "View only" : "Hidden"}</strong>
                  <p>PutAway and issue confirmation are controlled by task permissions.</p>
                </div>
              </div>
            </article> */}

            <div className="desktop-grid desktop-grid--wide">
              {/* <article className="desktop-panel">
                <div className="panel-head">
                  <h3>Live queue snapshot</h3>
                  <span className="table-caption">What needs attention now</span>
                </div>
                <div className="desktop-grid desktop-grid--triple">
                  <div className="support-card">
                    <span>Inbound queue</span>
                    <strong>{pendingPrintItems.length}</strong>
                    <p>GR lines waiting for label print or warehouse confirmation.</p>
                  </div>
                  <div className="support-card">
                    <span>Execution queue</span>
                    <strong>{tasks.length}</strong>
                    <p>Warehouse tasks currently active across PutAway and issue work.</p>
                  </div>
                  <div className="support-card">
                    <span>Inventory queue</span>
                    <strong>{physicalDocs.length}</strong>
                    <p>Physical inventory documents available for count and verification.</p>
                  </div>
                </div>
              </article> */}

              {/* <article className="desktop-panel">
                <div className="panel-head">
                  <h3>Operational areas</h3>
                  <span className="table-caption">Desktop web modules</span>
                </div>
                <div className="desktop-grid desktop-grid--triple">
                  {availableModules.map((module) => (
                    <button
                      key={module.key}
                      type="button"
                      className="module-tile module-tile--desktop"
                      onClick={() => openWorkspacePage(pageForGroup(module.key))}
                    >
                      <span>{module.status === "active" ? "Available" : "Planned / read-only"}</span>
                      <strong>{module.title}</strong>
                      <p>{module.description}</p>
                    </button>
                  ))}
                </div>
              </article> */}
            </div>

            <div className="desktop-grid desktop-grid--wide">
              <article className="desktop-panel">
                <div className="stock-overview-head">
                  <h3>Bin availability</h3>
                  <div className="stock-overview-switches">
                    <button
                      type="button"
                      className="ghost-button stock-switch-button"
                      onClick={() => openWorkspacePage("stock-view")}
                      disabled={!canViewInventory}
                    >
                      Open stock view
                    </button>
                    <button
                      type="button"
                      className="secondary-button stock-switch-button"
                      onClick={() => openWorkspacePage("empty-bins")}
                      disabled={!canViewInventory}
                    >
                      Open empty bins
                    </button>
                  </div>
                </div>

                {canViewInventory ? (
                  <>
                    <div className="stock-metric-list">
                      <div className="support-card support-card--metric stock-metric-card">
                        <div className="stock-metric-copy">
                          <span>Empty bins available</span>
                          <small>Ready to receive</small>
                        </div>
                        <strong>{emptyBins.length}</strong>
                      </div>
                      <div className="support-card support-card--metric stock-metric-card">
                        <div className="stock-metric-copy">
                          <span>Bins in use</span>
                          <small>Occupied stock bins</small>
                        </div>
                        <strong>{occupiedBinCount}</strong>
                      </div>
                      <div className="support-card support-card--metric stock-metric-card">
                        <div className="stock-metric-copy">
                          <span>Total known bins</span>
                          <small>Empty + occupied</small>
                        </div>
                        <strong>{totalKnownBinCount}</strong>
                      </div>
                      <div className="support-card support-card--metric stock-metric-card">
                        <div className="stock-metric-copy">
                          <span>Warehouses covered</span>
                          <small>Visible warehouse locations</small>
                        </div>
                        <strong>{warehouseCoverageCount}</strong>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="inline-note">
                    Inventory visibility is hidden for this role. Enable `warehouse_ops.inventory.view` to show empty bins, occupied bins, and stock coverage on the dashboard.
                  </div>
                )}
              </article>

              <aside className="desktop-stack">
                <article className="desktop-panel">
                  <div className="panel-head">
                    <h3>Empty-bin preview</h3>
                    <span className="table-caption">{emptyBins.length} available bins</span>
                  </div>
                  {canViewInventory ? (
                    <div className="data-table compact-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Bin</th>
                            <th>Storage Type</th>
                            <th>Warehouse</th>
                          </tr>
                        </thead>
                        <tbody>
                          {emptyBins.length ? (
                            emptyBins.slice(0, 6).map((bin) => (
                              <tr key={bin.bin_id}>
                                <td>
                                  <strong>{bin.bin_code}</strong>
                                  <div>{bin.bin_name}</div>
                                </td>
                                <td>{bin.storage_type_code}</td>
                                <td>{bin.warehouse_code}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={3}>No empty bins are currently visible.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="muted-copy">Inventory visibility is hidden for this role.</p>
                  )}
                </article>

                <article className="desktop-panel">
                  <div className="panel-head">
                    <h3>Bins currently in use</h3>
                    <span className="table-caption">{occupiedBinCount} stocked bins</span>
                  </div>
                  {canViewInventory ? (
                    <div className="data-table compact-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Bin</th>
                            <th>Warehouse</th>
                            <th>Materials</th>
                            <th>Positions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {occupiedBinSummaries.length ? (
                            occupiedBinSummaries.slice(0, 6).map((bin) => (
                              <tr key={bin.key}>
                                <td>
                                  <strong>{bin.binCode}</strong>
                                  <div>{bin.storageTypeCode}</div>
                                </td>
                                <td>{bin.warehouseCode}</td>
                                <td>{bin.materialCount}</td>
                                <td>{bin.stockPositions}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4}>No occupied bins are currently visible.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="muted-copy">Inventory visibility is hidden for this role.</p>
                  )}
                </article>
              </aside>
            </div>
          </div>
        ) : null}

        {activeTab === "inbound" ? (
          <div className="desktop-stack">
            {canViewLabels && activePage === "goods-receipts" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                  <div>
                    <h3>Goods Received List</h3>
                    <p className="muted-copy">Movement type `101` receipts posted against PO and ready for warehouse handling.</p>
                  </div>
                  <div className="panel-actions">
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void openGoodsReceiptCreateModal()}
                      disabled={!canPrintLabels || working === "goods-receipt-form-options" || working === "goods-receipt-create"}
                    >
                      {working === "goods-receipt-form-options" ? "Loading..." : "Create GR"}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => void handleDownloadGoodsReceiptTemplate()}
                      disabled={working === "goods-receipt-template"}
                    >
                      {working === "goods-receipt-template" ? "Preparing..." : "Download Excel template"}
                    </button>
                    <label className="file-picker">
                      <span>{goodsReceiptImportFile?.name ?? "Choose GR Excel file"}</span>
                      <input
                        key={goodsReceiptImportInputKey}
                        type="file"
                        accept=".xlsx"
                        onChange={(event) => setGoodsReceiptImportFile(event.target.files?.[0] ?? null)}
                      />
                    </label>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handleImportGoodsReceipts()}
                      disabled={!canPrintLabels || !goodsReceiptImportFile || working === "goods-receipt-import"}
                    >
                      {working === "goods-receipt-import" ? "Importing..." : "Import GR Excel"}
                    </button>
                    <span className="table-caption">{goodsReceipts.length} GR documents</span>
                  </div>
                </div>

                <div className="inline-note workspace-import-note">
                  Plant, warehouse, supplier, and bin masters should already exist. Use `Create GR` for normal manual entry, or use the Excel import for bulk PO receipt rows. If a material code is new, fill material name and base UOM so the material can be created during GR creation.
                </div>

                {goodsReceiptImportResult ? (
                  <div className="import-result-card">
                    <div className="import-result-grid">
                      <div>
                        <span>Total rows</span>
                        <strong>{goodsReceiptImportResult.summary.total_rows}</strong>
                      </div>
                      <div>
                        <span>Imported</span>
                        <strong>{goodsReceiptImportResult.summary.success_count}</strong>
                      </div>
                      <div>
                        <span>Failed</span>
                        <strong>{goodsReceiptImportResult.summary.failed_count}</strong>
                      </div>
                    </div>

                    {goodsReceiptImportResult.errors.length > 0 ? (
                      <div className="import-error-list">
                        {goodsReceiptImportResult.errors.slice(0, 8).map((error, index) => (
                          <div key={`${error.row}-${index}`} className="import-error-row">
                            <strong>Row {error.row}</strong>
                            <span>{error.message}</span>
                          </div>
                        ))}
                        {goodsReceiptImportResult.errors.length > 8 ? (
                          <p className="muted-copy">
                            Showing first 8 validation errors out of {goodsReceiptImportResult.errors.length}.
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="desktop-split desktop-split--wide">
                  <div className="data-table">
                    <table>
                      <thead>
                        <tr>
                          <th>GR No.</th>
                          <th>PO / Reference</th>
                          <th>Supplier</th>
                          <th>Open items</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {goodsReceipts.map((document) => (
                          <tr
                            key={document.id}
                            className={selectedGoodsReceipt?.id === document.id ? "selected-row" : ""}
                            onClick={() => void handleOpenGoodsReceipt(document)}
                          >
                            <td>{document.document_no}</td>
                            <td>{document.external_reference_no ?? "-"}</td>
                            <td>{document.supplier_name ?? "-"}</td>
                            <td>{document.open_item_count}</td>
                            <td>
                              <StatusBadge status={document.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <aside className="detail-drawer">
                    <div className="drawer-hero">
                      <span>Selected goods receipt</span>
                      <strong>{selectedGoodsReceipt?.document_no ?? "Select a GR document"}</strong>
                      <p>Review the PO reference and choose a line item for label print or warehouse follow-up.</p>
                    </div>

                    {selectedGoodsReceipt ? (
                      <div className="detail-stack">
                        <div className="kv-grid">
                          <div>
                            <span>PO reference</span>
                            <strong>{selectedGoodsReceipt.external_reference_no ?? "-"}</strong>
                          </div>
                          <div>
                            <span>Posting date</span>
                            <strong>{formatDate(selectedGoodsReceipt.posting_date)}</strong>
                          </div>
                          <div>
                            <span>Supplier</span>
                            <strong>{selectedGoodsReceipt.supplier_name ?? "-"}</strong>
                          </div>
                          <div>
                            <span>Warehouse</span>
                            <strong>{selectedGoodsReceipt.warehouse_code ?? "-"}</strong>
                          </div>
                        </div>

                        <div className="data-table compact-table">
                          <table>
                            <thead>
                              <tr>
                                <th>Line</th>
                                <th>Material</th>
                                <th>Open Qty</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {goodsReceiptItems.map((item) => (
                                <tr
                                  key={item.id}
                                  className={selectedGoodsReceiptItem?.id === item.id ? "selected-row" : ""}
                                  onClick={() => setSelectedGoodsReceiptItem(item)}
                                >
                                  <td>{item.line_no}</td>
                                  <td>
                                    <strong>{item.material_code}</strong>
                                    <div>{item.material_name}</div>
                                  </td>
                                  <td>
                                    {item.open_quantity ?? item.quantity} {item.uom}
                                  </td>
                                  <td>
                                    <StatusBadge status={item.status} />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="action-row">
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => openWorkspacePage("label-print")}
                            disabled={!selectedGoodsReceiptItem}
                          >
                            Open label print
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="muted-copy">Select a goods receipt to inspect the received PO items.</p>
                    )}
                  </aside>
                </div>
              </article>
            ) : null}

            {canViewLabels && activePage === "label-print" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                <div>
                    <h3>Label Print</h3>
                    <p className="muted-copy">Prepare label print from the selected goods receipt item.</p>
                  </div>
                  <span className="table-caption">Pending queue: {pendingPrintItems.length}</span>
                </div>

                <div className="desktop-split desktop-split--wide">
                  <div className="data-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Line</th>
                          <th>Material</th>
                          <th>Batch / SU</th>
                          <th>Open Qty</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {goodsReceiptItems.map((item) => (
                          <tr
                            key={item.id}
                            className={selectedGoodsReceiptItem?.id === item.id ? "selected-row" : ""}
                            onClick={() => setSelectedGoodsReceiptItem(item)}
                          >
                            <td>{item.line_no}</td>
                            <td>
                              <strong>{item.material_code}</strong>
                              <div>{item.material_name}</div>
                            </td>
                            <td>{item.batch_code ?? item.su_no ?? "-"}</td>
                            <td>
                              {item.open_quantity ?? item.quantity} {item.uom}
                            </td>
                            <td>
                              <StatusBadge status={item.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <aside className="detail-drawer">
                    <div className="drawer-hero">
                      <span>Label print</span>
                      <strong>{printTarget?.documentNo ?? "Select a GR line"}</strong>
                      <p>Open a receipt-style preview first, then print the label from the popup.</p>
                    </div>

                    {printTarget ? (
                      <div className="detail-stack">
                        <div className="kv-grid">
                          <div>
                            <span>Material</span>
                            <strong>{printTarget.materialCode}</strong>
                          </div>
                          <div>
                            <span>Open quantity</span>
                            <strong>
                              {printTarget.quantity} {printTarget.uom}
                            </strong>
                          </div>
                          <div>
                            <span>Batch</span>
                            <strong>{printTarget.batchCode ?? "-"}</strong>
                          </div>
                          <div>
                            <span>Storage unit</span>
                            <strong>{printTarget.suNo ?? "-"}</strong>
                          </div>
                        </div>

                        <div className="readonly-field">
                          <span>Description</span>
                          <strong>{printTarget.materialName}</strong>
                        </div>

                        <div className="inline-note">
                          Preview opens in a popup receipt layout with QR code, GR details, supplier, PO reference, and final print action.
                        </div>

                        {!canPrintLabels ? (
                          <div className="inline-note">This user can view the print queue but does not have `warehouse_ops.labels.print` permission.</div>
                        ) : null}

                        <div className="form-grid">
                          <label>
                            <span>Copies</span>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={printCopies}
                              onChange={(event) => setPrintCopies(Number(event.target.value))}
                            />
                          </label>
                          <label>
                            <span>Printer name</span>
                            <input
                              value={printerName}
                              onChange={(event) => setPrinterName(event.target.value)}
                              placeholder="Optional printer mapping"
                            />
                          </label>
                        </div>

                        <div className="action-row">
                          <button
                            type="button"
                            className="primary-button"
                            onClick={() => openLabelPreview()}
                            disabled={working === "print-labels" || !canPrintLabels}
                          >
                            Open print preview
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="muted-copy">Select a GR line from the list to open the print drawer.</p>
                    )}
                  </aside>
                </div>
              </article>
            ) : null}

            <div className="desktop-stack">
              {canReprintLabels && activePage === "reprint" ? (
                <article className="desktop-panel">
                  <div className="panel-head">
                    <div>
                      <h3>Reprint</h3>
                      <p className="muted-copy">Use only when the original label is missing, damaged, or incorrect.</p>
                    </div>
                    <span className="table-caption">Controlled reprint queue</span>
                  </div>

                  <div className="desktop-split">
                    <div className="data-table compact-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Label</th>
                            <th>Material</th>
                            <th>Printed</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {labels.map((label) => (
                            <tr
                              key={label.id}
                              className={selectedLabel?.id === label.id ? "selected-row" : ""}
                              onClick={() => setSelectedLabel(label)}
                            >
                              <td>{label.label_no}</td>
                              <td>
                                <strong>{label.material_code}</strong>
                                <div>{label.material_name}</div>
                              </td>
                              <td>{label.print_count}</td>
                              <td>
                                <StatusBadge status={label.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <aside className="detail-drawer detail-drawer--compact">
                      <div className="drawer-hero">
                        <span>Reprint request</span>
                        <strong>{selectedLabel?.label_no ?? "Select a label"}</strong>
                        <p>Capture justification before sending a reprint batch.</p>
                      </div>

                      {selectedLabel ? (
                        <div className="detail-stack">
                          <div className="kv-grid">
                            <div>
                              <span>Document</span>
                              <strong>{selectedLabel.document_no ?? "-"}</strong>
                            </div>
                            <div>
                              <span>Last printed</span>
                              <strong>{formatDate(selectedLabel.last_printed_at)}</strong>
                            </div>
                          </div>
                          <div className="form-grid">
                            <label className="full-span">
                              <span>Reason</span>
                              <textarea
                                rows={4}
                                value={reprintReason}
                                onChange={(event) => setReprintReason(event.target.value)}
                                placeholder="State why the label needs to be reprinted"
                              />
                            </label>
                            <label>
                              <span>Copies</span>
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={reprintCopies}
                                onChange={(event) => setReprintCopies(Number(event.target.value))}
                              />
                            </label>
                          </div>
                          <div className="action-row">
                            <button
                              type="button"
                              className="primary-button"
                              onClick={() => void handleReprintLabel()}
                              disabled={working === "reprint-label" || !reprintReason.trim()}
                            >
                              {working === "reprint-label" ? "Submitting..." : "Reprint label"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="muted-copy">Choose a previously printed label to open the reprint drawer.</p>
                      )}
                    </aside>
                  </div>
                </article>
              ) : null}

              {canViewTasks && activePage === "putaway" ? (
                <article className="desktop-panel">
                  <div className="panel-head">
                    <div>
                      <h3>PutAway</h3>
                      <p className="muted-copy">Move received goods from the receiving area into the final storage bin.</p>
                    </div>
                    <span className="table-caption">PutAway control desk</span>
                  </div>

                  <div className="desktop-split">
                    <div className="data-table compact-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Task</th>
                            <th>Material</th>
                            <th>To Bin</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {putawayTasks.map((task) => (
                            <tr
                              key={task.id}
                              className={activePutawayTask?.id === task.id ? "selected-row" : ""}
                              onClick={() => focusTask(task)}
                            >
                              <td>{task.task_no}</td>
                              <td>{task.material_code ?? "-"}</td>
                              <td>{task.to_bin_code ?? "Not assigned"}</td>
                              <td>
                                <StatusBadge status={task.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <aside className="detail-drawer detail-drawer--compact">
                      <div className="drawer-hero">
                        <span>PutAway drawer</span>
                        <strong>{activePutawayTask?.task_no ?? "Select a task"}</strong>
                        <p>Confirm the move from receiving area to the final warehouse storage location.</p>
                      </div>

                      {activePutawayTask ? (
                        <div className="detail-stack">
                          <div className="kv-grid">
                            <div>
                              <span>Document</span>
                              <strong>{activePutawayTask.document_no ?? "-"}</strong>
                            </div>
                            <div>
                              <span>Receiving area / source bin</span>
                              <strong>{activePutawayTask.from_bin_code ?? "GR receiving area"}</strong>
                            </div>
                            <div>
                              <span>Material</span>
                              <strong>{activePutawayTask.material_code ?? "-"}</strong>
                            </div>
                            <div>
                              <span>Storage unit</span>
                              <strong>{activePutawayTask.su_no ?? "-"}</strong>
                            </div>
                          </div>
                          <div className="inline-note">
                            Flow: PO {"->"} GR {"->"} PutAway {"->"} Stock available in bin. GR import should bring the received material and receiving-area source bin only. Final storage bin allocation happens here during PutAway.
                          </div>
                          {putawayFeedback ? (
                            <div className={putawayFeedback.type === "error" ? "form-error" : "inline-note"}>
                              {putawayFeedback.text}
                            </div>
                          ) : null}
                          {!canConfirmTasks ? (
                            <div className="inline-note">This user can view PutAway tasks but does not have `warehouse_ops.tasks.confirm` permission.</div>
                          ) : null}
                          <div className="form-grid">
                            <label className="full-span">
                              <span>Suggested destination bins</span>
                              <select
                                value={putawayDestinationBinId}
                                onChange={(event) => {
                                  const nextBin = availablePutawayBins.find((bin) => bin.bin_id === event.target.value);
                                  if (!nextBin) {
                                    setPutawayDestinationBinId("");
                                    setPutawayDestinationBinCode("");
                                    setPutawayDestinationBinInput("");
                                    setPutawayFeedback(null);
                                    return;
                                  }

                                  selectPutawayBin(nextBin);
                                }}
                              >
                                <option value="">Select destination bin</option>
                                {availablePutawayBins.map((bin) => (
                                  <option key={bin.bin_id} value={bin.bin_id}>
                                    {bin.bin_code} · {bin.storage_type_code} · {bin.storage_location_code}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="full-span">
                              <span>Bin scan / bin code</span>
                              <div className="field-action-group">
                                <input
                                  value={putawayDestinationBinInput}
                                  onChange={(event) => {
                                    setPutawayDestinationBinInput(event.target.value.toUpperCase());
                                    setPutawayFeedback(null);
                                  }}
                                  placeholder="Scan or type destination bin code"
                                />
                                <button
                                  type="button"
                                  className="secondary-button"
                                  onClick={() => void handleValidatePutawayBin()}
                                  disabled={working === "scan-putaway-bin"}
                                >
                                  {working === "scan-putaway-bin" ? "Validating..." : "Validate bin"}
                                </button>
                              </div>
                            </label>
                            <label>
                              <span>Confirmed qty</span>
                              <input
                                type="number"
                                min={0}
                                value={putawayConfirmQty}
                                onChange={(event) => setPutawayConfirmQty(event.target.value)}
                              />
                            </label>
                            <label>
                              <span>Storage unit id</span>
                              <input
                                value={putawayStorageUnitId}
                                onChange={(event) => setPutawayStorageUnitId(event.target.value)}
                                placeholder="Optional storage unit UUID"
                              />
                            </label>
                          </div>
                          <div className="putaway-bin-summary">
                            <span>Allocated destination</span>
                            <strong>{putawayDestinationBinCode || "Not selected"}</strong>
                            <small>
                              {selectedPutawayBin
                                ? `${selectedPutawayBin.warehouse_code} · ${selectedPutawayBin.storage_type_name} · ${selectedPutawayBin.storage_location_name}`
                                : "Select an empty-bin suggestion or validate a scanned bin code."}
                            </small>
                          </div>
                          <div className="action-row">
                            <button
                              type="button"
                              className="primary-button"
                              onClick={() => void handleConfirmPutawayTask()}
                              disabled={
                                working === "confirm-putaway" ||
                                working === "scan-putaway-bin" ||
                                !canConfirmTasks ||
                                !putawayDestinationBinId
                              }
                            >
                              {working === "confirm-putaway" ? "Confirming..." : "Confirm PutAway"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="muted-copy">Select a PutAway task from the table to open the confirmation drawer.</p>
                      )}
                    </aside>
                  </div>
                </article>
              ) : null}
            </div>
          </div>
        ) : null}

        {activeTab === "stock" ? (
          activePage === "stock-view" ? (
            <div className="desktop-grid desktop-grid--wide">
              <article className="desktop-panel">
                <div className="panel-head">
                  <div>
                    <h3>Stock Available in Bin</h3>
                    <p className="muted-copy">Desktop stock visibility after PutAway posting.</p>
                  </div>
                  <span className="table-caption">{inventoryQuants.length} quant rows</span>
                </div>

                <div className="data-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th>Warehouse</th>
                        <th>Storage Type</th>
                        <th>Bin</th>
                        <th>Available</th>
                        <th>Batch / SU</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventoryQuants.map((quant) => (
                        <tr key={quant.id}>
                          <td>
                            <strong>{quant.material_code}</strong>
                            <div>{quant.material_name}</div>
                          </td>
                          <td>{quant.warehouse_code ?? "-"}</td>
                          <td>{quant.storage_type_code ?? "-"}</td>
                          <td>{quant.bin_code ?? "-"}</td>
                          <td>
                            {quant.available_qty} {quant.uom}
                          </td>
                          <td>{quant.batch_code ?? quant.su_no ?? "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>

              <aside className="desktop-stack">
                <article className="desktop-panel">
                  <div className="panel-head">
                    <h3>Stock insights</h3>
                    <span className="table-caption">Warehouse readiness</span>
                  </div>
                  <div className="desktop-grid desktop-grid--dual">
                    <div className="support-card">
                      <span>Materials on hand</span>
                      <strong>{stockMaterialCount}</strong>
                      <p>Distinct materials visible in the current warehouse stock snapshot.</p>
                    </div>
                    <div className="support-card">
                      <span>Empty bins</span>
                      <strong>{emptyBins.length}</strong>
                      <p>Available warehouse bins ready to receive future stock movement.</p>
                    </div>
                  </div>
                </article>

                <article className="desktop-panel">
                  <div className="panel-head">
                    <h3>Supporting empty-bin view</h3>
                    <span className="table-caption">Bin availability</span>
                  </div>
                  <div className="data-table compact-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Bin</th>
                          <th>Storage Type</th>
                          <th>Warehouse</th>
                          <th>Plant</th>
                        </tr>
                      </thead>
                      <tbody>
                        {emptyBins.map((bin) => (
                          <tr key={bin.bin_id}>
                            <td>
                              <strong>{bin.bin_code}</strong>
                              <div>{bin.bin_name}</div>
                            </td>
                            <td>{bin.storage_type_code}</td>
                            <td>{bin.warehouse_code}</td>
                            <td>{bin.plant_code}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              </aside>
            </div>
          ) : (
            <div className="desktop-grid desktop-grid--wide">
              <article className="desktop-panel">
                <div className="panel-head">
                  <div>
                    <h3>Empty Bins</h3>
                    <p className="muted-copy">Review free bins available for future putaway and transfer activity.</p>
                  </div>
                  <span className="table-caption">{emptyBins.length} available bins</span>
                </div>
                <div className="data-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Bin</th>
                        <th>Storage Type</th>
                        <th>Warehouse</th>
                        <th>Plant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emptyBins.map((bin) => (
                        <tr key={bin.bin_id}>
                          <td>
                            <strong>{bin.bin_code}</strong>
                            <div>{bin.bin_name}</div>
                          </td>
                          <td>{bin.storage_type_code}</td>
                          <td>{bin.warehouse_code}</td>
                          <td>{bin.plant_code}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>

              <aside className="desktop-stack">
                <article className="desktop-panel">
                  <div className="panel-head">
                    <h3>Bin readiness</h3>
                    <span className="table-caption">Capacity summary</span>
                  </div>
                  <div className="desktop-grid desktop-grid--dual">
                    <div className="support-card">
                      <span>Empty bins</span>
                      <strong>{emptyBins.length}</strong>
                      <p>Free bins currently available to receive stock.</p>
                    </div>
                    <div className="support-card">
                      <span>Quant rows</span>
                      <strong>{inventoryQuants.length}</strong>
                      <p>Current occupied stock positions visible in the warehouse snapshot.</p>
                    </div>
                  </div>
                </article>

                <article className="desktop-panel">
                  <div className="panel-head">
                    <h3>Current stock snapshot</h3>
                    <span className="table-caption">Material coverage</span>
                  </div>
                  <div className="desktop-grid desktop-grid--dual">
                    <div className="support-card">
                      <span>Materials on hand</span>
                      <strong>{stockMaterialCount}</strong>
                      <p>Distinct materials currently visible in available stock.</p>
                    </div>
                    <div className="support-card">
                      <span>Warehouses covered</span>
                      <strong>{new Set(inventoryQuants.map((quant) => quant.warehouse_code ?? "-")).size}</strong>
                      <p>Warehouse locations represented in the current stock snapshot.</p>
                    </div>
                  </div>
                </article>
              </aside>
            </div>
          )
        ) : null}

        {activeTab === "transfer" ? (
          <div className="desktop-stack">
            {/* <article className="desktop-panel">
              <div className="panel-head">
                <div>
                  <h3>Warehouse Transfer Operations</h3>
                  <p className="muted-copy">Execute internal warehouse movements directly from the desktop operator view.</p>
                </div>
                <span className="table-caption">{canConfirmTasks ? "Transfer posting enabled" : "View-only transfer visibility"}</span>
              </div>

              <div className="desktop-grid desktop-grid--triple">
                <div className="support-card">
                  <span>Bin to Bin</span>
                  <strong>{binTransfers.length}</strong>
                  <p>Live stock can now be moved from one source bin to another destination bin.</p>
                </div>
                <div className="support-card">
                  <span>Plant to Plant</span>
                  <strong>{plantTransfers.length}</strong>
                  <p>Cross-plant transfers currently exposed by the operations API.</p>
                </div>
                <div className="support-card">
                  <span>Storage Location to Storage Location</span>
                  <strong>Planned</strong>
                  <p>The business flow requires it, but the backend endpoint is not live yet.</p>
                </div>
              </div>
            </article> */}

            <div className="desktop-stack">
              {activePage === "bin-transfer" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                  <div>
                    <h3>Bin to Bin Transfer</h3>
                    <p className="muted-copy">Search a live stock position, enter quantity, and post the move between bins.</p>
                  </div>
                  <span className="table-caption">Movement type 311</span>
                </div>

                {!canViewInventory ? (
                  <div className="inline-note">
                    Live source-stock search needs `warehouse_ops.inventory.view` permission. Keep this page visible for transfer history, or grant inventory visibility for full execution.
                  </div>
                ) : null}

                {binTransferFeedback ? (
                  <div className={binTransferFeedback.type === "error" ? "form-error" : "inline-note"}>
                    {binTransferFeedback.text}
                  </div>
                ) : null}

                {!canConfirmTasks ? (
                  <div className="inline-note">
                    This user can review transfer stock and documents but does not have `warehouse_ops.tasks.confirm` permission to post the movement.
                  </div>
                ) : null}

                <div className="bin-transfer-shell">
                  <section className="bin-transfer-search-panel">
                    <label className="full-span">
                      <span>Material / source search</span>
                      <div className="field-action-group bin-transfer-search-bar">
                        <input
                          value={binTransferMaterialQuery}
                          onChange={(event) => {
                            setBinTransferMaterialQuery(event.target.value.toUpperCase());
                            setBinTransferFeedback(null);
                          }}
                          placeholder="Material code, description, source bin, batch, or SU"
                          disabled={!canViewInventory}
                        />
                        <button
                          type="button"
                          className="primary-button"
                          onClick={handleSelectTransferMaterial}
                          disabled={!canViewInventory}
                        >
                          Load Material
                        </button>
                      </div>
                    </label>

                    <div className="panel-head panel-head--nested">
                      <div>
                        <h4>Available source stock</h4>
                        <p className="muted-copy">Pick the exact stock position to transfer from.</p>
                      </div>
                      <span className="table-caption">{transferSourceCandidates.length} matches</span>
                    </div>

                    <div className="bin-transfer-source-list">
                      {transferSourceCandidates.length ? (
                        transferSourceCandidates.map((quant) => (
                          <button
                            key={quant.id}
                            type="button"
                            className={`bin-transfer-source-card${selectedBinTransferQuantId === quant.id ? " active" : ""}`}
                            onClick={() => selectBinTransferSource(quant)}
                            disabled={!canViewInventory}
                          >
                            <div className="bin-transfer-source-card__head">
                              <strong>{quant.material_code}</strong>
                              <span>
                                {quant.available_qty} {quant.uom}
                              </span>
                            </div>
                            <p>{quant.material_name}</p>
                            <div className="bin-transfer-source-card__meta">
                              <span>From {quant.bin_code ?? "-"}</span>
                              <span>{quant.storage_type_name ?? "-"}</span>
                              <span>{quant.batch_code ?? quant.su_no ?? "No batch / SU"}</span>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="inline-note">No stock positions match the current search.</div>
                      )}
                    </div>
                  </section>

                  <section className="bin-transfer-form-panel">
                    {selectedBinTransferQuant ? (
                      <>
                        <div className="bin-transfer-form-head">
                          <span className="eyebrow">Selected material</span>
                          <h4>{selectedBinTransferQuant.material_code}</h4>
                          <p>{selectedBinTransferQuant.material_name}</p>
                        </div>

                        <div className="bin-transfer-mobile-card">
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Mat.</span>
                            <strong>{selectedBinTransferQuant.material_code}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Mat. Desc.</span>
                            <p>{selectedBinTransferQuant.material_name}</p>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Transfer Quantity</span>
                            <div className="bin-transfer-quantity-row">
                              <input
                                type="number"
                                min={0}
                                step="0.001"
                                value={binTransferQuantity}
                                onChange={(event) => {
                                  setBinTransferQuantity(event.target.value);
                                  setBinTransferFeedback(null);
                                }}
                                placeholder={`Available ${selectedBinTransferQuant.available_qty}`}
                              />
                              <span>{selectedBinTransferQuant.uom}</span>
                            </div>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Movement</span>
                            <strong>311</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Storage Type</span>
                            <strong>{selectedBinTransferQuant.storage_type_name ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">From Bin #</span>
                            <input
                              value={binTransferFromBinCode}
                              onChange={(event) => {
                                setBinTransferFromBinCode(event.target.value.toUpperCase());
                                setBinTransferFeedback(null);
                              }}
                              placeholder="Source bin"
                            />
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">To Bin #</span>
                            <input
                              value={binTransferToBinCode}
                              onChange={(event) => {
                                setBinTransferToBinCode(event.target.value.toUpperCase());
                                setBinTransferFeedback(null);
                              }}
                              placeholder="Destination bin"
                            />
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Warehouse</span>
                            <strong>{selectedBinTransferQuant.warehouse_code ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Batch / SU</span>
                            <strong>{selectedBinTransferQuant.batch_code ?? selectedBinTransferQuant.su_no ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Reference</span>
                            <input
                              value={binTransferReferenceNo}
                              onChange={(event) => setBinTransferReferenceNo(event.target.value.toUpperCase())}
                              placeholder="Optional transfer reference"
                            />
                          </div>
                          <div className="bin-transfer-fieldset bin-transfer-fieldset--full">
                            <span className="bin-transfer-label">Remarks</span>
                            <textarea
                              rows={3}
                              value={binTransferRemarks}
                              onChange={(event) => setBinTransferRemarks(event.target.value)}
                              placeholder="Optional operator note"
                            />
                          </div>
                        </div>

                        <div className="bin-transfer-suggestion-strip">
                          <span>Suggested empty bins</span>
                          <div className="bin-transfer-chip-row">
                            {suggestedTransferBins.length ? (
                              suggestedTransferBins.map((bin) => (
                                <button
                                  key={bin.bin_id}
                                  type="button"
                                  className={`ghost-button bin-transfer-chip${binTransferToBinCode === bin.bin_code ? " active" : ""}`}
                                  onClick={() => {
                                    setBinTransferToBinCode(bin.bin_code);
                                    setBinTransferFeedback(null);
                                  }}
                                >
                                  {bin.bin_code}
                                </button>
                              ))
                            ) : (
                              <span className="muted-copy">No empty-bin suggestions available.</span>
                            )}
                          </div>
                        </div>

                        <div className="action-row">
                          <button
                            type="button"
                            className="primary-button"
                            onClick={() => void handleSubmitBinTransfer()}
                            disabled={working === "submit-bin-transfer" || !canConfirmTasks}
                          >
                            {working === "submit-bin-transfer" ? "Posting Transfer..." : "Transfer"}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="bin-transfer-empty-state">
                        <span className="eyebrow">Transfer workspace</span>
                        <h4>Select a material stock position</h4>
                        <p>Use the material search on the left, then enter quantity, source bin, and destination bin like the handheld screen flow.</p>
                      </div>
                    )}
                  </section>
                </div>
              </article>
              ) : null}

              {activePage === "bin-transfer" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                  <div>
                    <h3>Recent bin transfer documents</h3>
                    <p className="muted-copy">Open posted or in-progress transfer documents and inspect each item movement.</p>
                  </div>
                  <span className="table-caption">{binTransfers.length} documents</span>
                </div>
                <div className="desktop-split desktop-split--wide">
                  <div className="data-table compact-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Document</th>
                          <th>Status</th>
                          <th>Reference</th>
                          <th>Posting Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {binTransfers.map((document) => (
                          <tr
                            key={document.id}
                            className={`clickable-row${selectedBinTransfer?.id === document.id ? " selected-row" : ""}`}
                            onClick={() => void handleOpenBinTransferDocument(document)}
                          >
                            <td>
                              <strong>{document.document_no}</strong>
                              <div>{document.warehouse_code ?? document.plant_code ?? "-"}</div>
                            </td>
                            <td>
                              <StatusBadge status={document.status} />
                            </td>
                            <td>{document.external_reference_no ?? "-"}</td>
                            <td>{formatDate(document.posting_date)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <aside className="detail-drawer detail-drawer--compact">
                    {selectedBinTransfer ? (
                      <>
                        <div className="drawer-hero">
                          <span>Selected transfer</span>
                          <strong>{selectedBinTransfer.document_no}</strong>
                          <p>
                            {selectedBinTransfer.warehouse_name ?? selectedBinTransfer.warehouse_code ?? "Warehouse"}
                            {" · "}
                            {selectedBinTransfer.plant_code ?? "Plant"}
                          </p>
                        </div>

                        <div className="detail-stack">
                          <div className="support-card">
                            <span>Status</span>
                            <strong>{normalizeStatus(selectedBinTransfer.status)}</strong>
                            <p>Reference: {selectedBinTransfer.external_reference_no ?? "Not provided"}</p>
                          </div>

                          {selectedBinTransferItems.length ? (
                            selectedBinTransferItems.map((item) => (
                              <div key={item.id} className="support-card">
                                <span>Line {item.line_no}</span>
                                <strong>{item.material_code}</strong>
                                <p>{item.material_name}</p>
                                <p>
                                  {item.quantity} {item.uom} from {item.from_bin_code ?? "-"} to {item.to_bin_code ?? "-"}
                                </p>
                                <StatusBadge status={item.status} />
                              </div>
                            ))
                          ) : (
                            <p className="muted-copy">Open a transfer document to review item-level movement lines.</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="muted-copy">No bin transfer document is currently selected.</p>
                    )}
                  </aside>
                </div>
              </article>
              ) : null}

              {activePage === "plant-transfer" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                  <div>
                    <h3>Plant to Plant Transfer</h3>
                    <p className="muted-copy">Search a live stock position, choose a destination bin in another plant, and post the move.</p>
                  </div>
                  <span className="table-caption">Movement type 351</span>
                </div>

                {!canViewInventory ? (
                  <div className="inline-note">
                    Live source-stock search needs `warehouse_ops.inventory.view` permission. Keep this page visible for transfer history, or grant inventory visibility for full execution.
                  </div>
                ) : null}

                {plantTransferFeedback ? (
                  <div className={plantTransferFeedback.type === "error" ? "form-error" : "inline-note"}>
                    {plantTransferFeedback.text}
                  </div>
                ) : null}

                {!canConfirmTasks ? (
                  <div className="inline-note">
                    This user can review plant transfer stock and documents but does not have `warehouse_ops.tasks.confirm` permission to post the movement.
                  </div>
                ) : null}

                <div className="bin-transfer-shell">
                  <section className="bin-transfer-search-panel">
                    <label className="full-span">
                      <span>Material / source search</span>
                      <div className="field-action-group bin-transfer-search-bar">
                        <input
                          value={plantTransferMaterialQuery}
                          onChange={(event) => {
                            setPlantTransferMaterialQuery(event.target.value.toUpperCase());
                            setPlantTransferFeedback(null);
                          }}
                          placeholder="Search material, bin, batch, storage unit, plant..."
                        />
                        <button
                          type="button"
                          className="primary-button"
                          onClick={handleSelectPlantTransferMaterial}
                          disabled={!canViewInventory}
                        >
                          Find
                        </button>
                      </div>
                    </label>

                    <div className="panel-head">
                      <h3>Source stock matches</h3>
                      <span className="table-caption">{plantTransferSourceCandidates.length} matches</span>
                    </div>

                    <div className="bin-transfer-source-list">
                      {plantTransferSourceCandidates.length ? (
                        plantTransferSourceCandidates.map((quant) => (
                          <button
                            key={quant.id}
                            type="button"
                            className={`bin-transfer-source-card${selectedPlantTransferQuantId === quant.id ? " active" : ""}`}
                            onClick={() => selectPlantTransferSource(quant)}
                          >
                            <div className="bin-transfer-source-card__head">
                              <strong>{quant.material_code}</strong>
                              <span>
                                {quant.available_qty} {quant.uom}
                              </span>
                            </div>
                            <p>{quant.material_name}</p>
                            <div className="bin-transfer-source-card__meta">
                              <span>{quant.bin_code ?? "No bin"}</span>
                              <span>{quant.warehouse_code ?? "-"}</span>
                              <span>{quant.plant_code ?? "-"}</span>
                            </div>
                          </button>
                        ))
                      ) : (
                        <p className="muted-copy">No source stock positions are currently available.</p>
                      )}
                    </div>
                  </section>

                  <section className="bin-transfer-form-panel">
                    {selectedPlantTransferQuant ? (
                      <>
                        <div className="bin-transfer-form-head">
                          <div>
                            <h4>{selectedPlantTransferQuant.material_code}</h4>
                            <p>{selectedPlantTransferQuant.material_name}</p>
                          </div>
                          <StatusBadge status="Ready" />
                        </div>

                        <div className="bin-transfer-mobile-card">
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Mat.</span>
                            <strong>{selectedPlantTransferQuant.material_code}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Mat. Desc.</span>
                            <p>{selectedPlantTransferQuant.material_name}</p>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Transfer Quantity</span>
                            <div className="bin-transfer-quantity-row">
                              <input
                                value={plantTransferQuantity}
                                onChange={(event) => {
                                  setPlantTransferQuantity(event.target.value);
                                  setPlantTransferFeedback(null);
                                }}
                                placeholder={`Available ${selectedPlantTransferQuant.available_qty}`}
                              />
                              <span>{selectedPlantTransferQuant.uom}</span>
                            </div>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Movement</span>
                            <strong>351</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Source Plant</span>
                            <strong>{selectedPlantTransferQuant.plant_code ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Source Warehouse</span>
                            <strong>{selectedPlantTransferQuant.warehouse_code ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">From Bin #</span>
                            <input
                              value={plantTransferFromBinCode}
                              onChange={(event) => {
                                setPlantTransferFromBinCode(event.target.value.toUpperCase());
                                setPlantTransferFeedback(null);
                              }}
                              placeholder="Source bin"
                            />
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">To Bin #</span>
                            <input
                              value={plantTransferToBinCode}
                              onChange={(event) => {
                                setPlantTransferToBinCode(event.target.value.toUpperCase());
                                setPlantTransferFeedback(null);
                              }}
                              placeholder="Destination bin in another plant"
                            />
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Destination Plant</span>
                            <strong>{selectedPlantTransferDestination?.plant_code ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Destination Warehouse</span>
                            <strong>{selectedPlantTransferDestination?.warehouse_code ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Storage Type</span>
                            <strong>{selectedPlantTransferDestination?.storage_type_code ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Batch / SU</span>
                            <strong>{selectedPlantTransferQuant.batch_code ?? selectedPlantTransferQuant.su_no ?? "-"}</strong>
                          </div>
                          <div className="bin-transfer-fieldset">
                            <span className="bin-transfer-label">Reference</span>
                            <input
                              value={plantTransferReferenceNo}
                              onChange={(event) => setPlantTransferReferenceNo(event.target.value.toUpperCase())}
                              placeholder="Optional transfer reference"
                            />
                          </div>
                          <div className="bin-transfer-fieldset bin-transfer-fieldset--full">
                            <span className="bin-transfer-label">Remarks</span>
                            <textarea
                              rows={3}
                              value={plantTransferRemarks}
                              onChange={(event) => setPlantTransferRemarks(event.target.value)}
                              placeholder="Optional operator note"
                            />
                          </div>
                        </div>

                        <div className="bin-transfer-suggestion-strip">
                          <span>Suggested destination bins in other plants</span>
                          <div className="bin-transfer-chip-row">
                            {suggestedPlantTransferBins.length ? (
                              suggestedPlantTransferBins.map((bin) => (
                                <button
                                  key={bin.bin_id}
                                  type="button"
                                  className={`ghost-button bin-transfer-chip${plantTransferToBinCode === bin.bin_code ? " active" : ""}`}
                                  onClick={() => {
                                    setPlantTransferToBinCode(bin.bin_code);
                                    setPlantTransferFeedback(null);
                                  }}
                                >
                                  {bin.bin_code}
                                </button>
                              ))
                            ) : (
                              <span className="muted-copy">No cross-plant empty-bin suggestions available.</span>
                            )}
                          </div>
                        </div>

                        <div className="action-row">
                          <button
                            type="button"
                            className="primary-button"
                            onClick={() => void handleSubmitPlantTransfer()}
                            disabled={working === "submit-plant-transfer" || !canConfirmTasks}
                          >
                            {working === "submit-plant-transfer" ? "Posting Transfer..." : "Transfer"}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="bin-transfer-empty-state">
                        <span className="eyebrow">Transfer workspace</span>
                        <h4>Select a material stock position</h4>
                        <p>Use the material search on the left, then enter quantity, source bin, and destination bin in another plant.</p>
                      </div>
                    )}
                  </section>
                </div>
              </article>
              ) : null}

              {activePage === "plant-transfer" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                  <div>
                    <h3>Recent plant transfer documents</h3>
                    <p className="muted-copy">Open posted or in-progress inter-plant transfer documents and inspect each item movement.</p>
                  </div>
                  <span className="table-caption">{plantTransfers.length} documents</span>
                </div>
                <div className="desktop-split desktop-split--wide">
                  <div className="data-table compact-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Document</th>
                          <th>Status</th>
                          <th>Reference</th>
                          <th>Posting Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {plantTransfers.map((document) => (
                          <tr
                            key={document.id}
                            className={`clickable-row${selectedPlantTransfer?.id === document.id ? " selected-row" : ""}`}
                            onClick={() => void handleOpenPlantTransferDocument(document)}
                          >
                            <td>
                              <strong>{document.document_no}</strong>
                              <div>{document.warehouse_code ?? document.plant_code ?? "-"}</div>
                            </td>
                            <td>
                              <StatusBadge status={document.status} />
                            </td>
                            <td>{document.external_reference_no ?? "-"}</td>
                            <td>{formatDate(document.posting_date)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <aside className="detail-drawer detail-drawer--compact">
                    {selectedPlantTransfer ? (
                      <>
                        <div className="drawer-hero">
                          <span>Selected transfer</span>
                          <strong>{selectedPlantTransfer.document_no}</strong>
                          <p>
                            {selectedPlantTransfer.warehouse_name ?? selectedPlantTransfer.warehouse_code ?? "Warehouse"}
                            {" · "}
                            {selectedPlantTransfer.plant_code ?? "Plant"}
                          </p>
                        </div>

                        <div className="detail-stack">
                          <div className="support-card">
                            <span>Status</span>
                            <strong>{normalizeStatus(selectedPlantTransfer.status)}</strong>
                            <p>Reference: {selectedPlantTransfer.external_reference_no ?? "Not provided"}</p>
                          </div>

                          {selectedPlantTransferItems.length ? (
                            selectedPlantTransferItems.map((item) => (
                              <div key={item.id} className="support-card">
                                <span>Line {item.line_no}</span>
                                <strong>{item.material_code}</strong>
                                <p>{item.material_name}</p>
                                <p>
                                  {item.quantity} {item.uom} from {item.from_plant_code ?? "-"} / {item.from_bin_code ?? "-"}
                                </p>
                                <p>
                                  To {item.to_plant_code ?? "-"} / {item.to_bin_code ?? "-"}
                                </p>
                                <StatusBadge status={item.status} />
                              </div>
                            ))
                          ) : (
                            <p className="muted-copy">Open a transfer document to review item-level movement lines.</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="muted-copy">No plant transfer document is currently selected.</p>
                    )}
                  </aside>
                </div>
              </article>
              ) : null}

              {activePage === "storage-location-transfer" ? (
                <article className="desktop-panel">
                  <div className="panel-head">
                    <h3>Storage Location to Storage Location Transfer</h3>
                    <span className="table-caption">Planned backend work</span>
                  </div>
                  <div className="inline-note">
                    This transfer page is visible in the web menu because it is part of the approved warehouse
                    process, but the backend posting endpoint is not available yet. The current UI keeps the page
                    ready for activation once the API is exposed.
                  </div>
                </article>
              ) : null}
            </div>
          </div>
        ) : null}

        {activeTab === "issue" ? (
          <div className="desktop-stack">
            {activePage === "issue-documents" ? (
            <article className="desktop-panel">
              <div className="panel-head">
                <div>
                  <h3>Issue Process</h3>
                  <p className="muted-copy">Create and dispatch warehouse issue tasks from order or reservation demand.</p>
                </div>
                <span className="table-caption">Issue document board</span>
              </div>

              <div className="desktop-split desktop-split--wide">
                <div className="data-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th>Document</th>
                        <th>Warehouse</th>
                        <th>Reference</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {issueDocuments.map((document) => (
                        <tr
                          key={document.id}
                          className={selectedIssueDocument?.id === document.id ? "selected-row" : ""}
                          onClick={() => setSelectedIssueDocument(document)}
                        >
                          <td>{document.document_type}</td>
                          <td>{document.document_no}</td>
                          <td>{document.warehouse_code ?? "-"}</td>
                          <td>{document.external_reference_no ?? "-"}</td>
                          <td>
                            <StatusBadge status={document.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <aside className="detail-drawer">
                  <div className="drawer-hero">
                    <span>Issue task builder</span>
                    <strong>{selectedIssueDocument?.document_no ?? "Select a document"}</strong>
                    <p>Create issue execution tasks directly from the selected warehouse demand document.</p>
                  </div>

                  {selectedIssueDocument ? (
                    <div className="detail-stack">
                      <div className="kv-grid">
                        <div>
                          <span>Type</span>
                          <strong>{selectedIssueDocument.document_type}</strong>
                        </div>
                        <div>
                          <span>Status</span>
                          <strong>{normalizeStatus(selectedIssueDocument.status)}</strong>
                        </div>
                        <div>
                          <span>Warehouse</span>
                          <strong>{selectedIssueDocument.warehouse_code ?? "-"}</strong>
                        </div>
                        <div>
                          <span>Reference</span>
                          <strong>{selectedIssueDocument.external_reference_no ?? "-"}</strong>
                        </div>
                      </div>
                      <div className="form-grid">
                        <label>
                          <span>Priority</span>
                          <select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value)}>
                            <option value="LOW">LOW</option>
                            <option value="MEDIUM">MEDIUM</option>
                            <option value="HIGH">HIGH</option>
                          </select>
                        </label>
                        <label>
                          <span>Due at</span>
                          <input
                            type="datetime-local"
                            value={taskDueAt}
                            onChange={(event) => setTaskDueAt(event.target.value)}
                          />
                        </label>
                      </div>
                      {!canConfirmTasks ? (
                        <div className="inline-note">This user can review issue documents but does not have `warehouse_ops.tasks.confirm` permission to create tasks.</div>
                      ) : null}
                      <div className="action-row">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={() => void handleCreateTasks()}
                          disabled={working === "create-tasks" || !canConfirmTasks}
                        >
                          {working === "create-tasks" ? "Creating..." : "Create issue tasks"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="muted-copy">Select an order or reservation document to open the task builder.</p>
                  )}
                </aside>
              </div>
            </article>
            ) : null}

            {activePage === "issue-execution" ? (
            <article className="desktop-panel">
              <div className="panel-head">
                <div>
                  <h3>Issue execution</h3>
                  <p className="muted-copy">Confirm picks from source bins using a desktop operator drawer.</p>
                </div>
                <span className="table-caption">{issueExecutionTasks.length} execution tasks</span>
              </div>

              <div className="desktop-split desktop-split--wide">
                <div className="data-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Task</th>
                        <th>Type</th>
                        <th>Material</th>
                        <th>Source Bin</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {issueExecutionTasks.map((task) => (
                        <tr
                          key={task.id}
                          className={activeIssueTask?.id === task.id ? "selected-row" : ""}
                          onClick={() => focusTask(task)}
                        >
                          <td>{task.task_no}</td>
                          <td>{task.task_type}</td>
                          <td>{task.material_code ?? "-"}</td>
                          <td>{task.from_bin_code ?? "Not assigned"}</td>
                          <td>
                            <StatusBadge status={task.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <aside className="detail-drawer">
                  <div className="drawer-hero">
                    <span>Issue confirmation</span>
                    <strong>{activeIssueTask?.task_no ?? "Select a task"}</strong>
                    <p>Confirm picked quantity and storage unit details for the selected issue task.</p>
                  </div>

                  {activeIssueTask ? (
                    <div className="detail-stack">
                      <div className="kv-grid">
                        <div>
                          <span>Source bin</span>
                          <strong>{activeIssueTask.from_bin_code ?? "Not assigned"}</strong>
                        </div>
                        <div>
                          <span>Planned qty</span>
                          <strong>
                            {activeIssueTask.planned_qty} {activeIssueTask.uom}
                          </strong>
                        </div>
                        <div>
                          <span>Material</span>
                          <strong>{activeIssueTask.material_code ?? "-"}</strong>
                        </div>
                        <div>
                          <span>Priority</span>
                          <strong>{activeIssueTask.priority}</strong>
                        </div>
                      </div>
                      <div className="form-grid">
                        <label>
                          <span>Confirmed qty</span>
                          <input
                            type="number"
                            min={0}
                            value={issueConfirmQty}
                            onChange={(event) => setIssueConfirmQty(event.target.value)}
                          />
                        </label>
                        <label>
                          <span>Storage unit id</span>
                          <input
                            value={issueStorageUnitId}
                            onChange={(event) => setIssueStorageUnitId(event.target.value)}
                            placeholder="Optional storage unit UUID"
                          />
                        </label>
                      </div>
                      {!canConfirmTasks ? (
                        <div className="inline-note">This user can view the issue task queue but does not have `warehouse_ops.tasks.confirm` permission.</div>
                      ) : null}
                      <div className="action-row">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={() => void handleConfirmIssueTask()}
                          disabled={working === "confirm-issue" || !canConfirmTasks}
                        >
                          {working === "confirm-issue" ? "Confirming..." : "Confirm issue"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="muted-copy">Select an execution task to open the confirmation drawer.</p>
                  )}
                </aside>
              </div>
            </article>
            ) : null}
          </div>
        ) : null}

        {activeTab === "return" ? (
          <div className="desktop-stack">
            <article className="desktop-panel">
              <div className="panel-head">
                <div>
                  <h3>Return Process</h3>
                  <p className="muted-copy">The current backend exposes return flows as inquiry-oriented document boards.</p>
                </div>
                <span className="table-caption">Read-only return visibility</span>
              </div>
              <div className="inline-note">
                Posting and confirmation remain partial in the operations foundation, so the web client
                presents these as desktop inquiry panels for now.
              </div>
            </article>

            <div className="desktop-stack">
              {activePage === "return-reservation" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                  <h3>Return against reservation</h3>
                  <span className="table-caption">{returnReservations.length} docs</span>
                </div>
                <div className="data-table compact-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Document</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {returnReservations.map((document) => (
                        <tr key={document.id}>
                          <td>{document.document_no}</td>
                          <td>
                            <StatusBadge status={document.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
              ) : null}

              {activePage === "return-order" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                  <h3>Return against order</h3>
                  <span className="table-caption">{returnOrders.length} docs</span>
                </div>
                <div className="data-table compact-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Document</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {returnOrders.map((document) => (
                        <tr key={document.id}>
                          <td>{document.document_no}</td>
                          <td>
                            <StatusBadge status={document.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
              ) : null}

              {activePage === "supplier-return" ? (
              <article className="desktop-panel">
                <div className="panel-head">
                  <h3>Supplier return</h3>
                  <span className="table-caption">{supplierReturns.length} docs</span>
                </div>
                <div className="data-table compact-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Document</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supplierReturns.map((document) => (
                        <tr key={document.id}>
                          <td>{document.document_no}</td>
                          <td>
                            <StatusBadge status={document.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
              ) : null}
            </div>
          </div>
        ) : null}

        {activeTab === "physical" ? (
          <div className="desktop-stack">
            {activePage === "physical-documents" ? (
            <article className="desktop-panel">
              <div className="panel-head">
                <div>
                  <h3>Physical Inventory Documents</h3>
                  <p className="muted-copy">Desktop selection board for count sessions and verification readiness.</p>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void handleGeneratePiItems()}
                  disabled={working === "generate-pi-items" || !selectedPhysicalDoc || !canCountPhysical}
                >
                  {working === "generate-pi-items" ? "Generating..." : "Generate items"}
                </button>
              </div>

              <div className="desktop-split desktop-split--wide">
                <div className="data-table compact-table">
                  <table>
                    <thead>
                      <tr>
                        <th>PI No.</th>
                        <th>Warehouse</th>
                        <th>Status</th>
                        <th>Due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {physicalDocs.map((document) => (
                        <tr
                          key={document.id}
                          className={selectedPhysicalDoc?.id === document.id ? "selected-row" : ""}
                          onClick={() => void handleOpenPhysicalDoc(document)}
                        >
                          <td>{document.pi_no}</td>
                          <td>{document.warehouse_code ?? "-"}</td>
                          <td>
                            <StatusBadge status={document.status} />
                          </td>
                          <td>{formatDate(document.count_due_date)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <aside className="detail-drawer">
                  <div className="drawer-hero">
                    <span>Physical inventory document</span>
                    <strong>{selectedPhysicalDoc?.pi_no ?? "Select a PI document"}</strong>
                    <p>Open a document to review count progress and load its physical inventory items.</p>
                  </div>

                  {selectedPhysicalDoc ? (
                    <div className="detail-stack">
                      <div className="kv-grid">
                        <div>
                          <span>Warehouse</span>
                          <strong>{selectedPhysicalDoc.warehouse_code ?? "-"}</strong>
                        </div>
                        <div>
                          <span>Due date</span>
                          <strong>{formatDate(selectedPhysicalDoc.count_due_date)}</strong>
                        </div>
                        <div>
                          <span>Counted items</span>
                          <strong>{selectedPhysicalDoc.counted_item_count}</strong>
                        </div>
                        <div>
                          <span>Verified items</span>
                          <strong>{selectedPhysicalDoc.verified_item_count}</strong>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="muted-copy">Select a physical inventory document from the table to open the drawer.</p>
                  )}
                </aside>
              </div>
            </article>
            ) : null}

            {activePage === "physical-counts" ? (
            <article className="desktop-panel">
              <div className="panel-head">
                <div>
                  <h3>Count and verify stock</h3>
                  <p className="muted-copy">Desktop list-detail surface for PI item counting and verification.</p>
                </div>
                <span className="table-caption">{physicalItems.length} items loaded</span>
              </div>

              <div className="desktop-split desktop-split--wide">
                <div className="data-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th>Bin</th>
                        <th>Book qty</th>
                        <th>Variance</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {physicalItems.map((item) => (
                        <tr
                          key={item.id}
                          className={selectedPhysicalItem?.id === item.id ? "selected-row" : ""}
                          onClick={() => {
                            setSelectedPhysicalItem(item);
                            setCountedQty(item.counted_qty ?? item.book_qty);
                            setCountRemarks(item.remarks ?? "");
                            setVerifyRemarks(item.remarks ?? "");
                          }}
                        >
                          <td>
                            <strong>{item.material_code}</strong>
                            <div>{item.material_name}</div>
                          </td>
                          <td>{item.bin_code}</td>
                          <td>
                            {item.book_qty} {item.uom}
                          </td>
                          <td>{item.variance_qty ?? "-"}</td>
                          <td>
                            <StatusBadge status={item.count_status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <aside className="detail-drawer">
                  <div className="drawer-hero">
                    <span>PI item drawer</span>
                    <strong>{selectedPhysicalItem?.material_code ?? "Select an inventory item"}</strong>
                    <p>Capture counted quantity and verification remarks for the selected stock line.</p>
                  </div>

                  {selectedPhysicalItem ? (
                    <div className="detail-stack">
                      <div className="kv-grid">
                        <div>
                          <span>Bin</span>
                          <strong>{selectedPhysicalItem.bin_code}</strong>
                        </div>
                        <div>
                          <span>Book qty</span>
                          <strong>
                            {selectedPhysicalItem.book_qty} {selectedPhysicalItem.uom}
                          </strong>
                        </div>
                        <div>
                          <span>Batch</span>
                          <strong>{selectedPhysicalItem.batch_code ?? "-"}</strong>
                        </div>
                        <div>
                          <span>Storage unit</span>
                          <strong>{selectedPhysicalItem.su_no ?? "-"}</strong>
                        </div>
                      </div>
                      <div className="form-grid">
                        <label>
                          <span>Counted qty</span>
                          <input
                            type="number"
                            min={0}
                            value={countedQty}
                            onChange={(event) => setCountedQty(event.target.value)}
                          />
                        </label>
                        <label className="full-span">
                          <span>Count remarks</span>
                          <textarea
                            rows={3}
                            value={countRemarks}
                            onChange={(event) => setCountRemarks(event.target.value)}
                          />
                        </label>
                        <label className="full-span">
                          <span>Verify remarks</span>
                          <textarea
                            rows={3}
                            value={verifyRemarks}
                            onChange={(event) => setVerifyRemarks(event.target.value)}
                          />
                        </label>
                      </div>
                      {(!canCountPhysical || !canVerifyPhysical) ? (
                        <div className="inline-note">
                          Count requires `warehouse_ops.physical_inventory.count`; verify requires `warehouse_ops.physical_inventory.verify`.
                        </div>
                      ) : null}
                      <div className="action-row">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={() => void handleCountItem()}
                          disabled={working === "count-pi-item" || !canCountPhysical}
                        >
                          {working === "count-pi-item" ? "Saving..." : "Save count"}
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => void handleVerifyItem()}
                          disabled={working === "verify-pi-item" || !canVerifyPhysical}
                        >
                          {working === "verify-pi-item" ? "Verifying..." : "Verify item"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="muted-copy">Select an item from the PI table to open the count and verify drawer.</p>
                  )}
                </aside>
              </div>
            </article>
            ) : null}
          </div>
        ) : null}
          </section>

          {isGoodsReceiptCreateOpen ? (
            <div
              className="modal-overlay"
              role="dialog"
              aria-modal="true"
              aria-labelledby="goods-receipt-create-title"
            >
              <div className="modal-card goods-receipt-create-modal">
                <div className="panel-head">
                  <div>
                    <h3 id="goods-receipt-create-title">Create goods receipt</h3>
                    <p className="muted-copy">
                      Use existing plant, warehouse, supplier, and receiving-bin masters. Add material lines directly here instead of only using Excel import.
                    </p>
                  </div>
                  <div className="action-row modal-actions">
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => closeGoodsReceiptCreateModal()}
                      disabled={working === "goods-receipt-create"}
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handleCreateGoodsReceipt()}
                      disabled={working === "goods-receipt-create"}
                    >
                      {working === "goods-receipt-create" ? "Creating..." : "Create GR"}
                    </button>
                  </div>
                </div>

                <div className="goods-receipt-create-body">
                  <div className="inline-note">
                    Material code can be an existing material or a new one. If the code is new, fill material name and base UOM in that line.
                  </div>

                  <div className="form-grid goods-receipt-create-grid">
                    <label>
                      <span>GR number</span>
                      <input
                        value={goodsReceiptForm.document_no}
                        onChange={(event) => updateGoodsReceiptForm("document_no", event.target.value.toUpperCase())}
                        placeholder="Leave blank for auto number"
                      />
                    </label>
                    <label>
                      <span>Posting date</span>
                      <input
                        type="date"
                        value={goodsReceiptForm.posting_date}
                        onChange={(event) => updateGoodsReceiptForm("posting_date", event.target.value)}
                      />
                    </label>
                    <label>
                      <span>Document date</span>
                      <input
                        type="date"
                        value={goodsReceiptForm.document_date}
                        onChange={(event) => updateGoodsReceiptForm("document_date", event.target.value)}
                      />
                    </label>
                    <label>
                      <span>Plant</span>
                      <select
                        value={goodsReceiptForm.plant_code}
                        onChange={(event) => updateGoodsReceiptForm("plant_code", event.target.value)}
                      >
                        <option value="">Select plant</option>
                        {goodsReceiptPlants.map((plant) => (
                          <option key={plant.id} value={plant.code}>
                            {plant.code} - {plant.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Warehouse</span>
                      <select
                        value={goodsReceiptForm.warehouse_code}
                        onChange={(event) => updateGoodsReceiptForm("warehouse_code", event.target.value)}
                      >
                        <option value="">Select warehouse</option>
                        {goodsReceiptWarehouses.map((warehouse) => (
                          <option key={warehouse.id} value={warehouse.warehouse_code}>
                            {warehouse.warehouse_code} - {warehouse.warehouse_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Supplier</span>
                      <select
                        value={goodsReceiptForm.supplier_code}
                        onChange={(event) => updateGoodsReceiptForm("supplier_code", event.target.value)}
                      >
                        <option value="">Select supplier</option>
                        {goodsReceiptSuppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.supplier_code}>
                            {supplier.supplier_code} - {supplier.supplier_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>PO / reference no.</span>
                      <input
                        value={goodsReceiptForm.po_reference_no}
                        onChange={(event) => updateGoodsReceiptForm("po_reference_no", event.target.value)}
                        placeholder="PO-WMSD-0001"
                      />
                    </label>
                    <label className="full-span">
                      <span>Remarks</span>
                      <textarea
                        rows={2}
                        value={goodsReceiptForm.remarks}
                        onChange={(event) => updateGoodsReceiptForm("remarks", event.target.value)}
                        placeholder="Optional GR remarks"
                      />
                    </label>
                  </div>

                  <datalist id="gr-material-codes">
                    {goodsReceiptMaterials.map((material) => (
                      <option key={material.id} value={material.material_code}>
                        {material.material_name}
                      </option>
                    ))}
                  </datalist>
                  <datalist id="gr-bin-codes">
                    {goodsReceiptBins.map((bin) => (
                      <option key={bin.id} value={bin.bin_code}>
                        {bin.bin_name}
                      </option>
                    ))}
                  </datalist>

                  <div className="panel-head panel-head--nested">
                    <div>
                      <h4>GR line items</h4>
                      <p className="muted-copy">Add material rows that belong to this goods receipt document.</p>
                    </div>
                    <button type="button" className="secondary-button" onClick={() => addGoodsReceiptLine()}>
                      Add line
                    </button>
                  </div>

                  <div className="goods-receipt-line-stack">
                    {goodsReceiptForm.items.map((item, index) => {
                      const matchedMaterial = goodsReceiptMaterialMap.get(item.material_code);

                      return (
                        <section key={item.rowKey} className="goods-receipt-line-card">
                          <div className="panel-head panel-head--nested">
                            <div>
                              <h4>Line {index + 1}</h4>
                              <p className="muted-copy">
                                {matchedMaterial
                                  ? `Existing material: ${matchedMaterial.material_name}`
                                  : "Enter a new or existing material code."}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="ghost-button"
                              onClick={() => removeGoodsReceiptLine(item.rowKey)}
                              disabled={goodsReceiptForm.items.length === 1}
                            >
                              Remove
                            </button>
                          </div>

                          <div className="form-grid goods-receipt-line-grid">
                            <label>
                              <span>Material code</span>
                              <input
                                list="gr-material-codes"
                                value={item.material_code}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "material_code", event.target.value)
                                }
                                placeholder="WMSD-MAT-001"
                              />
                            </label>
                            <label>
                              <span>Material name</span>
                              <input
                                value={item.material_name}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "material_name", event.target.value)
                                }
                                placeholder="Required only for new material"
                              />
                            </label>
                            <label>
                              <span>Quantity</span>
                              <input
                                type="number"
                                min={0}
                                step="0.001"
                                value={item.quantity}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "quantity", event.target.value)
                                }
                                placeholder="0"
                              />
                            </label>
                            <label>
                              <span>UOM</span>
                              <input
                                value={item.uom}
                                onChange={(event) => updateGoodsReceiptLine(item.rowKey, "uom", event.target.value)}
                                placeholder="EA"
                              />
                            </label>
                            <label>
                              <span>Base UOM</span>
                              <input
                                value={item.base_uom}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "base_uom", event.target.value)
                                }
                                placeholder="EA"
                              />
                            </label>
                            <label>
                              <span>Material group</span>
                              <input
                                value={item.material_group}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "material_group", event.target.value)
                                }
                                placeholder="RAW"
                              />
                            </label>
                            <label>
                              <span>Batch code</span>
                              <input
                                value={item.batch_code}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "batch_code", event.target.value)
                                }
                                placeholder="Optional or required for batch-managed"
                              />
                            </label>
                            <label>
                              <span>Storage unit</span>
                              <input
                                value={item.su_no}
                                onChange={(event) => updateGoodsReceiptLine(item.rowKey, "su_no", event.target.value)}
                                placeholder="SU / pallet number"
                              />
                            </label>
                            <label>
                              <span>Receiving bin</span>
                              <input
                                list="gr-bin-codes"
                                value={item.from_bin_code}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "from_bin_code", event.target.value)
                                }
                                placeholder="Receiving / staging bin"
                              />
                            </label>
                            <label>
                              <span>Movement code</span>
                              <input
                                value={item.movement_code}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "movement_code", event.target.value)
                                }
                                placeholder="WMSD-101"
                              />
                            </label>
                            <label className="goods-receipt-line-toggle">
                              <input
                                type="checkbox"
                                checked={item.is_batch_managed}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "is_batch_managed", event.target.checked)
                                }
                              />
                              <span>Batch managed</span>
                            </label>
                            <label className="goods-receipt-line-toggle">
                              <input
                                type="checkbox"
                                checked={item.is_serial_managed}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "is_serial_managed", event.target.checked)
                                }
                              />
                              <span>Serial managed</span>
                            </label>
                            <label className="full-span">
                              <span>Material description</span>
                              <textarea
                                rows={2}
                                value={item.material_description}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "material_description", event.target.value)
                                }
                                placeholder="Optional material description"
                              />
                            </label>
                            <label className="full-span">
                              <span>Item text</span>
                              <textarea
                                rows={2}
                                value={item.item_text}
                                onChange={(event) =>
                                  updateGoodsReceiptLine(item.rowKey, "item_text", event.target.value)
                                }
                                placeholder="Optional line text"
                              />
                            </label>
                          </div>
                        </section>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {isLabelPreviewOpen && printTarget ? (
            <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="label-preview-title">
              <div className="modal-card label-preview-modal">
                <div className="panel-head">
                  <div>
                    <h3 id="label-preview-title">Label preview</h3>
                    <p className="muted-copy">Receipt-style preview before final print.</p>
                  </div>
                  <div className="action-row modal-actions">
                    <button type="button" className="ghost-button" onClick={() => closeLabelPreview()}>
                      Close
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handlePrintPreviewAction()}
                      disabled={working === "print-labels" || !canPrintLabels}
                    >
                      {working === "print-labels" ? "Printing..." : "Print label"}
                    </button>
                  </div>
                </div>

                <div className="label-preview-print-area">
                  <article className="label-preview-sheet">
                    <div className="label-preview-qr-block">
                      <div className="label-preview-qr">
                        <LabelQrPreview value={printTarget.qrPayload} />
                      </div>
                    </div>

                    <div className="label-preview-fields">
                      <div className="label-preview-field">
                        <span>Material Code</span>
                        <strong>{printTarget.materialCode}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Material Description</span>
                        <strong>{printTarget.materialName}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>PO Number</span>
                        <strong>{printTarget.poNumber}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>PO Line Item Number</span>
                        <strong>{printTarget.lineNo}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Requested By</span>
                        <strong>{printTarget.requestedBy}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Received Quantity</span>
                        <strong>
                          {printTarget.quantity} {printTarget.uom}
                        </strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Date</span>
                        <strong>{printTarget.labelDate}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Time</span>
                        <strong>{printTarget.labelTime}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Supplier Code</span>
                        <strong>{printTarget.supplierCode}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>Supplier Name</span>
                        <strong>{printTarget.supplierName}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>GR Number</span>
                        <strong>{printTarget.documentNo}</strong>
                      </div>
                      <div className="label-preview-field">
                        <span>GR Date</span>
                        <strong>{printTarget.grDate}</strong>
                      </div>
                    </div>

                    <div className="label-preview-meta">
                      <div>
                        <span>Batch</span>
                        <strong>{printTarget.batchCode ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Storage Unit</span>
                        <strong>{printTarget.suNo ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Label Copies</span>
                        <strong>{printCopies}</strong>
                      </div>
                      <div>
                        <span>Printer</span>
                        <strong>{printerName.trim() || "Browser print dialog"}</strong>
                      </div>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
