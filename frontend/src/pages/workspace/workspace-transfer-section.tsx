import type {
  EmptyBinPublic,
  InventoryQuantPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
} from "../../types/api";
import { BinTransferInboundView, type BinTransferView } from "@/features/transfer/bin-transfer-view";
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

export type TransferSectionView = "list" | "detail" | "create";

interface WorkspaceTransferSectionProps {
  activePage: "bin-transfer" | "plant-transfer" | "storage-location-transfer";
  binTransferFeedback: FlashState;
  binTransferFromBinCode: string;
  binTransferMaterialQuery: string;
  binTransferQuantity: string;
  binTransferReferenceNo: string;
  binTransferRemarks: string;
  binTransferToBinCode: string;
  binTransfers: WarehouseDocumentPublic[];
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
  selectedBinTransfer: WarehouseDocumentPublic | null;
  selectedBinTransferItems: WarehouseDocumentItemPublic[];
  selectedBinTransferQuant: InventoryQuantPublic | null;
  selectedBinTransferQuantId: string;
  selectedPlantTransfer: WarehouseDocumentPublic | null;
  selectedPlantTransferDestination: KnownTransferBin | null;
  selectedPlantTransferItems: WarehouseDocumentItemPublic[];
  selectedPlantTransferQuant: InventoryQuantPublic | null;
  selectedPlantTransferQuantId: string;
  suggestedPlantTransferBins: EmptyBinPublic[];
  suggestedTransferBins: EmptyBinPublic[];
  transferSourceCandidates: InventoryQuantPublic[];
  plantTransferSourceCandidates: InventoryQuantPublic[];
  working: string | null;
  embedded?: boolean;
  onBinTransferFromBinCodeChange: (value: string) => void;
  onBinTransferMaterialQueryChange: (value: string) => void;
  onBinTransferQuantityChange: (value: string) => void;
  onBinTransferReferenceNoChange: (value: string) => void;
  onBinTransferRemarksChange: (value: string) => void;
  onBinTransferToBinCodeChange: (value: string) => void;
  onOpenBinTransferBinScanner: () => void;
  onOpenBinTransferDocument: (document: WarehouseDocumentPublic) => Promise<boolean>;
  onOpenBinTransferMaterialScanner: () => void;
  onOpenPlantTransferDocument: (document: WarehouseDocumentPublic) => Promise<boolean>;
  onPlantTransferFromBinCodeChange: (value: string) => void;
  onPlantTransferMaterialQueryChange: (value: string) => void;
  onPlantTransferQuantityChange: (value: string) => void;
  onPlantTransferReferenceNoChange: (value: string) => void;
  onPlantTransferRemarksChange: (value: string) => void;
  onPlantTransferToBinCodeChange: (value: string) => void;
  onSelectBinTransferSource: (quant: InventoryQuantPublic) => void;
  onSelectPlantTransferSource: (quant: InventoryQuantPublic) => void;
  onStartNewBinTransfer: () => void;
  onStartNewPlantTransfer: () => void;
  onSubmitBinTransfer: () => void;
  onSubmitPlantTransfer: () => void;
  onViewChange?: (view: TransferSectionView, title?: string | null) => void;
}

export function WorkspaceTransferSection({
  activePage,
  binTransferFeedback,
  binTransferFromBinCode,
  binTransferMaterialQuery,
  binTransferQuantity,
  binTransferReferenceNo,
  binTransferRemarks,
  binTransferToBinCode,
  binTransfers,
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
  selectedBinTransfer,
  selectedBinTransferItems,
  selectedBinTransferQuant,
  selectedBinTransferQuantId,
  selectedPlantTransfer,
  selectedPlantTransferDestination,
  selectedPlantTransferItems,
  selectedPlantTransferQuant,
  selectedPlantTransferQuantId,
  suggestedPlantTransferBins,
  suggestedTransferBins,
  transferSourceCandidates,
  plantTransferSourceCandidates,
  working,
  embedded = true,
  onBinTransferFromBinCodeChange,
  onBinTransferMaterialQueryChange,
  onBinTransferQuantityChange,
  onBinTransferReferenceNoChange,
  onBinTransferRemarksChange,
  onBinTransferToBinCodeChange,
  onOpenBinTransferBinScanner,
  onOpenBinTransferDocument,
  onOpenBinTransferMaterialScanner,
  onOpenPlantTransferDocument,
  onPlantTransferFromBinCodeChange,
  onPlantTransferMaterialQueryChange,
  onPlantTransferQuantityChange,
  onPlantTransferReferenceNoChange,
  onPlantTransferRemarksChange,
  onPlantTransferToBinCodeChange,
  onSelectBinTransferSource,
  onSelectPlantTransferSource,
  onStartNewBinTransfer,
  onStartNewPlantTransfer,
  onSubmitBinTransfer,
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
          binTransfers={binTransfers}
          transferSourceCandidates={transferSourceCandidates}
          selectedBinTransfer={selectedBinTransfer}
          selectedBinTransferItems={selectedBinTransferItems}
          selectedBinTransferQuant={selectedBinTransferQuant}
          selectedBinTransferQuantId={selectedBinTransferQuantId}
          binTransferMaterialQuery={binTransferMaterialQuery}
          binTransferQuantity={binTransferQuantity}
          binTransferFromBinCode={binTransferFromBinCode}
          binTransferToBinCode={binTransferToBinCode}
          binTransferReferenceNo={binTransferReferenceNo}
          binTransferRemarks={binTransferRemarks}
          binTransferFeedback={binTransferFeedback}
          suggestedTransferBins={suggestedTransferBins}
          canViewInventory={canViewInventory}
          canConfirmTasks={canConfirmTasks}
          working={working}
          onOpenDocument={onOpenBinTransferDocument}
          onStartNewTransfer={onStartNewBinTransfer}
          onBinTransferMaterialQueryChange={onBinTransferMaterialQueryChange}
          onSelectBinTransferSource={onSelectBinTransferSource}
          onBinTransferQuantityChange={onBinTransferQuantityChange}
          onBinTransferFromBinCodeChange={onBinTransferFromBinCodeChange}
          onBinTransferToBinCodeChange={onBinTransferToBinCodeChange}
          onBinTransferReferenceNoChange={onBinTransferReferenceNoChange}
          onBinTransferRemarksChange={onBinTransferRemarksChange}
          onOpenBinTransferMaterialScanner={onOpenBinTransferMaterialScanner}
          onOpenBinTransferBinScanner={onOpenBinTransferBinScanner}
          onSubmitBinTransfer={onSubmitBinTransfer}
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
