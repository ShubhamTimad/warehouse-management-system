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
  labels: WarehouseLabelPublic[];
  pendingPrintItems: PendingLabelItemPublic[];
  printCopies: number;
  printTarget: LabelPrintTarget | null;
  printerName: string;
  putawayConfirmQty: string;
  putawayDestinationBinCode: string;
  putawayDestinationBinId: string;
  putawayDestinationBinInput: string;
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
  onDownloadGoodsReceiptTemplate: () => void;
  onConfirmPutawayTask: () => void;
  onGoodsReceiptImportFileChange: (file: File | null) => void;
  onHandleImportGoodsReceipts: () => void;
  onHandleOpenGoodsReceipt: (document: WarehouseDocumentPublic) => void;
  onHandleReprintLabel: () => void;
  onOpenGoodsReceiptCreateModal: () => void;
  onOpenLabelPreview: () => void;
  onOpenLabelPrintPage: () => void;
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
  onSelectPutawayTask: (task: WarehouseTaskPublic) => void;
  onSelectSuggestedPutawayBin: (binCode: string) => void;
  onValidatePutawayBin: () => void;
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
  selectedPutawayBin,
  working,
  onConfirmPutawayTask,
  onDownloadGoodsReceiptTemplate,
  onGoodsReceiptImportFileChange,
  onHandleImportGoodsReceipts,
  onHandleOpenGoodsReceipt,
  onHandleReprintLabel,
  onOpenGoodsReceiptCreateModal,
  onOpenLabelPreview,
  onOpenLabelPrintPage,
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
  onSelectPutawayTask,
  onSelectSuggestedPutawayBin,
  onValidatePutawayBin,
}: WorkspaceInboundSectionProps) {
  return (
    <div className="desktop-stack">
      {canViewLabels && activePage === "goods-receipts" ? (
        <article className="desktop-panel">
          <div className="panel-head">
            <div>
              <h3>Goods Received List</h3>
              <p className="muted-copy">
                Movement type `101` receipts ready for warehouse handling, label print, and PutAway.
              </p>
            </div>
            <div className="panel-actions">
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
                {working === "goods-receipt-template" ? "Preparing..." : "Download Excel Template"}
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
                {working === "goods-receipt-import" ? "Importing..." : "Import Goods Receipt Excel"}
              </button>
              <span className="table-caption">{goodsReceipts.length} GR documents</span>
            </div>
          </div>

          <div className="inline-note workspace-import-note">
            Plant, warehouse, supplier, and bin masters should already exist. Use `Create GR` for normal manual
            entry, or use the Excel import for bulk PO receipt rows. If a material code is new, fill material name
            and base UOM so the material can be created during GR creation.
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
                    <th>Open Items</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {goodsReceipts.map((document) => (
                    <tr
                      key={document.id}
                      className={selectedGoodsReceipt?.id === document.id ? "selected-row" : ""}
                      onClick={() => onHandleOpenGoodsReceipt(document)}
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
                <span>Selected Goods Receipt</span>
                <strong>{selectedGoodsReceipt?.document_no ?? "Select a GR document"}</strong>
                <p>Review the PO reference and choose a line item for label print or warehouse follow-up.</p>
              </div>

              {selectedGoodsReceipt ? (
                <div className="detail-stack">
                  <div className="kv-grid">
                    <div>
                      <span>PO Reference</span>
                      <strong>{selectedGoodsReceipt.external_reference_no ?? "-"}</strong>
                    </div>
                    <div>
                      <span>PO Date</span>
                      <strong>
                        {formatDate(selectedGoodsReceipt.document_date ?? selectedGoodsReceipt.posting_date)}
                      </strong>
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
                          <th>Open Quantity</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {goodsReceiptItems.map((item) => (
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
                      onClick={onOpenLabelPrintPage}
                      disabled={!selectedGoodsReceiptItem}
                    >
                      Open Label Print
                    </button>
                  </div>
                  <div className="inline-note">
                    Putaway rows are created from GR creation or GR import. Label print is optional for warehouse
                    visibility and can be done before or after putaway as per your process.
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
                    <th>Open Quantity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {goodsReceiptItems.map((item) => (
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
                <span>Label Print</span>
                <strong>{printTarget?.documentNo ?? "Select a GR line"}</strong>
                <p>Open a receipt-style preview first, then print the label from the popup.</p>
              </div>
              <div className="inline-note">
                This GR line is already eligible for putaway. Label print does not block bin assignment.
              </div>

              {printTarget ? (
                <div className="detail-stack">
                  <div className="kv-grid">
                    <div>
                      <span>Material</span>
                      <strong>{printTarget.materialCode}</strong>
                    </div>
                    <div>
                      <span>Open Quantity</span>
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
                    Preview opens in a popup receipt layout with QR code, GR details, supplier, PO reference, and
                    final print action.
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

                  <div className="action-row">
                    <button
                      type="button"
                      className="primary-button"
                      onClick={onOpenLabelPreview}
                      disabled={working === "print-labels" || !canPrintLabels}
                    >
                      Open Print Preview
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

      {canReprintLabels && activePage === "reprint" ? (
        <article className="desktop-panel">
            <div className="panel-head">
              <div>
                <h3>Label Reprint</h3>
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
                      onClick={() => onSelectLabel(label)}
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
                <span>Reprint Request</span>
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
                      <span>Last Printed</span>
                      <strong>{formatDate(selectedLabel.last_printed_at)}</strong>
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
                <h3>Putaway</h3>
                <p className="muted-copy">
                  Select the GR line, validate the material QR, scan the destination bin, and post putaway.
                </p>
              </div>
            <span className="table-caption">{putawayTasks.length} GR lines awaiting bin allocation</span>
          </div>

          <div className="desktop-split">
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>GR No</th>
                    <th>Line</th>
                    <th>Material</th>
                    <th>Remaining</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {putawayTasks.map((task) => (
                    <tr
                      key={task.id}
                      className={activePutawayTask?.id === task.id ? "selected-row" : ""}
                      onClick={() => onSelectPutawayTask(task)}
                    >
                      <td>{task.document_no ?? task.task_no}</td>
                      <td>{task.line_no ?? "-"}</td>
                      <td>{task.material_code ?? "-"}</td>
                      <td>
                        {Math.max(0, parseQuantityValue(task.planned_qty) - parseQuantityValue(task.confirmed_qty))}{" "}
                        {task.uom}
                      </td>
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
                <span>GR selection</span>
                <strong>{activePutawayTask?.document_no ?? "Select a GR line"}</strong>
                <p>
                  {activePutawayTask
                    ? `${activePutawayTask.material_code ?? "-"} · ${activePutawayTask.material_name ?? "-"}`
                    : "Choose a GR line to open the Putaway scan desk."}
                </p>
              </div>

              {activePutawayTask ? (
                <div className="detail-stack">
                  <div className="kv-grid">
                    <div>
                      <span>GR No</span>
                      <strong>{activePutawayTask.document_no ?? "-"}</strong>
                    </div>
                    <div>
                      <span>Line</span>
                      <strong>{activePutawayTask.line_no ?? "-"}</strong>
                    </div>
                    <div>
                      <span>Receiving Bin</span>
                      <strong>{activePutawayTask.from_bin_code ?? "GR receiving area"}</strong>
                    </div>
                    <div>
                      <span>Material</span>
                      <strong>{activePutawayTask.material_code ?? "-"}</strong>
                    </div>
                    <div>
                      <span>Management</span>
                      <strong>
                        {activePutawayTask.is_serial_managed
                          ? "Serial-managed"
                          : activePutawayTask.is_batch_managed
                            ? "Batch-managed"
                            : "Standard"}
                      </strong>
                    </div>
                    <div>
                      <span>Remaining Quantity</span>
                      <strong>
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
                      <div className="putaway-scan-status">
                        <span>Material Validation</span>
                        <strong>
                          {putawayMaterialScanProgress.current}/{putawayMaterialScanProgress.required}
                        </strong>
                      </div>
                      <div className="putaway-scan-status">
                        <span>Last Validated Bin</span>
                        <strong>{activePutawayTask.last_valid_bin_code ?? "Not scanned"}</strong>
                      </div>
                      <div className="putaway-scan-status">
                        <span>Storage Unit</span>
                        <strong>{activePutawayTask.su_no ?? "Not assigned"}</strong>
                      </div>
                    </section>
                  </div>
                  <div className="form-grid">
                    <label className="full-span">
                      <span>{activePutawayTask.is_serial_managed ? "Serial QR Scan" : "Material / Batch QR Scan"}</span>
                      <div className="field-action-group">
                        <input
                          value={putawayMaterialScanInput}
                          onChange={(event) => onPutawayMaterialInputChange(event.target.value)}
                          placeholder={
                            activePutawayTask.is_serial_managed
                              ? "Scan serial QR from physical label"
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
                      <div className="field-action-group">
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
                          {working === "scan-putaway-bin" ? "Validating..." : "Validate bin"}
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
                  </div>
                  <div className="putaway-bin-summary">
                    <span>Allocated Destination</span>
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
              ) : (
                <p className="muted-copy">
                  No putaway GR line is available yet. Create or import a GR, print the label, and the line will
                  appear here for bin allocation.
                </p>
              )}
            </aside>
          </div>
        </article>
      ) : null}
    </div>
  );
}
