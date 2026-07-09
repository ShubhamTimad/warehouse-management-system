import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AdminPage } from "@/components/layout/admin-page";
import { ListPageHeader } from "@/components/layout/list-page-ui";
import { WmsAppShellLayout } from "@/components/layout/wms-app-shell-layout";
import { WorkspaceSidebarNav } from "@/components/layout/workspace-sidebar-nav";
import { useAuth } from "@/context/auth-context";
import { ApiError, api } from "@/lib/api";
import { hasAnyPermission, hasPermission, WORKSPACE_MODULES } from "@/lib/permissions";
import { getVisibleAdminNavItems, adminTabForWorkspacePage, isWorkspaceAdminEmbedPage } from "@/lib/admin-nav";
import { AdminPortalPage } from "@/pages/admin-portal";
import { MaterialMasterSection, type MaterialMasterView } from "@/features/admin/sections/material-master-section";
import {
  WarehouseOrderSection,
  createEmptyWarehouseOrderForm,
  type WarehouseOrderView,
} from "@/features/orders/warehouse-order-section";
import type { WarehouseOrderFormState } from "@/features/orders/order-types";
import {
  WarehouseReservationSection,
  createEmptyWarehouseReservationForm,
  type WarehouseReservationView,
} from "@/features/reservations/warehouse-reservation-section";
import type { WarehouseReservationFormState } from "@/features/reservations/reservation-types";
import { GoodsReceiptListSection, type GoodsReceiptView } from "@/features/goods-receipts/goods-receipt-list-section";
import {
  createGoodsReceiptFormState,
  createGoodsReceiptLine,
  type GoodsReceiptFormState,
  type GoodsReceiptLineDraft,
} from "@/features/goods-receipts/goods-receipt-types";
import { EMPTY_MATERIAL_FORM, type MaterialFormState } from "@/features/admin/types";
import {
  createMaterial,
  loadMaterialGoodsReceiptHistory,
  loadMaterialInventoryQuants,
  loadMaterialMovementHistory,
  loadMaterials,
  updateMaterial,
} from "@/features/materials/material-api";
import { resolveLabelPrintLineItems, buildLabelPrintTargetFromLabel } from "@/features/inbound/inbound-shared";
import { WorkspaceInboundSection, type InboundSectionView } from "./workspace/workspace-inbound-section";
import { WorkspaceIcon, type WorkspaceIconName } from "./workspace/workspace-icons";
import {
  IssueAgainstMasterSection,
  type IssueAgainstMasterView,
} from "@/features/issue/issue-against-master-section";
import { SupplierReturnSection, type SupplierReturnView } from "@/features/returns/supplier-return-section";
import { WorkspaceIssueDocumentsSection } from "./workspace/workspace-issue-section";
import { WorkspaceOverviewSection } from "./workspace/workspace-overview-section";
import { WorkspacePhysicalSection } from "./workspace/workspace-physical-section";
import {
  ReturnAgainstMasterSection,
  type ReturnAgainstMasterView,
} from "@/features/returns/return-against-master-section";
import { WorkspaceStockSection, type StockSectionView } from "./workspace/workspace-stock-section";
import { WorkspaceTransferSection, type TransferSectionView } from "./workspace/workspace-transfer-section";
import {
  formatQuantityWithUom,
  normalizeUomForForm,
  resolveGoodsReceiptLineUom,
} from "./workspace/workspace-shared";
import type { StorageLocationTransferResult } from "@/features/transfer/storage-location-transfer-view";
import {
  buildTransferStorageLocationOptions,
  type TransferBinDetails,
} from "@/features/transfer/transfer-shared";
import type {
  BinTransferExecuteRequest,
  BinTransferExecuteResult,
  EmptyBinPublic,
  GoodsReceiptCreateRequest,
  GoodsReceiptFormOptionsPublic,
  ImportResult,
  InventoryQuantPublic,
  MaterialGoodsReceiptHistoryPublic,
  MaterialMovementHistoryPublic,
  MaterialPublic,
  PlantTransferConfirmRequest,
  PlantTransferCreateRequest,
  StorageLocationTransferConfirmRequest,
  StorageLocationTransferCreateRequest,
  WarehouseTaskScanResponse,
  PendingLabelItemPublic,
  PhysicalInventoryDocumentPublic,
  PhysicalInventoryItemPublic,
  WarehouseBinLookupPublic,
  WorkspaceDashboardSummary,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
  WarehouseLabelPublic,
  WarehouseOrderFormOptionsPublic,
  WarehouseOrderPublic,
  WarehouseReservationFormOptionsPublic,
  WarehouseReservationPublic,
  WarehouseTaskPublic,
} from "../types/api";

interface CameraScanner {
  start(
    cameraConfig: { facingMode: string },
    config: {
      fps: number;
      qrbox: { width: number; height: number };
      aspectRatio: number;
    },
    onSuccess: (decodedText: string) => void | Promise<void>,
    onError: (errorMessage: string, error: unknown) => void,
  ): Promise<unknown>;
  stop(): Promise<unknown>;
  clear(): void | Promise<unknown>;
}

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
  "warehouse-orders",
  "warehouse-reservations",
  "issue-documents",
  "issue-order",
  "issue-reservation",
  "issue-execution",
  "return-reservation",
  "return-order",
  "supplier-return",
  "physical-documents",
  "physical-counts",
  "material-master",
  "admin-masters",
  "admin-users",
  "admin-roles",
  "admin-permissions",
  "admin-settings",
] as const;

const HIDDEN_ROUTABLE_WORKSPACE_PAGES: WorkspacePageKey[] = [
  "issue-documents",
  "issue-execution",
  "return-order",
  "return-reservation",
];

type WorkspacePageKey = (typeof WORKSPACE_PAGE_KEYS)[number];
type WorkspaceTab = "overview" | "inbound" | "stock" | "transfer" | "orders" | "reservations" | "issue" | "return" | "physical" | "masters";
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

interface WorkspaceSidebarSection {
  key: string;
  label: string;
  items: WorkspaceMenuItem[];
}

interface WorkspacePageMeta {
  groupKey: MenuGroupKey;
  title: string;
  description: string;
}

