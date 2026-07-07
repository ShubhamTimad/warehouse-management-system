import { useEffect, useMemo, useState } from "react";
import type {
  EmptyBinPublic,
  ImportResult,
  PendingLabelItemPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
  WarehouseLabelPublic,
  WarehouseTaskPublic,
} from "../../types/api";
import { formatDate, parseQuantityValue, StatusBadge } from "./workspace-shared";
import type { FlashState, LabelPrintTarget } from "./workspace-types";

interface WorkspaceInboundSectionProps {
  activePage: "goods-receipts" | "label-print" | "reprint" | "putaway";
  activePutawayTask: WarehouseTaskPublic | null;
  availablePutawayBins: EmptyBinPublic[];
  canConfirmTasks: boolean;
  canPrintLabels: boolean;
  canReprintLabels: boolean;
  canScanTasks: boolean;
  canViewLabels: boolean;
  canViewTasks: boolean;
  goodsReceiptImportFile: File | null;
  goodsReceiptImportInputKey: number;
  goodsReceiptImportResult: ImportResult | null;
  goodsReceiptItems: WarehouseDocumentItemPublic[];
  goodsReceipts: WarehouseDocumentPublic[];
  isGoodsReceiptDetailsOpen: boolean;
  labels: WarehouseLabelPublic[];
  pendingPrintItems: PendingLabelItemPublic[];
  printCopies: number;
  printTarget: LabelPrintTarget | null;
  printerName: string;
  putawayConfirmQty: string;
  putawayDestinationBinCode: string;
  putawayDestinationBinId: string;
  putawayDestinationBinInput: string;
  putawayEntryStage: "list" | "detail";
  putawayFeedback: FlashState;
  putawayMaterialScanInput: string;
  putawayMaterialScanProgress: { current: number; required: number };
  putawayRemainingQty: number;
  putawayTasks: WarehouseTaskPublic[];
  reprintCopies: number;
  reprintReason: string;
  selectedGoodsReceipt: WarehouseDocumentPublic | null;
  selectedGoodsReceiptItem: WarehouseDocumentItemPublic | null;
  selectedLabel: WarehouseLabelPublic | null;
  selectedPutawayBin: EmptyBinPublic | null;
  working: string | null;
  onCloseGoodsReceiptDetails: () => void;
  onDownloadGoodsReceiptTemplate: () => void;
  onConfirmPutawayTask: () => void;
  onEditGoodsReceipt: (document: WarehouseDocumentPublic) => void;
  onGoodsReceiptImportFileChange: (file: File | null) => void;
  onHandleImportGoodsReceipts: () => void;
  onHandleOpenGoodsReceipt: (document: WarehouseDocumentPublic) => void;
  onHandleReprintLabel: () => void;
  onOpenGoodsReceiptDetails: (document: WarehouseDocumentPublic) => void;
  onOpenGoodsReceiptCreateModal: () => void;
  onOpenLabelPreview: () => void;
  onOpenLabelPrintPage: () => void;
  onOpenPutawayTaskPage: (task: WarehouseTaskPublic) => void;
  onOpenPutawayBinScanner: () => void;
  onOpenPutawayMaterialScanner: () => void;
  onPutawayBinInputChange: (value: string) => void;
  onPutawayConfirmQtyChange: (value: string) => void;
  onPutawayMaterialInputChange: (value: string) => void;
  onReprintCopiesChange: (value: number) => void;
  onReprintReasonChange: (value: string) => void;
  onSelectGoodsReceiptItem: (item: WarehouseDocumentItemPublic) => void;
  onSelectLabel: (label: WarehouseLabelPublic) => void;
  onSelectPrintCopies: (value: number) => void;
  onSelectPrinterName: (value: string) => void;
  onStartLabelPrintForDocument: (document: WarehouseDocumentPublic) => Promise<boolean>;
  onStartLabelPrintForItem: (item: WarehouseDocumentItemPublic) => void;
  onSelectPutawayTask: (task: WarehouseTaskPublic) => void;
  onSelectSuggestedPutawayBin: (binCode: string) => void;
  onValidatePutawayBin: () => void;
}

interface GoodsReceiptFilters {
  search: string;
  grNo: string;
  postingDate: string;
  plant: string;
  warehouse: string;
  supplier: string;
  movementCode: string;
  status: string;
}

interface PutawayFilters {
  plant: string;
  warehouse: string;
  fromDate: string;
  toDate: string;
  status: string;
  search: string;
}

interface PutawayDocumentSummary {
  key: string;
  documentId: string | null;
  documentNo: string;
  postingDate: string | null;
  plantCode: string;
  warehouseCode: string;
  supplierCode: string;
  supplierName: string;
  totalLines: number;
  pendingQuantity: number;
  pendingQuantityUom: string | null;
  pendingQuantityDisplay: string;
  status: string;
  tasks: WarehouseTaskPublic[];
}

const DEFAULT_GOODS_RECEIPT_FILTERS: GoodsReceiptFilters = {
  search: "",
  grNo: "",
  postingDate: "",
  plant: "",
  warehouse: "",
  supplier: "",
  movementCode: "",
  status: "",
};

const DEFAULT_PUTAWAY_FILTERS: PutawayFilters = {
  plant: "",
  warehouse: "",
  fromDate: "",
  toDate: "",
  status: "",
  search: "",
};

function distinctValues<T>(rows: T[]): T[] {
  return Array.from(new Set(rows));
}

function formatFilterDate(value: string | null | undefined): string {
  return value ? String(value).slice(0, 10) : "";
}

function formatQuantityDisplay(quantity: string, uom: string | null): string {
  const parsed = parseQuantityValue(quantity);
  const formatted = Number.isInteger(parsed)
    ? parsed.toLocaleString()
    : parsed.toLocaleString(undefined, { maximumFractionDigits: 3 });

  if (!uom) {
    return `${formatted} Mixed UOM`;
  }
  return `${formatted} ${uom}`;
}

function summarizeMovementCodes(document: WarehouseDocumentPublic): string {
  const movementCodes = document.movement_codes.length > 0 ? document.movement_codes : ["WMSD-101"];
  if (movementCodes.length === 1) {
    return movementCodes[0];
  }
  return `${movementCodes[0]} +${movementCodes.length - 1}`;
}

function summarizeMaterialCodes(document: WarehouseDocumentPublic): string {
  if (document.material_codes.length === 0) {
    return "-";
  }
  if (document.material_codes.length === 1) {
    return document.material_codes[0];
  }
  return `${document.material_codes[0]} +${document.material_codes.length - 1}`;
}

