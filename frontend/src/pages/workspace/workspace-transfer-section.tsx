import type {
  EmptyBinPublic,
  InventoryQuantPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
} from "../../types/api";
import { WorkspaceSplitPanel } from "@/components/layout/workspace-split-panel";
import { formatDate, normalizeStatus, StatusBadge } from "./workspace-shared";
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
  onBinTransferFromBinCodeChange: (value: string) => void;
  onBinTransferMaterialQueryChange: (value: string) => void;
  onBinTransferQuantityChange: (value: string) => void;
  onBinTransferReferenceNoChange: (value: string) => void;
  onBinTransferRemarksChange: (value: string) => void;
  onBinTransferToBinCodeChange: (value: string) => void;
  onOpenBinTransferBinScanner: () => void;
  onOpenBinTransferDocument: (document: WarehouseDocumentPublic) => void;
  onOpenBinTransferMaterialScanner: () => void;
  onOpenPlantTransferDocument: (document: WarehouseDocumentPublic) => void;
  onPlantTransferFromBinCodeChange: (value: string) => void;
  onPlantTransferMaterialQueryChange: (value: string) => void;
  onPlantTransferQuantityChange: (value: string) => void;
  onPlantTransferReferenceNoChange: (value: string) => void;
  onPlantTransferRemarksChange: (value: string) => void;
  onPlantTransferToBinCodeChange: (value: string) => void;
  onSelectBinTransferSource: (quant: InventoryQuantPublic) => void;
  onSelectPlantTransferMaterial: () => void;
  onSelectPlantTransferSource: (quant: InventoryQuantPublic) => void;
  onSubmitBinTransfer: () => void;
  onSubmitPlantTransfer: () => void;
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
  onSelectPlantTransferMaterial,
  onSelectPlantTransferSource,
  onSubmitBinTransfer,
  onSubmitPlantTransfer,
}: WorkspaceTransferSectionProps) {
  return (
    <div className="desktop-stack">
      {activePage === "bin-transfer" ? (
        <>
          <article className="desktop-panel">
            <div className="panel-head">
              <div>
                <h3>Bin-to-Bin Transfer</h3>
                <p className="muted-copy">
                  Search a live stock position, enter quantity, and post the move between bins.
                </p>
              </div>
              <span className="table-caption">Movement Type 311</span>
            </div>

            {!canViewInventory ? (
              <div className="inline-note">
                Live source-stock search needs `warehouse_ops.inventory.view` permission. Keep this page visible for
                transfer history, or grant inventory visibility for full execution.
              </div>
            ) : null}

            {binTransferFeedback ? (
              <div className={binTransferFeedback.type === "error" ? "form-error" : "inline-note"}>
                {binTransferFeedback.text}
              </div>
            ) : null}

            {!canConfirmTasks ? (
              <div className="inline-note">
                This user can review transfer stock and documents but does not have `warehouse_ops.tasks.confirm`
                permission to post the movement.
              </div>
            ) : null}

            <div className="bin-transfer-shell">
              <section className="bin-transfer-search-panel">
                <label className="full-span">
                  <span>Material / Source Search</span>
                  <div className="field-action-group bin-transfer-search-bar">
                    <input
                      value={binTransferMaterialQuery}
                      onChange={(event) => onBinTransferMaterialQueryChange(event.target.value)}
                      placeholder="Material code, description, source bin, batch, or SU"
                      disabled={!canViewInventory}
                    />
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={onOpenBinTransferMaterialScanner}
                      disabled={!canViewInventory}
                    >
                      Scan Material
                    </button>
                  </div>
                </label>

                <div className="panel-head panel-head--nested">
                  <div>
                    <h4>Available Source Stock</h4>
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
                        onClick={() => onSelectBinTransferSource(quant)}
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
                      <span className="eyebrow">Selected Material</span>
                      <h4>{selectedBinTransferQuant.material_code}</h4>
                      <p>{selectedBinTransferQuant.material_name}</p>
                    </div>

                    <div className="bin-transfer-mobile-card">
                      <div className="bin-transfer-fieldset">
                        <span className="bin-transfer-label">Material</span>
                        <strong>{selectedBinTransferQuant.material_code}</strong>
                      </div>
                      <div className="bin-transfer-fieldset">
                        <span className="bin-transfer-label">Material Description</span>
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
                            onChange={(event) => onBinTransferQuantityChange(event.target.value)}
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
                          onChange={(event) => onBinTransferFromBinCodeChange(event.target.value)}
                          placeholder="Source bin"
                        />
                      </div>
                      <div className="field-action-group">
                        <input
                          value={binTransferToBinCode}
                          onChange={(event) => onBinTransferToBinCodeChange(event.target.value)}
                          placeholder="Scan destination bin"
                        />
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={onOpenBinTransferBinScanner}
                          disabled={!selectedBinTransferQuant}
                        >
                          Scan Bin
                        </button>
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
                          onChange={(event) => onBinTransferReferenceNoChange(event.target.value)}
                          placeholder="Optional transfer reference"
                        />
                      </div>
                      <div className="bin-transfer-fieldset bin-transfer-fieldset--full">
                        <span className="bin-transfer-label">Remarks</span>
                        <textarea
                          rows={3}
                          value={binTransferRemarks}
                          onChange={(event) => onBinTransferRemarksChange(event.target.value)}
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
                              onClick={() => onBinTransferToBinCodeChange(bin.bin_code)}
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
                        onClick={onSubmitBinTransfer}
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
                    <p>
                      Use the material search on the left, then enter quantity, source bin, and destination bin like
                      the handheld screen flow.
                    </p>
                  </div>
                )}
              </section>
            </div>
          </article>

          <article className="desktop-panel">
            <div className="panel-head">
              <div>
                <h3>Recent Bin Transfer Documents</h3>
                <p className="muted-copy">
                  Open posted or in-progress transfer documents and inspect each item movement.
                </p>
              </div>
              <span className="table-caption">{binTransfers.length} documents</span>
            </div>
            <WorkspaceSplitPanel
              panelLabel="Transfer"
              main={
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
                        onClick={() => onOpenBinTransferDocument(document)}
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
              }
              panel={
                selectedBinTransfer ? (
                  <>
                    <div className="drawer-hero">
                      <span>Selected Transfer</span>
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
                )
              }
            />
          </article>
        </>
      ) : null}

      {activePage === "plant-transfer" ? (
        <>
          <article className="desktop-panel">
            <div className="panel-head">
              <div>
                <h3>Plant-to-Plant Transfer</h3>
                <p className="muted-copy">
                  Search a live stock position, choose a destination bin in another plant, and post the move.
                </p>
              </div>
              <span className="table-caption">Movement Type 351</span>
            </div>

            {!canViewInventory ? (
              <div className="inline-note">
                Live source-stock search needs `warehouse_ops.inventory.view` permission. Keep this page visible for
                transfer history, or grant inventory visibility for full execution.
              </div>
            ) : null}

            {plantTransferFeedback ? (
              <div className={plantTransferFeedback.type === "error" ? "form-error" : "inline-note"}>
                {plantTransferFeedback.text}
              </div>
            ) : null}

            {!canConfirmTasks ? (
              <div className="inline-note">
                This user can review plant transfer stock and documents but does not have `warehouse_ops.tasks.confirm`
                permission to post the movement.
              </div>
            ) : null}

            <div className="bin-transfer-shell">
              <section className="bin-transfer-search-panel">
                <label className="full-span">
                  <span>Material / Source Search</span>
                  <div className="field-action-group bin-transfer-search-bar">
                    <input
                      value={plantTransferMaterialQuery}
                      onChange={(event) => onPlantTransferMaterialQueryChange(event.target.value)}
                      placeholder="Search material, bin, batch, storage unit, plant..."
                    />
                    <button
                      type="button"
                      className="primary-button"
                      onClick={onSelectPlantTransferMaterial}
                      disabled={!canViewInventory}
                    >
                      Find
                    </button>
                  </div>
                </label>

                <div className="panel-head">
                  <h3>Source Stock Matches</h3>
                  <span className="table-caption">{plantTransferSourceCandidates.length} matches</span>
                </div>

                <div className="bin-transfer-source-list">
                  {plantTransferSourceCandidates.length ? (
                    plantTransferSourceCandidates.map((quant) => (
                      <button
                        key={quant.id}
                        type="button"
                        className={`bin-transfer-source-card${selectedPlantTransferQuantId === quant.id ? " active" : ""}`}
                        onClick={() => onSelectPlantTransferSource(quant)}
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
                        <span className="bin-transfer-label">Material</span>
                        <strong>{selectedPlantTransferQuant.material_code}</strong>
                      </div>
                      <div className="bin-transfer-fieldset">
                        <span className="bin-transfer-label">Material Description</span>
                        <p>{selectedPlantTransferQuant.material_name}</p>
                      </div>
                      <div className="bin-transfer-fieldset">
                        <span className="bin-transfer-label">Transfer Quantity</span>
                        <div className="bin-transfer-quantity-row">
                          <input
                            value={plantTransferQuantity}
                            onChange={(event) => onPlantTransferQuantityChange(event.target.value)}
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
                        <span className="bin-transfer-label">Source Bin</span>
                        <input
                          value={plantTransferFromBinCode}
                          onChange={(event) => onPlantTransferFromBinCodeChange(event.target.value)}
                          placeholder="Source bin"
                        />
                      </div>
                      <div className="bin-transfer-fieldset">
                        <span className="bin-transfer-label">Destination Bin</span>
                        <input
                          value={plantTransferToBinCode}
                          onChange={(event) => onPlantTransferToBinCodeChange(event.target.value)}
                          placeholder="Destination bin in another plant"
                          disabled={!selectedPlantTransferQuant}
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
                          onChange={(event) => onPlantTransferReferenceNoChange(event.target.value)}
                          placeholder="Optional transfer reference"
                        />
                      </div>
                      <div className="bin-transfer-fieldset bin-transfer-fieldset--full">
                        <span className="bin-transfer-label">Remarks</span>
                        <textarea
                          rows={3}
                          value={plantTransferRemarks}
                          onChange={(event) => onPlantTransferRemarksChange(event.target.value)}
                          placeholder="Optional operator note"
                        />
                      </div>
                    </div>

                    <div className="bin-transfer-suggestion-strip">
                      <span>Suggested Destination Bins in Other Plants</span>
                      <div className="bin-transfer-chip-row">
                        {suggestedPlantTransferBins.length ? (
                          suggestedPlantTransferBins.map((bin) => (
                            <button
                              key={bin.bin_id}
                              type="button"
                              className={`ghost-button bin-transfer-chip${plantTransferToBinCode === bin.bin_code ? " active" : ""}`}
                              onClick={() => onPlantTransferToBinCodeChange(bin.bin_code)}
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
                        onClick={onSubmitPlantTransfer}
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
                    <p>
                      Use the material search on the left, then enter quantity, source bin, and destination bin in
                      another plant.
                    </p>
                  </div>
                )}
              </section>
            </div>
          </article>

          <article className="desktop-panel">
            <div className="panel-head">
              <div>
                <h3>Recent Plant Transfer Documents</h3>
                <p className="muted-copy">
                  Open posted or in-progress inter-plant transfer documents and inspect each item movement.
                </p>
              </div>
              <span className="table-caption">{plantTransfers.length} documents</span>
            </div>
            <WorkspaceSplitPanel
              panelLabel="Transfer"
              main={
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
                        onClick={() => onOpenPlantTransferDocument(document)}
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
              }
              panel={
                selectedPlantTransfer ? (
                  <>
                    <div className="drawer-hero">
                      <span>Selected Transfer</span>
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
                              {item.quantity} {item.uom} from {item.from_plant_code ?? "-"} /{" "}
                              {item.from_bin_code ?? "-"}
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
                )
              }
            />
          </article>
        </>
      ) : null}

      {activePage === "storage-location-transfer" ? (
        <article className="desktop-panel">
          <div className="panel-head">
            <h3>Storage Location Transfer</h3>
            <span className="table-caption">Planned Backend Work</span>
          </div>
          <div className="inline-note">
            This transfer page is visible in the web menu because it is part of the approved warehouse process, but
            the backend posting endpoint is not available yet. The current UI keeps the page ready for activation once
            the API is exposed.
          </div>
        </article>
      ) : null}
    </div>
  );
}
