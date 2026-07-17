import { BinTransferInboundView } from "@/features/transfer/bin-transfer-view";
import { StorageLocationTransferView } from "@/features/transfer/storage-location-transfer-view";

import { PlantTransferInboundView } from "@/features/transfer/plant-transfer-view";

export function WorkspaceTransferSection({
  activePage,
  binTransferFeedback,
  binTransferSourceBinCode,
  binTransferSourceBinOptions,
  binTransferSourceQuants,
  binTransferSourceQuantsLoading,
  selectedBinTransferQuant,
  selectedBinTransferQuantId,
  binTransferQuantity,
  binTransferToBinCode,
  binTransferDestinationBinOptions,
  binTransferSuggestedDestinationBins,
  lastBinTransferResult,
  canConfirmTasks,
  canViewInventory,
  plantTransferFeedback,
  plantTransferFromBinCode,
  plantTransferMaterialQuery,
  plantTransferQuantity,
  plantTransferReferenceNo,
  plantTransferRemarks,
  plantTransferToBinCode,
  plantTransfers,
  selectedPlantTransfer,
  selectedPlantTransferDestination,
  selectedPlantTransferItems,
  selectedPlantTransferQuant,
  selectedPlantTransferQuantId,
  suggestedPlantTransferBins,
  plantTransferSourceCandidates,
  storageLocationTransferFeedback,
  storageLocationTransferSourceStorageLocationCode,
  storageLocationTransferSourceBinCode,
  storageLocationTransferSourceBinOptions,
  storageLocationTransferSourceQuants,
  storageLocationTransferSourceQuantsLoading,
  selectedStorageLocationTransferQuant,
  selectedStorageLocationTransferQuantId,
  storageLocationTransferQuantity,
  storageLocationTransferDestinationStorageLocationCode,
  storageLocationTransferToBinCode,
  storageLocationTransferDestinationBinOptions,
  selectedStorageLocationTransferSourceBin,
  selectedStorageLocationTransferDestination,
  lastStorageLocationTransferResult,
  working,
  embedded = true,
  onBinTransferSourceBinCodeChange,
  onSelectBinTransferSourceBin,
  onCommitBinTransferSourceBin,
  onOpenBinTransferSourceBinScanner,
  onSelectBinTransferSource,
  onBinTransferQuantityChange,
  onBinTransferToBinCodeChange,
  onSelectBinTransferDestinationBin,
  onOpenBinTransferDestinationBinScanner,
  onSubmitBinTransfer,
  onResetBinTransfer,
  onOpenPlantTransferDocument,
  onPlantTransferFromBinCodeChange,
  onPlantTransferMaterialQueryChange,
  onPlantTransferQuantityChange,
  onPlantTransferReferenceNoChange,
  onPlantTransferRemarksChange,
  onPlantTransferToBinCodeChange,
  onSelectPlantTransferSource,
  onStartNewPlantTransfer,
  onSubmitPlantTransfer,
  onStorageLocationTransferSourceBinCodeChange,
  onSelectStorageLocationTransferSourceBin,
  onCommitStorageLocationTransferSourceBin,
  onOpenStorageLocationTransferSourceBinScanner,
  onSelectStorageLocationTransferSource,
  onStorageLocationTransferQuantityChange,
  onStorageLocationTransferToBinCodeChange,
  onSelectStorageLocationTransferDestinationBin,
  onCommitStorageLocationTransferDestinationBin,
  onOpenStorageLocationTransferDestinationBinScanner,
  onSubmitStorageLocationTransfer,
  onResetStorageLocationTransfer,
  onViewChange,
}) {
  function handleTransferViewChange(view, title) {
    onViewChange?.(view, title ?? null);
  }

  return (
    <div
      className={embedded ? "flex min-h-0 flex-1 flex-col" : "desktop-stack"}
    >
      {activePage === "bin-transfer" ? (
        <BinTransferInboundView
          sourceBinCode={binTransferSourceBinCode}
          sourceBinOptions={binTransferSourceBinOptions}
          sourceQuants={binTransferSourceQuants}
          sourceQuantsLoading={binTransferSourceQuantsLoading}
          selectedQuant={selectedBinTransferQuant}
          selectedQuantId={selectedBinTransferQuantId}
          transferQuantity={binTransferQuantity}
          destinationBinCode={binTransferToBinCode}
          destinationBinOptions={binTransferDestinationBinOptions}
          suggestedDestinationBins={binTransferSuggestedDestinationBins}
          feedback={binTransferFeedback}
          lastTransferResult={lastBinTransferResult}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          onSourceBinCodeChange={onBinTransferSourceBinCodeChange}
          onSelectSourceBin={onSelectBinTransferSourceBin}
          onCommitSourceBin={onCommitBinTransferSourceBin}
          onOpenSourceBinScanner={onOpenBinTransferSourceBinScanner}
          onSelectQuant={onSelectBinTransferSource}
          onTransferQuantityChange={onBinTransferQuantityChange}
          onDestinationBinCodeChange={onBinTransferToBinCodeChange}
          onSelectDestinationBin={onSelectBinTransferDestinationBin}
          onOpenDestinationBinScanner={onOpenBinTransferDestinationBinScanner}
          onExecuteTransfer={onSubmitBinTransfer}
          onReset={onResetBinTransfer}
          onViewChange={handleTransferViewChange}
        />
      ) : null}

      {activePage === "plant-transfer" ? (
        <PlantTransferInboundView
          plantTransfers={plantTransfers}
          plantTransferSourceCandidates={plantTransferSourceCandidates}
          selectedPlantTransfer={selectedPlantTransfer}
          selectedPlantTransferItems={selectedPlantTransferItems}
          selectedPlantTransferQuant={selectedPlantTransferQuant}
          selectedPlantTransferQuantId={selectedPlantTransferQuantId}
          selectedPlantTransferDestination={selectedPlantTransferDestination}
          plantTransferMaterialQuery={plantTransferMaterialQuery}
          plantTransferQuantity={plantTransferQuantity}
          plantTransferFromBinCode={plantTransferFromBinCode}
          plantTransferToBinCode={plantTransferToBinCode}
          plantTransferReferenceNo={plantTransferReferenceNo}
          plantTransferRemarks={plantTransferRemarks}
          plantTransferFeedback={plantTransferFeedback}
          suggestedPlantTransferBins={suggestedPlantTransferBins}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          onOpenDocument={onOpenPlantTransferDocument}
          onStartNewTransfer={onStartNewPlantTransfer}
          onPlantTransferMaterialQueryChange={
            onPlantTransferMaterialQueryChange
          }
          onSelectPlantTransferSource={onSelectPlantTransferSource}
          onPlantTransferQuantityChange={onPlantTransferQuantityChange}
          onPlantTransferFromBinCodeChange={onPlantTransferFromBinCodeChange}
          onPlantTransferToBinCodeChange={onPlantTransferToBinCodeChange}
          onPlantTransferReferenceNoChange={onPlantTransferReferenceNoChange}
          onPlantTransferRemarksChange={onPlantTransferRemarksChange}
          onSubmitPlantTransfer={onSubmitPlantTransfer}
          onViewChange={handleTransferViewChange}
        />
      ) : null}

      {activePage === "storage-location-transfer" ? (
        <StorageLocationTransferView
          sourceStorageLocationCode={
            storageLocationTransferSourceStorageLocationCode
          }
          sourceBinCode={storageLocationTransferSourceBinCode}
          sourceBinOptions={storageLocationTransferSourceBinOptions}
          sourceQuants={storageLocationTransferSourceQuants}
          sourceQuantsLoading={storageLocationTransferSourceQuantsLoading}
          selectedQuant={selectedStorageLocationTransferQuant}
          selectedQuantId={selectedStorageLocationTransferQuantId}
          transferQuantity={storageLocationTransferQuantity}
          destinationStorageLocationCode={
            storageLocationTransferDestinationStorageLocationCode
          }
          destinationBinCode={storageLocationTransferToBinCode}
          destinationBinOptions={storageLocationTransferDestinationBinOptions}
          selectedSourceBin={selectedStorageLocationTransferSourceBin}
          selectedDestinationBin={selectedStorageLocationTransferDestination}
          feedback={storageLocationTransferFeedback}
          lastTransferResult={lastStorageLocationTransferResult}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          onSourceBinCodeChange={onStorageLocationTransferSourceBinCodeChange}
          onSelectSourceBin={onSelectStorageLocationTransferSourceBin}
          onCommitSourceBin={onCommitStorageLocationTransferSourceBin}
          onOpenSourceBinScanner={onOpenStorageLocationTransferSourceBinScanner}
          onSelectQuant={onSelectStorageLocationTransferSource}
          onTransferQuantityChange={onStorageLocationTransferQuantityChange}
          onDestinationBinCodeChange={onStorageLocationTransferToBinCodeChange}
          onSelectDestinationBin={onSelectStorageLocationTransferDestinationBin}
          onCommitDestinationBin={onCommitStorageLocationTransferDestinationBin}
          onOpenDestinationBinScanner={
            onOpenStorageLocationTransferDestinationBinScanner
          }
          onExecuteTransfer={onSubmitStorageLocationTransfer}
          onReset={onResetStorageLocationTransfer}
        />
      ) : null}
    </div>
  );
}