function escapeCsv(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

function managementTypeLabel(item: WarehouseDocumentItemPublic): "Serial managed" | "Batch managed" | "Standard" {
  if (item.is_serial_managed) {
    return "Serial managed";
  }
  if (item.is_batch_managed) {
    return "Batch managed";
  }
  return "Standard";
}

function managementTypeClassName(item: WarehouseDocumentItemPublic): string {
  if (item.is_serial_managed) {
    return "label-flow-badge label-flow-badge--serial";
  }
  if (item.is_batch_managed) {
    return "label-flow-badge label-flow-badge--batch";
  }
  return "label-flow-badge label-flow-badge--standard";
}

function formatItemQuantity(item: WarehouseDocumentItemPublic): string {
  return formatQuantityDisplay(item.open_quantity ?? item.quantity, item.uom);
}

function getPutawayDocumentKey(task: WarehouseTaskPublic): string {
  return task.document_id ?? task.document_no ?? task.id;
}

function getPutawayRemainingQuantity(task: WarehouseTaskPublic): number {
  return Math.max(0, parseQuantityValue(task.planned_qty) - parseQuantityValue(task.confirmed_qty));
}

function putawayManagementLabel(task: WarehouseTaskPublic): "Serial" | "Batch" | "Standard" {
  if (task.is_serial_managed) {
    return "Serial";
  }
  if (task.is_batch_managed) {
    return "Batch";
  }
  return "Standard";
}

function putawayManagementClassName(task: WarehouseTaskPublic): string {
  if (task.is_serial_managed) {
    return "label-flow-badge label-flow-badge--serial";
  }
  if (task.is_batch_managed) {
    return "label-flow-badge label-flow-badge--batch";
  }
  return "label-flow-badge label-flow-badge--standard";
}

function summarizePutawayDocumentStatus(tasks: WarehouseTaskPublic[]): string {
  if (tasks.length === 0) {
    return "OPEN";
  }

  const allClosed = tasks.every((task) => {
    const normalizedStatus = task.status.trim().toUpperCase();
    return ["CONFIRMED", "COMPLETED", "CLOSED"].includes(normalizedStatus) || getPutawayRemainingQuantity(task) <= 0;
  });
  if (allClosed) {
    return "CLOSED";
  }

  const anyInProgress = tasks.some((task) => {
    const normalizedStatus = task.status.trim().toUpperCase();
    return (
      normalizedStatus === "IN_PROGRESS" ||
      parseQuantityValue(task.confirmed_qty) > 0 ||
      task.valid_bin_scan_count > 0 ||
      task.valid_material_scan_count > 0 ||
      task.valid_serial_scan_count > 0
    );
  });

  return anyInProgress ? "IN_PROGRESS" : "OPEN";
}

export function WorkspaceInboundSection({
  activePage,
  activePutawayTask,
  availablePutawayBins,
  canConfirmTasks,
  canPrintLabels,
  canReprintLabels,
  canScanTasks,
  canViewLabels,
  canViewTasks,
  goodsReceiptImportFile,
  goodsReceiptImportInputKey,
  goodsReceiptImportResult,
  goodsReceiptItems,
  goodsReceipts,
  isGoodsReceiptDetailsOpen,
  labels,
  pendingPrintItems,
  printCopies,
  printTarget,
  printerName,
  putawayConfirmQty,
  putawayDestinationBinCode,
  putawayDestinationBinId,
  putawayDestinationBinInput,
  putawayEntryStage,
  putawayFeedback,
  putawayMaterialScanInput,
  putawayMaterialScanProgress,
  putawayRemainingQty,
  putawayTasks,
  reprintCopies,
  reprintReason,
  selectedGoodsReceipt,
  selectedGoodsReceiptItem,
  selectedLabel,
  selectedPutawayBin,
  working,
  onCloseGoodsReceiptDetails,
  onConfirmPutawayTask,
  onDownloadGoodsReceiptTemplate,
  onEditGoodsReceipt,
  onGoodsReceiptImportFileChange,
  onHandleImportGoodsReceipts,
  onHandleOpenGoodsReceipt,
  onHandleReprintLabel,
  onOpenGoodsReceiptDetails,
  onOpenGoodsReceiptCreateModal,
  onOpenLabelPreview,
  onOpenLabelPrintPage,
  onOpenPutawayTaskPage,
  onOpenPutawayBinScanner,
  onOpenPutawayMaterialScanner,
  onPutawayBinInputChange,
  onPutawayConfirmQtyChange,
  onPutawayMaterialInputChange,
  onReprintCopiesChange,
  onReprintReasonChange,
  onSelectGoodsReceiptItem,
  onSelectLabel,
  onSelectPrintCopies,
  onSelectPrinterName,
  onStartLabelPrintForDocument,
  onStartLabelPrintForItem,
  onSelectPutawayTask,
  onSelectSuggestedPutawayBin,
  onValidatePutawayBin,
}: WorkspaceInboundSectionProps) {
  const [goodsReceiptFilters, setGoodsReceiptFilters] = useState<GoodsReceiptFilters>(DEFAULT_GOODS_RECEIPT_FILTERS);
  const [appliedGoodsReceiptFilters, setAppliedGoodsReceiptFilters] = useState<GoodsReceiptFilters>(DEFAULT_GOODS_RECEIPT_FILTERS);
  const [isGoodsReceiptFilterOpen, setIsGoodsReceiptFilterOpen] = useState(false);
  const [goodsReceiptPage, setGoodsReceiptPage] = useState(1);
  const [goodsReceiptPageSize, setGoodsReceiptPageSize] = useState(10);
  const [labelPrintStage, setLabelPrintStage] = useState<"list" | "detail">("list");
  const [reprintStage, setReprintStage] = useState<"list" | "detail">("list");
  const [putawayStage, setPutawayStage] = useState<"list" | "detail">("list");
  const [putawayFilters, setPutawayFilters] = useState<PutawayFilters>(DEFAULT_PUTAWAY_FILTERS);
  const [appliedPutawayFilters, setAppliedPutawayFilters] = useState<PutawayFilters>(DEFAULT_PUTAWAY_FILTERS);
  const [isPutawayFilterOpen, setIsPutawayFilterOpen] = useState(false);
  const [putawayPage, setPutawayPage] = useState(1);
  const [putawayPageSize, setPutawayPageSize] = useState(10);
  const [selectedPutawayDocumentKey, setSelectedPutawayDocumentKey] = useState<string | null>(null);

  useEffect(() => {
    if (activePage === "goods-receipts" || activePage === "label-print") {
      setIsGoodsReceiptFilterOpen(false);
    }
    if (activePage === "label-print") {
      setLabelPrintStage("list");
    }
    if (activePage === "reprint") {
      setReprintStage("list");
    }
    if (activePage === "putaway") {
      setIsPutawayFilterOpen(false);
      setPutawayStage(putawayEntryStage);
      if (putawayEntryStage === "detail" && activePutawayTask) {
        setSelectedPutawayDocumentKey(getPutawayDocumentKey(activePutawayTask));
      }
    }
  }, [activePage]);

  const goodsReceiptSummary = useMemo(
    () => ({
      total: goodsReceipts.length,
      pendingLabels: pendingPrintItems.length,
      completed: goodsReceipts.filter((document) => document.status === "COMPLETED").length,
    }),
    [goodsReceipts, pendingPrintItems.length],
  );

  const reprintSummary = useMemo(
    () => ({
      total: labels.length,
      reprinted: labels.filter((label) => label.print_count > 1).length,
      active: labels.filter((label) => label.status === "ACTIVE").length,
    }),
    [labels],
  );

  const grNumberOptions = useMemo(
    () => distinctValues(goodsReceipts.map((document) => document.document_no)).sort((left, right) => left.localeCompare(right)),
    [goodsReceipts],
  );

  const plantOptions = useMemo(
    () =>
      goodsReceipts
        .map((document) => ({
          code: document.plant_code ?? "",
          name: document.plant_name ?? document.plant_code ?? "",
        }))
        .filter((plant) => plant.code)
        .filter((plant, index, rows) => rows.findIndex((row) => row.code === plant.code) === index)
        .sort((left, right) => left.code.localeCompare(right.code)),
    [goodsReceipts],
  );

  const warehouseOptions = useMemo(() => {
    const plantFilter = goodsReceiptFilters.plant;
    return goodsReceipts
      .filter((document) => !plantFilter || document.plant_code === plantFilter)
      .map((document) => ({
        code: document.warehouse_code ?? "",
        name: document.warehouse_name ?? document.warehouse_code ?? "",
      }))
      .filter((warehouse) => warehouse.code)
      .filter((warehouse, index, rows) => rows.findIndex((row) => row.code === warehouse.code) === index)
      .sort((left, right) => left.code.localeCompare(right.code));
  }, [goodsReceiptFilters.plant, goodsReceipts]);

  const supplierOptions = useMemo(
    () =>
      goodsReceipts
        .map((document) => ({
          code: document.supplier_code ?? "",
          name: document.supplier_name ?? document.supplier_code ?? "",
        }))
        .filter((supplier) => supplier.code)
        .filter((supplier, index, rows) => rows.findIndex((row) => row.code === supplier.code) === index)
        .sort((left, right) => left.code.localeCompare(right.code)),
    [goodsReceipts],
  );

  const movementCodeOptions = useMemo(
    () =>
      distinctValues(
        goodsReceipts.flatMap((document) =>
          document.movement_codes.length > 0 ? document.movement_codes : ["WMSD-101"],
        ),
      ).sort((left, right) => left.localeCompare(right)),
    [goodsReceipts],
  );

  const statusOptions = useMemo(
    () => distinctValues(goodsReceipts.map((document) => document.status)).sort((left, right) => left.localeCompare(right)),
    [goodsReceipts],
  );

  const filteredGoodsReceipts = useMemo(() => {
    const search = appliedGoodsReceiptFilters.search.trim().toLowerCase();

    return goodsReceipts.filter((document) => {
      const postingDate = formatFilterDate(document.posting_date);
      const movementCodes = document.movement_codes.length > 0 ? document.movement_codes : ["WMSD-101"];

      const matchesSearch =
        !search ||
        [
          document.document_no,
          document.external_reference_no ?? "",
          document.plant_code ?? "",
          document.plant_name ?? "",
          document.warehouse_code ?? "",
          document.warehouse_name ?? "",
          document.supplier_code ?? "",
          document.supplier_name ?? "",
          document.status,
          document.material_codes.join(" "),
          movementCodes.join(" "),
        ]
          .join(" ")
          .toLowerCase()
          .includes(search);

      return (
        matchesSearch &&
        (!appliedGoodsReceiptFilters.grNo || document.document_no === appliedGoodsReceiptFilters.grNo) &&
        (!appliedGoodsReceiptFilters.postingDate || postingDate === appliedGoodsReceiptFilters.postingDate) &&
        (!appliedGoodsReceiptFilters.plant || document.plant_code === appliedGoodsReceiptFilters.plant) &&
        (!appliedGoodsReceiptFilters.warehouse || document.warehouse_code === appliedGoodsReceiptFilters.warehouse) &&
        (!appliedGoodsReceiptFilters.supplier || document.supplier_code === appliedGoodsReceiptFilters.supplier) &&
        (!appliedGoodsReceiptFilters.movementCode || movementCodes.includes(appliedGoodsReceiptFilters.movementCode)) &&
        (!appliedGoodsReceiptFilters.status || document.status === appliedGoodsReceiptFilters.status)
      );
    });
  }, [appliedGoodsReceiptFilters, goodsReceipts]);

  const goodsReceiptTotalPages = Math.max(1, Math.ceil(filteredGoodsReceipts.length / goodsReceiptPageSize));
  const currentGoodsReceiptPage = Math.min(goodsReceiptPage, goodsReceiptTotalPages);
  const goodsReceiptStartIndex = (currentGoodsReceiptPage - 1) * goodsReceiptPageSize;
  const pagedGoodsReceipts = filteredGoodsReceipts.slice(
    goodsReceiptStartIndex,
    goodsReceiptStartIndex + goodsReceiptPageSize,
  );
  const goodsReceiptShowingFrom = filteredGoodsReceipts.length === 0 ? 0 : goodsReceiptStartIndex + 1;
  const goodsReceiptShowingTo = Math.min(goodsReceiptStartIndex + goodsReceiptPageSize, filteredGoodsReceipts.length);
  const goodsReceiptActiveFilterBadges = useMemo(() => {
    const badges: string[] = [];
    const normalizedSearch = appliedGoodsReceiptFilters.search.trim();
    if (normalizedSearch) {
      badges.push(`Search: ${normalizedSearch}`);
    }
    if (appliedGoodsReceiptFilters.grNo) {
      badges.push(`GR: ${appliedGoodsReceiptFilters.grNo}`);
    }
    if (appliedGoodsReceiptFilters.postingDate) {
      badges.push(`Posting: ${appliedGoodsReceiptFilters.postingDate}`);
    }
    if (appliedGoodsReceiptFilters.plant) {
      badges.push(`Plant: ${appliedGoodsReceiptFilters.plant}`);
    }
    if (appliedGoodsReceiptFilters.warehouse) {
      badges.push(`Warehouse: ${appliedGoodsReceiptFilters.warehouse}`);
    }
    if (appliedGoodsReceiptFilters.supplier) {
      badges.push(`Supplier: ${appliedGoodsReceiptFilters.supplier}`);
    }
    if (appliedGoodsReceiptFilters.movementCode) {
      badges.push(`Movement: ${appliedGoodsReceiptFilters.movementCode}`);
    }
    if (appliedGoodsReceiptFilters.status) {
      badges.push(`Status: ${appliedGoodsReceiptFilters.status}`);
    }
    return badges;
  }, [appliedGoodsReceiptFilters]);
  const putawayTaskByItemId = useMemo(() => {
    const nextMap = new Map<string, WarehouseTaskPublic>();
    putawayTasks.forEach((task) => {
      if (task.document_item_id) {
        nextMap.set(task.document_item_id, task);
      }
    });
    return nextMap;
  }, [putawayTasks]);
  const selectedGoodsReceiptItemPutawayTask = selectedGoodsReceiptItem
    ? putawayTaskByItemId.get(selectedGoodsReceiptItem.id) ?? null
    : null;
  const selectedPendingPrintItem = selectedGoodsReceiptItem
    ? pendingPrintItems.find((item) => item.item_id === selectedGoodsReceiptItem.id) ?? null
    : null;
  const goodsReceiptLookup = useMemo(() => {
    const nextMap = new Map<string, WarehouseDocumentPublic>();
    goodsReceipts.forEach((document) => {
      nextMap.set(document.id, document);
      nextMap.set(document.document_no, document);
    });
    return nextMap;
  }, [goodsReceipts]);
  const putawayDocumentSummaries = useMemo<PutawayDocumentSummary[]>(() => {
    const grouped = new Map<string, PutawayDocumentSummary>();

    putawayTasks.forEach((task) => {
      const key = getPutawayDocumentKey(task);
      const receipt =
        (task.document_id ? goodsReceiptLookup.get(task.document_id) : null) ??
        (task.document_no ? goodsReceiptLookup.get(task.document_no) : null) ??
        null;
      const existing = grouped.get(key);
      const remainingQty = getPutawayRemainingQuantity(task);

      if (!existing) {
        grouped.set(key, {
          key,
          documentId: task.document_id,
          documentNo: task.document_no ?? task.task_no,
          postingDate: receipt?.posting_date ?? null,
          plantCode: receipt?.plant_code ?? "",
          warehouseCode: receipt?.warehouse_code ?? task.warehouse_code ?? "",
          supplierCode: receipt?.supplier_code ?? "",
          supplierName: receipt?.supplier_name ?? "",
          totalLines: 1,
          pendingQuantity: remainingQty,
          pendingQuantityUom: task.uom,
          pendingQuantityDisplay: formatQuantityDisplay(String(remainingQty), task.uom),
          status: task.status,
          tasks: [task],
        });
        return;
      }

      existing.totalLines += 1;
      existing.pendingQuantity += remainingQty;
      existing.tasks.push(task);

      if (existing.pendingQuantityUom !== task.uom) {
        existing.pendingQuantityUom = null;
      }

      existing.pendingQuantityDisplay = formatQuantityDisplay(
        String(existing.pendingQuantity),
        existing.pendingQuantityUom,
      );
    });

    return Array.from(grouped.values())
      .map((summary) => ({
        ...summary,
        status: summarizePutawayDocumentStatus(summary.tasks),
        tasks: [...summary.tasks].sort((left, right) => (left.line_no ?? 0) - (right.line_no ?? 0)),
      }))
      .sort((left, right) => {
        const leftDate = left.postingDate ?? "";
        const rightDate = right.postingDate ?? "";
        if (leftDate !== rightDate) {
          return rightDate.localeCompare(leftDate);
        }
        return left.documentNo.localeCompare(right.documentNo);
      });
  }, [goodsReceiptLookup, putawayTasks]);
  const putawaySummary = useMemo(
    () => ({
      total: putawayDocumentSummaries.length,
      open: putawayDocumentSummaries.filter((summary) => summary.status === "OPEN").length,
      inProgress: putawayDocumentSummaries.filter((summary) => summary.status === "IN_PROGRESS").length,
    }),
    [putawayDocumentSummaries],
  );
  const putawayPlantOptions = useMemo(
    () =>
      distinctValues(putawayDocumentSummaries.map((summary) => summary.plantCode).filter(Boolean)).sort((left, right) =>
        left.localeCompare(right),
      ),
    [putawayDocumentSummaries],
  );
  const putawayWarehouseOptions = useMemo(
    () =>
      distinctValues(
        putawayDocumentSummaries
          .filter((summary) => !putawayFilters.plant || summary.plantCode === putawayFilters.plant)
          .map((summary) => summary.warehouseCode)
          .filter(Boolean),
      ).sort((left, right) => left.localeCompare(right)),
    [putawayDocumentSummaries, putawayFilters.plant],
  );
  const putawayStatusOptions = useMemo(
    () =>
      distinctValues(putawayDocumentSummaries.map((summary) => summary.status)).sort((left, right) =>
        left.localeCompare(right),
      ),
    [putawayDocumentSummaries],
  );
  const filteredPutawayDocuments = useMemo(() => {
    const search = appliedPutawayFilters.search.trim().toLowerCase();

    return putawayDocumentSummaries.filter((summary) => {
      const postingDate = formatFilterDate(summary.postingDate);
      const matchesSearch =
        !search ||
        [
          summary.documentNo,
          summary.plantCode,
          summary.warehouseCode,
          summary.supplierCode,
          summary.supplierName,
          summary.status,
          summary.tasks.map((task) => `${task.material_code ?? ""} ${task.material_name ?? ""}`).join(" "),
        ]
          .join(" ")
          .toLowerCase()
          .includes(search);

      const matchesFromDate = !appliedPutawayFilters.fromDate || (!!postingDate && postingDate >= appliedPutawayFilters.fromDate);
      const matchesToDate = !appliedPutawayFilters.toDate || (!!postingDate && postingDate <= appliedPutawayFilters.toDate);

      return (
        matchesSearch &&
        (!appliedPutawayFilters.plant || summary.plantCode === appliedPutawayFilters.plant) &&
        (!appliedPutawayFilters.warehouse || summary.warehouseCode === appliedPutawayFilters.warehouse) &&
        matchesFromDate &&
        matchesToDate &&
        (!appliedPutawayFilters.status || summary.status === appliedPutawayFilters.status)
      );
    });
  }, [appliedPutawayFilters, putawayDocumentSummaries]);
  const putawayTotalPages = Math.max(1, Math.ceil(filteredPutawayDocuments.length / putawayPageSize));
  const currentPutawayPage = Math.min(putawayPage, putawayTotalPages);
  const putawayStartIndex = (currentPutawayPage - 1) * putawayPageSize;
  const pagedPutawayDocuments = filteredPutawayDocuments.slice(putawayStartIndex, putawayStartIndex + putawayPageSize);
  const putawayShowingFrom = filteredPutawayDocuments.length === 0 ? 0 : putawayStartIndex + 1;
  const putawayShowingTo = Math.min(putawayStartIndex + putawayPageSize, filteredPutawayDocuments.length);
  const putawayActiveFilterBadges = useMemo(() => {
    const badges: string[] = [];
    const normalizedSearch = appliedPutawayFilters.search.trim();
    if (normalizedSearch) {
      badges.push(`Search: ${normalizedSearch}`);
    }
    if (appliedPutawayFilters.plant) {
      badges.push(`Plant: ${appliedPutawayFilters.plant}`);
    }
    if (appliedPutawayFilters.warehouse) {
      badges.push(`Warehouse: ${appliedPutawayFilters.warehouse}`);
    }
    if (appliedPutawayFilters.fromDate) {
      badges.push(`From: ${appliedPutawayFilters.fromDate}`);
    }
    if (appliedPutawayFilters.toDate) {
      badges.push(`To: ${appliedPutawayFilters.toDate}`);
    }
    if (appliedPutawayFilters.status) {
      badges.push(`Status: ${appliedPutawayFilters.status}`);
    }
    return badges;
  }, [appliedPutawayFilters]);
  const selectedPutawayDocument = useMemo(
    () =>
      putawayDocumentSummaries.find(
        (summary) =>
          summary.key ===
          (selectedPutawayDocumentKey ?? (activePutawayTask ? getPutawayDocumentKey(activePutawayTask) : null)),
      ) ?? null,
    [activePutawayTask, putawayDocumentSummaries, selectedPutawayDocumentKey],
  );
  const selectedPutawayDocumentTasks = selectedPutawayDocument?.tasks ?? [];

  function updateGoodsReceiptFilter<K extends keyof GoodsReceiptFilters>(key: K, value: GoodsReceiptFilters[K]) {
    setGoodsReceiptFilters((current) => {
      const next: GoodsReceiptFilters = {
        ...current,
        [key]: value,
      };
      if (key === "plant") {
        next.warehouse = "";
      }
      return next;
    });
  }

  function applyGoodsReceiptFilters() {
    setAppliedGoodsReceiptFilters(goodsReceiptFilters);
    setGoodsReceiptPage(1);
  }

  function resetGoodsReceiptFilters() {
    setGoodsReceiptFilters(DEFAULT_GOODS_RECEIPT_FILTERS);
    setAppliedGoodsReceiptFilters(DEFAULT_GOODS_RECEIPT_FILTERS);
    setGoodsReceiptPage(1);
  }

  function updatePutawayFilter<K extends keyof PutawayFilters>(key: K, value: PutawayFilters[K]) {
    setPutawayFilters((current) => {
      const next: PutawayFilters = {
        ...current,
        [key]: value,
      };
      if (key === "plant") {
        next.warehouse = "";
      }
      return next;
    });
  }

  function applyPutawayFilters() {
    setAppliedPutawayFilters(putawayFilters);
    setPutawayPage(1);
  }

  function resetPutawayFilters() {
    setPutawayFilters(DEFAULT_PUTAWAY_FILTERS);
    setAppliedPutawayFilters(DEFAULT_PUTAWAY_FILTERS);
    setPutawayPage(1);
  }

  function exportGoodsReceipts() {
    const headers = [
      "GR No",
      "Posting Date",
      "Document Date",
      "Plant",
      "Warehouse",
      "Supplier",
      "PO No",
      "Total Items",
      "Open Items",
      "Total Qty",
      "Movement Codes",
      "Material Summary",
      "Status",
    ];

    const rows = filteredGoodsReceipts.map((document) => [
      document.document_no,
      formatFilterDate(document.posting_date),
      formatFilterDate(document.document_date),
      document.plant_code ?? "",
      document.warehouse_code ?? "",
      document.supplier_code ?? document.supplier_name ?? "",
      document.external_reference_no ?? "",
      document.item_count,
      document.open_item_count,
      formatQuantityDisplay(document.total_quantity, document.quantity_uom),
      document.movement_codes.join(" | "),
      document.material_codes.join(" | "),
      document.status,
    ]);

    const csv = [headers, ...rows].map((row) => row.map((cell) => escapeCsv(cell)).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `goods-receipt-list-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  function openPutawayTaskForItem(item: WarehouseDocumentItemPublic) {
    const task = putawayTaskByItemId.get(item.id);
    if (!task) {
      return;
    }
    onSelectGoodsReceiptItem(item);
    onOpenPutawayTaskPage(task);
  }

  function openPutawayDocument(summary: PutawayDocumentSummary) {
    setSelectedPutawayDocumentKey(summary.key);
    if (!activePutawayTask || getPutawayDocumentKey(activePutawayTask) !== summary.key) {
      const nextTask = summary.tasks[0] ?? null;
      if (nextTask) {
        onSelectPutawayTask(nextTask);
      }
    }
    setPutawayStage("detail");
  }

  async function openLabelPrintLines(document: WarehouseDocumentPublic) {
    const loaded = await onStartLabelPrintForDocument(document);
    if (loaded) {
      setLabelPrintStage("detail");
    }
  }

  function openReprintDetail(label: WarehouseLabelPublic) {
    onSelectLabel(label);
    setReprintStage("detail");
  }

  useEffect(() => {
    if (activePage !== "putaway" || putawayStage !== "detail") {
      return;
    }

    if (!selectedPutawayDocument) {
      if (selectedPutawayDocumentKey) {
        setPutawayStage("list");
      }
      return;
    }

    if (!activePutawayTask || getPutawayDocumentKey(activePutawayTask) !== selectedPutawayDocument.key) {
      const fallbackTask = selectedPutawayDocument.tasks[0] ?? null;
      if (fallbackTask) {
        onSelectPutawayTask(fallbackTask);
      }
    }
  }, [activePage, activePutawayTask, onSelectPutawayTask, putawayStage, selectedPutawayDocument, selectedPutawayDocumentKey]);

  return (
    <div className="desktop-stack">
      {canViewLabels && activePage === "goods-receipts" ? (
        <>
          <article className="desktop-panel gr-list-panel">
            <div className="gr-page-head">
              <div>
                <h3>Goods Receipt List</h3>
                {/* <p className="muted-copy">GR No wise list with filters, movement summary, and warehouse follow-up.</p> */}
              </div>
              <div className="panel-actions gr-page-head__actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={onOpenGoodsReceiptCreateModal}
                  disabled={!canPrintLabels || working === "goods-receipt-form-options" || working === "goods-receipt-create"}
                >
                  {working === "goods-receipt-form-options" ? "Loading..." : "Create GR"}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={onDownloadGoodsReceiptTemplate}
                  disabled={working === "goods-receipt-template"}
                >
                  {working === "goods-receipt-template" ? "Preparing..." : "Download Template"}
                </button>
                <label className="file-picker">
                  <span>{goodsReceiptImportFile?.name ?? "Choose GR Excel file"}</span>
                  <input
                    key={goodsReceiptImportInputKey}
                    type="file"
                    accept=".xlsx"
                    onChange={(event) => onGoodsReceiptImportFileChange(event.target.files?.[0] ?? null)}
                  />
                </label>
                <button
                  type="button"
                  className="primary-button"
                  onClick={onHandleImportGoodsReceipts}
                  disabled={!canPrintLabels || !goodsReceiptImportFile || working === "goods-receipt-import"}
                >
                  {working === "goods-receipt-import" ? "Importing..." : "Import GR Excel"}
                </button>
              </div>
            </div>

            {/* <div className="inline-note workspace-import-note">
              Plant, warehouse, supplier, and bin masters should already exist. Use `Create GR` for manual entry, or
              use the Excel import for bulk receipt rows. If a material code is new, fill material name and base UOM
              so the material can be created during GR creation.
            </div> */}

            <section className="gr-kpi-row" aria-label="Goods receipt summary">
              <article className="gr-kpi-card gr-kpi-card--blue">
                <span className="gr-kpi-card__icon">GR</span>
                <div>
                  <span className="gr-kpi-card__label">Total GRs</span>
                  <strong>{goodsReceiptSummary.total}</strong>
                  <small>All loaded goods receipt documents.</small>
                </div>
              </article>
              <article className="gr-kpi-card gr-kpi-card--amber">
                <span className="gr-kpi-card__icon">LB</span>
                <div>
                  <span className="gr-kpi-card__label">Pending Labels</span>
                  <strong>{goodsReceiptSummary.pendingLabels}</strong>
                  <small>Receipt lines still waiting for label print.</small>
                </div>
              </article>
              <article className="gr-kpi-card gr-kpi-card--green">
                <span className="gr-kpi-card__icon">OK</span>
                <div>
                  <span className="gr-kpi-card__label">Completed</span>
                  <strong>{goodsReceiptSummary.completed}</strong>
                  <small>GR documents already completed.</small>
                </div>
              </article>
            </section>

            <section
              className={`gr-filter-shell${isGoodsReceiptFilterOpen ? "" : " gr-filter-shell--collapsed"}`}
            >
              <div className="panel-head gr-filter-shell__head">
                <div>
                  <h3>Filters</h3>
                  <p className="muted-copy">Filter by GR number, plant, supplier, warehouse, movement, and status.</p>
                </div>
                <div className="gr-filter-shell__meta">
                  <span className="table-caption">
                    {goodsReceiptActiveFilterBadges.length > 0
                      ? `${goodsReceiptActiveFilterBadges.length} active filters`
                      : "No active filters"}
                  </span>
                  <button
                    type="button"
                    className="secondary-button secondary-button--compact gr-filter-shell__toggle"
                    onClick={() => setIsGoodsReceiptFilterOpen((current) => !current)}
                    aria-expanded={isGoodsReceiptFilterOpen}
                  >
                    {isGoodsReceiptFilterOpen ? "Collapse Filters" : "Expand Filters"}
                  </button>
                </div>
              </div>

              {isGoodsReceiptFilterOpen ? (
                <>
                  <div className="gr-filter-grid">
                    <label>
                      <span>Search</span>
                      <input
                        value={goodsReceiptFilters.search}
                        onChange={(event) => updateGoodsReceiptFilter("search", event.target.value)}
                        placeholder="Search GR No / PO No / Supplier / Material"
                      />
                    </label>
                    <label>
                      <span>GR No</span>
                      <select
                        value={goodsReceiptFilters.grNo}
                        onChange={(event) => updateGoodsReceiptFilter("grNo", event.target.value)}
                      >
                        <option value="">Select GR No</option>
                        {grNumberOptions.map((documentNo) => (
                          <option key={documentNo} value={documentNo}>
                            {documentNo}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Posting Date</span>
                      <input
                        type="date"
                        value={goodsReceiptFilters.postingDate}
                        onChange={(event) => updateGoodsReceiptFilter("postingDate", event.target.value)}
                      />
                    </label>
                    <label>
                      <span>Plant</span>
                      <select
                        value={goodsReceiptFilters.plant}
                        onChange={(event) => updateGoodsReceiptFilter("plant", event.target.value)}
                      >
                        <option value="">Select Plant</option>
                        {plantOptions.map((plant) => (
                          <option key={plant.code} value={plant.code}>
                            {plant.code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Warehouse</span>
                      <select
                        value={goodsReceiptFilters.warehouse}
                        onChange={(event) => updateGoodsReceiptFilter("warehouse", event.target.value)}
                      >
                        <option value="">Select Warehouse</option>
                        {warehouseOptions.map((warehouse) => (
                          <option key={warehouse.code} value={warehouse.code}>
                            {warehouse.code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Supplier</span>
                      <select
                        value={goodsReceiptFilters.supplier}
                        onChange={(event) => updateGoodsReceiptFilter("supplier", event.target.value)}
                      >
                        <option value="">Select Supplier</option>
                        {supplierOptions.map((supplier) => (
                          <option key={supplier.code} value={supplier.code}>
                            {supplier.code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Movement Code</span>
                      <select
                        value={goodsReceiptFilters.movementCode}
                        onChange={(event) => updateGoodsReceiptFilter("movementCode", event.target.value)}
                      >
                        <option value="">Select Movement Code</option>
                        {movementCodeOptions.map((movementCode) => (
                          <option key={movementCode} value={movementCode}>
                            {movementCode}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Status</span>
                      <select
                        value={goodsReceiptFilters.status}
                        onChange={(event) => updateGoodsReceiptFilter("status", event.target.value)}
                      >
                        <option value="">Select Status</option>
                        {statusOptions.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="gr-filter-actions">
                    <button type="button" className="primary-button" onClick={applyGoodsReceiptFilters}>
                      Apply
                    </button>
                    <button type="button" className="secondary-button" onClick={resetGoodsReceiptFilters}>
                      Reset
                    </button>
                    <button type="button" className="secondary-button" onClick={exportGoodsReceipts}>
                      Export
                    </button>
                  </div>
                </>
              ) : (
                <div className="gr-filter-summary">
                  {goodsReceiptActiveFilterBadges.length > 0 &&
                    goodsReceiptActiveFilterBadges.map((badge) => (
                      <span key={badge} className="gr-filter-summary__chip">
                        {badge}
                      </span>
                    ))}
                </div>
              )}
            </section>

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

            <section className="gr-table-shell">
              <div className="panel-head">
                <div>
                  <h3>GR List</h3>
                  <p className="muted-copy">Compact goods receipt document list for receipt review.</p>
                </div>
                <span className="table-caption">
                  Showing {goodsReceiptShowingFrom} to {goodsReceiptShowingTo} of {filteredGoodsReceipts.length} entries
                </span>
              </div>

              <div className="data-table compact-table">
                <table>
                  <thead>
                    <tr>
                      <th>GR Number</th>
                      <th>GR Date</th>
                      <th>Supplier</th>
                      <th>PO No</th>
                      <th>Total Items</th>
                      <th>Total Qty</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedGoodsReceipts.length > 0 ? (
                      pagedGoodsReceipts.map((document) => (
                        <tr
                          key={document.id}
                          className={selectedGoodsReceipt?.id === document.id ? "selected-row" : ""}
                          onClick={() => onOpenGoodsReceiptDetails(document)}
                        >
                          <td>
                            <strong>{document.document_no}</strong>
                            <div>{document.warehouse_code ?? document.plant_code ?? "Warehouse not mapped"}</div>
                          </td>
                          <td>{formatDate(document.posting_date)}</td>
                          <td>{document.supplier_name || document.supplier_code || "-"}</td>
                          <td>{document.external_reference_no ?? "-"}</td>
                          <td>{document.item_count}</td>
                          <td>{formatQuantityDisplay(document.total_quantity, document.quantity_uom)}</td>
                          <td>
                            <StatusBadge status={document.status} />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="primary-button primary-button--compact"
                              onClick={(event) => {
                                event.stopPropagation();
                                onOpenGoodsReceiptDetails(document);
                              }}
                            >
                              View Lines
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8}>No goods receipt documents match the selected filters.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="gr-table-footer">
                <label className="gr-table-footer__size">
                  <span>Show</span>
                  <select
                    value={goodsReceiptPageSize}
                    onChange={(event) => {
                      setGoodsReceiptPageSize(Number(event.target.value));
                      setGoodsReceiptPage(1);
                    }}
                  >
                    {[10, 20, 50].map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <span>entries</span>
                </label>

                <div className="gr-pagination">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setGoodsReceiptPage((current) => Math.max(1, current - 1))}
                    disabled={currentGoodsReceiptPage <= 1}
                  >
                    Previous
                  </button>
                  <span className="gr-pagination__current">
                    {currentGoodsReceiptPage} / {goodsReceiptTotalPages}
                  </span>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setGoodsReceiptPage((current) => Math.min(goodsReceiptTotalPages, current + 1))}
                    disabled={currentGoodsReceiptPage >= goodsReceiptTotalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </article>

        </>
      ) : null}

      {canViewLabels && activePage === "goods-receipts" && isGoodsReceiptDetailsOpen && selectedGoodsReceipt ? (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="goods-receipt-details-title"
        >
          <div className="modal-card goods-receipt-details-modal">
            <div className="panel-head">
              <div>
                <h3 id="goods-receipt-details-title">Goods receipt details</h3>
                <p className="muted-copy">Review the GR header and line items in one popup before editing.</p>
              </div>
              <div className="action-row modal-actions">
                {canPrintLabels ? (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => onEditGoodsReceipt(selectedGoodsReceipt)}
                    disabled={working === "goods-receipt-form-options" || working === "goods-receipt-update"}
                  >
                    Edit GR
                  </button>
                ) : null}
                <button type="button" className="ghost-button" onClick={onCloseGoodsReceiptDetails}>
                  Close
                </button>
              </div>
            </div>

            <div className="detail-stack goods-receipt-details-body">
              <div className="label-flow-card">
                <div className="label-flow-selected-grid goods-receipt-details-grid">
                  <div>
                    <span>GR No</span>
                    <strong>{selectedGoodsReceipt.document_no}</strong>
                  </div>
                  <div>
                    <span>Status</span>
                    <StatusBadge status={selectedGoodsReceipt.status} />
                  </div>
                  <div>
                    <span>Posting Date</span>
                    <strong>{formatDate(selectedGoodsReceipt.posting_date)}</strong>
                  </div>
                  <div>
                    <span>Document Date</span>
                    <strong>{formatDate(selectedGoodsReceipt.document_date)}</strong>
                  </div>
                  <div>
                    <span>Plant</span>
                    <strong>{selectedGoodsReceipt.plant_code ?? "-"}</strong>
                  </div>
                  <div>
                    <span>Warehouse</span>
                    <strong>{selectedGoodsReceipt.warehouse_code ?? "-"}</strong>
                  </div>
                  <div>
                    <span>Supplier</span>
                    <strong>{selectedGoodsReceipt.supplier_name || selectedGoodsReceipt.supplier_code || "-"}</strong>
                  </div>
                  <div>
                    <span>PO No</span>
                    <strong>{selectedGoodsReceipt.external_reference_no ?? "-"}</strong>
                  </div>
                  <div>
                    <span>Total Items</span>
                    <strong>{selectedGoodsReceipt.item_count}</strong>
                  </div>
                  <div>
                    <span>Total Qty</span>
                    <strong>{formatQuantityDisplay(selectedGoodsReceipt.total_quantity, selectedGoodsReceipt.quantity_uom)}</strong>
                  </div>
                </div>

                {selectedGoodsReceipt.remarks ? (
                  <div className="inline-note">{selectedGoodsReceipt.remarks}</div>
                ) : null}
              </div>

              <div className="label-flow-card">
                <div className="panel-head panel-head--compact">
                  <div>
                    <h3>GR Line Items</h3>
                    <p className="muted-copy">Select a line to inspect its detailed values.</p>
                  </div>
                  <span className="table-caption">{goodsReceiptItems.length} loaded line(s)</span>
                </div>

                <div className="data-table compact-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Line</th>
                        <th>Material</th>
                        <th>Batch / SU</th>
                        <th>Receiving Bin</th>
                        <th>Quantity</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {goodsReceiptItems.length > 0 ? (
                        goodsReceiptItems.map((item) => (
                          <tr
                            key={item.id}
                            className={selectedGoodsReceiptItem?.id === item.id ? "selected-row" : ""}
                            onClick={() => onSelectGoodsReceiptItem(item)}
                          >
                            <td>{item.line_no}</td>
                            <td>
                              <strong>{item.material_code}</strong>
                              <div>{item.material_name}</div>
                            </td>
                            <td>{item.batch_code ?? item.su_no ?? "-"}</td>
                            <td>{item.from_bin_code ?? "-"}</td>
                            <td>{formatItemQuantity(item)}</td>
                            <td><StatusBadge status={item.status} /></td>
                            <td>
                              <button
                                type="button"
                                className="secondary-button secondary-button--compact"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onSelectGoodsReceiptItem(item);
                                }}
                              >
                                Select
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7}>No GR line items are available for this document.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedGoodsReceiptItem ? (
                <div className="label-flow-card">
                  <div className="panel-head panel-head--compact">
                    <div>
                      <h3>Selected Line</h3>
                      <p className="muted-copy">Detailed values for the currently selected GR line.</p>
                    </div>
                    <span className={managementTypeClassName(selectedGoodsReceiptItem)}>
                      {managementTypeLabel(selectedGoodsReceiptItem)}
                    </span>
                  </div>

                  <div className="label-flow-selected-grid">
                    <div>
                      <span>Material Code</span>
                      <strong>{selectedGoodsReceiptItem.material_code}</strong>
                    </div>
                    <div>
                      <span>Material Name</span>
                      <strong>{selectedGoodsReceiptItem.material_name}</strong>
                    </div>
                    <div>
                      <span>Movement Code</span>
                      <strong>{selectedGoodsReceiptItem.movement_code ?? "-"}</strong>
                    </div>
                    <div>
                      <span>Quantity</span>
                      <strong>{formatItemQuantity(selectedGoodsReceiptItem)}</strong>
                    </div>
                    <div>
                      <span>Batch Code</span>
                      <strong>{selectedGoodsReceiptItem.batch_code ?? "-"}</strong>
                    </div>
                    <div>
                      <span>Storage Unit</span>
                      <strong>{selectedGoodsReceiptItem.su_no ?? "-"}</strong>
                    </div>
                    <div>
                      <span>Receiving Bin</span>
                      <strong>{selectedGoodsReceiptItem.from_bin_code ?? "-"}</strong>
                    </div>
                    <div>
                      <span>Item Text</span>
                      <strong>{selectedGoodsReceiptItem.item_text ?? "-"}</strong>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {canViewLabels && activePage === "label-print" ? (
        labelPrintStage === "list" ? (
          <article className="desktop-panel gr-list-panel">
            <div className="gr-page-head">
              <div>
                <h3>Label Print GR List</h3>
                <p className="muted-copy">Open the GR list first, then use `View Lines` to continue into label printing.</p>
              </div>
              <div className="panel-actions gr-page-head__actions">
                <span className="table-caption">Pending queue: {pendingPrintItems.length}</span>
              </div>
            </div>

            <div className="inline-note workspace-import-note">
              First select the required goods receipt document. After that, click `View Lines` to open the label print
              process for that GR.
            </div>

            <section className="gr-kpi-row" aria-label="Label print GR summary">
              <article className="gr-kpi-card gr-kpi-card--blue">
                <span className="gr-kpi-card__icon">GR</span>
                <div>
                  <span className="gr-kpi-card__label">Total GRs</span>
                  <strong>{goodsReceiptSummary.total}</strong>
                  <small>All loaded goods receipt documents.</small>
                </div>
              </article>
              <article className="gr-kpi-card gr-kpi-card--amber">
                <span className="gr-kpi-card__icon">LB</span>
                <div>
                  <span className="gr-kpi-card__label">Pending Labels</span>
                  <strong>{goodsReceiptSummary.pendingLabels}</strong>
                  <small>Receipt lines still waiting for label print.</small>
                </div>
              </article>
              <article className="gr-kpi-card gr-kpi-card--green">
                <span className="gr-kpi-card__icon">OK</span>
                <div>
                  <span className="gr-kpi-card__label">Completed</span>
                  <strong>{goodsReceiptSummary.completed}</strong>
                  <small>GR documents already completed.</small>
                </div>
              </article>
            </section>

            <section
              className={`gr-filter-shell${isGoodsReceiptFilterOpen ? "" : " gr-filter-shell--collapsed"}`}
            >
              <div className="panel-head gr-filter-shell__head">
                <div>
                  <h3>Filters</h3>
                  <p className="muted-copy">Filter the GR list before opening the label print line-item screen.</p>
                </div>
                <div className="gr-filter-shell__meta">
                  <span className="table-caption">
                    {goodsReceiptActiveFilterBadges.length > 0
                      ? `${goodsReceiptActiveFilterBadges.length} active filters`
                      : "No active filters"}
                  </span>
                  <button
                    type="button"
                    className="secondary-button secondary-button--compact gr-filter-shell__toggle"
                    onClick={() => setIsGoodsReceiptFilterOpen((current) => !current)}
                    aria-expanded={isGoodsReceiptFilterOpen}
                  >
                    {isGoodsReceiptFilterOpen ? "Collapse Filters" : "Expand Filters"}
                  </button>
                </div>
              </div>

              {isGoodsReceiptFilterOpen ? (
                <>
                  <div className="gr-filter-grid">
                    <label>
                      <span>Search</span>
                      <input
                        value={goodsReceiptFilters.search}
                        onChange={(event) => updateGoodsReceiptFilter("search", event.target.value)}
                        placeholder="Search GR No / PO No / Supplier / Material"
                      />
                    </label>
                    <label>
                      <span>GR No</span>
                      <select
                        value={goodsReceiptFilters.grNo}
                        onChange={(event) => updateGoodsReceiptFilter("grNo", event.target.value)}
                      >
                        <option value="">Select GR No</option>
                        {grNumberOptions.map((documentNo) => (
                          <option key={documentNo} value={documentNo}>
                            {documentNo}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Posting Date</span>
                      <input
                        type="date"
                        value={goodsReceiptFilters.postingDate}
                        onChange={(event) => updateGoodsReceiptFilter("postingDate", event.target.value)}
                      />
                    </label>
                    <label>
                      <span>Plant</span>
                      <select
                        value={goodsReceiptFilters.plant}
                        onChange={(event) => updateGoodsReceiptFilter("plant", event.target.value)}
                      >
                        <option value="">Select Plant</option>
                        {plantOptions.map((plant) => (
                          <option key={plant.code} value={plant.code}>
                            {plant.code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Warehouse</span>
                      <select
                        value={goodsReceiptFilters.warehouse}
                        onChange={(event) => updateGoodsReceiptFilter("warehouse", event.target.value)}
                      >
                        <option value="">Select Warehouse</option>
                        {warehouseOptions.map((warehouse) => (
                          <option key={warehouse.code} value={warehouse.code}>
                            {warehouse.code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Supplier</span>
                      <select
                        value={goodsReceiptFilters.supplier}
                        onChange={(event) => updateGoodsReceiptFilter("supplier", event.target.value)}
                      >
                        <option value="">Select Supplier</option>
                        {supplierOptions.map((supplier) => (
                          <option key={supplier.code} value={supplier.code}>
                            {supplier.code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Movement Code</span>
                      <select
                        value={goodsReceiptFilters.movementCode}
                        onChange={(event) => updateGoodsReceiptFilter("movementCode", event.target.value)}
                      >
                        <option value="">Select Movement Code</option>
                        {movementCodeOptions.map((movementCode) => (
                          <option key={movementCode} value={movementCode}>
                            {movementCode}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Status</span>
                      <select
                        value={goodsReceiptFilters.status}
                        onChange={(event) => updateGoodsReceiptFilter("status", event.target.value)}
                      >
                        <option value="">Select Status</option>
                        {statusOptions.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="gr-filter-actions">
                    <button type="button" className="primary-button" onClick={applyGoodsReceiptFilters}>
                      Apply
                    </button>
                    <button type="button" className="secondary-button" onClick={resetGoodsReceiptFilters}>
                      Reset
                    </button>
                    <button type="button" className="secondary-button" onClick={exportGoodsReceipts}>
                      Export
                    </button>
                  </div>
                </>
              ) : (
                <div className="gr-filter-summary">
                  {goodsReceiptActiveFilterBadges.length > 0 ? (
                    goodsReceiptActiveFilterBadges.map((badge) => (
                      <span key={badge} className="gr-filter-summary__chip">
                        {badge}
                      </span>
                    ))
                  ) : (
                    <span className="muted-copy"></span>
                  )}
                </div>
              )}
            </section>

            <section className="gr-table-shell">
              <div className="panel-head">
                <div>
                  <h3>GR List</h3>
                  <p className="muted-copy">Choose the GR document that should move into the label print process.</p>
                </div>
                <span className="table-caption">
                  Showing {goodsReceiptShowingFrom} to {goodsReceiptShowingTo} of {filteredGoodsReceipts.length} entries
                </span>
              </div>

              <div className="data-table compact-table">
                <table>
                  <thead>
                    <tr>
                      <th>GR Number</th>
                      <th>GR Date</th>
                      <th>Supplier</th>
                      <th>Total Items</th>
                      <th>Total Qty</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedGoodsReceipts.length > 0 ? (
                      pagedGoodsReceipts.map((document) => (
                        <tr
                          key={document.id}
                          className={selectedGoodsReceipt?.id === document.id ? "selected-row" : ""}
                          onClick={() => {
                            void onHandleOpenGoodsReceipt(document);
                          }}
                        >
                          <td>
                            <strong>{document.document_no}</strong>
                            <div>{document.warehouse_code ?? document.plant_code ?? "Warehouse not mapped"}</div>
                          </td>
                          <td>{formatDate(document.posting_date)}</td>
                          <td>{document.supplier_name || document.supplier_code || "-"}</td>
                          <td>{document.item_count}</td>
                          <td>{formatQuantityDisplay(document.total_quantity, document.quantity_uom)}</td>
                          <td>
                            <StatusBadge status={document.status} />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="primary-button primary-button--compact"
                              onClick={(event) => {
                                event.stopPropagation();
                                void openLabelPrintLines(document);
                              }}
                            >
                              View Lines
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7}>No goods receipt documents match the selected filters.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="gr-table-footer">
                <label className="gr-table-footer__size">
                  <span>Show</span>
                  <select
                    value={goodsReceiptPageSize}
                    onChange={(event) => {
                      setGoodsReceiptPageSize(Number(event.target.value));
                      setGoodsReceiptPage(1);
                    }}
                  >
                    {[10, 20, 50].map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <span>entries</span>
                </label>

                <div className="gr-pagination">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setGoodsReceiptPage((current) => Math.max(1, current - 1))}
                    disabled={currentGoodsReceiptPage <= 1}
                  >
                    Previous
                  </button>
                  <span className="gr-pagination__current">
                    {currentGoodsReceiptPage} / {goodsReceiptTotalPages}
                  </span>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setGoodsReceiptPage((current) => Math.min(goodsReceiptTotalPages, current + 1))}
                    disabled={currentGoodsReceiptPage >= goodsReceiptTotalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </article>
        ) : (
          <article className="desktop-panel label-flow-panel">
            <div className="panel-head">
              <div>
                <h3>Label Print</h3>
                <p className="muted-copy">Review GR line items, then start label printing for the chosen material.</p>
              </div>
              <div className="panel-actions">
                <span className="table-caption">{selectedGoodsReceipt?.document_no ?? "No GR selected"}</span>
                <button
                  type="button"
                  className="secondary-button secondary-button--compact"
                  onClick={() => setLabelPrintStage("list")}
                >
                  Back to GR List
                </button>
              </div>
            </div>

            <div className="label-flow-layout">
              <section className="label-flow-main">
                <div className="label-flow-card">
                  <div className="panel-head panel-head--compact">
                    <div>
                      <h3>GR Line Items</h3>
                      <p className="muted-copy">Choose the material line that should enter the label print process.</p>
                    </div>
                    <span className="table-caption">{selectedGoodsReceipt?.document_no ?? "No GR selected"}</span>
                  </div>

                  <div className="data-table compact-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Line</th>
                          <th>Material</th>
                          <th>Management Type</th>
                          <th>Open Qty</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {goodsReceiptItems.length > 0 ? (
                          goodsReceiptItems.map((item) => (
                            <tr
                              key={item.id}
                              className={selectedGoodsReceiptItem?.id === item.id ? "selected-row" : ""}
                              onClick={() => onSelectGoodsReceiptItem(item)}
                            >
                              <td>{item.line_no}</td>
                              <td>
                                <strong>{item.material_code}</strong>
                                <div>{item.material_name}</div>
                              </td>
                              <td>
                                <span className={managementTypeClassName(item)}>{managementTypeLabel(item)}</span>
                              </td>
                              <td>{formatItemQuantity(item)}</td>
                              <td>
                                <button
                                  type="button"
                                  className="secondary-button secondary-button--compact"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    onSelectGoodsReceiptItem(item);
                                  }}
                                >
                                  Select
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5}>No GR lines are loaded for label printing yet.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {selectedGoodsReceiptItem ? (
                  <div className="label-flow-card">
                    <div className="panel-head panel-head--compact">
                      <div>
                        <h3>Selected Line</h3>
                        <p className="muted-copy">Review the selected GR line before opening the print preview.</p>
                      </div>
                      <span className={managementTypeClassName(selectedGoodsReceiptItem)}>
                        {managementTypeLabel(selectedGoodsReceiptItem)}
                      </span>
                    </div>

                    <div className="label-flow-selected-grid">
                      <div>
                        <span>Material Code</span>
                        <strong>{selectedGoodsReceiptItem.material_code}</strong>
                      </div>
                      <div>
                        <span>Description</span>
                        <strong>{selectedGoodsReceiptItem.material_name}</strong>
                      </div>
                      <div>
                        <span>UOM</span>
                        <strong>{selectedGoodsReceiptItem.uom}</strong>
                      </div>
                      <div>
                        <span>Open Quantity</span>
                        <strong>{formatItemQuantity(selectedGoodsReceiptItem)}</strong>
                      </div>
                      <div>
                        <span>GR No</span>
                        <strong>{selectedGoodsReceipt?.document_no ?? selectedGoodsReceiptItem.document_no ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Batch / SU</span>
                        <strong>{selectedGoodsReceiptItem.batch_code ?? selectedGoodsReceiptItem.su_no ?? "-"}</strong>
                      </div>
                    </div>

                    <div className="inline-note">
                      {selectedGoodsReceiptItem.is_serial_managed
                        ? "This material is serial-managed. The current print flow prints labels for the selected GR line by copy count."
                        : selectedGoodsReceiptItem.is_batch_managed
                          ? "This material is batch-managed. Print the required batch label copies from the selected GR line."
                          : "This material is standard managed. Print labels from the selected GR line as needed."}
                    </div>
                  </div>
                ) : (
                  <div className="label-flow-card label-flow-card--empty">
                    <p className="muted-copy">Select a GR line item to start the label print process.</p>
                  </div>
                )}
              </section>

              <aside className="label-flow-sidebar">
                <div className="label-flow-card">
                  <div className="panel-head panel-head--compact">
                    <div>
                      <h3>Print Summary</h3>
                      <p className="muted-copy">Printer settings and preview for the selected GR line.</p>
                    </div>
                  </div>

                  {printTarget ? (
                    <div className="detail-stack">
                      <div className="label-summary-grid">
                        <div>
                          <span>GR No</span>
                          <strong>{printTarget.documentNo}</strong>
                        </div>
                        <div>
                          <span>Material</span>
                          <strong>{printTarget.materialCode}</strong>
                          <small>{printTarget.materialName}</small>
                        </div>
                        <div>
                          <span>Management</span>
                          <strong>{selectedGoodsReceiptItem ? managementTypeLabel(selectedGoodsReceiptItem) : "-"}</strong>
                        </div>
                        <div>
                          <span>Open Qty</span>
                          <strong>{selectedGoodsReceiptItem ? formatItemQuantity(selectedGoodsReceiptItem) : "-"}</strong>
                        </div>
                        <div>
                          <span>Printed Labels</span>
                          <strong>{selectedPendingPrintItem?.printed_labels ?? 0}</strong>
                        </div>
                      </div>

                      {!canPrintLabels ? (
                        <div className="inline-note">
                          This user can view the print queue but does not have `warehouse_ops.labels.print` permission.
                        </div>
                      ) : null}

                      <div className="form-grid">
                        <label>
                          <span>Copies</span>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={printCopies}
                            onChange={(event) => onSelectPrintCopies(Number(event.target.value))}
                          />
                        </label>
                        <label>
                          <span>Printer Name</span>
                          <input
                            value={printerName}
                            onChange={(event) => onSelectPrinterName(event.target.value)}
                            placeholder="Optional printer mapping"
                          />
                        </label>
                      </div>

                      <div className="label-preview-card">
                        <div className="label-preview-card__head">
                          <strong>Label Preview</strong>
                          <span>{selectedGoodsReceiptItem?.is_serial_managed ? "Serial label" : "Material label"}</span>
                        </div>
                        <div className="label-preview-card__body">
                          <span>Material</span>
                          <strong>{printTarget.materialCode}</strong>
                          <small>{printTarget.materialName}</small>
                          <span>GR No</span>
                          <strong>{printTarget.documentNo}</strong>
                          <span>Quantity / UOM</span>
                          <strong>
                            {printTarget.quantity} {printTarget.uom}
                          </strong>
                        </div>
                      </div>

                      <div className="action-row">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={onOpenLabelPreview}
                          disabled={working === "print-labels" || !canPrintLabels}
                        >
                          {printCopies > 1 ? `Print ${printCopies} Labels` : "Print Label"}
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setLabelPrintStage("list")}
                        >
                          Choose Another GR
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="muted-copy">Select a GR line from the left panel to prepare the label print summary.</p>
                  )}
                </div>
              </aside>
            </div>
          </article>
        )
      ) : null}

      {canReprintLabels && activePage === "reprint" ? (
        reprintStage === "list" ? (
          <article className="desktop-panel gr-list-panel">
            <div className="gr-page-head">
              <div>
                <h3>Label Reprint List</h3>
                <p className="muted-copy">Open the printed label list first, then use `View Reprint` to continue.</p>
              </div>
              <div className="panel-actions gr-page-head__actions">
                <span className="table-caption">Controlled reprint queue</span>
              </div>
            </div>

            <div className="inline-note workspace-import-note">
              Select the required printed label and then open the reprint screen to capture the reason and copies.
            </div>

            <section className="gr-kpi-row" aria-label="Label reprint summary">
              <article className="gr-kpi-card gr-kpi-card--blue">
                <span className="gr-kpi-card__icon">LB</span>
                <div>
                  <span className="gr-kpi-card__label">Total Labels</span>
                  <strong>{reprintSummary.total}</strong>
                  <small>All printed labels available for review.</small>
                </div>
              </article>
              <article className="gr-kpi-card gr-kpi-card--amber">
                <span className="gr-kpi-card__icon">RP</span>
                <div>
                  <span className="gr-kpi-card__label">Reprinted</span>
                  <strong>{reprintSummary.reprinted}</strong>
                  <small>Labels already printed more than once.</small>
                </div>
              </article>
              <article className="gr-kpi-card gr-kpi-card--green">
                <span className="gr-kpi-card__icon">OK</span>
                <div>
                  <span className="gr-kpi-card__label">Active</span>
                  <strong>{reprintSummary.active}</strong>
                  <small>Labels currently marked active.</small>
                </div>
              </article>
            </section>

            <section className="gr-table-shell">
              <div className="panel-head">
                <div>
                  <h3>Printed Label List</h3>
                  <p className="muted-copy">Choose the label that needs a controlled reprint request.</p>
                </div>
                <span className="table-caption">{labels.length} labels loaded</span>
              </div>

              <div className="data-table compact-table">
                <table>
                  <thead>
                    <tr>
                      <th>Label No</th>
                      <th>GR No</th>
                      <th>Material</th>
                      <th>Batch / SU</th>
                      <th>Printed</th>
                      <th>Last Printed</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {labels.length > 0 ? (
                      labels.map((label) => (
                        <tr
                          key={label.id}
                          className={selectedLabel?.id === label.id ? "selected-row" : ""}
                          onClick={() => onSelectLabel(label)}
                        >
                          <td>
                            <strong>{label.label_no}</strong>
                          </td>
                          <td>{label.document_no ?? "-"}</td>
                          <td>
                            <strong>{label.material_code}</strong>
                            <div>{label.material_name}</div>
                          </td>
                          <td>{label.batch_code ?? label.su_no ?? "-"}</td>
                          <td>{label.print_count}</td>
                          <td>{formatDate(label.last_printed_at)}</td>
                          <td>
                            <StatusBadge status={label.status} />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="primary-button primary-button--compact"
                              onClick={(event) => {
                                event.stopPropagation();
                                openReprintDetail(label);
                              }}
                            >
                              View Reprint
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8}>No printed labels are available for reprint.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </article>
        ) : (
          <article className="desktop-panel label-flow-panel">
            <div className="panel-head">
              <div>
                <h3>Label Reprint</h3>
                <p className="muted-copy">Capture the reason and copies before submitting the controlled reprint.</p>
              </div>
              <div className="panel-actions">
                <span className="table-caption">{selectedLabel?.label_no ?? "No label selected"}</span>
                <button
                  type="button"
                  className="secondary-button secondary-button--compact"
                  onClick={() => setReprintStage("list")}
                >
                  Back to Label List
                </button>
              </div>
            </div>

            <div className="label-flow-layout">
              <section className="label-flow-main">
                <div className="label-flow-card">
                  <div className="panel-head panel-head--compact">
                    <div>
                      <h3>Selected Label</h3>
                      <p className="muted-copy">Review the printed label details before submitting the reprint request.</p>
                    </div>
                    {selectedLabel ? <StatusBadge status={selectedLabel.status} /> : null}
                  </div>

                  {selectedLabel ? (
                    <>
                      <div className="label-flow-selected-grid">
                        <div>
                          <span>Label No</span>
                          <strong>{selectedLabel.label_no}</strong>
                        </div>
                        <div>
                          <span>GR No</span>
                          <strong>{selectedLabel.document_no ?? "-"}</strong>
                        </div>
                        <div>
                          <span>Material</span>
                          <strong>{selectedLabel.material_code}</strong>
                        </div>
                        <div>
                          <span>Description</span>
                          <strong>{selectedLabel.material_name}</strong>
                        </div>
                        <div>
                          <span>Quantity / UOM</span>
                          <strong>
                            {selectedLabel.quantity} {selectedLabel.uom}
                          </strong>
                        </div>
                        <div>
                          <span>Batch / SU</span>
                          <strong>{selectedLabel.batch_code ?? selectedLabel.su_no ?? "-"}</strong>
                        </div>
                        <div>
                          <span>Printed Count</span>
                          <strong>{selectedLabel.print_count}</strong>
                        </div>
                        <div>
                          <span>Last Printed</span>
                          <strong>{formatDate(selectedLabel.last_printed_at)}</strong>
                        </div>
                      </div>

                      <div className="inline-note">
                        Use reprint only when the original label is missing, damaged, unreadable, or otherwise unusable.
                      </div>
                    </>
                  ) : (
                    <div className="label-flow-card label-flow-card--empty">
                      <p className="muted-copy">Choose a label from the list to open the reprint screen.</p>
                    </div>
                  )}
                </div>
              </section>

              <aside className="label-flow-sidebar">
                <div className="label-flow-card">
                  <div className="panel-head panel-head--compact">
                    <div>
                      <h3>Reprint Request</h3>
                      <p className="muted-copy">Reason and quantity for the requested reprint batch.</p>
                    </div>
                  </div>

                  {selectedLabel ? (
                    <div className="detail-stack">
                      <div className="label-summary-grid">
                        <div>
                          <span>Label No</span>
                          <strong>{selectedLabel.label_no}</strong>
                        </div>
                        <div>
                          <span>Document</span>
                          <strong>{selectedLabel.document_no ?? "-"}</strong>
                        </div>
                        <div>
                          <span>Status</span>
                          <strong>{selectedLabel.status}</strong>
                        </div>
                        <div>
                          <span>Last Reason</span>
                          <strong>{selectedLabel.last_reprint_reason ?? "-"}</strong>
                        </div>
                      </div>

                      <div className="form-grid">
                        <label className="full-span">
                          <span>Reason</span>
                          <textarea
                            rows={4}
                            value={reprintReason}
                            onChange={(event) => onReprintReasonChange(event.target.value)}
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
                            onChange={(event) => onReprintCopiesChange(Number(event.target.value))}
                          />
                        </label>
                      </div>

                      <div className="action-row">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={onHandleReprintLabel}
                          disabled={working === "reprint-label" || !reprintReason.trim()}
                        >
                          {working === "reprint-label" ? "Submitting..." : "Reprint Label"}
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setReprintStage("list")}
                        >
                          Choose Another Label
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="muted-copy">Select a label from the list to prepare the reprint request.</p>
                  )}
                </div>
              </aside>
            </div>
          </article>
        )
      ) : null}

      {canViewTasks && activePage === "putaway" ? (
        putawayStage === "list" ? (
          <article className="desktop-panel gr-list-panel putaway-list-panel">
            <div className="gr-page-head">
              <div>
                <h3>GR List for Putaway</h3>
                <p className="muted-copy">Open Putaway, review the GR list, then click `View` on the required GR.</p>
              </div>
              <div className="panel-actions gr-page-head__actions">
                <span className="table-caption">{putawayTasks.length} GR lines awaiting bin allocation</span>
              </div>
            </div>

            <div className="inline-note workspace-import-note">
              Step 1: choose the required GR. Step 2: open the GR detail and complete putaway for the selected
              material line.
            </div>

            <section className="gr-kpi-row" aria-label="Putaway GR summary">
              <article className="gr-kpi-card gr-kpi-card--blue">
                <span className="gr-kpi-card__icon">GR</span>
                <div>
                  <span className="gr-kpi-card__label">Total GRs</span>
                  <strong>{putawaySummary.total}</strong>
                  <small>Goods receipts with open putaway tasks.</small>
                </div>
              </article>
              <article className="gr-kpi-card gr-kpi-card--amber">
                <span className="gr-kpi-card__icon">IP</span>
                <div>
                  <span className="gr-kpi-card__label">In Progress</span>
                  <strong>{putawaySummary.inProgress}</strong>
                  <small>GRs already started for bin allocation.</small>
                </div>
              </article>
              <article className="gr-kpi-card gr-kpi-card--green">
                <span className="gr-kpi-card__icon">OP</span>
                <div>
                  <span className="gr-kpi-card__label">Open</span>
                  <strong>{putawaySummary.open}</strong>
                  <small>GRs still waiting to start putaway.</small>
                </div>
              </article>
            </section>

            <section className={`gr-filter-shell${isPutawayFilterOpen ? "" : " gr-filter-shell--collapsed"}`}>
              <div className="panel-head gr-filter-shell__head">
                <div>
                  <h3>Filters</h3>
                  <p className="muted-copy">Filter by plant, warehouse, posting date range, status, and GR search.</p>
                </div>
                <div className="gr-filter-shell__meta">
                  <span className="table-caption">
                    {putawayActiveFilterBadges.length > 0
                      ? `${putawayActiveFilterBadges.length} active filters`
                      : "No active filters"}
                  </span>
                  <button
                    type="button"
                    className="secondary-button secondary-button--compact gr-filter-shell__toggle"
                    onClick={() => setIsPutawayFilterOpen((current) => !current)}
                    aria-expanded={isPutawayFilterOpen}
                  >
                    {isPutawayFilterOpen ? "Collapse Filters" : "Expand Filters"}
                  </button>
                </div>
              </div>

              {isPutawayFilterOpen ? (
                <>
                  <div className="gr-filter-grid">
                    <label>
                      <span>Plant</span>
                      <select
                        value={putawayFilters.plant}
                        onChange={(event) => updatePutawayFilter("plant", event.target.value)}
                      >
                        <option value="">All plants</option>
                        {putawayPlantOptions.map((plantCode) => (
                          <option key={plantCode} value={plantCode}>
                            {plantCode}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Warehouse</span>
                      <select
                        value={putawayFilters.warehouse}
                        onChange={(event) => updatePutawayFilter("warehouse", event.target.value)}
                      >
                        <option value="">All warehouses</option>
                        {putawayWarehouseOptions.map((warehouseCode) => (
                          <option key={warehouseCode} value={warehouseCode}>
                            {warehouseCode}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>From Date</span>
                      <input
                        type="date"
                        value={putawayFilters.fromDate}
                        onChange={(event) => updatePutawayFilter("fromDate", event.target.value)}
                      />
                    </label>
                    <label>
                      <span>To Date</span>
                      <input
                        type="date"
                        value={putawayFilters.toDate}
                        onChange={(event) => updatePutawayFilter("toDate", event.target.value)}
                      />
                    </label>
                    <label>
                      <span>Status</span>
                      <select
                        value={putawayFilters.status}
                        onChange={(event) => updatePutawayFilter("status", event.target.value)}
                      >
                        <option value="">All</option>
                        {putawayStatusOptions.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="full-span">
                      <span>Search</span>
                      <input
                        value={putawayFilters.search}
                        onChange={(event) => updatePutawayFilter("search", event.target.value)}
                        placeholder="Search GR number, supplier, or material"
                      />
                    </label>
                  </div>

                  <div className="gr-filter-actions">
                    <button type="button" className="primary-button" onClick={applyPutawayFilters}>
                      Search
                    </button>
                    <button type="button" className="secondary-button" onClick={resetPutawayFilters}>
                      Reset
                    </button>
                  </div>
                </>
              ) : (
                <div className="gr-filter-summary">
                  {putawayActiveFilterBadges.length > 0 ? (
                    putawayActiveFilterBadges.map((badge) => (
                      <span key={badge} className="gr-filter-summary__chip">
                        {badge}
                      </span>
                    ))
                  ) : (
                    <span className="muted-copy">All putaway GR documents are currently visible.</span>
                  )}
                </div>
              )}
            </section>

            <section className="gr-table-shell">
              <div className="panel-head">
                <div>
                  <h3>GR List</h3>
                  <p className="muted-copy">Select a GR to review its pending putaway lines.</p>
                </div>
                <span className="table-caption">
                  Showing {putawayShowingFrom} to {putawayShowingTo} of {filteredPutawayDocuments.length} entries
                </span>
              </div>

              <div className="data-table compact-table">
                <table>
                  <thead>
                    <tr>
                      <th>GR Number</th>
                      <th>GR Date</th>
                      <th>Supplier</th>
                      <th>Total Lines</th>
                      <th>Pending Putaway Qty</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedPutawayDocuments.length > 0 ? (
                      pagedPutawayDocuments.map((summary) => (
                        <tr
                          key={summary.key}
                          className={selectedPutawayDocumentKey === summary.key ? "selected-row" : ""}
                          onClick={() => setSelectedPutawayDocumentKey(summary.key)}
                        >
                          <td>
                            <strong>{summary.documentNo}</strong>
                            <div>{summary.warehouseCode || "Warehouse not mapped"}</div>
                          </td>
                          <td>{formatDate(summary.postingDate)}</td>
                          <td>{summary.supplierName || summary.supplierCode || "-"}</td>
                          <td>{summary.totalLines}</td>
                          <td>{summary.pendingQuantityDisplay}</td>
                          <td>
                            <StatusBadge status={summary.status} />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="primary-button primary-button--compact"
                              onClick={(event) => {
                                event.stopPropagation();
                                openPutawayDocument(summary);
                              }}
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7}>No putaway GR documents match the selected filters.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="gr-table-footer">
                <label className="gr-table-footer__size">
                  <span>Show</span>
                  <select
                    value={putawayPageSize}
                    onChange={(event) => {
                      setPutawayPageSize(Number(event.target.value));
                      setPutawayPage(1);
                    }}
                  >
                    {[5, 10, 20].map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <span>entries</span>
                </label>

                <div className="gr-pagination">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setPutawayPage((current) => Math.max(1, current - 1))}
                    disabled={currentPutawayPage <= 1}
                  >
                    Previous
                  </button>
                  <span className="gr-pagination__current">
                    {currentPutawayPage} / {putawayTotalPages}
                  </span>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setPutawayPage((current) => Math.min(putawayTotalPages, current + 1))}
                    disabled={currentPutawayPage >= putawayTotalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </article>
        ) : (
          <article className="desktop-panel label-flow-panel putaway-flow-panel">
            <div className="putaway-detail-head">
              <div className="putaway-detail-heading-row">
                <span className="putaway-detail-step-chip">Page 2</span>
                <h3>Putaway - {selectedPutawayDocument?.documentNo ?? "Select GR"}</h3>
              </div>
              <div className="putaway-detail-breadcrumbs">
                <span>Warehouse</span>
                <span>/</span>
                <span>Putaway</span>
                <span>/</span>
                <strong>{selectedPutawayDocument?.documentNo ?? "Select GR"}</strong>
              </div>
              <button
                type="button"
                className="secondary-button secondary-button--compact putaway-back-button"
                onClick={() => setPutawayStage("list")}
              >
                Back to GR List
              </button>
            </div>

            {selectedPutawayDocument ? (
              <div className="putaway-summary-strip">
                <div className="putaway-summary-strip__cell">
                  <span>GR Number</span>
                  <strong>{selectedPutawayDocument.documentNo}</strong>
                </div>
                <div className="putaway-summary-strip__cell">
                  <span>GR Date</span>
                  <strong>{formatDate(selectedPutawayDocument.postingDate)}</strong>
                </div>
                <div className="putaway-summary-strip__cell">
                  <span>Supplier</span>
                  <strong>{selectedPutawayDocument.supplierName || selectedPutawayDocument.supplierCode || "-"}</strong>
                </div>
                <div className="putaway-summary-strip__cell">
                  <span>Plant</span>
                  <strong>{selectedPutawayDocument.plantCode || "-"}</strong>
                </div>
                <div className="putaway-summary-strip__cell">
                  <span>Warehouse</span>
                  <strong>{selectedPutawayDocument.warehouseCode || "-"}</strong>
                </div>
                <div className="putaway-summary-strip__cell">
                  <span>Total Lines</span>
                  <strong>{selectedPutawayDocument.totalLines}</strong>
                </div>
                <div className="putaway-summary-strip__cell">
                  <span>Remaining Qty</span>
                  <strong>{selectedPutawayDocument.pendingQuantityDisplay}</strong>
                </div>
              </div>
            ) : (
              <div className="putaway-summary-strip putaway-summary-strip--empty">
                <p className="muted-copy">Open a GR from the list first.</p>
              </div>
            )}

            <div className="putaway-direct-shell">
              <div className="label-flow-card putaway-flow-card putaway-action-card putaway-action-card--wide">
                <div className="panel-head panel-head--compact">
                  <div>
                    <h3>Putaway Action Panel</h3>
                  </div>
                  {activePutawayTask ? <StatusBadge status={activePutawayTask.status} /> : null}
                </div>

                {selectedPutawayDocumentTasks.length > 1 ? (
                  <label className="putaway-line-select">
                    <span>Material Line</span>
                    <select
                      value={activePutawayTask?.id ?? ""}
                      onChange={(event) => {
                        const nextTask = selectedPutawayDocumentTasks.find((task) => task.id === event.target.value);
                        if (nextTask) {
                          onSelectPutawayTask(nextTask);
                        }
                      }}
                    >
                      {selectedPutawayDocumentTasks.map((task) => (
                        <option key={task.id} value={task.id}>
                          Line {task.line_no ?? "-"} · {task.material_code ?? "-"} · {getPutawayRemainingQuantity(task)} {task.uom}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                {activePutawayTask ? (
                  <div className="putaway-direct-grid">
                    <div className="detail-stack">
                      <div className="putaway-action-meta">
                        <div className="putaway-action-meta__row">
                          <span>Selected GR / Line</span>
                          <strong className="putaway-action-meta__value">
                            {activePutawayTask.document_no ?? "-"} / Line {activePutawayTask.line_no ?? "-"}
                          </strong>
                        </div>
                        <div className="putaway-action-meta__row">
                          <span>Receiving Bin</span>
                          <strong className="putaway-action-meta__value">
                            {activePutawayTask.from_bin_code ?? "GR receiving area"}
                          </strong>
                        </div>
                        <div className="putaway-action-meta__row">
                          <span>Material</span>
                          <strong className="putaway-action-meta__value">
                            {activePutawayTask.material_code ?? "-"}
                            {activePutawayTask.material_name ? ` - ${activePutawayTask.material_name}` : ""}
                          </strong>
                        </div>
                        <div className="putaway-action-meta__row">
                          <span>Management Type</span>
                          <div className="putaway-action-meta__value">
                            <span className={putawayManagementClassName(activePutawayTask)}>
                              {putawayManagementLabel(activePutawayTask)}
                            </span>
                          </div>
                        </div>
                        <div className="putaway-action-meta__row">
                          <span>Remaining Quantity</span>
                          <strong className="putaway-action-meta__value">
                            {putawayRemainingQty} {activePutawayTask.uom}
                          </strong>
                        </div>
                      </div>

                      {putawayFeedback ? (
                        <div className={putawayFeedback.type === "error" ? "form-error" : "inline-note"}>
                          {putawayFeedback.text}
                        </div>
                      ) : null}
                      {!canScanTasks ? (
                        <div className="inline-note">
                          This user can view putaway tasks, but QR and bin validation require `warehouse_ops.tasks.scan`.
                        </div>
                      ) : null}
                      {!canConfirmTasks ? (
                        <div className="inline-note">
                          This user can view putaway tasks but does not have `warehouse_ops.tasks.confirm` permission.
                        </div>
                      ) : null}

                      <div className="putaway-scan-grid">
                        <section className="putaway-scan-card">
                          <span>Scan progress</span>
                          <div className="putaway-scan-kpis">
                            <div className="putaway-scan-kpi">
                              <strong>{putawayMaterialScanProgress.current}</strong>
                              <small>{activePutawayTask.is_serial_managed ? "Serial Scans" : "Material Scans"}</small>
                            </div>
                            <div className="putaway-scan-kpi">
                              <strong>{putawayMaterialScanProgress.required}</strong>
                              <small>Required</small>
                            </div>
                            <div className="putaway-scan-kpi">
                              <strong>{activePutawayTask.valid_bin_scan_count}</strong>
                              <small>Bin Scans</small>
                            </div>
                          </div>
                        </section>
                      </div>
                    </div>

                    <div className="detail-stack">
                      <div className="form-grid">
                        <label className="full-span">
                          <span>{activePutawayTask.is_serial_managed ? "Material / Serial QR Scan" : "Material / Batch QR Scan"}</span>
                          <div className="field-action-group">
                            <input
                              value={putawayMaterialScanInput}
                              onChange={(event) => onPutawayMaterialInputChange(event.target.value)}
                              placeholder={
                                activePutawayTask.is_serial_managed
                                  ? "Scan material first, then serial QR from physical label"
                                  : "Scan material QR from physical label"
                              }
                            />
                            <button
                              type="button"
                              className="secondary-button"
                              onClick={onOpenPutawayMaterialScanner}
                              disabled={!activePutawayTask || working === "scan-putaway-material"}
                            >
                              Open Camera
                            </button>
                          </div>
                        </label>
                        <label className="full-span">
                          <span>Suggested Destination Bins</span>
                          <select
                            value={putawayDestinationBinId}
                            onChange={(event) => {
                              const nextBin = availablePutawayBins.find((bin) => bin.bin_id === event.target.value);
                              if (nextBin) {
                                onSelectSuggestedPutawayBin(nextBin.bin_code);
                              }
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
                          <span>Bin Scan / Bin Code</span>
                          <div className="field-action-group field-action-group--triple">
                            <input
                              value={putawayDestinationBinInput}
                              onChange={(event) => onPutawayBinInputChange(event.target.value)}
                              placeholder="Scan or type destination bin code"
                            />
                            <button
                              type="button"
                              className="secondary-button"
                              onClick={onOpenPutawayBinScanner}
                              disabled={working === "scan-putaway-bin"}
                            >
                              Scan Bin
                            </button>
                            <button
                              type="button"
                              className="secondary-button"
                              onClick={onValidatePutawayBin}
                              disabled={working === "scan-putaway-bin"}
                            >
                              {working === "scan-putaway-bin" ? "Validating..." : "Validate Bin"}
                            </button>
                          </div>
                        </label>
                        <label>
                          <span>
                            {activePutawayTask.is_serial_managed ? "Confirmed Quantity From Serial Scans" : "Confirmed Quantity"}
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={putawayConfirmQty}
                            readOnly={activePutawayTask.is_serial_managed}
                            onChange={(event) => onPutawayConfirmQtyChange(event.target.value)}
                          />
                        </label>
                        <label>
                          <span>Storage Unit</span>
                          <input value={activePutawayTask.su_no ?? "Not assigned"} readOnly />
                        </label>
                        <label className="full-span">
                          <span>Allocated Destination</span>
                          <input
                            value={putawayDestinationBinCode || ""}
                            readOnly
                            placeholder="Allocated destination bin"
                          />
                        </label>
                      </div>

                      <div className="action-row">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={onConfirmPutawayTask}
                          disabled={
                            working === "confirm-putaway" ||
                            working === "scan-putaway-material" ||
                            working === "scan-putaway-bin" ||
                            !canConfirmTasks ||
                            !putawayDestinationBinId ||
                            !putawayConfirmQty ||
                            (!activePutawayTask.is_serial_managed && activePutawayTask.valid_material_scan_count < 1)
                          }
                        >
                          {working === "confirm-putaway" ? "Confirming..." : "Confirm Putaway"}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="muted-copy">No putaway line is available for the selected GR.</p>
                )}
              </div>
            </div>
          </article>
        )
      ) : null}
    </div>
  );
}
