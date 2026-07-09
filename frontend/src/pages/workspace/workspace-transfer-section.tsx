import type {
  BinTransferExecuteResult,
  EmptyBinPublic,
  InventoryQuantPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
} from "../../types/api";
import { BinTransferInboundView, type BinTransferView } from "@/features/transfer/bin-transfer-view";
import {
  StorageLocationTransferView,
  type StorageLocationTransferResult,
} from "@/features/transfer/storage-location-transfer-view";
import type { TransferBinDetails, TransferBinOption, TransferStorageLocationOption } from "@/features/transfer/transfer-shared";
import { PlantTransferInboundView, type PlantTransferView } from "@/features/transfer/plant-transfer-view";
import type { FlashState } from "./workspace-types";

export type TransferSectionView = "list" | "detail" | "create" | "scan" | "done";

interface WorkspaceTransferSectionProps {
  activePage: "bin-transfer" | "plant-transfer" | "storage-location-transfer";
  binTransferFeedback: FlashState;
  binTransferSourceBinCode: string;
  binTransferSourceBinOptions: TransferBinOption[];
  binTransferSourceQuants: InventoryQuantPublic[];
  binTransferSourceQuantsLoading: boolean;
  selectedBinTransferQuant: InventoryQuantPublic | null;
  selectedBinTransferQuantId: string;
  binTransferQuantity: string;
  binTransferToBinCode: string;
  binTransferDestinationBinOptions: TransferBinOption[];
  binTransferSuggestedDestinationBins: EmptyBinPublic[];
  lastBinTransferResult: BinTransferExecuteResult | null;
  canConfirmTasks: boolean;
  canViewInventory: boolean;
  plantTransferFeedback: FlashState;
  plantTransferFromBinCode: string;
  plantTransferMaterialQuery: string;
  plantTransferQuantity: string;
  plantTransferReferenceNo: string;
  plantTransferRemarks: string;
  plantTransferToBinCode: string;
  plantTransfers: WarehouseDocumentPublic[];
  selectedPlantTransfer: WarehouseDocumentPublic | null;
  selectedPlantTransferDestination: TransferBinDetails | null;
  selectedPlantTransferItems: WarehouseDocumentItemPublic[];
  selectedPlantTransferQuant: InventoryQuantPublic | null;
  selectedPlantTransferQuantId: string;
  suggestedPlantTransferBins: EmptyBinPublic[];
  plantTransferSourceCandidates: InventoryQuantPublic[];
  storageLocationTransferFeedback: FlashState;
  storageLocationTransferSourceStorageLocationCode: string;
  storageLocationTransferSourceStorageLocationOptions: TransferStorageLocationOption[];
  storageLocationTransferSourceBinCode: string;
  storageLocationTransferSourceBinOptions: TransferBinOption[];
  storageLocationTransferSourceQuants: InventoryQuantPublic[];
  storageLocationTransferSourceQuantsLoading: boolean;
  selectedStorageLocationTransferQuant: InventoryQuantPublic | null;
  selectedStorageLocationTransferQuantId: string;
  storageLocationTransferQuantity: string;
  storageLocationTransferDestinationStorageLocationCode: string;
  storageLocationTransferDestinationStorageLocationOptions: TransferStorageLocationOption[];
  storageLocationTransferToBinCode: string;
  storageLocationTransferDestinationBinOptions: TransferBinOption[];
  selectedStorageLocationTransferSourceBin: TransferBinDetails | null;
  selectedStorageLocationTransferDestination: TransferBinDetails | null;
  lastStorageLocationTransferResult: StorageLocationTransferResult | null;
  working: string | null;
  embedded?: boolean;
  onBinTransferSourceBinCodeChange: (value: string) => void;
  onSelectBinTransferSourceBin: (binCode: string) => void;
  onCommitBinTransferSourceBin: () => void;
  onOpenBinTransferSourceBinScanner: () => void;
  onSelectBinTransferSource: (quant: InventoryQuantPublic) => void;
  onBinTransferQuantityChange: (value: string) => void;
  onBinTransferToBinCodeChange: (value: string) => void;
  onSelectBinTransferDestinationBin: (binCode: string) => void;
  onOpenBinTransferDestinationBinScanner: () => void;
  onSubmitBinTransfer: () => void;
  onResetBinTransfer: () => void;
  onOpenPlantTransferDocument: (document: WarehouseDocumentPublic) => Promise<boolean>;
  onPlantTransferFromBinCodeChange: (value: string) => void;
  onPlantTransferMaterialQueryChange: (value: string) => void;
  onPlantTransferQuantityChange: (value: string) => void;
  onPlantTransferReferenceNoChange: (value: string) => void;
  onPlantTransferRemarksChange: (value: string) => void;
  onPlantTransferToBinCodeChange: (value: string) => void;
  onSelectPlantTransferSource: (quant: InventoryQuantPublic) => void;
  onStartNewPlantTransfer: () => void;
  onSubmitPlantTransfer: () => void;
  onStorageLocationTransferSourceStorageLocationCodeChange: (value: string) => void;
  onSelectStorageLocationTransferSourceStorageLocation: (storageLocationCode: string) => void;
  onOpenStorageLocationTransferSourceStorageLocationScanner: () => void;
  onStorageLocationTransferSourceBinCodeChange: (value: string) => void;
  onSelectStorageLocationTransferSourceBin: (binCode: string) => void;
  onCommitStorageLocationTransferSourceBin: () => void;
  onOpenStorageLocationTransferSourceBinScanner: () => void;
  onSelectStorageLocationTransferSource: (quant: InventoryQuantPublic) => void;
  onStorageLocationTransferQuantityChange: (value: string) => void;
  onStorageLocationTransferDestinationStorageLocationCodeChange: (value: string) => void;
  onSelectStorageLocationTransferDestinationStorageLocation: (storageLocationCode: string) => void;
  onOpenStorageLocationTransferDestinationStorageLocationScanner: () => void;
  onStorageLocationTransferToBinCodeChange: (value: string) => void;
  onSelectStorageLocationTransferDestinationBin: (binCode: string) => void;
  onOpenStorageLocationTransferDestinationBinScanner: () => void;
  onSubmitStorageLocationTransfer: () => void;
  onResetStorageLocationTransfer: () => void;
  onViewChange?: (view: TransferSectionView, title?: string | null) => void;
}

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
  storageLocationTransferSourceStorageLocationOptions,
  storageLocationTransferSourceBinCode,
  storageLocationTransferSourceBinOptions,
  storageLocationTransferSourceQuants,
  storageLocationTransferSourceQuantsLoading,
  selectedStorageLocationTransferQuant,
  selectedStorageLocationTransferQuantId,
  storageLocationTransferQuantity,
  storageLocationTransferDestinationStorageLocationCode,
  storageLocationTransferDestinationStorageLocationOptions,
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
  onStorageLocationTransferSourceStorageLocationCodeChange,
  onSelectStorageLocationTransferSourceStorageLocation,
  onOpenStorageLocationTransferSourceStorageLocationScanner,
  onStorageLocationTransferSourceBinCodeChange,
  onSelectStorageLocationTransferSourceBin,
  onCommitStorageLocationTransferSourceBin,
  onOpenStorageLocationTransferSourceBinScanner,
  onSelectStorageLocationTransferSource,
  onStorageLocationTransferQuantityChange,
  onStorageLocationTransferDestinationStorageLocationCodeChange,
  onSelectStorageLocationTransferDestinationStorageLocation,
  onOpenStorageLocationTransferDestinationStorageLocationScanner,
  onStorageLocationTransferToBinCodeChange,
  onSelectStorageLocationTransferDestinationBin,
  onOpenStorageLocationTransferDestinationBinScanner,
  onSubmitStorageLocationTransfer,
  onResetStorageLocationTransfer,
  onViewChange,
}: WorkspaceTransferSectionProps) {
  function handleTransferViewChange(view: BinTransferView | PlantTransferView, title?: string | null) {
    onViewChange?.(view, title ?? null);
  }

  return (
    <div className={embedded ? "flex min-h-0 flex-1 flex-col" : "desktop-stack"}>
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
          onPlantTransferMaterialQueryChange={onPlantTransferMaterialQueryChange}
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
          sourceStorageLocationCode={storageLocationTransferSourceStorageLocationCode}
          sourceStorageLocationOptions={storageLocationTransferSourceStorageLocationOptions}
          sourceBinCode={storageLocationTransferSourceBinCode}
          sourceBinOptions={storageLocationTransferSourceBinOptions}
          sourceQuants={storageLocationTransferSourceQuants}
          sourceQuantsLoading={storageLocationTransferSourceQuantsLoading}
          selectedQuant={selectedStorageLocationTransferQuant}
          selectedQuantId={selectedStorageLocationTransferQuantId}
          transferQuantity={storageLocationTransferQuantity}
          destinationStorageLocationCode={storageLocationTransferDestinationStorageLocationCode}
          destinationStorageLocationOptions={storageLocationTransferDestinationStorageLocationOptions}
          destinationBinCode={storageLocationTransferToBinCode}
          destinationBinOptions={storageLocationTransferDestinationBinOptions}
          selectedSourceBin={selectedStorageLocationTransferSourceBin}
          selectedDestinationBin={selectedStorageLocationTransferDestination}
          feedback={storageLocationTransferFeedback}
          lastTransferResult={lastStorageLocationTransferResult}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          onSourceStorageLocationCodeChange={onStorageLocationTransferSourceStorageLocationCodeChange}
          onSelectSourceStorageLocation={onSelectStorageLocationTransferSourceStorageLocation}
          onOpenSourceStorageLocationScanner={onOpenStorageLocationTransferSourceStorageLocationScanner}
          onSourceBinCodeChange={onStorageLocationTransferSourceBinCodeChange}
          onSelectSourceBin={onSelectStorageLocationTransferSourceBin}
          onCommitSourceBin={onCommitStorageLocationTransferSourceBin}
          onOpenSourceBinScanner={onOpenStorageLocationTransferSourceBinScanner}
          onSelectQuant={onSelectStorageLocationTransferSource}
          onTransferQuantityChange={onStorageLocationTransferQuantityChange}
          onDestinationStorageLocationCodeChange={onStorageLocationTransferDestinationStorageLocationCodeChange}
          onSelectDestinationStorageLocation={onSelectStorageLocationTransferDestinationStorageLocation}
          onOpenDestinationStorageLocationScanner={onOpenStorageLocationTransferDestinationStorageLocationScanner}
          onDestinationBinCodeChange={onStorageLocationTransferToBinCodeChange}
          onSelectDestinationBin={onSelectStorageLocationTransferDestinationBin}
          onOpenDestinationBinScanner={onOpenStorageLocationTransferDestinationBinScanner}
          onExecuteTransfer={onSubmitStorageLocationTransfer}
          onReset={onResetStorageLocationTransfer}
        />
      ) : null}
    </div>
  );
}