interface OccupiedBinSummary {
  key: string;
  binCode: string;
  plantCode: string;
  warehouseCode: string;
  storageLocationCode: string;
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

function buildTransferBinDetailsFromQuant(quant: InventoryQuantPublic | null): TransferBinDetails | null {
  if (!quant?.bin_code) {
    return null;
  }

  return {
    bin_code: quant.bin_code,
    bin_name: null,
    plant_code: quant.plant_code,
    plant_name: quant.plant_name,
    warehouse_code: quant.warehouse_code,
    warehouse_name: quant.warehouse_name,
    storage_location_code: quant.storage_location_code,
    storage_location_name: quant.storage_location_name,
    storage_type_code: quant.storage_type_code,
    storage_type_name: quant.storage_type_name,
  };
}

function buildTransferBinDetailsFromLookup(bin: WarehouseBinLookupPublic): TransferBinDetails {
  return {
    bin_code: bin.bin_code,
    bin_name: bin.bin_name,
    plant_code: bin.plant_code,
    plant_name: bin.plant_name,
    warehouse_code: bin.warehouse_code,
    warehouse_name: bin.warehouse_name,
    storage_location_code: bin.storage_location_code,
    storage_location_name: bin.storage_location_name,
    storage_type_code: bin.storage_type_code,
    storage_type_name: bin.storage_type_name,
  };
}

function formatRemainingTransferQuantity(quantity: number): string {
  return quantity.toFixed(3).replace(/\.?0+$/, "");
}

function applyTransferredQuantityToQuants(
  quants: InventoryQuantPublic[],
  selectedQuantId: string,
  transferredQuantity: number,
): InventoryQuantPublic[] {
  if (!selectedQuantId || !Number.isFinite(transferredQuantity) || transferredQuantity <= 0) {
    return quants;
  }

  return quants.reduce<InventoryQuantPublic[]>((next, quant) => {
    if (quant.id !== selectedQuantId) {
      next.push(quant);
      return next;
    }

    const remainingQuantity = Number.parseFloat(quant.available_qty) - transferredQuantity;
    if (!Number.isFinite(remainingQuantity) || remainingQuantity <= 0) {
      return next;
    }

    next.push({
      ...quant,
      available_qty: formatRemainingTransferQuantity(remainingQuantity),
    });
    return next;
  }, []);
}

const WORKSPACE_PAGE_META: Record<WorkspacePageKey, WorkspacePageMeta> = {
  overview: {
    groupKey: "overview",
    title: "Operational command center",
    description: "Use the collapsible sidebar to open each warehouse page directly based on role permissions.",
  },
  "goods-receipts": {
    groupKey: "masters",
    title: "Goods Receipt List",
    description: "",
  },
  "label-print": {
    groupKey: "inbound",
    title: "Label Print",
    description: "Open the GR list, review the document lines, and then print warehouse labels.",
  },
  reprint: {
    groupKey: "inbound",
    title: "Label Reprint",
    description: "Open the printed label list, review one label, and then submit a controlled reprint request.",
  },
  putaway: {
    groupKey: "inbound",
    title: "Putaway",
    description: "Open the GR list, review the GR lines, and confirm bin allocation for the selected material line.",
  },
  "stock-view": {
    groupKey: "stock",
    title: "Bin Stock",
    description: "Review stock that becomes available in the bin after putaway confirmation.",
  },
  "empty-bins": {
    groupKey: "stock",
    title: "Empty Bins",
    description: "Inspect free warehouse bins and open capacity across the active plant and warehouse structure.",
  },
  "bin-transfer": {
    groupKey: "transfer",
    title: "Bin-to-Bin Transfer",
    description: "Select or scan source bin, pick material and quantity, then select or scan destination bin.",
  },
  "plant-transfer": {
    groupKey: "transfer",
    title: "Plant-to-Plant Transfer",
    description: "Search stock by material, select destination plant bin, and move quantity across plants.",
  },
  "storage-location-transfer": {
    groupKey: "transfer",
    title: "Storage Location Transfer",
    description: "Select or scan source storage location and bin, choose material and quantity, then select or scan destination storage location and bin.",
  },
  "warehouse-orders": {
    groupKey: "orders",
    title: "Warehouse Orders",
    description: "Create orders, issue stock, and process returns from the order master.",
  },
  "warehouse-reservations": {
    groupKey: "reservations",
    title: "Warehouse Reservations",
    description: "Create reservations, issue stock, and process returns from the reservation master.",
  },
  "issue-documents": {
    groupKey: "issue",
    title: "Issue Documents",
    description: "Legacy issue document inquiry. Create issues from Warehouse Orders or Reservations instead.",
  },
  "issue-order": {
    groupKey: "issue",
    title: "Issue Against Order",
    description: "Open an ISSUE order, scan source bins, and confirm quantity until the order closes.",
  },
  "issue-reservation": {
    groupKey: "issue",
    title: "Issue Against Reservation",
    description: "Open an ISSUE reservation, scan source bins, and confirm quantity until it closes.",
  },
  "issue-execution": {
    groupKey: "issue",
    title: "Issue Execution",
    description: "Legacy pick task queue. Use Issue Against Order or Issue Against Reservation instead.",
  },
  "return-reservation": {
    groupKey: "return",
    title: "Return Against Reservation",
    description: "Open a RETURN reservation, scan return bins, and confirm quantity until returnable stock is cleared.",
  },
  "return-order": {
    groupKey: "return",
    title: "Return Against Order",
    description: "Open a RETURN order, scan return bins, and confirm quantity until returnable stock is cleared.",
  },
  "supplier-return": {
    groupKey: "return",
    title: "Supplier Return",
    description: "Review vendor return documents raised against received stock.",
  },
  "physical-documents": {
    groupKey: "physical",
    title: "Inventory Count Documents",
    description: "Open inventory count sessions and review count readiness across warehouses.",
  },
  "physical-counts": {
    groupKey: "physical",
    title: "Count and Verify",
    description: "Count stock, review variances, and verify inventory count items from the desktop drawer.",
  },
  "material-master": {
    groupKey: "masters",
    title: "Material Master",
    description: "",
  },
  "admin-masters": {
    groupKey: "masters",
    title: "Masters",
    description: "Configure plants, warehouses, storage locations, bins, and purchase orders.",
  },
  "admin-users": {
    groupKey: "masters",
    title: "Users",
    description: "Create and manage warehouse user accounts and role assignments.",
  },
  "admin-roles": {
    groupKey: "masters",
    title: "Roles",
    description: "Define roles and assign permissions for workspace access.",
  },
  "admin-permissions": {
    groupKey: "masters",
    title: "Permissions",
    description: "Review the permission catalog and sync module permissions.",
  },
  "admin-settings": {
    groupKey: "masters",
    title: "Settings",
    description: "Manage authentication, password policy, session, and warehouse code settings.",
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

function initialsFromName(value: string | null | undefined): string {
  if (!value) {
    return "WU";
  }

  const initials = value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return initials || "WU";
}

function titleCaseWords(value: string | null | undefined): string {
  if (!value) {
    return "-";
  }

  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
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

function parseQuantityValue(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getTaskRemainingQuantity(task: WarehouseTaskPublic | null): number {
  if (!task) {
    return 0;
  }

  return Math.max(0, parseQuantityValue(task.planned_qty) - parseQuantityValue(task.confirmed_qty));
}

function getSuggestedPutawayConfirmQty(task: WarehouseTaskPublic | null): string {
  if (!task) {
    return "";
  }

  if (task.is_serial_managed) {
    const availableSerialScans = Math.max(0, task.valid_serial_scan_count - parseQuantityValue(task.confirmed_qty));
    return availableSerialScans > 0 ? String(availableSerialScans) : "";
  }

  const remaining = getTaskRemainingQuantity(task);
  return remaining > 0 ? String(remaining) : "";
}

function buildNextSerialQrPayload(task: WarehouseTaskPublic | null): string | null {
  if (!task?.is_serial_managed || !task.material_qr_payload || !task.required_scan_count) {
    return null;
  }

  const nextSequence = task.valid_serial_scan_count + 1;
  if (nextSequence > task.required_scan_count) {
    return null;
  }

  return `${task.material_qr_payload}|SER|${String(nextSequence).padStart(4, "0")}`;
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

function workspaceNavIconName(pageKey: WorkspacePageKey): WorkspaceIconName {
  switch (pageKey) {
    case "overview":
      return "dashboard";
    case "goods-receipts":
      return "goods-receipt";
    case "label-print":
      return "label-print";
    case "reprint":
      return "reprint";
    case "putaway":
      return "putaway";
    case "stock-view":
      return "bin-stock";
    case "empty-bins":
      return "empty-bin";
    case "bin-transfer":
      return "bin-transfer";
    case "plant-transfer":
      return "plant-transfer";
    case "storage-location-transfer":
      return "storage-transfer";
    case "issue-documents":
      return "issue-document";
    case "issue-order":
    case "issue-reservation":
      return "issue-document";
    case "issue-execution":
      return "issue-execution";
    case "return-reservation":
      return "return";
    case "return-order":
      return "return";
    case "supplier-return":
      return "return";
    case "physical-documents":
      return "physical-inventory";
    case "physical-counts":
      return "physical-inventory";
    default:
      return "dashboard";
  }
}

function firstDefinedText(
  ...values: Array<string | null | undefined>
): string | null {
  for (const value of values) {
    if (value && value.trim()) {
      return value.trim();
    }
  }
  return null;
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

function isOpenDocumentStatus(status: string): boolean {
  return ["OPEN", "IN_PROGRESS"].includes(status.toUpperCase());
}

function findOpenIssueDocumentForOrder(
  order: WarehouseOrderPublic,
  documents: WarehouseDocumentPublic[],
): WarehouseDocumentPublic | null {
  return (
    documents.find(
      (document) =>
        isOpenDocumentStatus(document.status) &&
        (document.external_reference_no === order.order_number ||
          document.meta_json?.warehouse_order_id === order.id),
    ) ?? null
  );
}

function findOpenIssueDocumentForReservation(
  reservation: WarehouseReservationPublic,
  documents: WarehouseDocumentPublic[],
): WarehouseDocumentPublic | null {
  return (
    documents.find(
      (document) =>
        isOpenDocumentStatus(document.status) &&
        (document.external_reference_no === reservation.reservation_number ||
          document.meta_json?.warehouse_reservation_id === reservation.id),
    ) ?? null
  );
}

export function WarehouseWorkspacePage() {
  const auth = useAuth();
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = auth.permissions;
  const [flash, setFlash] = useState<FlashState>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileShell, setIsMobileShell] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const [goodsReceipts, setGoodsReceipts] = useState<WarehouseDocumentPublic[]>([]);
  const [selectedGoodsReceipt, setSelectedGoodsReceipt] = useState<WarehouseDocumentPublic | null>(null);
  const [goodsReceiptItems, setGoodsReceiptItems] = useState<WarehouseDocumentItemPublic[]>([]);
  const [selectedGoodsReceiptItem, setSelectedGoodsReceiptItem] = useState<WarehouseDocumentItemPublic | null>(null);
  const [goodsReceiptImportFile, setGoodsReceiptImportFile] = useState<File | null>(null);
  const [goodsReceiptImportResult, setGoodsReceiptImportResult] = useState<ImportResult | null>(null);
  const [goodsReceiptImportInputKey, setGoodsReceiptImportInputKey] = useState(0);
  const [goodsReceiptFormMode, setGoodsReceiptFormMode] = useState<"create" | "edit" | null>(null);
  const [goodsReceiptView, setGoodsReceiptView] = useState<GoodsReceiptView>("list");
  const [goodsReceiptDetailLoading, setGoodsReceiptDetailLoading] = useState(false);
  const [editingGoodsReceiptId, setEditingGoodsReceiptId] = useState<string | null>(null);
  const [goodsReceiptFormOptions, setGoodsReceiptFormOptions] = useState<GoodsReceiptFormOptionsPublic | null>(null);
  const [goodsReceiptForm, setGoodsReceiptForm] = useState<GoodsReceiptFormState>(() => createGoodsReceiptFormState());
  const [pendingPrintItems, setPendingPrintItems] = useState<PendingLabelItemPublic[]>([]);
  const [selectedPrintItem, setSelectedPrintItem] = useState<PendingLabelItemPublic | null>(null);
  const [printCopies, setPrintCopies] = useState(1);
  const [printerName, setPrinterName] = useState("");
  const [isLabelPreviewOpen, setIsLabelPreviewOpen] = useState(false);
  const [labelPreviewStamp, setLabelPreviewStamp] = useState<string | null>(null);
  const [labelPreviewAction, setLabelPreviewAction] = useState<"print" | "reprint">("print");

  const [labels, setLabels] = useState<WarehouseLabelPublic[]>([]);
  const [selectedLabel, setSelectedLabel] = useState<WarehouseLabelPublic | null>(null);
  const [reprintCopies, setReprintCopies] = useState(1);
  const [reprintReason, setReprintReason] = useState("");

  const [issueOrders, setIssueOrders] = useState<WarehouseDocumentPublic[]>([]);
  const [issueReservations, setIssueReservations] = useState<WarehouseDocumentPublic[]>([]);
  const [selectedIssueDocument, setSelectedIssueDocument] = useState<WarehouseDocumentPublic | null>(null);
  const [tasks, setTasks] = useState<WarehouseTaskPublic[]>([]);
  const [selectedTask, setSelectedTask] = useState<WarehouseTaskPublic | null>(null);
  const [putawayEntryStage, setPutawayEntryStage] = useState<"list" | "detail">("list");
  const [taskPriority, setTaskPriority] = useState("MEDIUM");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [putawayConfirmQty, setPutawayConfirmQty] = useState("");
  const [putawayMaterialScanInput, setPutawayMaterialScanInput] = useState("");
  const [putawayDestinationBinId, setPutawayDestinationBinId] = useState("");
  const [putawayDestinationBinCode, setPutawayDestinationBinCode] = useState("");
  const [putawayDestinationBinInput, setPutawayDestinationBinInput] = useState("");
  const [putawayFeedback, setPutawayFeedback] = useState<FlashState>(null);
  type CameraScanTarget =
  | "putaway-material"
  | "putaway-bin"
  | "bin-transfer-source-bin"
  | "bin-transfer-dest-bin"
  | "storage-location-transfer-source-sl"
  | "storage-location-transfer-source-bin"
  | "storage-location-transfer-dest-sl"
  | "storage-location-transfer-dest-bin";

const [cameraScanTarget, setCameraScanTarget] = useState<CameraScanTarget | null>(null);
  const [issueConfirmQty, setIssueConfirmQty] = useState("");
  const [issueStorageUnitId, setIssueStorageUnitId] = useState("");

  const [inventoryQuants, setInventoryQuants] = useState<InventoryQuantPublic[]>([]);
  const [emptyBins, setEmptyBins] = useState<EmptyBinPublic[]>([]);
  const [materials, setMaterials] = useState<MaterialPublic[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<MaterialPublic | null>(null);
  const [selectedMaterialQuants, setSelectedMaterialQuants] = useState<InventoryQuantPublic[]>([]);
  const [selectedMaterialGoodsReceipts, setSelectedMaterialGoodsReceipts] = useState<
    MaterialGoodsReceiptHistoryPublic[]
  >([]);
  const [selectedMaterialMovementHistory, setSelectedMaterialMovementHistory] =
    useState<MaterialMovementHistoryPublic | null>(null);
  const [materialDetailLoading, setMaterialDetailLoading] = useState(false);
  const [materialGoodsReceiptsLoading, setMaterialGoodsReceiptsLoading] = useState(false);
  const [materialMovementHistoryLoading, setMaterialMovementHistoryLoading] = useState(false);
  const [materialForm, setMaterialForm] = useState<MaterialFormState>(EMPTY_MATERIAL_FORM);
  const [materialMasterView, setMaterialMasterView] = useState<MaterialMasterView>("list");
  const [materialMasterResetKey, setMaterialMasterResetKey] = useState(0);
  const [adminEmbedResetSignal, setAdminEmbedResetSignal] = useState(0);
  const [stockSectionView, setStockSectionView] = useState<StockSectionView>("list");
  const [selectedStockBinCode, setSelectedStockBinCode] = useState<string | null>(null);
  const [inboundSectionView, setInboundSectionView] = useState<InboundSectionView>("list");
  const [inboundDetailTitle, setInboundDetailTitle] = useState<string | null>(null);
  const [transferSectionView, setTransferSectionView] = useState<TransferSectionView>("list");
  const [transferDetailTitle, setTransferDetailTitle] = useState<string | null>(null);
  const [warehouseOrders, setWarehouseOrders] = useState<WarehouseOrderPublic[]>([]);
  const [selectedWarehouseOrder, setSelectedWarehouseOrder] = useState<WarehouseOrderPublic | null>(null);
  const [warehouseOrderFormOptions, setWarehouseOrderFormOptions] = useState<WarehouseOrderFormOptionsPublic | null>(null);
  const [warehouseOrderForm, setWarehouseOrderForm] = useState<WarehouseOrderFormState>(createEmptyWarehouseOrderForm());
  const [warehouseOrderDetailLoading, setWarehouseOrderDetailLoading] = useState(false);
  const [warehouseOrderView, setWarehouseOrderView] = useState<WarehouseOrderView>("list");
  const [warehouseOrderDetailTitle, setWarehouseOrderDetailTitle] = useState<string | null>(null);
  const [warehouseReservations, setWarehouseReservations] = useState<WarehouseReservationPublic[]>([]);
  const [selectedWarehouseReservation, setSelectedWarehouseReservation] = useState<WarehouseReservationPublic | null>(null);
  const [warehouseReservationFormOptions, setWarehouseReservationFormOptions] =
    useState<WarehouseReservationFormOptionsPublic | null>(null);
  const [warehouseReservationForm, setWarehouseReservationForm] = useState<WarehouseReservationFormState>(
    createEmptyWarehouseReservationForm(),
  );
  const [warehouseReservationDetailLoading, setWarehouseReservationDetailLoading] = useState(false);
  const [warehouseReservationView, setWarehouseReservationView] = useState<WarehouseReservationView>("list");
  const [warehouseReservationDetailTitle, setWarehouseReservationDetailTitle] = useState<string | null>(null);
  const [issueOrderView, setIssueOrderView] = useState<IssueAgainstMasterView>("list");
  const [issueOrderDetailTitle, setIssueOrderDetailTitle] = useState<string | null>(null);
  const [selectedIssueOrder, setSelectedIssueOrder] = useState<WarehouseOrderPublic | null>(null);
  const [issueOrderDetailLoading, setIssueOrderDetailLoading] = useState(false);
  const [issueReservationView, setIssueReservationView] = useState<IssueAgainstMasterView>("list");
  const [issueReservationDetailTitle, setIssueReservationDetailTitle] = useState<string | null>(null);
  const [selectedIssueReservation, setSelectedIssueReservation] = useState<WarehouseReservationPublic | null>(null);
  const [issueReservationDetailLoading, setIssueReservationDetailLoading] = useState(false);
  const [preparingIssueExecution, setPreparingIssueExecution] = useState(false);
  const [returnOrderView, setReturnOrderView] = useState<ReturnAgainstMasterView>("list");
  const [returnOrderDetailTitle, setReturnOrderDetailTitle] = useState<string | null>(null);
  const [selectedReturnOrder, setSelectedReturnOrder] = useState<WarehouseOrderPublic | null>(null);
  const [returnOrderDetailLoading, setReturnOrderDetailLoading] = useState(false);
  const [returnReservationView, setReturnReservationView] = useState<ReturnAgainstMasterView>("list");
  const [returnReservationDetailTitle, setReturnReservationDetailTitle] = useState<string | null>(null);
  const [selectedReturnReservation, setSelectedReturnReservation] = useState<WarehouseReservationPublic | null>(null);
  const [returnReservationDetailLoading, setReturnReservationDetailLoading] = useState(false);
  const [supplierReturnView, setSupplierReturnView] = useState<SupplierReturnView>("list");
  const [supplierReturnDetailTitle, setSupplierReturnDetailTitle] = useState<string | null>(null);
  const [selectedSupplierReturn, setSelectedSupplierReturn] = useState<WarehouseDocumentPublic | null>(null);
  const [supplierReturnItems, setSupplierReturnItems] = useState<WarehouseDocumentItemPublic[]>([]);
  const [supplierReturnDetailLoading, setSupplierReturnDetailLoading] = useState(false);
  const [dashboardSummary, setDashboardSummary] = useState<WorkspaceDashboardSummary | null>(null);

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
  const [plantTransfers, setPlantTransfers] = useState<WarehouseDocumentPublic[]>([]);
  const [resolvedTransferBins, setResolvedTransferBins] = useState<Record<string, TransferBinDetails>>({});
  const [binTransferSourceBinCode, setBinTransferSourceBinCode] = useState("");
  const [binTransferSourceQuants, setBinTransferSourceQuants] = useState<InventoryQuantPublic[]>([]);
  const [binTransferSourceQuantsLoading, setBinTransferSourceQuantsLoading] = useState(false);
  const [selectedBinTransferQuantId, setSelectedBinTransferQuantId] = useState("");
  const [binTransferQuantity, setBinTransferQuantity] = useState("");
  const [binTransferToBinCode, setBinTransferToBinCode] = useState("");
  const [binTransferFeedback, setBinTransferFeedback] = useState<FlashState>(null);
  const [lastBinTransferResult, setLastBinTransferResult] = useState<BinTransferExecuteResult | null>(null);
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
  const [storageLocationTransferSourceStorageLocationCode, setStorageLocationTransferSourceStorageLocationCode] =
    useState("");
  const [storageLocationTransferDestinationStorageLocationCode, setStorageLocationTransferDestinationStorageLocationCode] =
    useState("");
  const [storageLocationTransferSourceBinCode, setStorageLocationTransferSourceBinCode] = useState("");
  const [storageLocationTransferSourceQuants, setStorageLocationTransferSourceQuants] = useState<
    InventoryQuantPublic[]
  >([]);
  const [storageLocationTransferSourceQuantsLoading, setStorageLocationTransferSourceQuantsLoading] =
    useState(false);
  const [selectedStorageLocationTransferQuantId, setSelectedStorageLocationTransferQuantId] = useState("");
  const [storageLocationTransferQuantity, setStorageLocationTransferQuantity] = useState("");
  const [storageLocationTransferToBinCode, setStorageLocationTransferToBinCode] = useState("");
  const [storageLocationTransferFeedback, setStorageLocationTransferFeedback] = useState<FlashState>(null);
  const [lastStorageLocationTransferResult, setLastStorageLocationTransferResult] =
    useState<StorageLocationTransferResult | null>(null);

  const canViewLabels = hasPermission(permissions, "warehouse_ops.labels.view");
  const canPrintLabels = hasPermission(permissions, "warehouse_ops.labels.print");
  const canReprintLabels = hasPermission(permissions, "warehouse_ops.labels.reprint");
  const canViewTasks = hasPermission(permissions, "warehouse_ops.tasks.view");
  const canScanTasks = hasPermission(permissions, "warehouse_ops.tasks.scan");
  const canConfirmTasks = hasPermission(permissions, "warehouse_ops.tasks.confirm");
  const canViewInventory = hasPermission(permissions, "warehouse_ops.inventory.view");
  const canViewMaterials = hasPermission(permissions, "warehouse_ops.materials.view");
  const canCreateMaterials = hasPermission(permissions, "warehouse_ops.materials.create");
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

  const putawayTasks = useMemo(() => {
    const printedItemIds = new Set(
      labels
        .filter((label) => label.status === "ACTIVE" && label.document_item_id)
        .map((label) => label.document_item_id as string),
    );

    return tasks.filter(
      (task) =>
        task.task_type === "PUTAWAY" &&
        Boolean(task.document_item_id) &&
        printedItemIds.has(task.document_item_id as string),
    );
  }, [labels, tasks]);

  const issueExecutionTasks = useMemo(
    () => tasks.filter((task) => task.task_type === "PICK"),
    [tasks],
  );
  const issueOrderPickTasks = useMemo(() => {
    const orderNumbers = new Set(warehouseOrders.map((order) => order.order_number));
    const orderIds = new Set(warehouseOrders.map((order) => order.id));
    const documentIds = new Set(
      issueOrders
        .filter(
          (document) =>
            (document.external_reference_no && orderNumbers.has(document.external_reference_no)) ||
            (typeof document.meta_json?.warehouse_order_id === "string" &&
              orderIds.has(document.meta_json.warehouse_order_id)),
        )
        .map((document) => document.id),
    );
    return issueExecutionTasks.filter((task) => task.document_id && documentIds.has(task.document_id));
  }, [issueExecutionTasks, issueOrders, warehouseOrders]);

  const issueReservationPickTasks = useMemo(() => {
    const reservationNumbers = new Set(warehouseReservations.map((reservation) => reservation.reservation_number));
    const reservationIds = new Set(warehouseReservations.map((reservation) => reservation.id));
    const documentIds = new Set(
      issueReservations
        .filter(
          (document) =>
            (document.external_reference_no && reservationNumbers.has(document.external_reference_no)) ||
            (typeof document.meta_json?.warehouse_reservation_id === "string" &&
              reservationIds.has(document.meta_json.warehouse_reservation_id)),
        )
        .map((document) => document.id),
    );
    return issueExecutionTasks.filter((task) => task.document_id && documentIds.has(task.document_id));
  }, [issueExecutionTasks, issueReservations, warehouseReservations]);

  const issueWarehouseOrders = useMemo(
    () => warehouseOrders.filter((order) => order.process_type === "ISSUE"),
    [warehouseOrders],
  );

  const returnWarehouseOrders = useMemo(
    () => warehouseOrders.filter((order) => order.process_type === "RETURN"),
    [warehouseOrders],
  );

  const issueWarehouseReservations = useMemo(
    () => warehouseReservations.filter((reservation) => reservation.process_type === "ISSUE"),
    [warehouseReservations],
  );

  const returnWarehouseReservations = useMemo(
    () => warehouseReservations.filter((reservation) => reservation.process_type === "RETURN"),
    [warehouseReservations],
  );

  const activeIssueDocumentId = useMemo(() => {
    if (selectedIssueOrder) {
      return findOpenIssueDocumentForOrder(selectedIssueOrder, issueOrders)?.id ?? null;
    }
    if (selectedIssueReservation) {
      return findOpenIssueDocumentForReservation(selectedIssueReservation, issueReservations)?.id ?? null;
    }
    return null;
  }, [issueOrders, issueReservations, selectedIssueOrder, selectedIssueReservation]);

  const ordersReadyForIssue = useMemo(
    () => issueWarehouseOrders.filter((order) => order.open_item_count > 0).length,
    [issueWarehouseOrders],
  );

  const reservationsReadyForIssue = useMemo(
    () => issueWarehouseReservations.filter((reservation) => reservation.open_item_count > 0).length,
    [issueWarehouseReservations],
  );

  const ordersReadyForReturn = useMemo(
    () =>
      returnWarehouseOrders.filter((order) =>
        order.items.some((item) => Math.max(0, Number(item.issued_quantity) - Number(item.returned_quantity)) > 0),
      ).length,
    [returnWarehouseOrders],
  );

  const reservationsReadyForReturn = useMemo(
    () =>
      returnWarehouseReservations.filter((reservation) =>
        reservation.items.some(
          (item) => Math.max(0, Number(item.issued_quantity) - Number(item.returned_quantity)) > 0,
        ),
      ).length,
    [returnWarehouseReservations],
  );

  const openOrderReturnDocuments = useMemo(
    () => returnOrders.filter((document) => ["OPEN", "IN_PROGRESS"].includes(document.status.toUpperCase())).length,
    [returnOrders],
  );

  const openReservationReturnDocuments = useMemo(
    () =>
      returnReservations.filter((document) => ["OPEN", "IN_PROGRESS"].includes(document.status.toUpperCase())).length,
    [returnReservations],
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

  const putawayRemainingQty = useMemo(
    () => getTaskRemainingQuantity(activePutawayTask),
    [activePutawayTask],
  );

  const putawayMaterialQrPayload = useMemo(
    () => activePutawayTask?.material_qr_payload ?? null,
    [activePutawayTask],
  );

  const putawayNextSerialQrPayload = useMemo(
    () => buildNextSerialQrPayload(activePutawayTask),
    [activePutawayTask],
  );

  const putawayMaterialScanProgress = useMemo(() => {
    if (!activePutawayTask) {
      return { current: 0, required: 0 };
    }

    return activePutawayTask.is_serial_managed
      ? {
          current: activePutawayTask.valid_serial_scan_count,
          required: activePutawayTask.required_scan_count ?? 0,
        }
      : {
          current: Math.min(activePutawayTask.valid_material_scan_count, 1),
          required: activePutawayTask.required_scan_count ?? 1,
        };
  }, [activePutawayTask]);

  const selectedBinTransferQuant = useMemo(
    () => binTransferSourceQuants.find((quant) => quant.id === selectedBinTransferQuantId) ?? null,
    [binTransferSourceQuants, selectedBinTransferQuantId],
  );

  const selectedPlantTransferQuant = useMemo(
    () => inventoryQuants.find((quant) => quant.id === selectedPlantTransferQuantId) ?? null,
    [inventoryQuants, selectedPlantTransferQuantId],
  );

  const selectedStorageLocationTransferQuant = useMemo(
    () =>
      storageLocationTransferSourceQuants.find((quant) => quant.id === selectedStorageLocationTransferQuantId) ??
      null,
    [selectedStorageLocationTransferQuantId, storageLocationTransferSourceQuants],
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
    const bins = new Map<string, TransferBinDetails>();

    emptyBins.forEach((bin) => {
      bins.set(bin.bin_code, {
        bin_code: bin.bin_code,
        bin_name: bin.bin_name,
        plant_code: bin.plant_code,
        plant_name: bin.plant_name,
        warehouse_code: bin.warehouse_code,
        warehouse_name: bin.warehouse_name,
        storage_location_code: bin.storage_location_code,
        storage_location_name: bin.storage_location_name,
        storage_type_code: bin.storage_type_code,
        storage_type_name: bin.storage_type_name,
      });
    });

    inventoryQuants.forEach((quant) => {
      const details = buildTransferBinDetailsFromQuant(quant);
      if (!details || bins.has(details.bin_code)) {
        return;
      }

      bins.set(details.bin_code, details);
    });

    Object.values(resolvedTransferBins).forEach((bin) => {
      bins.set(bin.bin_code, bin);
    });

    return bins;
  }, [emptyBins, inventoryQuants, resolvedTransferBins]);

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

  const selectedStorageLocationTransferSourceBin = useMemo(() => {
    const normalizedCode = storageLocationTransferSourceBinCode.trim().toUpperCase();
    if (!normalizedCode) {
      return null;
    }

    return (
      knownTransferBins.get(normalizedCode) ??
      buildTransferBinDetailsFromQuant(selectedStorageLocationTransferQuant ?? storageLocationTransferSourceQuants[0] ?? null)
    );
  }, [
    knownTransferBins,
    selectedStorageLocationTransferQuant,
    storageLocationTransferSourceBinCode,
    storageLocationTransferSourceQuants,
  ]);

  const selectedStorageLocationTransferDestination = useMemo(() => {
    const normalizedCode = storageLocationTransferToBinCode.trim().toUpperCase();
    if (!normalizedCode) {
      return null;
    }
    return knownTransferBins.get(normalizedCode) ?? null;
  }, [knownTransferBins, storageLocationTransferToBinCode]);

  const occupiedBinSummaries = useMemo<OccupiedBinSummary[]>(() => {
    const grouped = new Map<
      string,
      {
        key: string;
        binCode: string;
        plantCode: string;
        warehouseCode: string;
        storageLocationCode: string;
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
          plantCode: quant.plant_code ?? "-",
          warehouseCode: quant.warehouse_code ?? "-",
          storageLocationCode: quant.storage_location_code ?? "-",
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
        plantCode: entry.plantCode,
        warehouseCode: entry.warehouseCode,
        storageLocationCode: entry.storageLocationCode,
        storageTypeCode: entry.storageTypeCode,
        stockPositions: entry.stockPositions,
        materialCount: entry.materialCodes.size,
      }))
      .sort((left, right) => right.stockPositions - left.stockPositions || left.binCode.localeCompare(right.binCode));
  }, [inventoryQuants]);

  const binTransferSourceBinOptions = useMemo(
    () =>
      occupiedBinSummaries.map((summary) => ({
        bin_code: summary.binCode,
        bin_name: null,
        warehouse_code: summary.warehouseCode === "-" ? null : summary.warehouseCode,
        plant_code: summary.plantCode === "-" ? null : summary.plantCode,
        storage_location_code: summary.storageLocationCode === "-" ? null : summary.storageLocationCode,
        storage_type_code: summary.storageTypeCode === "-" ? null : summary.storageTypeCode,
        stock_positions: summary.stockPositions,
      })),
    [occupiedBinSummaries],
  );

  const binTransferDestinationBinOptions = useMemo(() => {
    const sourceWarehouse =
      selectedBinTransferQuant?.warehouse_code ?? binTransferSourceQuants[0]?.warehouse_code ?? null;
    const normalizedSource = binTransferSourceBinCode.trim().toUpperCase();

    return Array.from(knownTransferBins.values())
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => !sourceWarehouse || bin.warehouse_code === sourceWarehouse)
      .sort((left, right) => left.bin_code.localeCompare(right.bin_code));
  }, [
    binTransferSourceBinCode,
    binTransferSourceQuants,
    knownTransferBins,
    selectedBinTransferQuant?.warehouse_code,
  ]);

  const binTransferSuggestedDestinationBins = useMemo(() => {
    const sourceWarehouse =
      selectedBinTransferQuant?.warehouse_code ?? binTransferSourceQuants[0]?.warehouse_code ?? null;
    const normalizedSource = binTransferSourceBinCode.trim().toUpperCase();

    return emptyBins
      .filter(
        (bin) =>
          bin.bin_code !== normalizedSource && (!sourceWarehouse || bin.warehouse_code === sourceWarehouse),
      )
      .slice(0, 8);
  }, [binTransferSourceBinCode, binTransferSourceQuants, emptyBins, selectedBinTransferQuant?.warehouse_code]);

  const storageLocationTransferSourceStorageLocationOptions = useMemo(
    () => buildTransferStorageLocationOptions(binTransferSourceBinOptions, { hasStockOnly: true }),
    [binTransferSourceBinOptions],
  );

  const storageLocationTransferSourceBinOptions = useMemo(() => {
    const normalizedStorageLocation = storageLocationTransferSourceStorageLocationCode.trim().toUpperCase();
    if (!normalizedStorageLocation) {
      return [];
    }

    return binTransferSourceBinOptions.filter(
      (bin) => (bin.storage_location_code ?? "").toUpperCase() === normalizedStorageLocation,
    );
  }, [binTransferSourceBinOptions, storageLocationTransferSourceStorageLocationCode]);

  const storageLocationTransferDestinationStorageLocationOptions = useMemo(() => {
    const sourcePlant =
      selectedStorageLocationTransferQuant?.plant_code ??
      storageLocationTransferSourceQuants[0]?.plant_code ??
      selectedStorageLocationTransferSourceBin?.plant_code ??
      null;
    const sourceStorageLocation = storageLocationTransferSourceStorageLocationCode.trim().toUpperCase() || null;

    return buildTransferStorageLocationOptions(Array.from(knownTransferBins.values()), {
      plantCode: sourcePlant,
      excludeStorageLocationCode: sourceStorageLocation,
    });
  }, [
    knownTransferBins,
    selectedStorageLocationTransferQuant?.plant_code,
    selectedStorageLocationTransferSourceBin?.plant_code,
    storageLocationTransferSourceQuants,
    storageLocationTransferSourceStorageLocationCode,
  ]);

  const storageLocationTransferDestinationBinOptions = useMemo(() => {
    const normalizedDestinationStorageLocation =
      storageLocationTransferDestinationStorageLocationCode.trim().toUpperCase();
    if (!normalizedDestinationStorageLocation) {
      return [];
    }

    const sourcePlant =
      selectedStorageLocationTransferQuant?.plant_code ??
      storageLocationTransferSourceQuants[0]?.plant_code ??
      selectedStorageLocationTransferSourceBin?.plant_code ??
      null;
    const normalizedSource = storageLocationTransferSourceBinCode.trim().toUpperCase();

    return Array.from(knownTransferBins.values())
      .filter((bin) => bin.bin_code !== normalizedSource)
      .filter((bin) => !sourcePlant || bin.plant_code === sourcePlant)
      .filter(
        (bin) => (bin.storage_location_code ?? "").toUpperCase() === normalizedDestinationStorageLocation,
      )
      .sort((left, right) => left.bin_code.localeCompare(right.bin_code));
  }, [
    knownTransferBins,
    selectedStorageLocationTransferQuant?.plant_code,
    selectedStorageLocationTransferSourceBin?.plant_code,
    storageLocationTransferDestinationStorageLocationCode,
    storageLocationTransferSourceBinCode,
    storageLocationTransferSourceQuants,
  ]);

  const issueDocuments = useMemo(
    () => [...issueOrders, ...issueReservations],
    [issueOrders, issueReservations],
  );

  const linkedOrderReturns = useMemo(
    () =>
      selectedWarehouseOrder
        ? returnOrders.filter((document) => document.external_reference_no === selectedWarehouseOrder.order_number)
        : [],
    [returnOrders, selectedWarehouseOrder],
  );

  const linkedReservationReturns = useMemo(
    () =>
      selectedWarehouseReservation
        ? returnReservations.filter(
            (document) => document.external_reference_no === selectedWarehouseReservation.reservation_number,
          )
        : [],
    [returnReservations, selectedWarehouseReservation],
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

  const inventoryByMaterialCode = useMemo(() => {
    const totals = new Map<string, number>();
    for (const quant of inventoryQuants) {
      const current = totals.get(quant.material_code) ?? 0;
      totals.set(quant.material_code, current + Number(quant.available_qty));
    }
    return totals;
  }, [inventoryQuants]);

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
      setPutawayMaterialScanInput("");
      setPutawayDestinationBinId("");
      setPutawayDestinationBinCode("");
      setPutawayDestinationBinInput("");
      setPutawayFeedback(null);
      return;
    }

    setPutawayMaterialScanInput("");
    setPutawayDestinationBinId(activePutawayTask.to_bin_id ?? "");
    setPutawayDestinationBinCode(activePutawayTask.to_bin_code ?? "");
    setPutawayDestinationBinInput(activePutawayTask.to_bin_code ?? "");
    setPutawayFeedback(null);
  }, [activePutawayTask?.id]);

  useEffect(() => {
    setPutawayConfirmQty(getSuggestedPutawayConfirmQty(activePutawayTask));
  }, [
    activePutawayTask?.id,
    activePutawayTask?.planned_qty,
    activePutawayTask?.confirmed_qty,
    activePutawayTask?.valid_material_scan_count,
    activePutawayTask?.valid_serial_scan_count,
  ]);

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
      setBinTransferToBinCode("");
      return;
    }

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
        loadDashboardData(),
        loadLabelData(),
        loadTaskData(),
        loadInventoryData(),
        loadPhysicalData(),
        loadTransferData(),
        loadMaterialsData(),
        loadWarehouseOrdersData(),
        loadWarehouseReservationsData(),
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

  async function loadDashboardData() {
    const summary = await api.get<WorkspaceDashboardSummary>("/dashboard/summary", { auth: true });
    setDashboardSummary(summary);
  }

  async function loadMaterialsData() {
    if (!canViewMaterials) {
      return;
    }

    const nextMaterials = await loadMaterials();
    setMaterials(nextMaterials);
  }

  async function loadWarehouseOrdersData() {
    if (!canViewTasks) {
      return;
    }

    const response = await api.get<{ items: WarehouseOrderPublic[] }>("/warehouse/orders?limit=200", { auth: true });
    setWarehouseOrders(response.items);
  }

  async function loadWarehouseOrderFormOptions() {
    if (!canViewTasks) {
      return;
    }

    const options = await api.get<WarehouseOrderFormOptionsPublic>("/warehouse/orders/form-options", { auth: true });
    setWarehouseOrderFormOptions(options);
  }

  async function openWarehouseOrderDetail(order: WarehouseOrderPublic): Promise<void> {
    setWarehouseOrderDetailLoading(true);
    try {
      const detail = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${order.id}`, { auth: true });
      setSelectedWarehouseOrder(detail);
    } finally {
      setWarehouseOrderDetailLoading(false);
    }
  }

  function closeWarehouseOrderDetail() {
    setSelectedWarehouseOrder(null);
  }

  async function openIssueOrderDetail(order: WarehouseOrderPublic): Promise<void> {
    setIssueOrderDetailLoading(true);
    try {
      const detail = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${order.id}`, { auth: true });
      setSelectedIssueOrder(detail);
    } finally {
      setIssueOrderDetailLoading(false);
    }
  }

