import { LabelPrintInboundView } from "@/features/inbound/label-print-inbound-view";
import { LabelReprintInboundView } from "@/features/inbound/label-reprint-inbound-view";
import { PutawayInboundView } from "@/features/inbound/putaway-inbound-view";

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
  onOpenReprintPreview,
  onOpenLabelPreview,
  onSelectGoodsReceiptItem,
  onSelectLabel,
  onSelectPrintCopies,
  onSelectPrinterName,
  onStartLabelPrintForDocument,
  onStartLabelPrintForItem,
  onCloseDocument,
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
}) {
  function handleInboundViewChange(view, title) {
    onViewChange?.(view, title ?? null);
  }

  async function openLabelPrintDocument(document) {
    return onStartLabelPrintForDocument(document);
  }

  return (
    <div
      className={embedded ? "flex min-h-0 flex-1 flex-col" : "desktop-stack"}
    >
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
          onSelectItem={onSelectGoodsReceiptItem}
          onSelectPrintCopies={onSelectPrintCopies}
          onSelectPrinterName={onSelectPrinterName}
          onOpenLabelPreview={onOpenLabelPreview}
          onCloseDocument={onCloseDocument}
          onViewChange={handleInboundViewChange}
        />
      ) : null}

      {canReprintLabels && activePage === "reprint" ? (
        <LabelReprintInboundView
          labels={labels}
          selectedLabel={selectedLabel}
          reprintCopies={reprintCopies}
          reprintReason={reprintReason}
          printerName={printerName}
          canReprintLabels={canReprintLabels}
          working={working}
          onSelectLabel={onSelectLabel}
          onReprintCopiesChange={onReprintCopiesChange}
          onReprintReasonChange={onReprintReasonChange}
          onSelectPrinterName={onSelectPrinterName}
          onOpenReprintPreview={onOpenReprintPreview}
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
