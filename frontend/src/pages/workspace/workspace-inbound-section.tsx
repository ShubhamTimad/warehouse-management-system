import type {
  EmptyBinPublic,
  PendingLabelItemPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
  WarehouseLabelPublic,
  WarehouseTaskPublic,
} from "../../types/api";
import { LabelPrintInboundView, type LabelPrintView } from "@/features/inbound/label-print-inbound-view";
import { LabelReprintInboundView, type LabelReprintView } from "@/features/inbound/label-reprint-inbound-view";
import { PutawayInboundView, type PutawayView } from "@/features/inbound/putaway-inbound-view";
import type { FlashState, LabelPrintTarget } from "./workspace-types";

export type InboundSectionView = "list" | "detail";

interface WorkspaceInboundSectionProps {
  activePage: "label-print" | "reprint" | "putaway";
  activePutawayTask: WarehouseTaskPublic | null;
  availablePutawayBins: EmptyBinPublic[];
  canConfirmTasks: boolean;
  canPrintLabels: boolean;
  canReprintLabels: boolean;
  canScanTasks: boolean;
  canViewLabels: boolean;
  canViewTasks: boolean;
  goodsReceiptItems: WarehouseDocumentItemPublic[];
  goodsReceipts: WarehouseDocumentPublic[];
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
  embedded?: boolean;
  onConfirmPutawayTask: () => void;
  onHandleOpenGoodsReceipt: (document: WarehouseDocumentPublic) => void | Promise<void>;
  onHandleReprintLabel: () => void;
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
  onValidatePutawayMaterial: () => void;
  onValidatePutawayBin: () => void;
  onViewChange?: (view: InboundSectionView, title?: string | null) => void;
}

export function WorkspaceInboundSection({
  activePage,
  activePutawayTask,
  canConfirmTasks,
  canPrintLabels,
  canReprintLabels,
  canScanTasks,
  canViewLabels,
  canViewTasks,
  goodsReceiptItems,
  goodsReceipts,
  labels,
  pendingPrintItems,
  printCopies,
  printTarget,
  printerName,
  putawayConfirmQty,
  putawayDestinationBinCode,
  putawayDestinationBinId,
  putawayDestinationBinInput,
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
  working,
  embedded = true,
  onConfirmPutawayTask,
  onHandleOpenGoodsReceipt,
  onHandleReprintLabel,
  onOpenLabelPreview,
  onSelectGoodsReceiptItem,
  onSelectLabel,
  onSelectPrintCopies,
  onSelectPrinterName,
  onStartLabelPrintForDocument,
  onStartLabelPrintForItem,
  onSelectPutawayTask,
  onPutawayBinInputChange,
  onPutawayConfirmQtyChange,
  onPutawayMaterialInputChange,
  onReprintCopiesChange,
  onReprintReasonChange,
  onOpenPutawayBinScanner,
  onOpenPutawayMaterialScanner,
  onValidatePutawayMaterial,
  onValidatePutawayBin,
  onViewChange,
}: WorkspaceInboundSectionProps) {
  function handleInboundViewChange(view: LabelPrintView | LabelReprintView | PutawayView, title?: string | null) {
    onViewChange?.(view, title ?? null);
  }

  async function openLabelPrintDocument(document: WarehouseDocumentPublic) {
    await onHandleOpenGoodsReceipt(document);
    const hasPending = pendingPrintItems.some((item) => item.document_id === document.id);
    if (!hasPending) {
      return false;
    }
    return onStartLabelPrintForDocument(document);
  }

  return (
    <div className={embedded ? "flex min-h-0 flex-1 flex-col" : "desktop-stack"}>
      {canViewLabels && activePage === "label-print" ? (
        <LabelPrintInboundView
          goodsReceipts={goodsReceipts}
          goodsReceiptItems={goodsReceiptItems}
          pendingPrintItems={pendingPrintItems}
          labels={labels}
          selectedGoodsReceipt={selectedGoodsReceipt}
          selectedGoodsReceiptItem={selectedGoodsReceiptItem}
          printCopies={printCopies}
          printTarget={printTarget}
          printerName={printerName}
          canPrintLabels={canPrintLabels}
          working={working}
          onOpenDocument={openLabelPrintDocument}
          onSelectItem={(item) => {
            onSelectGoodsReceiptItem(item);
            onStartLabelPrintForItem(item);
          }}
          onSelectPrintCopies={onSelectPrintCopies}
          onSelectPrinterName={onSelectPrinterName}
          onOpenLabelPreview={onOpenLabelPreview}
          onViewChange={handleInboundViewChange}
        />
      ) : null}

      {canReprintLabels && activePage === "reprint" ? (
        <LabelReprintInboundView
          labels={labels}
          selectedLabel={selectedLabel}
          reprintCopies={reprintCopies}
          reprintReason={reprintReason}
          canReprintLabels={canReprintLabels}
          working={working}
          onSelectLabel={onSelectLabel}
          onReprintCopiesChange={onReprintCopiesChange}
          onReprintReasonChange={onReprintReasonChange}
          onSubmitReprint={onHandleReprintLabel}
          onViewChange={handleInboundViewChange}
        />
      ) : null}

      {canViewTasks && activePage === "putaway" ? (
        <PutawayInboundView
          goodsReceipts={goodsReceipts}
          putawayTasks={putawayTasks}
          activePutawayTask={activePutawayTask}
          putawayConfirmQty={putawayConfirmQty}
          putawayDestinationBinCode={putawayDestinationBinCode}
          putawayDestinationBinId={putawayDestinationBinId}
          putawayDestinationBinInput={putawayDestinationBinInput}
          putawayFeedback={putawayFeedback}
          putawayMaterialScanInput={putawayMaterialScanInput}
          putawayMaterialScanProgress={putawayMaterialScanProgress}
          putawayRemainingQty={putawayRemainingQty}
          canConfirmTasks={canConfirmTasks}
          canScanTasks={canScanTasks}
          working={working}
          onSelectTask={onSelectPutawayTask}
          onPutawayBinInputChange={onPutawayBinInputChange}
          onPutawayConfirmQtyChange={onPutawayConfirmQtyChange}
          onPutawayMaterialInputChange={onPutawayMaterialInputChange}
          onOpenPutawayBinScanner={onOpenPutawayBinScanner}
          onOpenPutawayMaterialScanner={onOpenPutawayMaterialScanner}
          onValidatePutawayMaterial={onValidatePutawayMaterial}
          onValidatePutawayBin={onValidatePutawayBin}
          onConfirmPutawayTask={onConfirmPutawayTask}
          onViewChange={handleInboundViewChange}
        />
      ) : null}
    </div>
  );
}