  function closeIssueOrderDetail() {
    setSelectedIssueOrder(null);
  }

  async function openIssueReservationDetail(reservation: WarehouseReservationPublic): Promise<void> {
    setIssueReservationDetailLoading(true);
    try {
      const detail = await api.get<WarehouseReservationPublic>(`/warehouse/reservations/${reservation.id}`, {
        auth: true,
      });
      setSelectedIssueReservation(detail);
    } finally {
      setIssueReservationDetailLoading(false);
    }
  }

  function closeIssueReservationDetail() {
    setSelectedIssueReservation(null);
  }

  async function openReturnOrderDetail(order: WarehouseOrderPublic): Promise<void> {
    setReturnOrderDetailLoading(true);
    try {
      const detail = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${order.id}`, { auth: true });
      setSelectedReturnOrder(detail);
    } finally {
      setReturnOrderDetailLoading(false);
    }
  }

  function closeReturnOrderDetail() {
    setSelectedReturnOrder(null);
  }

  async function openReturnReservationDetail(reservation: WarehouseReservationPublic): Promise<void> {
    setReturnReservationDetailLoading(true);
    try {
      const detail = await api.get<WarehouseReservationPublic>(`/warehouse/reservations/${reservation.id}`, {
        auth: true,
      });
      setSelectedReturnReservation(detail);
    } finally {
      setReturnReservationDetailLoading(false);
    }
  }

  function closeReturnReservationDetail() {
    setSelectedReturnReservation(null);
  }

  function startWarehouseOrderCreate() {
    setWarehouseOrderForm(createEmptyWarehouseOrderForm());
    void loadWarehouseOrderFormOptions();
  }

  async function handleCreateWarehouseOrder() {
    if (!warehouseOrderForm.plant_code.trim()) {
      toast.error("Plant is required.");
      return;
    }
    if (!warehouseOrderForm.lines.some((line) => line.material_code.trim() && line.quantity.trim())) {
      toast.error("Add at least one material line with quantity.");
      return;
    }
    if (warehouseOrderForm.lines.some((line) => line.material_code.trim() && !line.uom.trim())) {
      toast.error("Select a material from master so UOM can be filled automatically.");
      return;
    }

    setWorking("create-warehouse-order");
    try {
      const created = await api.post<WarehouseOrderPublic>(
        "/warehouse/orders",
        {
          order_number: warehouseOrderForm.order_number.trim() || undefined,
          order_date: warehouseOrderForm.order_date || undefined,
          plant_code: warehouseOrderForm.plant_code.trim(),
          warehouse_code: warehouseOrderForm.warehouse_code.trim() || undefined,
          external_reference_no: warehouseOrderForm.external_reference_no.trim() || undefined,
          process_type: warehouseOrderForm.process_type,
          remarks: warehouseOrderForm.remarks.trim() || undefined,
          items: warehouseOrderForm.lines
            .filter((line) => line.material_code.trim() && line.quantity.trim())
            .map((line) => ({
              material_code: line.material_code.trim(),
              material_name: line.material_name.trim() || undefined,
              quantity: line.quantity.trim(),
              uom: line.uom.trim() || "EA",
              item_text: line.item_text.trim() || undefined,
            })),
        },
        { auth: true },
      );
      await loadWarehouseOrdersData();
      setSelectedWarehouseOrder(created);
      setWarehouseOrderView("detail");
      setWarehouseOrderDetailTitle(created.order_number);
      toast.success(`Order ${created.order_number} created.`);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to create warehouse order."));
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateIssueFromOrder(order: WarehouseOrderPublic) {
    if (!order.warehouse_code) {
      toast.error("Set a warehouse on the order before creating an issue document.");
      return;
    }
    if (order.open_item_count <= 0) {
      toast.error("No open order lines are available to issue.");
      return;
    }

    setWorking("create-issue-from-order");
    try {
      const document = await api.post<WarehouseDocumentPublic>(
        `/warehouse/orders/${order.id}/issues`,
        {
          remarks: `Issued from warehouse order ${order.order_number}`,
        },
        { auth: true },
      );
      await Promise.all([loadTaskData(), loadWarehouseOrdersData()]);
      const refreshed = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${order.id}`, { auth: true });
      setSelectedIssueOrder(refreshed);
      setSelectedWarehouseOrder((current) => (current?.id === order.id ? refreshed : current));
      setSelectedIssueDocument(document);
      setIssueOrderView("detail");
      setIssueOrderDetailTitle(order.order_number);
      if (activePage !== "issue-order") {
        openWorkspacePage("issue-order");
      }
      toast.success(`Issue document ${document.document_no} created.`);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to create issue document from order."));
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateReturnFromOrder(order: WarehouseOrderPublic, toBinCode: string) {
    if (!toBinCode.trim()) {
      toast.error("Return destination bin is required.");
      return;
    }
    if (!order.warehouse_code) {
      toast.error("Set a warehouse on the order before creating a return document.");
      return;
    }

    setWorking("create-return-from-order");
    try {
      const document = await api.post<WarehouseDocumentPublic>(
        `/warehouse/orders/${order.id}/returns`,
        {
          to_bin_code: toBinCode.trim(),
          remarks: `Return from warehouse order ${order.order_number}`,
        },
        { auth: true },
      );
      await Promise.all([loadTransferData(), loadWarehouseOrdersData()]);
      const refreshed = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${order.id}`, { auth: true });
      setSelectedReturnOrder(refreshed);
      setSelectedWarehouseOrder((current) => (current?.id === order.id ? refreshed : current));
      setReturnOrderView("detail");
      setReturnOrderDetailTitle(order.order_number);
      if (activePage !== "return-order") {
        openWorkspacePage("return-order");
      }
      toast.success(`Return document ${document.document_no} created.`);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to create return document from order."));
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmReturnFromOrder(order: WarehouseOrderPublic, documentId: string) {
    setWorking(`confirm-return-${documentId}`);
    try {
      await api.post<WarehouseDocumentPublic>(
        `/warehouse/orders/${order.id}/returns/${documentId}/confirm`,
        {},
        { auth: true },
      );
      await Promise.all([loadTransferData(), loadWarehouseOrdersData(), loadInventoryData()]);
      const refreshed = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${order.id}`, { auth: true });
      setSelectedReturnOrder((current) => (current?.id === order.id ? refreshed : current));
      setSelectedWarehouseOrder((current) => (current?.id === order.id ? refreshed : current));
      toast.success("Return document confirmed and stock posted.");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to confirm return document."));
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateIssueFromReservation(reservation: WarehouseReservationPublic) {
    if (!reservation.warehouse_code) {
      toast.error("Set a warehouse on the reservation before creating an issue document.");
      return;
    }
    if (reservation.open_item_count <= 0) {
      toast.error("No open reservation lines are available to issue.");
      return;
    }

    setWorking("create-issue-from-reservation");
    try {
      const document = await api.post<WarehouseDocumentPublic>(
        `/warehouse/reservations/${reservation.id}/issues`,
        {
          remarks: `Issued from warehouse reservation ${reservation.reservation_number}`,
        },
        { auth: true },
      );
      await Promise.all([loadTaskData(), loadWarehouseReservationsData()]);
      const refreshed = await api.get<WarehouseReservationPublic>(`/warehouse/reservations/${reservation.id}`, {
        auth: true,
      });
      setSelectedIssueReservation(refreshed);
      setSelectedWarehouseReservation((current) => (current?.id === reservation.id ? refreshed : current));
      setSelectedIssueDocument(document);
      setIssueReservationView("detail");
      setIssueReservationDetailTitle(reservation.reservation_number);
      if (activePage !== "issue-reservation") {
        openWorkspacePage("issue-reservation");
      }
      toast.success(`Issue document ${document.document_no} created.`);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to create issue document from reservation."));
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateReturnFromReservation(reservation: WarehouseReservationPublic, toBinCode: string) {
    if (!toBinCode.trim()) {
      toast.error("Return destination bin is required.");
      return;
    }
    if (!reservation.warehouse_code) {
      toast.error("Set a warehouse on the reservation before creating a return document.");
      return;
    }

    setWorking("create-return-from-reservation");
    try {
      const document = await api.post<WarehouseDocumentPublic>(
        `/warehouse/reservations/${reservation.id}/returns`,
        {
          to_bin_code: toBinCode.trim(),
          remarks: `Return from warehouse reservation ${reservation.reservation_number}`,
        },
        { auth: true },
      );
      await Promise.all([loadTransferData(), loadWarehouseReservationsData()]);
      const refreshed = await api.get<WarehouseReservationPublic>(
        `/warehouse/reservations/${reservation.id}`,
        { auth: true },
      );
      setSelectedReturnReservation(refreshed);
      setSelectedWarehouseReservation((current) => (current?.id === reservation.id ? refreshed : current));
      setReturnReservationView("detail");
      setReturnReservationDetailTitle(reservation.reservation_number);
      if (activePage !== "return-reservation") {
        openWorkspacePage("return-reservation");
      }
      toast.success(`Return document ${document.document_no} created.`);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to create return document from reservation."));
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmReturnFromReservation(reservation: WarehouseReservationPublic, documentId: string) {
    setWorking(`confirm-reservation-return-${documentId}`);
    try {
      await api.post<WarehouseDocumentPublic>(
        `/warehouse/reservations/${reservation.id}/returns/${documentId}/confirm`,
        {},
        { auth: true },
      );
      await Promise.all([loadTransferData(), loadWarehouseReservationsData(), loadInventoryData()]);
      const refreshed = await api.get<WarehouseReservationPublic>(
        `/warehouse/reservations/${reservation.id}`,
        { auth: true },
      );
      setSelectedReturnReservation((current) => (current?.id === reservation.id ? refreshed : current));
      setSelectedWarehouseReservation((current) => (current?.id === reservation.id ? refreshed : current));
      toast.success("Return document confirmed and stock posted.");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to confirm return document."));
    } finally {
      setWorking(null);
    }
  }

  async function loadWarehouseReservationsData() {
    if (!canViewTasks) {
      return;
    }

    const response = await api.get<{ items: WarehouseReservationPublic[] }>("/warehouse/reservations?limit=200", {
      auth: true,
    });
    setWarehouseReservations(response.items);
  }

  async function loadWarehouseReservationFormOptions() {
    if (!canViewTasks) {
      return;
    }

    const options = await api.get<WarehouseReservationFormOptionsPublic>("/warehouse/reservations/form-options", {
      auth: true,
    });
    setWarehouseReservationFormOptions(options);
  }

  async function openWarehouseReservationDetail(reservation: WarehouseReservationPublic): Promise<void> {
    setWarehouseReservationDetailLoading(true);
    try {
      const detail = await api.get<WarehouseReservationPublic>(`/warehouse/reservations/${reservation.id}`, { auth: true });
      setSelectedWarehouseReservation(detail);
    } finally {
      setWarehouseReservationDetailLoading(false);
    }
  }

  function closeWarehouseReservationDetail() {
    setSelectedWarehouseReservation(null);
  }

  function startWarehouseReservationCreate() {
    setWarehouseReservationForm(createEmptyWarehouseReservationForm());
    void loadWarehouseReservationFormOptions();
  }

  async function handleCreateWarehouseReservation() {
    if (!warehouseReservationForm.plant_code.trim()) {
      toast.error("Plant is required.");
      return;
    }
    if (!warehouseReservationForm.lines.some((line) => line.material_code.trim() && line.quantity.trim())) {
      toast.error("Add at least one material line with quantity.");
      return;
    }
    if (warehouseReservationForm.lines.some((line) => line.material_code.trim() && !line.uom.trim())) {
      toast.error("Select a material from master so UOM can be filled automatically.");
      return;
    }

    setWorking("create-warehouse-reservation");
    try {
      const created = await api.post<WarehouseReservationPublic>(
        "/warehouse/reservations",
        {
          reservation_number: warehouseReservationForm.reservation_number.trim() || undefined,
          reservation_date: warehouseReservationForm.reservation_date || undefined,
          plant_code: warehouseReservationForm.plant_code.trim(),
          warehouse_code: warehouseReservationForm.warehouse_code.trim() || undefined,
          external_reference_no: warehouseReservationForm.external_reference_no.trim() || undefined,
          process_type: warehouseReservationForm.process_type,
          remarks: warehouseReservationForm.remarks.trim() || undefined,
          items: warehouseReservationForm.lines
            .filter((line) => line.material_code.trim() && line.quantity.trim())
            .map((line) => ({
              material_code: line.material_code.trim(),
              material_name: line.material_name.trim() || undefined,
              quantity: line.quantity.trim(),
              uom: line.uom.trim() || "EA",
              item_text: line.item_text.trim() || undefined,
            })),
        },
        { auth: true },
      );
      await loadWarehouseReservationsData();
      setSelectedWarehouseReservation(created);
      setWarehouseReservationView("detail");
      setWarehouseReservationDetailTitle(created.reservation_number);
      toast.success(`Reservation ${created.reservation_number} created.`);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to create warehouse reservation."));
    } finally {
      setWorking(null);
    }
  }

  async function refreshMaterialsData() {
    await loadMaterialsData();
    await loadInventoryData();
  }

  async function handleCreateMaterial() {
    if (!canCreateMaterials) {
      setFlash({
        type: "error",
        text: "You do not have permission to create materials.",
      });
      return;
    }

    if (!materialForm.material_code.trim() || !materialForm.material_name.trim() || !materialForm.base_uom.trim()) {
      setFlash({
        type: "error",
        text: "Material number, description, and base unit of measure are required.",
      });
      return;
    }

    setWorking("create-material");
    setFlash(null);

    try {
      await createMaterial(materialForm);
      setMaterialForm(EMPTY_MATERIAL_FORM);
      await refreshMaterialsData();
      setFlash({ type: "success", text: "Material created." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to create the material."),
      });
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  async function handleUpdateMaterial() {
    if (!canCreateMaterials) {
      setFlash({
        type: "error",
        text: "You do not have permission to update materials.",
      });
      return;
    }

    if (!selectedMaterial) {
      return;
    }

    if (!materialForm.material_name.trim() || !materialForm.base_uom.trim()) {
      setFlash({
        type: "error",
        text: "Description and base unit of measure are required.",
      });
      return;
    }

    setWorking("update-material");
    setFlash(null);

    try {
      const updated = await updateMaterial(selectedMaterial.material_code, materialForm);
      setSelectedMaterial(updated);
      setMaterialForm(EMPTY_MATERIAL_FORM);
      await refreshMaterialsData();
      setFlash({ type: "success", text: "Material updated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to update the material."),
      });
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  async function handleOpenMaterial(material: MaterialPublic) {
    setSelectedMaterial(material);
    setMaterialDetailLoading(true);
    setMaterialGoodsReceiptsLoading(true);
    setMaterialMovementHistoryLoading(true);
    setSelectedMaterialQuants([]);
    setSelectedMaterialGoodsReceipts([]);
    setSelectedMaterialMovementHistory(null);

    try {
      const [quants, goodsReceipts, movementHistory] = await Promise.all([
        loadMaterialInventoryQuants(material.material_code),
        loadMaterialGoodsReceiptHistory(material.material_code),
        loadMaterialMovementHistory(material.material_code),
      ]);
      setSelectedMaterialQuants(quants);
      setSelectedMaterialGoodsReceipts(goodsReceipts);
      setSelectedMaterialMovementHistory(movementHistory);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load material details."),
      });
    } finally {
      setMaterialDetailLoading(false);
      setMaterialGoodsReceiptsLoading(false);
      setMaterialMovementHistoryLoading(false);
    }
  }

  function handleCloseGoodsReceipt() {
    setSelectedGoodsReceipt(null);
    setGoodsReceiptItems([]);
    setSelectedGoodsReceiptItem(null);
  }

  function handleCloseMaterial() {
    setSelectedMaterial(null);
    setSelectedMaterialQuants([]);
    setSelectedMaterialGoodsReceipts([]);
    setSelectedMaterialMovementHistory(null);
  }

  function handleExportMaterials() {
    const rows = [
      ["Material Number", "Material Description", "Base Unit of Measure", "Inventory"],
      ...materials.map((material) => [
        material.material_code,
        material.material_name,
        material.base_uom,
        String(inventoryByMaterialCode.get(material.material_code) ?? 0),
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "materials.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function loadLabelData() {
    if (!canViewLabels) {
      return;
    }

    const [pending, labelRows, receiptRows] = await Promise.all([
      api.get<PendingLabelItemPublic[]>("/warehouse/labels/pending-print?limit=500", { auth: true }),
      api.get<WarehouseLabelPublic[]>("/warehouse/labels?limit=500", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/goods-receipts?limit=500", { auth: true }),
    ]);

    setPendingPrintItems(pending);
    setLabels(labelRows);
    setGoodsReceipts(receiptRows);
    setSelectedPrintItem((current) => {
      if (current && pending.some((item) => item.item_id === current.item_id)) {
        return current;
      }
      return pending[0] ?? null;
    });
    setSelectedLabel((current) => {
      if (!current) {
        return labelRows[0] ?? null;
      }

      return (
        labelRows.find((label) => label.id === current.id)
        ?? labelRows.find((label) => label.label_no === current.label_no)
        ?? current
      );
    });

    const pendingItemIds = new Set(pending.map((item) => item.item_id));
    const printableDocumentIds = new Set(pending.map((item) => item.document_id));

    if (!selectedGoodsReceipt || !printableDocumentIds.has(selectedGoodsReceipt.id)) {
      setSelectedGoodsReceipt(null);
      setGoodsReceiptItems([]);
      setSelectedGoodsReceiptItem(null);
      return;
    }

    const nextGoodsReceipt =
      receiptRows.find((document) => document.id === selectedGoodsReceipt.id) ?? selectedGoodsReceipt;

    const receiptItems = await api.get<WarehouseDocumentItemPublic[]>(
      `/warehouse/goods-receipts/${nextGoodsReceipt.id}/items`,
      { auth: true },
    );
    setSelectedGoodsReceipt(nextGoodsReceipt);
    setGoodsReceiptItems(receiptItems);

    const pendingForDocument = pending.filter((item) => item.document_id === nextGoodsReceipt.id);
    const nextSelectedItem =
      (selectedGoodsReceiptItem && pendingItemIds.has(selectedGoodsReceiptItem.id)
        ? receiptItems.find((item) => item.id === selectedGoodsReceiptItem.id)
        : null) ??
      (pendingForDocument[0]
        ? receiptItems.find((item) => item.id === pendingForDocument[0].item_id)
        : null) ??
      null;
    setSelectedGoodsReceiptItem(nextSelectedItem);
  }

  async function openGoodsReceiptCreateModal() {
    setWorking("goods-receipt-form-options");
    setFlash(null);

    try {
      const options = await loadGoodsReceiptFormOptions();
      const defaultPlant = options.plants[0]?.code ?? "";
      const defaultWarehouse =
        options.warehouses.find((warehouse) => warehouse.plant_code === defaultPlant)?.warehouse_code ?? "";

      setGoodsReceiptFormMode("create");
      setEditingGoodsReceiptId(null);
      setGoodsReceiptForm({
        ...createGoodsReceiptFormState(),
        plant_code: defaultPlant,
        warehouse_code: defaultWarehouse,
        supplier_code: options.suppliers[0]?.supplier_code ?? "",
        items: [createGoodsReceiptLine(`line-${Date.now()}`)],
      });
      setGoodsReceiptFormMode("create");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load the GR creation form."),
      });
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  function closeGoodsReceiptForm() {
    setGoodsReceiptFormMode(null);
    setEditingGoodsReceiptId(null);
    setGoodsReceiptForm(createGoodsReceiptFormState());
  }

  async function openGoodsReceiptDetail(document: WarehouseDocumentPublic) {
    await handleOpenGoodsReceipt(document);
  }

  async function openGoodsReceiptEditModal(document: WarehouseDocumentPublic) {
    setWorking("goods-receipt-form-options");
    setFlash(null);

    try {
      const items =
        selectedGoodsReceipt?.id === document.id && goodsReceiptItems.length > 0
          ? goodsReceiptItems
          : await handleOpenGoodsReceipt(document);
      if (!items) {
        return;
      }

      const options = await loadGoodsReceiptFormOptions();
      setGoodsReceiptFormMode("edit");
      setEditingGoodsReceiptId(document.id);
      setGoodsReceiptForm(buildGoodsReceiptFormStateFromDocument(document, items, options));
      setGoodsReceiptFormMode("edit");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load the goods receipt edit form."),
      });
      throw caught;
    } finally {
      setWorking(null);
    }
  }
  interface ParsedWarehouseQr {
  raw: string;
  documentNo?: string;
  materialCode?: string;
  quantity?: string;
  uom?: string;
  batchCode?: string;
  suNo?: string;
}

function parseWarehouseQr(value: string): ParsedWarehouseQr {
  const raw = value.trim();
  const parts = raw.split("|").map((part) => part.trim());

  // Your label QR format:
  // documentNo|materialCode|quantity|uom|batchCode|suNo
  if (parts.length >= 2) {
    return {
      raw,
      documentNo: parts[0] || undefined,
      materialCode: parts[1]?.toUpperCase() || undefined,
      quantity: parts[2] || undefined,
      uom: parts[3]?.toUpperCase() || undefined,
      batchCode: parts[4]?.toUpperCase() || undefined,
      suNo: parts[5]?.toUpperCase() || undefined,
    };
  }

  return {
    raw,
    materialCode: raw.toUpperCase(),
    suNo: raw.toUpperCase(),
    batchCode: raw.toUpperCase(),
  };
}
  function getDefaultGoodsReceiptBin(plantCode: string, warehouseCode: string): string {
    return (
      (goodsReceiptFormOptions?.bins ?? []).find(
        (bin) => bin.plant_code === plantCode && bin.warehouse_code === warehouseCode,
      )?.bin_code ?? ""
    );
  }

  function buildGoodsReceiptFormStateFromDocument(
    document: WarehouseDocumentPublic,
    items: WarehouseDocumentItemPublic[],
    options: GoodsReceiptFormOptionsPublic,
  ): GoodsReceiptFormState {
    const today = todayInputValue();
    const materialMap = new Map(options.materials.map((material) => [material.material_code, material]));

    return {
      document_no: document.document_no,
      posting_date: document.posting_date?.slice(0, 10) ?? today,
      document_date: document.document_date?.slice(0, 10) ?? document.posting_date?.slice(0, 10) ?? today,
      plant_code: document.plant_code ?? "",
      warehouse_code: document.warehouse_code ?? "",
      supplier_code: document.supplier_code ?? "",
      po_reference_no: document.external_reference_no ?? "",
      remarks: document.remarks ?? "",
      items: items.length > 0
        ? items.map((item, index) => {
            const matchedMaterial = materialMap.get(item.material_code);
            return {
              rowKey: `edit-${document.id}-${item.id}-${index + 1}`,
              po_item_id: "",
              material_code: item.material_code,
              material_name: item.material_name,
              material_description: matchedMaterial?.material_description ?? "",
              base_uom: matchedMaterial?.base_uom ?? item.uom,
              material_group: matchedMaterial?.material_group ?? "",
              is_batch_managed: item.is_batch_managed,
              is_serial_managed: item.is_serial_managed,
              batch_code: item.batch_code ?? "",
              su_no: item.su_no ?? "",
              from_bin_code: "",
              quantity: item.quantity,
              uom: normalizeUomForForm(item.uom || matchedMaterial?.base_uom),
              movement_code: item.movement_code ?? "WMSD-101",
              item_text: item.item_text ?? "",
            };
          })
        : [createGoodsReceiptLine(`edit-${document.id}-line-1`)],
    };
  }

  async function loadGoodsReceiptFormOptions() {
    const options = await api.get<GoodsReceiptFormOptionsPublic>(
      "/warehouse/goods-receipts/form-options",
      { auth: true },
    );
    setGoodsReceiptFormOptions(options);
    return options;
  }

function CameraQrModal({
  title,
  onResult,
  onClose,
}: {
  title: string;
  onResult: (value: string) => void;
  onClose: () => void;
}) {
  const readerId = `camera-reader-${useId().replace(/:/g, "-")}`;
  const scannerRef = useRef<CameraScanner | null>(null);
  const resolvedRef = useRef(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    let isDisposed = false;

    const startScanner = async () => {
      setCameraError(null);

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (isDisposed) {
          return;
        }

        const scanner = new Html5Qrcode(readerId, {
          verbose: false,
        }) as CameraScanner;
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 260, height: 260 },
            aspectRatio: 1,
          },
          async (decodedText) => {
            if (resolvedRef.current) {
              return;
            }
            resolvedRef.current = true;

            try {
              await scanner.stop();
            } catch {
              // Ignore stop errors during rapid unmount / rescan transitions.
            }

            try {
              await scanner.clear();
            } catch {
              // Ignore clear errors after a successful decode.
            }

            if (!isDisposed) {
              onResult(decodedText);
            }
          },
          () => {},
        );
      } catch (caught) {
        if (!isDisposed) {
          setCameraError(
            renderError(
              caught,
              "Unable to open the camera. Allow camera permission and use this page on localhost or HTTPS.",
            ),
          );
        }
      }
    };

    void startScanner();

    return () => {
      isDisposed = true;
      resolvedRef.current = true;

      const activeScanner = scannerRef.current;
      scannerRef.current = null;
      if (!activeScanner) {
        return;
      }

      void activeScanner
        .stop()
        .catch(() => {})
        .then(() => {
          try {
            activeScanner.clear();
          } catch {
            // Ignore clear errors while unmounting the modal.
          }
        });
    };
  }, [onResult, readerId]);

  return (
    <div className="camera-modal-backdrop">
      <div className="camera-modal">
        <div className="camera-modal-head">
          <h3>{title}</h3>
          <button type="button" className="ghost-button" onClick={onClose}>
            Close
          </button>
        </div>

        <div id={readerId} />

        {cameraError ? (
          <div className="form-error">{cameraError}</div>
        ) : (
          <p className="muted-copy">Keep the QR label inside the camera box. The camera starts automatically.</p>
        )}
      </div>
    </div>
  );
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
            po_item_id: "",
          })),
        };
      }

