import type {
  BinTransferExecuteResult,
  EmptyBinPublic,
  InventoryQuantPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
} from "../../types/api";
import { BinTransferInboundView, type BinTransferView } from "@/features/transfer/bin-transfer-view";
import type { TransferBinOption } from "@/features/transfer/transfer-shared";
import { PlantTransferInboundView, type PlantTransferView } from "@/features/transfer/plant-transfer-view";
import { StorageLocationTransferView } from "@/features/transfer/storage-location-transfer-view";
import type { FlashState } from "./workspace-types";

interface KnownTransferBin {
  bin_code: string;
  bin_name: string | null;
  plant_code: string | null;
  plant_name: string | null;
  warehouse_code: string | null;
  warehouse_name: string | null;
  storage_type_code: string | null;
}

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
  selectedPlantTransferDestination: KnownTransferBin | null;
  selectedPlantTransferItems: WarehouseDocumentItemPublic[];
  selectedPlantTransferQuant: InventoryQuantPublic | null;
  selectedPlantTransferQuantId: string;
  suggestedPlantTransferBins: EmptyBinPublic[];
  plantTransferSourceCandidates: InventoryQuantPublic[];
  working: string | null;
  embedded?: boolean;
  onBinTransferSourceBinCodeChange: (value: string) => void;
  onSelectBinTransferSourceBin: (binCode: string) => void;
  onLoadBinTransferSourceBin: () => void;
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
  working,
  embedded = true,
  onBinTransferSourceBinCodeChange,
  onSelectBinTransferSourceBin,
  onLoadBinTransferSourceBin,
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
          onLoadSourceBin={onLoadBinTransferSourceBin}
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
        <article className="desktop-panel">
          <div className="panel-head">
            <h3>Storage Location Transfer</h3>
            <span className="table-caption">UI Activation Pending</span>
          </div>
          <div className="inline-note">
            The backend API is now available for storage-location-to-storage-location transfer. This workspace panel
            is still a placeholder until the create/list interaction is wired into the web UI.
          </div>
        </article>
      ) : null}
    </div>
  );
}