      if (key === "warehouse_code") {
        return {
          ...current,
          warehouse_code: String(value),
          items: current.items.map((item) => ({
            ...item,
            po_item_id: "",
          })),
        };
      }

      if (key === "po_reference_no" || key === "supplier_code") {
        return {
          ...current,
          [key]: value,
          items: current.items.map((item) => ({
            ...item,
            po_item_id: "",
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
          nextItem.po_item_id = "";
          nextItem.material_code = normalizedCode;
          const matchedMaterial = goodsReceiptMaterialMap.get(normalizedCode);
          if (matchedMaterial) {
            const normalizedUom =
              matchedMaterial.base_uom === "EA" || matchedMaterial.base_uom === "UNIT"
                ? "UNIT"
                : matchedMaterial.base_uom;
            nextItem.material_name = matchedMaterial.material_name;
            nextItem.material_description = matchedMaterial.material_description ?? "";
            nextItem.base_uom = matchedMaterial.base_uom;
            nextItem.material_group = matchedMaterial.material_group ?? "";
            nextItem.is_batch_managed = matchedMaterial.is_batch_managed;
            nextItem.is_serial_managed = matchedMaterial.is_serial_managed;
            nextItem.uom = normalizedUom;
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

  function buildGoodsReceiptPayload(): GoodsReceiptCreateRequest | null {
    if (!goodsReceiptForm.plant_code || !goodsReceiptForm.warehouse_code || !goodsReceiptForm.supplier_code) {
      setFlash({
        type: "error",
        text: "Plant, warehouse, and supplier are required for the goods receipt.",
      });
      return null;
    }

    if (!goodsReceiptForm.items.some((item) => item.material_code.trim() && item.quantity.trim())) {
      setFlash({
        type: "error",
        text: "Add at least one GR line with material code and quantity.",
      });
      return null;
    }

    return {
      document_no: goodsReceiptForm.document_no.trim() || null,
      posting_date: goodsReceiptForm.posting_date,
      document_date: goodsReceiptForm.document_date || null,
      plant_code: goodsReceiptForm.plant_code,
      warehouse_code: goodsReceiptForm.warehouse_code,
      supplier_code: goodsReceiptForm.supplier_code,
      po_reference_no: goodsReceiptForm.po_reference_no.trim() || null,
      remarks: goodsReceiptForm.remarks.trim() || null,
      items: goodsReceiptForm.items
        .filter((item) => item.material_code.trim() && item.quantity.trim())
        .map((item) => ({
          po_item_id: item.po_item_id || null,
          material_code: item.material_code.trim().toUpperCase(),
          material_name: item.material_name.trim() || null,
          material_description: item.material_description.trim() || null,
          base_uom: item.base_uom.trim().toUpperCase() || null,
          material_group: item.material_group.trim().toUpperCase() || null,
          is_batch_managed: item.is_batch_managed,
          is_serial_managed: item.is_serial_managed,
          batch_code: item.batch_code.trim().toUpperCase() || null,
          su_no: item.su_no.trim().toUpperCase() || null,
          from_bin_code: null,
          quantity: item.quantity,
          uom: resolveGoodsReceiptLineUom(item.uom, item.base_uom),
          movement_code: item.movement_code.trim().toUpperCase() || "WMSD-101",
          item_text: item.item_text.trim() || null,
        })),
    };
  }

  async function handleSaveGoodsReceipt() {
    const payload = buildGoodsReceiptPayload();
    if (!payload) {
      return;
    }

    const isEditing = goodsReceiptFormMode === "edit" && editingGoodsReceiptId;
    setWorking(isEditing ? "goods-receipt-update" : "goods-receipt-create");
    setFlash(null);

    try {
      const saved = isEditing
        ? await api.put<WarehouseDocumentPublic>(
            `/warehouse/goods-receipts/${editingGoodsReceiptId}`,
            payload,
            { auth: true },
          )
        : await api.post<WarehouseDocumentPublic>(
            "/warehouse/goods-receipts",
            payload,
            { auth: true },
          );
      await loadLabelData();
      const refreshed = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/goods-receipts/${saved.id}/items`,
        { auth: true },
      );
      setSelectedGoodsReceipt(saved);
      setGoodsReceiptItems(refreshed);
      setSelectedGoodsReceiptItem(refreshed[0] ?? null);
      setFlash({
        type: "success",
        text: isEditing
          ? `${saved.document_no} updated successfully.`
          : `${saved.document_no} created successfully.`,
      });
      closeGoodsReceiptForm();
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(
          caught,
          isEditing ? "Unable to update the goods receipt." : "Unable to create the goods receipt.",
        ),
      });
      throw caught;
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

    setLabelPreviewAction("print");
    setLabelPreviewStamp(new Date().toISOString());
    setIsLabelPreviewOpen(true);
  }

  function openReprintPreview() {
    if (!selectedLabel || !reprintReason.trim()) {
      return;
    }

    setLabelPreviewAction("reprint");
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

    await api.post<WarehouseTaskPublic[]>("/warehouse/putaway/tasks/sync?limit=500", {}, { auth: true });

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
      "/warehouse/inventory-count/documents?limit=100",
      { auth: true },
    );

    setPhysicalDocs(docs);
    const nextDoc = selectedPhysicalDoc ?? docs[0] ?? null;
    setSelectedPhysicalDoc(nextDoc);

    if (nextDoc) {
      const items = await api.get<PhysicalInventoryItemPublic[]>(
        `/warehouse/inventory-count/documents/${nextDoc.id}/items`,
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

    const [orders, reservations, suppliers, plants] = await Promise.all([
      api.get<WarehouseDocumentPublic[]>("/warehouse/returns/orders?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/returns/reservations?limit=100", {
        auth: true,
      }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/supplier-returns?limit=100", { auth: true }),
      api.get<WarehouseDocumentPublic[]>("/warehouse/transfers/plant-to-plant?limit=100", {
        auth: true,
      }),
    ]);

    setReturnOrders(orders);
    setReturnReservations(reservations);
    setSupplierReturns(suppliers);
    setPlantTransfers(plants);

    const nextPlantTransfer =
      plants.find((document) => document.id === selectedPlantTransfer?.id) ??
      plants[0] ??
      null;

    setSelectedPlantTransfer(nextPlantTransfer);

    const plantItems = nextPlantTransfer
      ? await api.get<WarehouseDocumentItemPublic[]>(
          `/warehouse/transfers/plant-to-plant/${nextPlantTransfer.id}/items`,
          { auth: true },
        )
      : [];

    setSelectedPlantTransferItems(plantItems);
  }

  function cacheResolvedTransferBin(details: TransferBinDetails | null) {
    if (!details) {
      return;
    }

    setResolvedTransferBins((current) => {
      const existing = current[details.bin_code];
      if (
        existing &&
        existing.storage_location_code === details.storage_location_code &&
        existing.warehouse_code === details.warehouse_code &&
        existing.plant_code === details.plant_code &&
        existing.storage_type_code === details.storage_type_code
      ) {
        return current;
      }

      return { ...current, [details.bin_code]: details };
    });
  }

  async function resolveTransferBin(binCode: string): Promise<TransferBinDetails | null> {
    const normalizedBinCode = binCode.trim().toUpperCase();
    if (!normalizedBinCode) {
      return null;
    }

    const cached = knownTransferBins.get(normalizedBinCode) ?? null;
    if (cached) {
      return cached;
    }

    const lookedUp = await api.get<WarehouseBinLookupPublic>(
      `/warehouse/utils/bins/${encodeURIComponent(normalizedBinCode)}`,
      { auth: true },
    );
    const details = buildTransferBinDetailsFromLookup(lookedUp);
    cacheResolvedTransferBin(details);
    return details;
  }

  function resetBinTransfer() {
    setBinTransferSourceBinCode("");
    setBinTransferSourceQuants([]);
    setSelectedBinTransferQuantId("");
    setBinTransferQuantity("");
    setBinTransferToBinCode("");
    setBinTransferFeedback(null);
    setLastBinTransferResult(null);
  }

  function selectBinTransferSource(quant: InventoryQuantPublic) {
    setSelectedBinTransferQuantId(quant.id);
    setBinTransferQuantity(quant.available_qty);
    setBinTransferToBinCode("");
    setBinTransferFeedback(null);
    setLastBinTransferResult(null);
  }

  function handleSelectBinTransferSourceBin(binCode: string) {
    const normalizedBinCode = binCode.trim().toUpperCase();
    setBinTransferSourceBinCode(normalizedBinCode);
    void loadBinTransferSourceQuants(normalizedBinCode);
  }

  function handleSelectBinTransferDestinationBin(binCode: string) {
    handleBinTransferDestinationBinScan(binCode);
  }

  async function loadBinTransferSourceQuants(binCode?: string) {
    const normalizedBinCode = (binCode ?? binTransferSourceBinCode).trim().toUpperCase();
    if (!normalizedBinCode) {
      setBinTransferFeedback({
        type: "error",
        text: "Enter or scan a source bin code first.",
      });
      return;
    }

    setWorking("load-bin-transfer-source");
    setBinTransferFeedback(null);
    setBinTransferSourceQuantsLoading(true);
    setSelectedBinTransferQuantId("");
    setBinTransferQuantity("");
    setBinTransferToBinCode("");
    setLastBinTransferResult(null);

    try {
      const quants = await api.get<InventoryQuantPublic[]>(
        `/warehouse/inventory/quants?bin_code=${encodeURIComponent(normalizedBinCode)}&only_positive=true&limit=200`,
        { auth: true },
      );
      setBinTransferSourceBinCode(normalizedBinCode);
      setBinTransferSourceQuants(quants);
      if (!quants.length) {
        setBinTransferFeedback({
          type: "error",
          text: `No available stock found in bin ${normalizedBinCode}.`,
        });
      } else {
        setBinTransferFeedback({
          type: "success",
          text: `${quants.length} stock position${quants.length === 1 ? "" : "s"} loaded from ${normalizedBinCode}.`,
        });
      }
    } catch (caught) {
      setBinTransferSourceQuants([]);
      setBinTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to load stock for the source bin."),
      });
    } finally {
      setBinTransferSourceQuantsLoading(false);
      setWorking(null);
    }
  }

  function handleBinTransferSourceBinScan(scannedValue: string) {
    const normalizedBinCode = scannedValue.trim().toUpperCase();
    if (!normalizedBinCode) {
      setBinTransferFeedback({
        type: "error",
        text: "Source bin code is required.",
      });
      return;
    }

    setBinTransferSourceBinCode(normalizedBinCode);
    void loadBinTransferSourceQuants(normalizedBinCode);
  }

  function handleBinTransferDestinationBinScan(scannedValue: string) {
    if (!selectedBinTransferQuant) {
      setBinTransferFeedback({
        type: "error",
        text: "Select a material from the source bin first.",
      });
      return;
    }

    const normalizedBinCode = scannedValue.trim().toUpperCase();
    if (!normalizedBinCode) {
      setBinTransferFeedback({
        type: "error",
        text: "Destination bin code is required.",
      });
      return;
    }

    if (normalizedBinCode === binTransferSourceBinCode.trim().toUpperCase()) {
      setBinTransferFeedback({
        type: "error",
        text: "Source bin and destination bin cannot be the same.",
      });
      return;
    }

    const knownDestinationBin = knownTransferBins.get(normalizedBinCode) ?? null;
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

    setBinTransferToBinCode(normalizedBinCode);
    setBinTransferFeedback({
      type: "success",
      text: `Destination bin ${normalizedBinCode} scanned. Review quantity, then press Transfer.`,
    });
  }

  async function handleSubmitBinTransfer(destinationBinOverride?: string) {
    if (!selectedBinTransferQuant) {
      setBinTransferFeedback({
        type: "error",
        text: "Select a material from the source bin before transferring.",
      });
      return;
    }

    const normalizedQuantity = binTransferQuantity.trim();
    const normalizedFromBin = binTransferSourceBinCode.trim().toUpperCase();
    const normalizedToBin = (destinationBinOverride ?? binTransferToBinCode).trim().toUpperCase();
    const parsedQuantity = Number.parseFloat(normalizedQuantity);
    const availableQuantity = Number.parseFloat(selectedBinTransferQuant.available_qty);

    if (!normalizedQuantity || Number.isNaN(parsedQuantity) || parsedQuantity <= 0) {
      setBinTransferFeedback({
        type: "error",
        text: "Enter a valid transfer quantity greater than zero.",
      });
      return;
    }

    if (Number.isFinite(availableQuantity) && parsedQuantity > availableQuantity) {
      setBinTransferFeedback({
        type: "error",
        text: "Transfer quantity cannot be greater than available quantity.",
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
        text: "Destination bin is required. Scan or enter the destination bin code.",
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
      const payload: BinTransferExecuteRequest = {
        from_bin_code: normalizedFromBin,
        to_bin_code: normalizedToBin,
        material_code: selectedBinTransferQuant.material_code,
        quantity: normalizedQuantity,
        uom: selectedBinTransferQuant.uom,
        batch_code: selectedBinTransferQuant.batch_code ?? undefined,
        su_no: selectedBinTransferQuant.su_no ?? undefined,
        movement_code: "WMSD-311",
      };

      const result = await api.post<BinTransferExecuteResult>(
        "/warehouse/transfers/bin-to-bin/execute",
        payload,
        { auth: true },
      );

      await Promise.all([loadInventoryData()]);

      setLastBinTransferResult(result);
      setBinTransferSourceQuants((current) =>
        applyTransferredQuantityToQuants(
          current,
          selectedBinTransferQuant.id,
          Number.parseFloat(normalizedQuantity),
        ),
      );
      setSelectedBinTransferQuantId("");
      setBinTransferQuantity("");
      setBinTransferToBinCode("");
      setBinTransferFeedback({
        type: "success",
        text: `${result.material_code} moved from ${result.from_bin_code} to ${result.to_bin_code}.`,
      });
    } catch (caught) {
      setBinTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to complete the bin transfer."),
      });
    } finally {
      setWorking(null);
    }
  }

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

  function handleSelectStorageLocationTransferSourceStorageLocation(storageLocationCode: string) {
    const normalizedStorageLocation = storageLocationCode.trim().toUpperCase();
    setStorageLocationTransferSourceStorageLocationCode(normalizedStorageLocation);
    setStorageLocationTransferSourceBinCode("");
    setStorageLocationTransferSourceQuants([]);
    setSelectedStorageLocationTransferQuantId("");
    setStorageLocationTransferQuantity("");
    setStorageLocationTransferToBinCode("");
    setStorageLocationTransferDestinationStorageLocationCode("");
    setLastStorageLocationTransferResult(null);
    setStorageLocationTransferFeedback(null);
  }

  async function handleStorageLocationTransferSourceStorageLocationScan(scannedValue: string) {
    const normalizedValue = scannedValue.trim().toUpperCase();
    if (!normalizedValue) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Source storage location code is required.",
      });
      return;
    }

    const directMatch = storageLocationTransferSourceStorageLocationOptions.find(
      (option) => option.storage_location_code === normalizedValue,
    );
    if (directMatch) {
      handleSelectStorageLocationTransferSourceStorageLocation(directMatch.storage_location_code);
      setStorageLocationTransferFeedback({
        type: "success",
        text: `Source storage location ${directMatch.storage_location_code} selected.`,
      });
      return;
    }

    try {
      const resolvedBin = await resolveTransferBin(normalizedValue);
      const resolvedStorageLocation = resolvedBin?.storage_location_code?.trim().toUpperCase() ?? "";
      if (!resolvedStorageLocation) {
        setStorageLocationTransferFeedback({
          type: "error",
          text: "Unable to resolve a storage location from the scanned value.",
        });
        return;
      }

      const matchingLocation = storageLocationTransferSourceStorageLocationOptions.find(
        (option) => option.storage_location_code === resolvedStorageLocation,
      );
      if (!matchingLocation) {
        setStorageLocationTransferFeedback({
          type: "error",
          text: `Storage location ${resolvedStorageLocation} has no available stock to transfer.`,
        });
        return;
      }

      handleSelectStorageLocationTransferSourceStorageLocation(matchingLocation.storage_location_code);
      if (resolvedBin?.bin_code) {
        handleSelectStorageLocationTransferSourceBin(resolvedBin.bin_code);
      } else {
        setStorageLocationTransferFeedback({
          type: "success",
          text: `Source storage location ${matchingLocation.storage_location_code} selected.`,
        });
      }
    } catch (caught) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to resolve the source storage location."),
      });
    }
  }

  function handleSelectStorageLocationTransferDestinationStorageLocation(storageLocationCode: string) {
    const normalizedStorageLocation = storageLocationCode.trim().toUpperCase();
    setStorageLocationTransferDestinationStorageLocationCode(normalizedStorageLocation);
    setStorageLocationTransferToBinCode("");
    setStorageLocationTransferFeedback(null);
    setLastStorageLocationTransferResult(null);
  }

  async function handleStorageLocationTransferDestinationStorageLocationScan(scannedValue: string) {
    if (!selectedStorageLocationTransferQuant) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Select a material from the source bin first.",
      });
      return;
    }

    const normalizedValue = scannedValue.trim().toUpperCase();
    if (!normalizedValue) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Destination storage location code is required.",
      });
      return;
    }

    const directMatch = storageLocationTransferDestinationStorageLocationOptions.find(
      (option) => option.storage_location_code === normalizedValue,
    );
    if (directMatch) {
      handleSelectStorageLocationTransferDestinationStorageLocation(directMatch.storage_location_code);
      setStorageLocationTransferFeedback({
        type: "success",
        text: `Destination storage location ${directMatch.storage_location_code} selected.`,
      });
      return;
    }

    try {
      const resolvedBin = await resolveTransferBin(normalizedValue);
      const resolvedStorageLocation = resolvedBin?.storage_location_code?.trim().toUpperCase() ?? "";
      if (!resolvedStorageLocation) {
        setStorageLocationTransferFeedback({
          type: "error",
          text: "Unable to resolve a storage location from the scanned value.",
        });
        return;
      }

      const matchingLocation = storageLocationTransferDestinationStorageLocationOptions.find(
        (option) => option.storage_location_code === resolvedStorageLocation,
      );
      if (!matchingLocation) {
        setStorageLocationTransferFeedback({
          type: "error",
          text: "Destination storage location must be different from the source and in the same plant.",
        });
        return;
      }

      handleSelectStorageLocationTransferDestinationStorageLocation(matchingLocation.storage_location_code);
      if (resolvedBin?.bin_code) {
        await handleStorageLocationTransferDestinationBinScan(resolvedBin.bin_code);
      } else {
        setStorageLocationTransferFeedback({
          type: "success",
          text: `Destination storage location ${matchingLocation.storage_location_code} selected.`,
        });
      }
    } catch (caught) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to resolve the destination storage location."),
      });
    }
  }

  function selectStorageLocationTransferSource(quant: InventoryQuantPublic) {
    setSelectedStorageLocationTransferQuantId(quant.id);
    setStorageLocationTransferQuantity(quant.available_qty);
    setStorageLocationTransferToBinCode("");
    setStorageLocationTransferDestinationStorageLocationCode("");
    setStorageLocationTransferFeedback(null);
    setLastStorageLocationTransferResult(null);
    cacheResolvedTransferBin(buildTransferBinDetailsFromQuant(quant));
  }

  function handleSelectStorageLocationTransferSourceBin(binCode: string) {
    const normalizedBinCode = binCode.trim().toUpperCase();
    const matchingOption = storageLocationTransferSourceBinOptions.find(
      (option) => option.bin_code === normalizedBinCode,
    );
    if (
      storageLocationTransferSourceStorageLocationCode.trim() &&
      matchingOption &&
      (matchingOption.storage_location_code ?? "").toUpperCase() !==
        storageLocationTransferSourceStorageLocationCode.trim().toUpperCase()
    ) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Selected bin does not belong to the chosen source storage location.",
      });
      return;
    }

    if (!storageLocationTransferSourceStorageLocationCode.trim() && matchingOption?.storage_location_code) {
      setStorageLocationTransferSourceStorageLocationCode(matchingOption.storage_location_code.toUpperCase());
    }

    setStorageLocationTransferSourceBinCode(normalizedBinCode);
    void resolveTransferBin(normalizedBinCode).catch(() => undefined);
    void loadStorageLocationTransferSourceQuants(normalizedBinCode);
  }

  function handleSelectStorageLocationTransferDestinationBin(binCode: string) {
    void handleStorageLocationTransferDestinationBinScan(binCode);
  }

  async function loadStorageLocationTransferSourceQuants(binCode?: string) {
    const normalizedBinCode = (binCode ?? storageLocationTransferSourceBinCode).trim().toUpperCase();
    if (!storageLocationTransferSourceStorageLocationCode.trim()) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Select or scan a source storage location first.",
      });
      return;
    }

    if (!normalizedBinCode) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Enter or scan a source bin code.",
      });
      return;
    }

    setWorking("load-storage-location-transfer-source");
    setStorageLocationTransferFeedback(null);
    setStorageLocationTransferSourceQuantsLoading(true);
    setSelectedStorageLocationTransferQuantId("");
    setStorageLocationTransferQuantity("");
    setStorageLocationTransferToBinCode("");
    setLastStorageLocationTransferResult(null);

    try {
      const quants = await api.get<InventoryQuantPublic[]>(
        `/warehouse/inventory/quants?bin_code=${encodeURIComponent(normalizedBinCode)}&only_positive=true&limit=200`,
        { auth: true },
      );

      setStorageLocationTransferSourceBinCode(normalizedBinCode);
      setStorageLocationTransferSourceQuants(quants);
      cacheResolvedTransferBin(buildTransferBinDetailsFromQuant(quants[0] ?? null));

      const normalizedStorageLocation = storageLocationTransferSourceStorageLocationCode.trim().toUpperCase();
      const binStorageLocation = quants[0]?.storage_location_code?.trim().toUpperCase() ?? "";
      if (normalizedStorageLocation && binStorageLocation && binStorageLocation !== normalizedStorageLocation) {
        setStorageLocationTransferSourceQuants([]);
        setStorageLocationTransferFeedback({
          type: "error",
          text: `Bin ${normalizedBinCode} does not belong to storage location ${normalizedStorageLocation}.`,
        });
        return;
      }

      if (!quants.length) {
        await resolveTransferBin(normalizedBinCode).catch(() => null);
        setStorageLocationTransferFeedback({
          type: "error",
          text: `No available stock found in bin ${normalizedBinCode}.`,
        });
      } else {
        setStorageLocationTransferFeedback({
          type: "success",
          text: `${quants.length} stock position${quants.length === 1 ? "" : "s"} loaded from ${normalizedBinCode}.`,
        });
      }
    } catch (caught) {
      setStorageLocationTransferSourceQuants([]);
      setStorageLocationTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to load stock for the source bin."),
      });
    } finally {
      setStorageLocationTransferSourceQuantsLoading(false);
      setWorking(null);
    }
  }

  function handleStorageLocationTransferSourceBinScan(scannedValue: string) {
    const normalizedBinCode = scannedValue.trim().toUpperCase();
    if (!storageLocationTransferSourceStorageLocationCode.trim()) {
      void handleStorageLocationTransferSourceStorageLocationScan(scannedValue);
      return;
    }

    if (!normalizedBinCode) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Source bin code is required.",
      });
      return;
    }

    setStorageLocationTransferSourceBinCode(normalizedBinCode);
    void resolveTransferBin(normalizedBinCode).catch(() => undefined);
    void loadStorageLocationTransferSourceQuants(normalizedBinCode);
  }

  async function handleStorageLocationTransferDestinationBinScan(scannedValue: string) {
    if (!selectedStorageLocationTransferQuant) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Select a material from the source bin first.",
      });
      return;
    }

    if (!storageLocationTransferDestinationStorageLocationCode.trim()) {
      await handleStorageLocationTransferDestinationStorageLocationScan(scannedValue);
      return;
    }

    const normalizedBinCode = scannedValue.trim().toUpperCase();
    if (!normalizedBinCode) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Destination bin code is required.",
      });
      return;
    }

    if (normalizedBinCode === storageLocationTransferSourceBinCode.trim().toUpperCase()) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Source bin and destination bin cannot be the same.",
      });
      return;
    }

    try {
      const destinationBin = await resolveTransferBin(normalizedBinCode);
      const sourcePlant =
        selectedStorageLocationTransferQuant.plant_code ??
        storageLocationTransferSourceQuants[0]?.plant_code ??
        selectedStorageLocationTransferSourceBin?.plant_code ??
        null;
      const sourceStorageLocation = storageLocationTransferSourceStorageLocationCode.trim().toUpperCase() || null;
      const destinationStorageLocation =
        storageLocationTransferDestinationStorageLocationCode.trim().toUpperCase() || null;

      if (destinationBin && sourcePlant && destinationBin.plant_code !== sourcePlant) {
        setStorageLocationTransferFeedback({
          type: "error",
          text: "Storage-location transfer must remain within the same plant.",
        });
        return;
      }

      if (destinationBin && destinationStorageLocation) {
        const binStorageLocation = destinationBin.storage_location_code?.trim().toUpperCase() ?? "";
        if (binStorageLocation && binStorageLocation !== destinationStorageLocation) {
          setStorageLocationTransferFeedback({
            type: "error",
            text: `Bin ${normalizedBinCode} does not belong to storage location ${destinationStorageLocation}.`,
          });
          return;
        }
      }

      if (
        destinationBin &&
        sourceStorageLocation &&
        destinationBin.storage_location_code?.trim().toUpperCase() === sourceStorageLocation
      ) {
        setStorageLocationTransferFeedback({
          type: "error",
          text: "Destination bin must belong to a different storage location.",
        });
        return;
      }

      setStorageLocationTransferToBinCode(normalizedBinCode);
      setStorageLocationTransferFeedback({
        type: "success",
        text:
          `Destination bin ${normalizedBinCode} scanned in storage location ` +
          `${destinationStorageLocation ?? destinationBin?.storage_location_code ?? "resolved"}. Review quantity, then press Transfer.`,
      });
    } catch (caught) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to resolve the destination bin."),
      });
    }
  }

  async function handleSubmitStorageLocationTransfer(
    destinationBinOverride?: string,
    destinationDetailsOverride?: TransferBinDetails | null,
  ) {
    if (!selectedStorageLocationTransferQuant) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Select a material from the source bin before transferring.",
      });
      return;
    }

    const normalizedQuantity = storageLocationTransferQuantity.trim();
    const normalizedFromBin = storageLocationTransferSourceBinCode.trim().toUpperCase();
    const normalizedToBin = (destinationBinOverride ?? storageLocationTransferToBinCode).trim().toUpperCase();
    const parsedQuantity = Number.parseFloat(normalizedQuantity);
    const availableQuantity = Number.parseFloat(selectedStorageLocationTransferQuant.available_qty);

    if (!normalizedQuantity || Number.isNaN(parsedQuantity) || parsedQuantity <= 0) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Enter a valid transfer quantity greater than zero.",
      });
      return;
    }

    if (Number.isFinite(availableQuantity) && parsedQuantity > availableQuantity) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Transfer quantity cannot be greater than available quantity.",
      });
      return;
    }

    if (!normalizedFromBin) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Source bin is required.",
      });
      return;
    }

    if (!normalizedToBin) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Destination bin is required. Scan or enter the destination bin code.",
      });
      return;
    }

    if (normalizedFromBin === normalizedToBin) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: "Source bin and destination bin cannot be the same.",
      });
      return;
    }

    setWorking("submit-storage-location-transfer");
    setStorageLocationTransferFeedback(null);

    try {
      const destinationDetails =
        destinationDetailsOverride ??
        knownTransferBins.get(normalizedToBin) ??
        (await resolveTransferBin(normalizedToBin));
      const sourceDetails =
        selectedStorageLocationTransferSourceBin ??
        buildTransferBinDetailsFromQuant(selectedStorageLocationTransferQuant) ??
        buildTransferBinDetailsFromQuant(storageLocationTransferSourceQuants[0] ?? null);

      if (destinationDetails && sourceDetails?.plant_code && destinationDetails.plant_code !== sourceDetails.plant_code) {
        throw new Error("Storage-location transfer must remain within the same plant.");
      }

      if (
        destinationDetails &&
        sourceDetails?.storage_location_code &&
        destinationDetails.storage_location_code === sourceDetails.storage_location_code
      ) {
        throw new Error("Destination bin must belong to a different storage location.");
      }

      const createPayload: StorageLocationTransferCreateRequest = {
        source_warehouse_code: sourceDetails?.warehouse_code ?? undefined,
        source_storage_location_code: sourceDetails?.storage_location_code ?? undefined,
        destination_warehouse_code: destinationDetails?.warehouse_code ?? undefined,
        destination_storage_location_code: destinationDetails?.storage_location_code ?? undefined,
        movement_code: "WMSD-311",
        items: [
          {
            material_code: selectedStorageLocationTransferQuant.material_code,
            quantity: normalizedQuantity,
            uom: selectedStorageLocationTransferQuant.uom,
            from_bin_code: normalizedFromBin,
            to_bin_code: normalizedToBin,
            batch_code: selectedStorageLocationTransferQuant.batch_code ?? undefined,
            su_no: selectedStorageLocationTransferQuant.su_no ?? undefined,
            item_text:
              `Transfer ${selectedStorageLocationTransferQuant.material_code} from ${normalizedFromBin} to ${normalizedToBin}`,
          },
        ],
      };

      const created = await api.post<WarehouseDocumentPublic>(
        "/warehouse/transfers/storage-location-to-storage-location",
        createPayload,
        { auth: true },
      );

      const confirmPayload: StorageLocationTransferConfirmRequest = {
        remarks:
          `Storage location transfer posted from ${sourceDetails?.storage_location_code ?? normalizedFromBin}` +
          ` to ${destinationDetails?.storage_location_code ?? normalizedToBin}`,
      };

      const confirmed = await api.post<WarehouseDocumentPublic>(
        `/warehouse/transfers/storage-location-to-storage-location/${created.id}/confirm`,
        confirmPayload,
        { auth: true },
      );

      await Promise.all([loadInventoryData()]);

      setLastStorageLocationTransferResult({
        material_code: selectedStorageLocationTransferQuant.material_code,
        material_name: selectedStorageLocationTransferQuant.material_name,
        quantity: normalizedQuantity,
        uom: selectedStorageLocationTransferQuant.uom,
        from_bin_code: normalizedFromBin,
        to_bin_code: normalizedToBin,
        source_warehouse_code: sourceDetails?.warehouse_code ?? null,
        source_storage_location_code: sourceDetails?.storage_location_code ?? null,
        destination_warehouse_code: destinationDetails?.warehouse_code ?? null,
        destination_storage_location_code: destinationDetails?.storage_location_code ?? null,
      });
      setStorageLocationTransferSourceQuants((current) =>
        applyTransferredQuantityToQuants(
          current,
          selectedStorageLocationTransferQuant.id,
          Number.parseFloat(normalizedQuantity),
        ),
      );
      setSelectedStorageLocationTransferQuantId("");
      setStorageLocationTransferQuantity("");
      setStorageLocationTransferToBinCode("");
      setStorageLocationTransferFeedback({
        type: "success",
        text:
          `${selectedStorageLocationTransferQuant.material_code} moved from ` +
          `${sourceDetails?.storage_location_code ?? normalizedFromBin} to ${destinationDetails?.storage_location_code ?? normalizedToBin}.`,
      });
    } catch (caught) {
      setStorageLocationTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to complete the storage-location transfer."),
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

  async function handleOpenPlantTransferDocument(document: WarehouseDocumentPublic): Promise<boolean> {
    setWorking(`plant-transfer-${document.id}`);
    setPlantTransferFeedback(null);

    try {
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/transfers/plant-to-plant/${document.id}/items`,
        { auth: true },
      );
      setSelectedPlantTransfer(document);
      setSelectedPlantTransferItems(items);
      return true;
    } catch (caught) {
      setPlantTransferFeedback({
        type: "error",
        text: renderError(caught, "Unable to load the plant transfer document."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  function startNewPlantTransfer() {
    setSelectedPlantTransfer(null);
    setSelectedPlantTransferItems([]);
    setSelectedPlantTransferQuantId("");
    setPlantTransferMaterialQuery("");
    setPlantTransferQuantity("");
    setPlantTransferFromBinCode("");
    setPlantTransferToBinCode("");
    setPlantTransferReferenceNo("");
    setPlantTransferRemarks("");
    setPlantTransferFeedback(null);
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

  function openPutawayTaskPage(task: WarehouseTaskPublic) {
    focusTask(task);
    openWorkspacePage("putaway", { putawayStage: "detail" });
  }

  function applyTaskUpdate(nextTask: WarehouseTaskPublic) {
    setTasks((current) =>
      current.map((task) => (task.id === nextTask.id ? nextTask : task)),
    );
    setSelectedTask((current) => (current?.id === nextTask.id ? nextTask : current));
  }

  function selectPutawayBin(bin: EmptyBinPublic, feedbackText?: string) {
    setPutawayDestinationBinId(bin.bin_id);
    setPutawayDestinationBinCode(bin.bin_code);
    setPutawayDestinationBinInput(bin.bin_code);
    if (feedbackText) {
      setPutawayFeedback({
        type: "success",
        text: feedbackText,
      });
    }
  }

  async function handleValidatePutawayMaterialScan(candidateValue?: string) {
    if (!activePutawayTask) {
      return;
    }

    const normalizedValue = (candidateValue ?? putawayMaterialScanInput).trim();
    if (!normalizedValue) {
      setPutawayFeedback({
        type: "error",
        text: activePutawayTask.is_serial_managed
          ? "Scan or enter a serial QR value first."
          : "Scan material QR from the physical label first.",
      });
      return;
    }

    if (!canScanTasks) {
      setPutawayFeedback({
        type: "error",
        text: "This user does not have `warehouse_ops.tasks.scan` permission.",
      });
      return;
    }

    setWorking("scan-putaway-material");
    setPutawayFeedback(null);

    try {
      const response = await api.post<WarehouseTaskScanResponse>(
        `/warehouse/tasks/${activePutawayTask.id}/scan`,
        {
          scan_type: activePutawayTask.is_serial_managed ? "SERIAL_QR" : "MATERIAL_QR",
          scan_value: normalizedValue,
        },
        { auth: true },
      );

      if (!response.valid) {
        throw new Error(response.message || "The scanned material QR is not valid.");
      }

      applyTaskUpdate(response.task);
      setPutawayMaterialScanInput("");
      setPutawayFeedback({
        type: "success",
        text: response.task.is_serial_managed
          ? `${response.message} Serial scans: ${response.task.valid_serial_scan_count}/${response.task.required_scan_count ?? 0}.`
          : response.message,
      });
    } catch (caught) {
      setPutawayFeedback({
        type: "error",
        text: renderError(caught, "Unable to validate the material QR."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleValidatePutawayBin(candidateCode?: string) {
    if (!activePutawayTask) {
      return;
    }

    const normalizedCode = (candidateCode ?? putawayDestinationBinInput).trim().toUpperCase();
    if (!normalizedCode) {
      setPutawayFeedback({ type: "error", text: "Enter or scan a destination bin code first." });
      return;
    }

    const knownBin = emptyBins.find((bin) => bin.bin_code === normalizedCode);
    if (!canScanTasks) {
      if (knownBin) {
        selectPutawayBin(
          knownBin,
          `${knownBin.bin_code} selected for PutAway in ${knownBin.storage_type_name}.`,
        );
        return;
      }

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

      applyTaskUpdate(response.task);
      const matchedBin =
        emptyBins.find((bin) => bin.bin_id === response.matched_entity?.id) ??
        emptyBins.find((bin) => bin.bin_code === (response.matched_entity?.code ?? normalizedCode)) ??
        knownBin ??
        null;

      if (matchedBin) {
        selectPutawayBin(
          matchedBin,
          `${response.matched_entity.code ?? normalizedCode} validated for PutAway.`,
        );
      } else {
        setPutawayDestinationBinId(response.matched_entity.id);
        setPutawayDestinationBinCode(response.matched_entity.code ?? normalizedCode);
        setPutawayDestinationBinInput(response.matched_entity.code ?? normalizedCode);
        setPutawayFeedback({
          type: "success",
          text: `${response.matched_entity.code ?? normalizedCode} validated for PutAway.`,
        });
      }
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
    setGoodsReceiptDetailLoading(true);
    setFlash(null);

    try {
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/goods-receipts/${document.id}/items`,
        { auth: true },
      );
      setSelectedGoodsReceipt(document);
      setGoodsReceiptItems(items);
      setSelectedGoodsReceiptItem(items[0] ?? null);
      return items;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load goods receipt items."),
      });
      return null;
    } finally {
      setGoodsReceiptDetailLoading(false);
      setWorking(null);
    }
  }

  async function openLabelPrintForDocument(document: WarehouseDocumentPublic) {
    const loadedItems = await handleOpenGoodsReceipt(document);
    if (!loadedItems) {
      return false;
    }

    const printableLines = resolveLabelPrintLineItems(document.id, pendingPrintItems, loadedItems);
    setSelectedGoodsReceiptItem(printableLines[0] ?? null);
    if (activePage !== "label-print") {
      openWorkspacePage("label-print");
    }
    return true;
  }

  function openLabelPrintForItem(item: WarehouseDocumentItemPublic) {
    setSelectedGoodsReceiptItem(item);
    openWorkspacePage("label-print");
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
      setFlash({
        type: "success",
        text: "Label printed successfully. The line has moved out of the print queue.",
      });
      await Promise.all([loadLabelData(), loadTaskData()]);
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

  async function handleReprintLabel(): Promise<boolean> {
    if (!selectedLabel) {
      return false;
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
      setFlash({ type: "success", text: "Label reprinted successfully." });
      await loadLabelData();
      setReprintReason("");
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to reprint the label."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }

  async function handleReprintPreviewAction() {
    const saved = await handleReprintLabel();
    if (!saved) {
      return;
    }

    window.print();
    setIsLabelPreviewOpen(false);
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
      if (selectedIssueOrder) {
        const refreshed = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${selectedIssueOrder.id}`, { auth: true });
        setSelectedIssueOrder(refreshed);
      }
      if (selectedIssueReservation) {
        const refreshed = await api.get<WarehouseReservationPublic>(
          `/warehouse/reservations/${selectedIssueReservation.id}`,
          { auth: true },
        );
        setSelectedIssueReservation(refreshed);
      }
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

    const normalizedQty = Number(putawayConfirmQty);
    setWorking("confirm-putaway");
    setFlash(null);
    setPutawayFeedback(null);

    try {
      if (!Number.isFinite(normalizedQty) || normalizedQty <= 0) {
        throw new Error(
          activePutawayTask.is_serial_managed
            ? "Scan one or more serial QR codes before confirming PutAway."
            : "Enter a valid PutAway quantity.",
        );
      }

      if (!putawayDestinationBinId) {
        throw new Error("Select or scan the destination bin before confirming PutAway.");
      }

      await api.post(
        `/warehouse/putaway/tasks/${activePutawayTask.id}/confirm`,
        {
          destination_bin_id: putawayDestinationBinId,
          storage_unit_id: activePutawayTask.storage_unit_id,
          confirmed_qty: normalizedQty,
        },
        { auth: true },
      );

      setFlash({ type: "success", text: "PutAway confirmed." });
      await Promise.all([loadTaskData(), loadInventoryData()]);
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to confirm PutAway."),
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmIssueTask(payload: {
    task: WarehouseTaskPublic;
    sourceBinId: string;
    storageUnitId: string | null;
    confirmedQty: string;
  }) {
    setWorking("confirm-issue");
    setFlash(null);

    try {
      const normalizedQty = Number(payload.confirmedQty);
      if (!Number.isFinite(normalizedQty) || normalizedQty <= 0) {
        throw new Error("Enter a valid confirmed quantity.");
      }
      if (!payload.sourceBinId.trim()) {
        throw new Error("Select a source bin before confirming the pick.");
      }

      await api.post(
        `/warehouse/tasks/${payload.task.id}/confirm-pick`,
        {
          source_bin_id: payload.sourceBinId,
          storage_unit_id: payload.storageUnitId,
          confirmed_qty: normalizedQty,
        },
        { auth: true },
      );

      setFlash({ type: "success", text: "Issue task confirmed." });
      await Promise.all([
        loadTaskData(),
        loadWarehouseOrdersData(),
        loadWarehouseReservationsData(),
        loadInventoryData(),
      ]);
      if (selectedIssueOrder) {
        const refreshed = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${selectedIssueOrder.id}`, { auth: true });
        setSelectedIssueOrder(refreshed);
      }
      if (selectedIssueReservation) {
        const refreshed = await api.get<WarehouseReservationPublic>(
          `/warehouse/reservations/${selectedIssueReservation.id}`,
          { auth: true },
        );
        setSelectedIssueReservation(refreshed);
      }
      toast.success("Pick confirmed.");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to confirm the issue task."));
    } finally {
      setWorking(null);
    }
  }

  async function handlePrepareIssueExecution() {
    const order = selectedIssueOrder;
    const reservation = selectedIssueReservation;
    if (!order && !reservation) {
      return;
    }

    setPreparingIssueExecution(true);
    try {
      const issueDocs = order
        ? await api.get<WarehouseDocumentPublic[]>("/warehouse/issues/orders?limit=100", { auth: true })
        : await api.get<WarehouseDocumentPublic[]>("/warehouse/issues/reservations?limit=100", { auth: true });

      let issueDocument = order
        ? findOpenIssueDocumentForOrder(order, issueDocs)
        : findOpenIssueDocumentForReservation(reservation!, issueDocs);

      if (!issueDocument) {
        if (order) {
          issueDocument = await api.post<WarehouseDocumentPublic>(
            `/warehouse/orders/${order.id}/issues`,
            { remarks: `Issued from warehouse order ${order.order_number}` },
            { auth: true },
          );
        } else {
          issueDocument = await api.post<WarehouseDocumentPublic>(
            `/warehouse/reservations/${reservation!.id}/issues`,
            { remarks: `Issued from warehouse reservation ${reservation!.reservation_number}` },
            { auth: true },
          );
        }
      }

      if (!issueDocument) {
        return;
      }

      const taskRows = await api.get<WarehouseTaskPublic[]>("/warehouse/tasks?limit=200", { auth: true });
      const hasOpenPickTasks = taskRows.some(
        (task) =>
          task.document_id === issueDocument.id &&
          task.task_type === "PICK" &&
          isOpenDocumentStatus(task.status),
      );

      if (!hasOpenPickTasks) {
        await api.post(
          `/warehouse/issues/${issueDocument.id}/tasks`,
          {
            assigned_to_user_id: auth.user?.id ?? null,
            priority: taskPriority,
            due_at: taskDueAt ? new Date(taskDueAt).toISOString() : null,
          },
          { auth: true },
        );
      }

      await loadTaskData();
    } catch (caught) {
      toast.error(renderError(caught, "Unable to prepare issue execution."));
    } finally {
      setPreparingIssueExecution(false);
    }
  }

  async function handleRefreshIssueSource() {
    await Promise.all([
      loadTaskData(),
      loadWarehouseOrdersData(),
      loadWarehouseReservationsData(),
      loadInventoryData(),
    ]);

    if (selectedIssueOrder) {
      const refreshed = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${selectedIssueOrder.id}`, { auth: true });
      setSelectedIssueOrder(refreshed);
    }
    if (selectedIssueReservation) {
      const refreshed = await api.get<WarehouseReservationPublic>(
        `/warehouse/reservations/${selectedIssueReservation.id}`,
        { auth: true },
      );
      setSelectedIssueReservation(refreshed);
    }
  }

  async function handleRefreshReturnSource() {
    await Promise.all([loadTransferData(), loadWarehouseOrdersData(), loadWarehouseReservationsData(), loadInventoryData()]);

    if (selectedReturnOrder) {
      const refreshed = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${selectedReturnOrder.id}`, { auth: true });
      setSelectedReturnOrder(refreshed);
    }
    if (selectedReturnReservation) {
      const refreshed = await api.get<WarehouseReservationPublic>(
        `/warehouse/reservations/${selectedReturnReservation.id}`,
        { auth: true },
      );
      setSelectedReturnReservation(refreshed);
    }
  }

  async function handleReturnLineFromOrder(
    order: WarehouseOrderPublic,
    payload: { lineItemId: string; quantity: string; toBinCode: string },
  ) {
    setWorking("return-line");
    try {
      const document = await api.post<WarehouseDocumentPublic>(
        `/warehouse/orders/${order.id}/returns`,
        {
          to_bin_code: payload.toBinCode,
          items: [
            {
              order_item_id: payload.lineItemId,
              quantity: payload.quantity,
              to_bin_code: payload.toBinCode,
            },
          ],
          remarks: `Return from warehouse order ${order.order_number}`,
        },
        { auth: true },
      );
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/returns/orders/${document.id}/items`,
        { auth: true },
      );
      await api.post(
        `/warehouse/orders/${order.id}/returns/${document.id}/confirm`,
        { item_ids: items.map((item) => item.id) },
        { auth: true },
      );
      await Promise.all([loadTransferData(), loadWarehouseOrdersData(), loadInventoryData()]);
      const refreshed = await api.get<WarehouseOrderPublic>(`/warehouse/orders/${order.id}`, { auth: true });
      setSelectedReturnOrder(refreshed);
      setSelectedWarehouseOrder((current) => (current?.id === order.id ? refreshed : current));
      toast.success("Return posted.");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to post return."));
    } finally {
      setWorking(null);
    }
  }

  async function handleReturnLineFromReservation(
    reservation: WarehouseReservationPublic,
    payload: { lineItemId: string; quantity: string; toBinCode: string },
  ) {
    setWorking("return-line");
    try {
      const document = await api.post<WarehouseDocumentPublic>(
        `/warehouse/reservations/${reservation.id}/returns`,
        {
          to_bin_code: payload.toBinCode,
          items: [
            {
              reservation_item_id: payload.lineItemId,
              quantity: payload.quantity,
              to_bin_code: payload.toBinCode,
            },
          ],
          remarks: `Return from warehouse reservation ${reservation.reservation_number}`,
        },
        { auth: true },
      );
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/returns/reservations/${document.id}/items`,
        { auth: true },
      );
      await api.post(
        `/warehouse/reservations/${reservation.id}/returns/${document.id}/confirm`,
        { item_ids: items.map((item) => item.id) },
        { auth: true },
      );
      await Promise.all([loadTransferData(), loadWarehouseReservationsData(), loadInventoryData()]);
      const refreshed = await api.get<WarehouseReservationPublic>(
        `/warehouse/reservations/${reservation.id}`,
        { auth: true },
      );
      setSelectedReturnReservation(refreshed);
      setSelectedWarehouseReservation((current) => (current?.id === reservation.id ? refreshed : current));
      toast.success("Return posted.");
    } catch (caught) {
      toast.error(renderError(caught, "Unable to post return."));
    } finally {
      setWorking(null);
    }
  }

  async function openSupplierReturnDetail(document: WarehouseDocumentPublic) {
    setSupplierReturnDetailLoading(true);
    try {
      const [detail, items] = await Promise.all([
        api.get<WarehouseDocumentPublic>(`/warehouse/supplier-returns/${document.id}`, { auth: true }),
        api.get<WarehouseDocumentItemPublic[]>(`/warehouse/supplier-returns/${document.id}/items`, { auth: true }),
      ]);
      setSelectedSupplierReturn(detail);
      setSupplierReturnItems(items);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to load supplier return."));
    } finally {
      setSupplierReturnDetailLoading(false);
    }
  }

  function closeSupplierReturnDetail() {
    setSelectedSupplierReturn(null);
    setSupplierReturnItems([]);
  }

  async function handleDispatchSupplierReturn(document: WarehouseDocumentPublic) {
    setWorking("dispatch-supplier-return");
    try {
      const updated = await api.post<WarehouseDocumentPublic>(
        `/warehouse/supplier-returns/${document.id}/dispatch`,
        {},
        { auth: true },
      );
      await Promise.all([loadTransferData(), loadInventoryData()]);
      setSelectedSupplierReturn(updated);
      const items = await api.get<WarehouseDocumentItemPublic[]>(
        `/warehouse/supplier-returns/${document.id}/items`,
        { auth: true },
      );
      setSupplierReturnItems(items);
      toast.success(`Supplier return ${updated.document_no} dispatched.`);
    } catch (caught) {
      toast.error(renderError(caught, "Unable to dispatch supplier return."));
    } finally {
      setWorking(null);
    }
  }

  async function handleOpenPhysicalDoc(document: PhysicalInventoryDocumentPublic) {
    setWorking(`pi-doc-${document.id}`);
    setFlash(null);

    try {
      const items = await api.get<PhysicalInventoryItemPublic[]>(
        `/warehouse/inventory-count/documents/${document.id}/items`,
        { auth: true },
      );
      setSelectedPhysicalDoc(document);
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
      setCountedQty(items[0]?.counted_qty ?? items[0]?.book_qty ?? "");
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to load inventory count items."),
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
        `/warehouse/inventory-count/documents/${selectedPhysicalDoc.id}/generate-items`,
        undefined,
        { auth: true },
      );
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
      setFlash({ type: "success", text: "Inventory count items generated." });
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderError(caught, "Unable to generate inventory count items."),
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
        `/warehouse/inventory-count/items/${selectedPhysicalItem.id}/count`,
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
        `/warehouse/inventory-count/items/${selectedPhysicalItem.id}/verify`,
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

  function handleSelectPhysicalItem(item: PhysicalInventoryItemPublic) {
    setSelectedPhysicalItem(item);
    setCountedQty(item.counted_qty ?? item.book_qty);
    setCountRemarks(item.remarks ?? "");
    setVerifyRemarks(item.remarks ?? "");
  }

  const printTarget = useMemo<LabelPrintTarget | null>(() => {
    const previewMoment = labelPreviewStamp ?? new Date().toISOString();

    if (labelPreviewAction === "reprint" && selectedLabel) {
      const document =
        (selectedLabel.document_id
          ? goodsReceipts.find((receipt) => receipt.id === selectedLabel.document_id)
          : null)
        ?? (selectedLabel.document_no
          ? goodsReceipts.find((receipt) => receipt.document_no === selectedLabel.document_no)
          : null)
        ?? null;

      return buildLabelPrintTargetFromLabel(selectedLabel, document, {
        requestedBy: auth.user?.full_name,
        previewMoment,
      });
    }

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
      const grDateRaw = selectedGoodsReceipt?.document_date ?? selectedGoodsReceipt?.posting_date ?? null;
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
      const grDateRaw = document?.document_date ?? document?.posting_date ?? null;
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
  }, [
    auth.user?.full_name,
    goodsReceipts,
    labelPreviewAction,
    labelPreviewStamp,
    selectedGoodsReceipt,
    selectedGoodsReceiptItem,
    selectedLabel,
    selectedPrintItem,
  ]);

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
        hint: "Label print, reprint, and PutAway",
        visible: canViewLabels || canViewTasks,
        badge: pendingPrintItems.length + putawayTasks.length,
        items: [
          {
            key: "label-print",
            label: "Label Print",
            hint: canPrintLabels ? "Open GR list and print labels" : "Read-only print queue",
            pageKey: "label-print",
            visible: canViewLabels,
            badge: pendingPrintItems.length,
          },
          {
            key: "reprint",
            label: "Label Reprint",
            hint: "Open label list and submit reprint",
            pageKey: "reprint",
            visible: canReprintLabels,
            badge: labels.length,
          },
          {
            key: "putaway",
            label: "Putaway",
            hint: canConfirmTasks
              ? (canScanTasks ? "Open GR list and scan / confirm bin" : "Open GR list and confirm bin")
              : "View open tasks",
            pageKey: "putaway",
            visible: canViewTasks,
            badge: putawayTasks.length,
          },
        ],
      },
      {
        key: "stock",
        label: "Bin Stock",
        hint: "Warehouse stock and empty bins",
        visible: canViewInventory,
        badge: inventoryQuants.length,
        items: [
          {
            key: "stock-view",
            label: "Bin Stock",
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
        hint: "Internal warehouse movements",
        visible: canViewTasks,
        badge: plantTransfers.length,
        items: [
          {
            key: "bin-transfer",
            label: "Bin-to-Bin Transfer",
            hint: "Scan bins and move stock",
            pageKey: "bin-transfer",
            visible: canViewTasks,
          },
          {
            key: "plant-transfer",
            label: "Plant-to-Plant Transfer",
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
        key: "orders",
        label: "Orders",
        hint: "Warehouse order demand",
        visible: false,
        badge: warehouseOrders.length,
        items: [
          {
            key: "warehouse-orders",
            label: "Warehouse Orders",
            hint: canConfirmTasks ? "Create and review orders" : "View warehouse orders",
            pageKey: "warehouse-orders",
            visible: false,
            badge: warehouseOrders.length,
          },
        ],
      },
      {
        key: "reservations",
        label: "Reservations",
        hint: "Warehouse reservation demand",
        visible: false,
        badge: warehouseReservations.length,
        items: [
          {
            key: "warehouse-reservations",
            label: "Warehouse Reservations",
            hint: canConfirmTasks ? "Create and review reservations" : "View warehouse reservations",
            pageKey: "warehouse-reservations",
            visible: false,
            badge: warehouseReservations.length,
          },
        ],
      },
      {
        key: "issue",
        label: "Issue Process",
        hint: "Orders, reservations, and pick execution",
        visible: canViewTasks,
        badge: ordersReadyForIssue + reservationsReadyForIssue + issueOrderPickTasks.length + issueReservationPickTasks.length,
        items: [
          {
            key: "warehouse-orders",
            label: "Warehouse Orders",
            hint: canConfirmTasks ? "Create orders and issue stock" : "View warehouse orders",
            pageKey: "warehouse-orders",
            visible: canViewTasks,
            badge: warehouseOrders.length,
          },
          {
            key: "warehouse-reservations",
            label: "Warehouse Reservations",
            hint: canConfirmTasks ? "Create reservations and issue stock" : "View warehouse reservations",
            pageKey: "warehouse-reservations",
            visible: canViewTasks,
            badge: warehouseReservations.length,
          },
          {
            key: "issue-order",
            label: "Issue Against Order",
            hint: canConfirmTasks ? "Issue stock from warehouse orders" : "View order issue queue",
            pageKey: "issue-order",
            visible: canViewTasks,
            badge: ordersReadyForIssue + issueOrderPickTasks.length,
          },
          {
            key: "issue-reservation",
            label: "Issue Against Reservation",
            hint: canConfirmTasks ? "Issue stock from warehouse reservations" : "View reservation issue queue",
            pageKey: "issue-reservation",
            visible: canViewTasks,
            badge: reservationsReadyForIssue + issueReservationPickTasks.length,
          },
          {
            key: "issue-documents",
            label: "Issue Documents",
            hint: canConfirmTasks ? "Create tasks" : "View demand documents",
            pageKey: "issue-documents",
            visible: false,
            badge: issueDocuments.length,
          },
          {
            key: "issue-execution",
            label: "Issue Execution",
            hint: "Legacy pick task queue",
            pageKey: "issue-execution",
            visible: false,
            badge: issueExecutionTasks.length,
          },
        ],
      },
      {
        key: "return",
        label: "Return Process",
        hint: "Order, reservation, and supplier returns",
        visible: canViewTasks,
        badge:
          ordersReadyForReturn +
          reservationsReadyForReturn +
          openOrderReturnDocuments +
          openReservationReturnDocuments +
          supplierReturns.length,
        items: [
          {
            key: "return-order",
            label: "Return Against Order",
            hint: canConfirmTasks ? "Return stock from warehouse orders" : "View order return queue",
            pageKey: "return-order",
            visible: canViewTasks,
            badge: ordersReadyForReturn + openOrderReturnDocuments,
          },
          {
            key: "return-reservation",
            label: "Return Against Reservation",
            hint: canConfirmTasks ? "Return stock from warehouse reservations" : "View reservation return queue",
            pageKey: "return-reservation",
            visible: canViewTasks,
            badge: reservationsReadyForReturn + openReservationReturnDocuments,
          },
          {
            key: "supplier-return",
            label: "Supplier Return",
            hint: "Vendor return documents",
            pageKey: "supplier-return",
            visible: false,
            badge: supplierReturns.length,
          },
        ],
      },
      {
        key: "masters",
        label: "Operations",
        hint: "Goods receipt list, material master, and daily warehouse operations",
        visible: canViewMaterials || canViewLabels,
        badge: materials.length + goodsReceipts.length,
        items: [
          {
            key: "goods-receipts",
            label: "Goods Receipt List",
            hint: "Goods received documents",
            pageKey: "goods-receipts",
            visible: canViewLabels,
            badge: goodsReceipts.length,
          },
          {
            key: "material-master",
            label: "Material Master",
            hint: "Material number, description, and inventory",
            pageKey: "material-master",
            visible: canViewMaterials,
            badge: materials.length,
          },
        ],
      },
      {
        key: "physical",
        label: "Inventory Count",
        hint: "Count and verify stock differences",
        visible: canViewPhysical,
        badge: physicalDocs.length,
        items: [
          {
            key: "physical-documents",
            label: "Inventory Count Documents",
            hint: "Count sessions",
            pageKey: "physical-documents",
            visible: canViewPhysical,
            badge: physicalDocs.length,
          },
          {
            key: "physical-counts",
            label: "Count and Verify",
            hint: canVerifyPhysical ? "Count and verify items" : "Counting view",
            pageKey: "physical-counts",
            visible: false,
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
      canCreateMaterials,
      canPrintLabels,
      canReprintLabels,
      canViewInventory,
      canViewLabels,
      canViewMaterials,
      canViewPhysical,
      canViewTasks,
      canVerifyPhysical,
      emptyBins.length,
      goodsReceipts.length,
      issueDocuments.length,
      issueOrderPickTasks.length,
      issueReservationPickTasks.length,
      ordersReadyForIssue,
      reservationsReadyForIssue,
      inventoryQuants.length,
      labels.length,
      materials.length,
      pendingPrintItems.length,
      physicalDocs.length,
      physicalItems.length,
      plantTransfers.length,
      putawayTasks.length,
      warehouseOrders.length,
      warehouseReservations.length,
      ordersReadyForReturn,
      reservationsReadyForReturn,
      openOrderReturnDocuments,
      openReservationReturnDocuments,
      returnOrders.length,
      returnReservations.length,
      supplierReturns.length,
    ],
  );

  const adminSidebarNavItems = useMemo(
    () => getVisibleAdminNavItems(auth.permissions, auth.user?.is_superuser ?? false),
    [auth.permissions, auth.user?.is_superuser],
  );
  const visiblePageKeys = useMemo<WorkspacePageKey[]>(
    () => [
      "overview",
      ...menuGroups.flatMap((group) => group.items.map((item) => item.pageKey)),
      ...HIDDEN_ROUTABLE_WORKSPACE_PAGES,
      ...adminSidebarNavItems.map((item) => item.pageKey as WorkspacePageKey),
    ],
    [adminSidebarNavItems, menuGroups],
  );
  const visibleMenuItems = useMemo<WorkspaceMenuItem[]>(
    () => [
      {
        key: "overview",
        label: "Dashboard",
        hint: "Command center",
        pageKey: "overview",
        visible: true,
      },
      ...menuGroups.flatMap((group) => group.items),
    ],
    [menuGroups],
  );
  const sidebarOperationItems = useMemo<WorkspaceMenuItem[]>(
    () => menuGroups.find((group) => group.key === "masters")?.items ?? [],
    [menuGroups],
  );
  const sidebarSections = useMemo<WorkspaceSidebarSection[]>(
    () => {
      const groupMap = new Map(menuGroups.map((group) => [group.key, group]));

      return [
        {
          key: "receiving",
          label: "Receiving",
          items: groupMap.get("inbound")?.items ?? [],
        },
        {
          key: "inventory",
          label: "Inventory",
          items: [
            ...(groupMap.get("stock")?.items ?? []),
            ...(groupMap.get("physical")?.items ?? []).map((item) =>
              item.pageKey === "physical-documents"
                ? { ...item, label: "Physical Inventory" }
                : item,
            ),
          ],
        },
        {
          key: "transfers",
          label: "Transfers",
          items: groupMap.get("transfer")?.items ?? [],
        },
        {
          key: "issue-return",
          label: "Issue & Return",
          items: [...(groupMap.get("issue")?.items ?? []), ...(groupMap.get("return")?.items ?? [])],
        },
      ].filter((section) => section.items.length > 0);
    },
    [menuGroups],
  );

  const pageParam = searchParams.get("page");
  const requestedPage = isWorkspacePageKey(pageParam) ? pageParam : "overview";
  const activePage = visiblePageKeys.includes(requestedPage) ? requestedPage : "overview";
  const embeddedAdminTab = adminTabForWorkspacePage(activePage);
  const activePageMeta = WORKSPACE_PAGE_META[activePage];
  const activeTab = activePageMeta.groupKey;
  const activeModule = activeTab === "overview" ? null : availableModules.find((module) => module.key === activeTab) ?? null;
  const workspaceUserName = auth.user?.full_name ?? "Warehouse user";
  const workspaceUserRole = auth.user?.role ?? "Warehouse operator";
  const workspaceOrgUnit = auth.user?.org_unit ?? "TAKEDA";
  const workspacePlantName = titleCaseWords(workspaceOrgUnit);
  const workspaceUserInitials = initialsFromName(workspaceUserName);
  const workspaceWarehouseCode =
    firstDefinedText(
      selectedGoodsReceipt?.warehouse_code,
      activePutawayTask?.warehouse_code,
      inventoryQuants[0]?.warehouse_code,
      emptyBins[0]?.warehouse_code,
      goodsReceipts[0]?.warehouse_code,
    ) ?? "WMSD-WH1";
  const stockMaterialCount = new Set(inventoryQuants.map((quant) => quant.material_code)).size;
  const workspacePageTitle = useMemo(() => {
    if (activePage === "overview") {
      return "Dashboard";
    }
    if (activePage === "material-master") {
      if (materialMasterView === "create") {
        return "Create Material";
      }
      if (materialMasterView === "edit" && selectedMaterial) {
        return `Edit ${selectedMaterial.material_code}`;
      }
      if (materialMasterView === "detail" && selectedMaterial) {
        return selectedMaterial.material_name;
      }
    }
    if (activePage === "goods-receipts") {
      if (goodsReceiptView === "create") {
        return "Create Goods Receipt";
      }
      if (goodsReceiptView === "edit") {
        return goodsReceiptForm.document_no ? `Edit ${goodsReceiptForm.document_no}` : "Edit Goods Receipt";
      }
      if (goodsReceiptView === "detail" && selectedGoodsReceipt) {
        return selectedGoodsReceipt.document_no;
      }
      return "Goods Receipt List";
    }
    if (activePage === "stock-view") {
      if (stockSectionView === "detail" && selectedStockBinCode) {
        return selectedStockBinCode;
      }
      return "Bin Stock";
    }
    if (activePage === "empty-bins") {
      return "Empty Bins";
    }
    if (activePage === "label-print") {
      if (inboundSectionView === "detail" && inboundDetailTitle) return inboundDetailTitle;
      return "Label Print";
    }
    if (activePage === "reprint") {
      if (inboundSectionView === "detail" && inboundDetailTitle) return inboundDetailTitle;
      return "Label Reprint";
    }
    if (activePage === "putaway") {
      if (inboundSectionView === "detail" && inboundDetailTitle) return inboundDetailTitle;
      return "Putaway";
    }
    if (activePage === "warehouse-orders") {
      if (warehouseOrderView === "detail" && warehouseOrderDetailTitle) return warehouseOrderDetailTitle;
      if (warehouseOrderView === "create") return "Create Order";
      return "Warehouse Orders";
    }
    if (activePage === "warehouse-reservations") {
      if (warehouseReservationView === "detail" && warehouseReservationDetailTitle) return warehouseReservationDetailTitle;
      if (warehouseReservationView === "create") return "Create Reservation";
      return "Warehouse Reservations";
    }
    if (activePage === "issue-order") {
      if (issueOrderView === "detail" && issueOrderDetailTitle) return issueOrderDetailTitle;
      return "Issue Against Order";
    }
    if (activePage === "issue-reservation") {
      if (issueReservationView === "detail" && issueReservationDetailTitle) return issueReservationDetailTitle;
      return "Issue Against Reservation";
    }
    if (activePage === "issue-execution") {
      return "Issue Execution";
    }
    if (activePage === "return-order") {
      if (returnOrderView === "detail" && returnOrderDetailTitle) return returnOrderDetailTitle;
      return "Return Against Order";
    }
    if (activePage === "return-reservation") {
      if (returnReservationView === "detail" && returnReservationDetailTitle) return returnReservationDetailTitle;
      return "Return Against Reservation";
    }
    if (activePage === "supplier-return") {
      if (supplierReturnView === "detail" && supplierReturnDetailTitle) return supplierReturnDetailTitle;
      return "Supplier Return";
    }
    if (activePage === "bin-transfer") {
      if (transferSectionView === "detail" && transferDetailTitle) return transferDetailTitle;
      if (transferSectionView === "create") return "New Bin Transfer";
      return "Bin-to-Bin Transfer";
    }
    if (activePage === "plant-transfer") {
      if (transferSectionView === "detail" && transferDetailTitle) return transferDetailTitle;
      if (transferSectionView === "create") return "New Plant Transfer";
      return "Plant-to-Plant Transfer";
    }
    if (activePage === "storage-location-transfer") {
      return "Storage Location Transfer";
    }
    return activePageMeta.title;
  }, [
    activePage,
    activePageMeta.title,
    goodsReceiptForm.document_no,
    goodsReceiptView,
    inboundDetailTitle,
    inboundSectionView,
    materialMasterView,
    selectedGoodsReceipt,
    selectedMaterial,
    selectedStockBinCode,
    stockSectionView,
    transferDetailTitle,
    transferSectionView,
    warehouseOrderDetailTitle,
    warehouseOrderView,
    warehouseReservationDetailTitle,
    warehouseReservationView,
    issueOrderDetailTitle,
    issueOrderView,
    issueReservationDetailTitle,
    issueReservationView,
    returnOrderDetailTitle,
    returnOrderView,
    returnReservationDetailTitle,
    returnReservationView,
    supplierReturnDetailTitle,
    supplierReturnView,
  ]);
  const isDesktopSidebarCollapsed = !isMobileShell && isSidebarCollapsed;
  const showSidebarMenuIcons = isDesktopSidebarCollapsed;

  useEffect(() => {
    if (!isUserMenuOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (userMenuRef.current?.contains(event.target as Node)) {
        return;
      }

      setIsUserMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isUserMenuOpen]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mediaQuery = window.matchMedia("(max-width: 1360px)");
    const syncMobileShell = (matches: boolean) => {
      setIsMobileShell(matches);
      if (!matches) {
        setIsMobileSidebarOpen(false);
      }
    };
    const handleChange = () => {
      syncMobileShell(mediaQuery.matches);
    };

    syncMobileShell(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        mediaQuery.removeEventListener("change", handleChange);
      };
    }

    mediaQuery.addListener(handleChange);
    return () => {
      mediaQuery.removeListener(handleChange);
    };
  }, []);

  useEffect(() => {
    if (!isMobileShell || !isMobileSidebarOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileShell, isMobileSidebarOpen]);

  useEffect(() => {
    setIsUserMenuOpen(false);
    setIsMobileSidebarOpen(false);
  }, [activePage]);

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

  function resetPhysicalInventoryView() {
    setSelectedPhysicalDoc(null);
    setSelectedPhysicalItem(null);
    setPhysicalItems([]);
    setCountRemarks("");
    setCountedQty("");
    setVerifyRemarks("");
  }

  function resetWorkspacePageEntry(
    pageKey: WorkspacePageKey,
    options?: { putawayStage?: "list" | "detail" },
  ) {
    switch (pageKey) {
      case "material-master":
        setMaterialMasterView("list");
        handleCloseMaterial();
        setMaterialMasterResetKey((current) => current + 1);
        break;
      case "stock-view":
      case "empty-bins":
        setStockSectionView("list");
        setSelectedStockBinCode(null);
        break;
      case "label-print":
      case "reprint":
        setInboundSectionView("list");
        setInboundDetailTitle(null);
        break;
      case "putaway":
        setInboundSectionView("list");
        setInboundDetailTitle(null);
        setPutawayEntryStage(options?.putawayStage ?? "list");
        break;
      case "bin-transfer":
        setTransferSectionView("list");
        setTransferDetailTitle(null);
        resetBinTransfer();
        break;
      case "plant-transfer":
        setTransferSectionView("list");
        setTransferDetailTitle(null);
        startNewPlantTransfer();
        break;
      case "storage-location-transfer":
        setTransferSectionView("list");
        setTransferDetailTitle(null);
        resetStorageLocationTransfer();
        break;
      case "warehouse-orders":
        setWarehouseOrderView("list");
        setWarehouseOrderDetailTitle(null);
        closeWarehouseOrderDetail();
        break;
      case "warehouse-reservations":
        setWarehouseReservationView("list");
        setWarehouseReservationDetailTitle(null);
        closeWarehouseReservationDetail();
        break;
      case "issue-order":
        setIssueOrderView("list");
        setIssueOrderDetailTitle(null);
        closeIssueOrderDetail();
        break;
      case "issue-reservation":
        setIssueReservationView("list");
        setIssueReservationDetailTitle(null);
        closeIssueReservationDetail();
        break;
      case "return-order":
        setReturnOrderView("list");
        setReturnOrderDetailTitle(null);
        closeReturnOrderDetail();
        break;
      case "return-reservation":
        setReturnReservationView("list");
        setReturnReservationDetailTitle(null);
        closeReturnReservationDetail();
        break;
      case "supplier-return":
        setSupplierReturnView("list");
        setSupplierReturnDetailTitle(null);
        closeSupplierReturnDetail();
        break;
      case "goods-receipts":
        setGoodsReceiptView("list");
        handleCloseGoodsReceipt();
        closeGoodsReceiptForm();
        break;
      case "issue-documents":
        setSelectedIssueDocument(null);
        break;
      case "issue-execution":
        setSelectedTask(null);
        break;
      case "physical-documents":
      case "physical-counts":
        resetPhysicalInventoryView();
        break;
      default:
        break;
    }
  }

  function openWorkspacePage(pageKey: WorkspacePageKey, options?: { putawayStage?: "list" | "detail" }) {
    resetWorkspacePageEntry(pageKey, options);

    if (pageKey !== "material-master") {
      setMaterialMasterView("list");
      handleCloseMaterial();
    }
    if (pageKey !== "stock-view") {
      setStockSectionView("list");
      setSelectedStockBinCode(null);
    }
    if (!["label-print", "reprint", "putaway"].includes(pageKey)) {
      setInboundSectionView("list");
      setInboundDetailTitle(null);
    }
    if (!["bin-transfer", "plant-transfer", "storage-location-transfer"].includes(pageKey)) {
      setTransferSectionView("list");
      setTransferDetailTitle(null);
    }
    if (pageKey !== "warehouse-orders") {
      setWarehouseOrderView("list");
      setWarehouseOrderDetailTitle(null);
      closeWarehouseOrderDetail();
    }
    if (pageKey !== "warehouse-reservations") {
      setWarehouseReservationView("list");
      setWarehouseReservationDetailTitle(null);
      closeWarehouseReservationDetail();
    }
    if (pageKey !== "issue-order") {
      setIssueOrderView("list");
      setIssueOrderDetailTitle(null);
      closeIssueOrderDetail();
    }
    if (pageKey !== "issue-reservation") {
      setIssueReservationView("list");
      setIssueReservationDetailTitle(null);
      closeIssueReservationDetail();
    }
    if (pageKey !== "return-order") {
      setReturnOrderView("list");
      setReturnOrderDetailTitle(null);
      closeReturnOrderDetail();
    }
    if (pageKey !== "return-reservation") {
      setReturnReservationView("list");
      setReturnReservationDetailTitle(null);
      closeReturnReservationDetail();
    }
    if (pageKey !== "supplier-return") {
      setSupplierReturnView("list");
      setSupplierReturnDetailTitle(null);
      closeSupplierReturnDetail();
    }
    if (pageKey !== "goods-receipts") {
      handleCloseGoodsReceipt();
      closeGoodsReceiptForm();
    }
    if (isMobileShell) {
      setIsMobileSidebarOpen(false);
    }

    if (isWorkspaceAdminEmbedPage(pageKey)) {
      setAdminEmbedResetSignal((current) => current + 1);
    }

    const nextParams = new URLSearchParams(searchParams);
    if (pageKey === "overview") {
      nextParams.delete("page");
    } else {
      nextParams.set("page", pageKey);
    }

    setSearchParams(nextParams);
  }
  useEffect(() => {
    if (!flash) return;
    if (flash.type === "error") toast.error(flash.text);
    else toast.success(flash.text);
  }, [flash]);

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading warehouse workspace...</p>
      </div>
    );
  }

  return (
    <WmsAppShellLayout
      pageTitle={workspacePageTitle}
      sidebar={
        <WorkspaceSidebarNav
          activePage={activePage}
          operationItems={sidebarOperationItems}
          groups={sidebarSections}
          adminNavItems={adminSidebarNavItems}
          onNavigate={(pageKey) => openWorkspacePage(pageKey as WorkspacePageKey)}
        />
      }
      userName={workspaceUserName}
      userRole={workspaceUserRole}
      userContact={workspacePlantName}
      onSignOut={() => auth.logout()}
    >
      <AdminPage fullWidth>
        {activeTab !== "masters" && !isWorkspaceAdminEmbedPage(activePage) && activeTab !== "stock" && activeTab !== "inbound" && activeTab !== "transfer" && activeTab !== "orders" && activeTab !== "reservations" && activeTab !== "issue" && activeTab !== "return" ? (
          <ListPageHeader
            title={activePageMeta.title}
            description={activePageMeta.description || undefined}
          />
        ) : null}

        {activePage === "overview" ? (
          <WorkspaceOverviewSection
            canViewInventory={canViewInventory}
            dashboardSummary={dashboardSummary}
            emptyBins={emptyBins}
            goodsReceipts={goodsReceipts}
            occupiedBinCount={occupiedBinCount}
            occupiedBinSummaries={occupiedBinSummaries}
            pendingPrintItemsCount={pendingPrintItems.length}
            putawayTasksCount={putawayTasks.length}
          />
        ) : null}

        {activePage === "goods-receipts" ? (
          <GoodsReceiptListSection
            embedded
            working={working}
            goodsReceipts={goodsReceipts}
            goodsReceiptItems={goodsReceiptItems}
            selectedGoodsReceipt={selectedGoodsReceipt}
            detailLoading={goodsReceiptDetailLoading}
            formMode={goodsReceiptFormMode}
            form={goodsReceiptForm}
            formLoadingOptions={working === "goods-receipt-form-options"}
            plants={goodsReceiptPlants}
            warehouses={goodsReceiptWarehouses}
            suppliers={goodsReceiptSuppliers}
            materials={goodsReceiptMaterials}
            getMatchedMaterial={(code) => goodsReceiptMaterialMap.get(code)}
            importFile={goodsReceiptImportFile}
            importInputKey={goodsReceiptImportInputKey}
            importResult={goodsReceiptImportResult}
            canCreate={canPrintLabels}
            onOpenDocument={(document) => void openGoodsReceiptDetail(document)}
            onCloseDocument={handleCloseGoodsReceipt}
            onStartEdit={(document) => openGoodsReceiptEditModal(document)}
            onStartCreate={() => openGoodsReceiptCreateModal()}
            onCloseForm={closeGoodsReceiptForm}
            onSaveForm={() => handleSaveGoodsReceipt()}
            onUpdateForm={updateGoodsReceiptForm}
            onUpdateLine={updateGoodsReceiptLine}
            onAddLine={addGoodsReceiptLine}
            onRemoveLine={removeGoodsReceiptLine}
            onDownloadTemplate={() => void handleDownloadGoodsReceiptTemplate()}
            onImportFileChange={(file) => setGoodsReceiptImportFile(file)}
            onImport={() => void handleImportGoodsReceipts()}
            onViewChange={setGoodsReceiptView}
          />
        ) : null}

        {activeTab === "inbound" ? (
          <WorkspaceInboundSection
            embedded
            activePage={activePage as "label-print" | "reprint" | "putaway"}
            activePutawayTask={activePutawayTask}
            availablePutawayBins={availablePutawayBins}
            canConfirmTasks={canConfirmTasks}
            canPrintLabels={canPrintLabels}
            canReprintLabels={canReprintLabels}
            canScanTasks={canScanTasks}
            canViewLabels={canViewLabels}
            canViewTasks={canViewTasks}
            goodsReceiptItems={goodsReceiptItems}
            goodsReceipts={goodsReceipts}
            labels={labels}
            pendingPrintItems={pendingPrintItems}
            printCopies={printCopies}
            printTarget={printTarget}
            printerName={printerName}
            putawayConfirmQty={putawayConfirmQty}
            putawayDestinationBinCode={putawayDestinationBinCode}
            putawayDestinationBinId={putawayDestinationBinId}
            putawayDestinationBinInput={putawayDestinationBinInput}
            putawayEntryStage={putawayEntryStage}
            putawayFeedback={putawayFeedback}
            putawayMaterialScanInput={putawayMaterialScanInput}
            putawayMaterialScanProgress={putawayMaterialScanProgress}
            putawayRemainingQty={putawayRemainingQty}
            putawayTasks={putawayTasks}
            reprintCopies={reprintCopies}
            reprintReason={reprintReason}
            selectedGoodsReceipt={selectedGoodsReceipt}
            selectedGoodsReceiptItem={selectedGoodsReceiptItem}
            selectedLabel={selectedLabel}
            selectedPutawayBin={selectedPutawayBin}
            working={working}
            onConfirmPutawayTask={() => void handleConfirmPutawayTask()}
            onOpenReprintPreview={openReprintPreview}
            onOpenLabelPreview={openLabelPreview}
            onOpenLabelPrintPage={() => openWorkspacePage("label-print")}
            onCloseDocument={handleCloseGoodsReceipt}
            onOpenPutawayTaskPage={openPutawayTaskPage}
            onOpenPutawayBinScanner={() => setCameraScanTarget("putaway-bin")}
            onOpenPutawayMaterialScanner={() => setCameraScanTarget("putaway-material")}
            onPutawayBinInputChange={(value) => {
              setPutawayDestinationBinInput(value.toUpperCase());
              setPutawayFeedback(null);
            }}
            onPutawayConfirmQtyChange={setPutawayConfirmQty}
            onPutawayMaterialInputChange={(value) => {
              setPutawayMaterialScanInput(value);
              setPutawayFeedback(null);
            }}
            onReprintCopiesChange={setReprintCopies}
            onReprintReasonChange={setReprintReason}
            onSelectGoodsReceiptItem={setSelectedGoodsReceiptItem}
            onSelectLabel={setSelectedLabel}
            onSelectPrintCopies={setPrintCopies}
            onSelectPrinterName={setPrinterName}
            onStartLabelPrintForDocument={openLabelPrintForDocument}
            onStartLabelPrintForItem={openLabelPrintForItem}
            onSelectPutawayTask={focusTask}
            onSelectSuggestedPutawayBin={(binCode) => void handleValidatePutawayBin(binCode)}
            onValidatePutawayMaterial={() => void handleValidatePutawayMaterialScan()}
            onValidatePutawayBin={() => void handleValidatePutawayBin()}
            onViewChange={(view, title) => {
              setInboundSectionView(view);
              setInboundDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activeTab === "stock" ? (
          <WorkspaceStockSection
            embedded
            activePage={activePage as "stock-view" | "empty-bins"}
            emptyBins={emptyBins}
            inventoryQuants={inventoryQuants}
            labels={labels}
            tasks={tasks}
            onViewChange={(view, selectedBin) => {
              setStockSectionView(view);
              setSelectedStockBinCode(selectedBin?.binCode ?? null);
            }}
          />
        ) : null}

        {activeTab === "transfer" ? (
          <WorkspaceTransferSection
            embedded
            activePage={activePage as "bin-transfer" | "plant-transfer" | "storage-location-transfer"}
            binTransferFeedback={binTransferFeedback}
            binTransferSourceBinCode={binTransferSourceBinCode}
            binTransferSourceBinOptions={binTransferSourceBinOptions}
            binTransferSourceQuants={binTransferSourceQuants}
            binTransferSourceQuantsLoading={binTransferSourceQuantsLoading}
            binTransferQuantity={binTransferQuantity}
            binTransferToBinCode={binTransferToBinCode}
            binTransferDestinationBinOptions={binTransferDestinationBinOptions}
            binTransferSuggestedDestinationBins={binTransferSuggestedDestinationBins}
            lastBinTransferResult={lastBinTransferResult}
            canConfirmTasks={canConfirmTasks}
            canViewInventory={canViewInventory}
            plantTransferFeedback={plantTransferFeedback}
            plantTransferFromBinCode={plantTransferFromBinCode}
            plantTransferMaterialQuery={plantTransferMaterialQuery}
            plantTransferQuantity={plantTransferQuantity}
            plantTransferReferenceNo={plantTransferReferenceNo}
            plantTransferRemarks={plantTransferRemarks}
            plantTransferToBinCode={plantTransferToBinCode}
            plantTransfers={plantTransfers}
            selectedBinTransferQuant={selectedBinTransferQuant}
            selectedBinTransferQuantId={selectedBinTransferQuantId}
            selectedPlantTransfer={selectedPlantTransfer}
            selectedPlantTransferDestination={selectedPlantTransferDestination}
            selectedPlantTransferItems={selectedPlantTransferItems}
            selectedPlantTransferQuant={selectedPlantTransferQuant}
            selectedPlantTransferQuantId={selectedPlantTransferQuantId}
            suggestedPlantTransferBins={suggestedPlantTransferBins}
            plantTransferSourceCandidates={plantTransferSourceCandidates}
            storageLocationTransferFeedback={storageLocationTransferFeedback}
            storageLocationTransferSourceStorageLocationCode={storageLocationTransferSourceStorageLocationCode}
            storageLocationTransferSourceStorageLocationOptions={storageLocationTransferSourceStorageLocationOptions}
            storageLocationTransferSourceBinCode={storageLocationTransferSourceBinCode}
            storageLocationTransferSourceBinOptions={storageLocationTransferSourceBinOptions}
            storageLocationTransferSourceQuants={storageLocationTransferSourceQuants}
            storageLocationTransferSourceQuantsLoading={storageLocationTransferSourceQuantsLoading}
            selectedStorageLocationTransferQuant={selectedStorageLocationTransferQuant}
            selectedStorageLocationTransferQuantId={selectedStorageLocationTransferQuantId}
            storageLocationTransferQuantity={storageLocationTransferQuantity}
            storageLocationTransferDestinationStorageLocationCode={storageLocationTransferDestinationStorageLocationCode}
            storageLocationTransferDestinationStorageLocationOptions={storageLocationTransferDestinationStorageLocationOptions}
            storageLocationTransferToBinCode={storageLocationTransferToBinCode}
            storageLocationTransferDestinationBinOptions={storageLocationTransferDestinationBinOptions}
            selectedStorageLocationTransferSourceBin={selectedStorageLocationTransferSourceBin}
            selectedStorageLocationTransferDestination={selectedStorageLocationTransferDestination}
            lastStorageLocationTransferResult={lastStorageLocationTransferResult}
            working={working}
            onBinTransferSourceBinCodeChange={(value) => {
              setBinTransferSourceBinCode(value.toUpperCase());
              setBinTransferFeedback(null);
            }}
            onSelectBinTransferSourceBin={handleSelectBinTransferSourceBin}
            onCommitBinTransferSourceBin={() => void loadBinTransferSourceQuants()}
            onOpenBinTransferSourceBinScanner={() => setCameraScanTarget("bin-transfer-source-bin")}
            onBinTransferQuantityChange={(value) => {
              setBinTransferQuantity(value);
              setBinTransferFeedback(null);
            }}
            onBinTransferToBinCodeChange={(value) => {
              setBinTransferToBinCode(value.toUpperCase());
              setBinTransferFeedback(null);
            }}
            onSelectBinTransferDestinationBin={handleSelectBinTransferDestinationBin}
            onOpenBinTransferDestinationBinScanner={() => setCameraScanTarget("bin-transfer-dest-bin")}
            onOpenPlantTransferDocument={(document) => handleOpenPlantTransferDocument(document)}
            onStartNewPlantTransfer={startNewPlantTransfer}
            onPlantTransferFromBinCodeChange={(value) => {
              setPlantTransferFromBinCode(value.toUpperCase());
              setPlantTransferFeedback(null);
            }}
            onPlantTransferMaterialQueryChange={(value) => {
              setPlantTransferMaterialQuery(value.toUpperCase());
              setPlantTransferFeedback(null);
            }}
            onPlantTransferQuantityChange={(value) => {
              setPlantTransferQuantity(value);
              setPlantTransferFeedback(null);
            }}
            onPlantTransferReferenceNoChange={(value) => setPlantTransferReferenceNo(value.toUpperCase())}
            onPlantTransferRemarksChange={setPlantTransferRemarks}
            onPlantTransferToBinCodeChange={(value) => {
              setPlantTransferToBinCode(value.toUpperCase());
              setPlantTransferFeedback(null);
            }}
            onSelectBinTransferSource={selectBinTransferSource}
            onSelectPlantTransferSource={selectPlantTransferSource}
            onSubmitBinTransfer={() => void handleSubmitBinTransfer()}
            onResetBinTransfer={resetBinTransfer}
            onSubmitPlantTransfer={() => void handleSubmitPlantTransfer()}
            onStorageLocationTransferSourceStorageLocationCodeChange={(value) => {
              setStorageLocationTransferSourceStorageLocationCode(value.toUpperCase());
              setStorageLocationTransferFeedback(null);
            }}
            onSelectStorageLocationTransferSourceStorageLocation={handleSelectStorageLocationTransferSourceStorageLocation}
            onOpenStorageLocationTransferSourceStorageLocationScanner={() =>
              setCameraScanTarget("storage-location-transfer-source-sl")
            }
            onStorageLocationTransferSourceBinCodeChange={(value) => {
              setStorageLocationTransferSourceBinCode(value.toUpperCase());
              setStorageLocationTransferFeedback(null);
            }}
            onSelectStorageLocationTransferSourceBin={handleSelectStorageLocationTransferSourceBin}
            onCommitStorageLocationTransferSourceBin={() => void loadStorageLocationTransferSourceQuants()}
            onOpenStorageLocationTransferSourceBinScanner={() =>
              setCameraScanTarget("storage-location-transfer-source-bin")
            }
            onSelectStorageLocationTransferSource={selectStorageLocationTransferSource}
            onStorageLocationTransferQuantityChange={(value) => {
              setStorageLocationTransferQuantity(value);
              setStorageLocationTransferFeedback(null);
            }}
            onStorageLocationTransferDestinationStorageLocationCodeChange={(value) => {
              setStorageLocationTransferDestinationStorageLocationCode(value.toUpperCase());
              setStorageLocationTransferFeedback(null);
            }}
            onSelectStorageLocationTransferDestinationStorageLocation={
              handleSelectStorageLocationTransferDestinationStorageLocation
            }
            onOpenStorageLocationTransferDestinationStorageLocationScanner={() =>
              setCameraScanTarget("storage-location-transfer-dest-sl")
            }
            onStorageLocationTransferToBinCodeChange={(value) => {
              setStorageLocationTransferToBinCode(value.toUpperCase());
              setStorageLocationTransferFeedback(null);
            }}
            onSelectStorageLocationTransferDestinationBin={handleSelectStorageLocationTransferDestinationBin}
            onOpenStorageLocationTransferDestinationBinScanner={() =>
              setCameraScanTarget("storage-location-transfer-dest-bin")
            }
            onSubmitStorageLocationTransfer={() => void handleSubmitStorageLocationTransfer()}
            onResetStorageLocationTransfer={resetStorageLocationTransfer}
            onViewChange={(view, title) => {
              setTransferSectionView(view);
              setTransferDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activeTab === "orders" ? (
          <WarehouseOrderSection
            embedded
            orders={warehouseOrders}
            formOptions={warehouseOrderFormOptions}
            form={warehouseOrderForm}
            selectedOrder={selectedWarehouseOrder}
            detailLoading={warehouseOrderDetailLoading}
            working={working}
            canCreate={canConfirmTasks}
            setForm={setWarehouseOrderForm}
            onOpenOrder={openWarehouseOrderDetail}
            onCloseOrder={closeWarehouseOrderDetail}
            onStartCreate={startWarehouseOrderCreate}
            onSaveCreate={handleCreateWarehouseOrder}
            canIssue={canConfirmTasks}
            onIssueFromOrder={() =>
              selectedWarehouseOrder ? handleCreateIssueFromOrder(selectedWarehouseOrder) : undefined
            }
            canReturn={canConfirmTasks}
            linkedReturnDocuments={linkedOrderReturns}
            onCreateReturnFromOrder={(toBinCode) =>
              selectedWarehouseOrder
                ? handleCreateReturnFromOrder(selectedWarehouseOrder, toBinCode)
                : undefined
            }
            onConfirmReturnFromOrder={(documentId) =>
              selectedWarehouseOrder
                ? handleConfirmReturnFromOrder(selectedWarehouseOrder, documentId)
                : undefined
            }
            onViewChange={(view, title) => {
              setWarehouseOrderView(view);
              setWarehouseOrderDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activeTab === "reservations" ? (
          <WarehouseReservationSection
            embedded
            reservations={warehouseReservations}
            formOptions={warehouseReservationFormOptions}
            form={warehouseReservationForm}
            selectedReservation={selectedWarehouseReservation}
            detailLoading={warehouseReservationDetailLoading}
            working={working}
            canCreate={canConfirmTasks}
            setForm={setWarehouseReservationForm}
            onOpenReservation={openWarehouseReservationDetail}
            onCloseReservation={closeWarehouseReservationDetail}
            onStartCreate={startWarehouseReservationCreate}
            onSaveCreate={handleCreateWarehouseReservation}
            canIssue={canConfirmTasks}
            onIssueFromReservation={() =>
              selectedWarehouseReservation
                ? handleCreateIssueFromReservation(selectedWarehouseReservation)
                : undefined
            }
            canReturn={canConfirmTasks}
            linkedReturnDocuments={linkedReservationReturns}
            onCreateReturnFromReservation={(toBinCode) =>
              selectedWarehouseReservation
                ? handleCreateReturnFromReservation(selectedWarehouseReservation, toBinCode)
                : undefined
            }
            onConfirmReturnFromReservation={(documentId) =>
              selectedWarehouseReservation
                ? handleConfirmReturnFromReservation(selectedWarehouseReservation, documentId)
                : undefined
            }
            onViewChange={(view, title) => {
              setWarehouseReservationView(view);
              setWarehouseReservationDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activePage === "issue-documents" ? (
          <WorkspaceIssueDocumentsSection
            issueDocuments={issueDocuments}
            selectedIssueDocument={selectedIssueDocument}
            canConfirmTasks={canConfirmTasks}
            taskDueAt={taskDueAt}
            taskPriority={taskPriority}
            working={working}
            onCreateTasks={() => void handleCreateTasks()}
            onSelectIssueDocument={setSelectedIssueDocument}
            onTaskDueAtChange={setTaskDueAt}
            onTaskPriorityChange={setTaskPriority}
          />
        ) : null}

        {activePage === "issue-order" ? (
          <IssueAgainstMasterSection
            sourceType="order"
            orders={issueWarehouseOrders}
            reservations={issueWarehouseReservations}
            issueDocumentId={activeIssueDocumentId}
            tasks={tasks}
            inventoryQuants={inventoryQuants}
            selectedOrder={selectedIssueOrder}
            selectedReservation={null}
            detailLoading={issueOrderDetailLoading}
            working={working}
            preparingExecution={preparingIssueExecution}
            canIssue={canConfirmTasks}
            onOpenOrder={openIssueOrderDetail}
            onOpenReservation={openIssueReservationDetail}
            onCloseSource={closeIssueOrderDetail}
            onPrepareExecution={() => void handlePrepareIssueExecution()}
            onConfirmPick={(payload) => void handleConfirmIssueTask(payload)}
            onRefreshSource={() => void handleRefreshIssueSource()}
            onViewChange={(view, title) => {
              setIssueOrderView(view);
              setIssueOrderDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activePage === "issue-reservation" ? (
          <IssueAgainstMasterSection
            sourceType="reservation"
            orders={issueWarehouseOrders}
            reservations={issueWarehouseReservations}
            issueDocumentId={activeIssueDocumentId}
            tasks={tasks}
            inventoryQuants={inventoryQuants}
            selectedOrder={null}
            selectedReservation={selectedIssueReservation}
            detailLoading={issueReservationDetailLoading}
            working={working}
            preparingExecution={preparingIssueExecution}
            canIssue={canConfirmTasks}
            onOpenOrder={openIssueOrderDetail}
            onOpenReservation={openIssueReservationDetail}
            onCloseSource={closeIssueReservationDetail}
            onPrepareExecution={() => void handlePrepareIssueExecution()}
            onConfirmPick={(payload) => void handleConfirmIssueTask(payload)}
            onRefreshSource={() => void handleRefreshIssueSource()}
            onViewChange={(view, title) => {
              setIssueReservationView(view);
              setIssueReservationDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activePage === "return-order" ? (
          <ReturnAgainstMasterSection
            sourceType="order"
            orders={returnWarehouseOrders}
            reservations={returnWarehouseReservations}
            selectedOrder={selectedReturnOrder}
            selectedReservation={null}
            detailLoading={returnOrderDetailLoading}
            working={working}
            canReturn={canConfirmTasks}
            onOpenOrder={openReturnOrderDetail}
            onOpenReservation={openReturnReservationDetail}
            onCloseSource={closeReturnOrderDetail}
            onReturnLine={(payload) =>
              selectedReturnOrder ? handleReturnLineFromOrder(selectedReturnOrder, payload) : undefined
            }
            onRefreshSource={() => void handleRefreshReturnSource()}
            onViewChange={(view, title) => {
              setReturnOrderView(view);
              setReturnOrderDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activePage === "return-reservation" ? (
          <ReturnAgainstMasterSection
            sourceType="reservation"
            orders={returnWarehouseOrders}
            reservations={returnWarehouseReservations}
            selectedOrder={null}
            selectedReservation={selectedReturnReservation}
            detailLoading={returnReservationDetailLoading}
            working={working}
            canReturn={canConfirmTasks}
            onOpenOrder={openReturnOrderDetail}
            onOpenReservation={openReturnReservationDetail}
            onCloseSource={closeReturnReservationDetail}
            onReturnLine={(payload) =>
              selectedReturnReservation
                ? handleReturnLineFromReservation(selectedReturnReservation, payload)
                : undefined
            }
            onRefreshSource={() => void handleRefreshReturnSource()}
            onViewChange={(view, title) => {
              setReturnReservationView(view);
              setReturnReservationDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activePage === "supplier-return" ? (
          <SupplierReturnSection
            embedded
            documents={supplierReturns}
            selectedDocument={selectedSupplierReturn}
            items={supplierReturnItems}
            detailLoading={supplierReturnDetailLoading}
            working={working}
            canDispatch={canConfirmTasks}
            onOpenDocument={openSupplierReturnDetail}
            onCloseDocument={closeSupplierReturnDetail}
            onDispatchDocument={(document) => void handleDispatchSupplierReturn(document)}
            onViewChange={(view, title) => {
              setSupplierReturnView(view);
              setSupplierReturnDetailTitle(title ?? null);
            }}
          />
        ) : null}

        {activeTab === "physical" ? (
          <WorkspacePhysicalSection
            activePage={activePage as "physical-documents" | "physical-counts"}
            canCountPhysical={canCountPhysical}
            canVerifyPhysical={canVerifyPhysical}
            countRemarks={countRemarks}
            countedQty={countedQty}
            physicalDocs={physicalDocs}
            physicalItems={physicalItems}
            selectedPhysicalDoc={selectedPhysicalDoc}
            selectedPhysicalItem={selectedPhysicalItem}
            verifyRemarks={verifyRemarks}
            working={working}
            onCountItem={() => void handleCountItem()}
            onCountRemarksChange={setCountRemarks}
            onCountedQtyChange={setCountedQty}
            onGeneratePiItems={() => void handleGeneratePiItems()}
            onOpenPhysicalDoc={(document) => void handleOpenPhysicalDoc(document)}
            onSelectPhysicalItem={handleSelectPhysicalItem}
            onVerifyItem={() => void handleVerifyItem()}
            onVerifyRemarksChange={setVerifyRemarks}
          />
        ) : null}

        {embeddedAdminTab && isWorkspaceAdminEmbedPage(activePage) ? (
          <AdminPortalPage
            embedded
            forcedTab={embeddedAdminTab}
            entryResetSignal={adminEmbedResetSignal}
          />
        ) : null}

        {activePage === "material-master" ? (
          <MaterialMasterSection
            key={`material-master-${materialMasterResetKey}`}
            embedded
            working={working}
            materials={materials}
            inventoryByMaterialCode={inventoryByMaterialCode}
            materialForm={materialForm}
            emptyMaterialForm={EMPTY_MATERIAL_FORM}
            selectedMaterial={selectedMaterial}
            selectedMaterialQuants={selectedMaterialQuants}
            selectedMaterialGoodsReceipts={selectedMaterialGoodsReceipts}
            selectedMaterialMovementHistory={selectedMaterialMovementHistory}
            detailLoading={materialDetailLoading}
            goodsReceiptsLoading={materialGoodsReceiptsLoading}
            movementHistoryLoading={materialMovementHistoryLoading}
            canCreate={canCreateMaterials}
            setMaterialForm={setMaterialForm}
            onOpenMaterial={(material) => void handleOpenMaterial(material)}
            onCloseMaterial={handleCloseMaterial}
            onCreateMaterial={() => void handleCreateMaterial()}
            onUpdateMaterial={() => void handleUpdateMaterial()}
            onExportMaterials={handleExportMaterials}
            onViewChange={setMaterialMasterView}
          />
        ) : null}

          {isLabelPreviewOpen && printTarget ? (
            <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="label-preview-title">
              <div className="modal-card label-preview-modal">
                <div className="panel-head">
                  <div>
                    <h3 id="label-preview-title">
                      {labelPreviewAction === "reprint" ? "Label reprint preview" : "Label preview"}
                    </h3>
                    <p className="muted-copy">
                      {labelPreviewAction === "reprint"
                        ? "Review the label and send it to the printer after saving the reprint."
                        : "Receipt-style preview before final print."}
                    </p>
                  </div>
                  <div className="action-row modal-actions">
                    <button type="button" className="ghost-button" onClick={() => closeLabelPreview()}>
                      Close
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() =>
                        void (labelPreviewAction === "reprint"
                          ? handleReprintPreviewAction()
                          : handlePrintPreviewAction())
                      }
                      disabled={
                        labelPreviewAction === "reprint"
                          ? working === "reprint-label" || !canReprintLabels
                          : working === "print-labels" || !canPrintLabels
                      }
                    >
                      {labelPreviewAction === "reprint"
                        ? working === "reprint-label"
                          ? "Reprinting..."
                          : "Reprint label"
                        : working === "print-labels"
                          ? "Printing..."
                          : "Print label"}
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
                          {formatQuantityWithUom(printTarget.quantity, printTarget.uom)}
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
                        <strong>{labelPreviewAction === "reprint" ? reprintCopies : printCopies}</strong>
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
          {cameraScanTarget ? (
            <CameraQrModal
              key={cameraScanTarget}
              title={
                cameraScanTarget === "putaway-material"
                  ? "Scan PutAway Material QR"
                  : cameraScanTarget === "putaway-bin"
                    ? "Scan PutAway Destination Bin"
                    : cameraScanTarget === "bin-transfer-source-bin"
                      ? "Scan Bin Transfer Source Bin"
                      : cameraScanTarget === "bin-transfer-dest-bin"
                        ? "Scan Bin Transfer Destination Bin"
                        : cameraScanTarget === "storage-location-transfer-source-sl"
                          ? "Scan Storage Transfer Source Location"
                          : cameraScanTarget === "storage-location-transfer-source-bin"
                            ? "Scan Storage Transfer Source Bin"
                            : cameraScanTarget === "storage-location-transfer-dest-sl"
                              ? "Scan Storage Transfer Destination Location"
                              : cameraScanTarget === "storage-location-transfer-dest-bin"
                                ? "Scan Storage Transfer Destination Bin"
                                : "Scan code"
              }
              onClose={() => setCameraScanTarget(null)}
              onResult={(value) => {
                const target = cameraScanTarget;
                setCameraScanTarget(null);

                if (target === "putaway-material") {
                  void handleValidatePutawayMaterialScan(value);
                  return;
                }

                if (target === "putaway-bin") {
                  void handleValidatePutawayBin(value);
                  return;
                }

                if (target === "bin-transfer-source-bin") {
                  handleBinTransferSourceBinScan(value);
                  return;
                }

                if (target === "bin-transfer-dest-bin") {
                  handleBinTransferDestinationBinScan(value);
                  return;
                }

                if (target === "storage-location-transfer-source-sl") {
                  void handleStorageLocationTransferSourceStorageLocationScan(value);
                  return;
                }

                if (target === "storage-location-transfer-source-bin") {
                  handleStorageLocationTransferSourceBinScan(value);
                  return;
                }

                if (target === "storage-location-transfer-dest-sl") {
                  void handleStorageLocationTransferDestinationStorageLocationScan(value);
                  return;
                }

                if (target === "storage-location-transfer-dest-bin") {
                  void handleStorageLocationTransferDestinationBinScan(value);
                }
              }}
            />
          ) : null}
      </AdminPage>
    </WmsAppShellLayout>
  );
}
