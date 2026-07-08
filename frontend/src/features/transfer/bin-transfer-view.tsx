import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  downloadCsv,
  matchesTransferDocumentSearch,
  matchesTransferSourceSearch,
  transferCompactCellClass,
} from "@/features/transfer/transfer-shared";
import { TransferListToolbar } from "@/features/transfer/transfer-list-toolbar";
import { AdminPanel } from "@/components/layout/admin-ui";
import { AdminDataTable, AdminTableBodyRow } from "@/components/layout/list-page-ui";
import { AdminTableCell, AdminTableEmptyRow, AdminTableHeadCell, AdminTableHeaderRow } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatQuantityWithUom, normalizeStatus, StatusBadge } from "@/pages/workspace/workspace-shared";
import type {
  EmptyBinPublic,
  InventoryQuantPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
} from "@/types/api";
import type { FlashState } from "@/pages/workspace/workspace-types";

export type BinTransferView = "list" | "detail" | "create";

interface BinTransferInboundViewProps {
  binTransfers: WarehouseDocumentPublic[];
  transferSourceCandidates: InventoryQuantPublic[];
  selectedBinTransfer: WarehouseDocumentPublic | null;
  selectedBinTransferItems: WarehouseDocumentItemPublic[];
  selectedBinTransferQuant: InventoryQuantPublic | null;
  selectedBinTransferQuantId: string;
  binTransferMaterialQuery: string;
  binTransferQuantity: string;
  binTransferFromBinCode: string;
  binTransferToBinCode: string;
  binTransferReferenceNo: string;
  binTransferRemarks: string;
  binTransferFeedback: FlashState;
  suggestedTransferBins: EmptyBinPublic[];
  canViewInventory: boolean;
  canConfirmTasks: boolean;
  working: string | null;
  onOpenDocument: (document: WarehouseDocumentPublic) => Promise<boolean>;
  onStartNewTransfer: () => void;
  onBinTransferMaterialQueryChange: (value: string) => void;
  onSelectBinTransferSource: (quant: InventoryQuantPublic) => void;
  onBinTransferQuantityChange: (value: string) => void;
  onBinTransferFromBinCodeChange: (value: string) => void;
  onBinTransferToBinCodeChange: (value: string) => void;
  onBinTransferReferenceNoChange: (value: string) => void;
  onBinTransferRemarksChange: (value: string) => void;
  onOpenBinTransferMaterialScanner: () => void;
  onOpenBinTransferBinScanner: () => void;
  onSubmitBinTransfer: () => void;
  onViewChange?: (view: BinTransferView, title?: string | null) => void;
}

export function BinTransferInboundView({
  binTransfers,
  transferSourceCandidates,
  selectedBinTransfer,
  selectedBinTransferItems,
  selectedBinTransferQuant,
  selectedBinTransferQuantId,
  binTransferMaterialQuery,
  binTransferQuantity,
  binTransferFromBinCode,
  binTransferToBinCode,
  binTransferReferenceNo,
  binTransferRemarks,
  binTransferFeedback,
  suggestedTransferBins,
  canViewInventory,
  canConfirmTasks,
  working,
  onOpenDocument,
  onStartNewTransfer,
  onBinTransferMaterialQueryChange,
  onSelectBinTransferSource,
  onBinTransferQuantityChange,
  onBinTransferFromBinCodeChange,
  onBinTransferToBinCodeChange,
  onBinTransferReferenceNoChange,
  onBinTransferRemarksChange,
  onOpenBinTransferMaterialScanner,
  onOpenBinTransferBinScanner,
  onSubmitBinTransfer,
  onViewChange,
}: BinTransferInboundViewProps) {
  const [search, setSearch] = useState("");
  const [sourceSearch, setSourceSearch] = useState("");
  const [stage, setStage] = useState<BinTransferView>("list");

  const sortedTransfers = useMemo(
    () =>
      [...binTransfers].sort((left, right) => {
        const leftDate = left.posting_date ?? "";
        const rightDate = right.posting_date ?? "";
        if (leftDate !== rightDate) return rightDate.localeCompare(leftDate);
        return left.document_no.localeCompare(right.document_no);
      }),
    [binTransfers],
  );

  const filteredTransfers = useMemo(
    () => sortedTransfers.filter((document) => matchesTransferDocumentSearch(document, search)),
    [search, sortedTransfers],
  );

  const filteredSourceCandidates = useMemo(() => {
    const query = sourceSearch || binTransferMaterialQuery;
    return transferSourceCandidates.filter((quant) => matchesTransferSourceSearch(quant, query));
  }, [binTransferMaterialQuery, sourceSearch, transferSourceCandidates]);

  useEffect(() => {
    setSearch("");
    setSourceSearch("");
    setStage("list");
  }, []);

  function backToList() {
    setStage("list");
    onViewChange?.("list", null);
  }

  async function openDocument(document: WarehouseDocumentPublic) {
    const loaded = await onOpenDocument(document);
    if (loaded) {
      setStage("detail");
      onViewChange?.("detail", document.document_no);
    }
  }

  function startCreate() {
    onStartNewTransfer();
    setSourceSearch("");
    setStage("create");
    onViewChange?.("create", "New transfer");
  }

  function exportList() {
    downloadCsv(
      "bin-transfers.csv",
      ["Document", "Status", "Reference", "Warehouse", "Plant", "Posting date", "Items"],
      filteredTransfers.map((document) => [
        document.document_no,
        document.status,
        document.external_reference_no ?? "",
        document.warehouse_code ?? "",
        document.plant_code ?? "",
        formatDate(document.posting_date),
        document.item_count,
      ]),
    );
  }

  if (stage === "detail" && selectedBinTransfer) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit gap-1.5 px-2 text-muted-foreground hover:text-foreground"
          onClick={backToList}
        >
          Back to list
        </Button>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <AdminPanel title="Transfer summary" description="Posted bin-to-bin movement document.">
            <dl className="divide-y divide-border/50">
              {[
                ["Document", selectedBinTransfer.document_no],
                ["Status", normalizeStatus(selectedBinTransfer.status)],
                ["Reference", selectedBinTransfer.external_reference_no ?? "—"],
                ["Warehouse", selectedBinTransfer.warehouse_code ?? "—"],
                ["Plant", selectedBinTransfer.plant_code ?? "—"],
                ["Posting date", formatDate(selectedBinTransfer.posting_date)],
                ["Items", String(selectedBinTransfer.item_count)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                  <dd className="text-right text-sm font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-border/50 px-4 py-3">
              <StatusBadge status={selectedBinTransfer.status} />
            </div>
          </AdminPanel>

          <AdminDataTable
            title="Transfer lines"
            description="Material movements between source and destination bins."
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>From bin</AdminTableHeadCell>
                  <AdminTableHeadCell>To bin</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">Qty</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {selectedBinTransferItems.length ? (
                  selectedBinTransferItems.map((item) => (
                    <AdminTableBodyRow key={item.id} interactive={false}>
                      <AdminTableCell className={transferCompactCellClass}>{item.line_no}</AdminTableCell>
                      <AdminTableCell className={transferCompactCellClass}>
                        <div className="font-mono text-sm font-semibold">{item.material_code}</div>
                        <div className="truncate text-xs text-muted-foreground">{item.material_name}</div>
                      </AdminTableCell>
                      <AdminTableCell className={cn(transferCompactCellClass, "font-mono text-sm")}>
                        {item.from_bin_code ?? "—"}
                      </AdminTableCell>
                      <AdminTableCell className={cn(transferCompactCellClass, "font-mono text-sm")}>
                        {item.to_bin_code ?? "—"}
                      </AdminTableCell>
                      <AdminTableCell className={cn(transferCompactCellClass, "text-right tabular-nums")}>
                        {formatQuantityWithUom(item.quantity, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell className={transferCompactCellClass}>
                        <StatusBadge status={item.status} />
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={6}>No line items are available for this document.</AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>
      </div>
    );
  }

  if (stage === "create") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit gap-1.5 px-2 text-muted-foreground hover:text-foreground"
          onClick={backToList}
        >
          Back to list
        </Button>

        {!canViewInventory ? (
          <p className="text-sm text-muted-foreground">
            Live source-stock search needs inventory view permission.
          </p>
        ) : null}

        {binTransferFeedback ? (
          <p className={cn("text-sm", binTransferFeedback.type === "error" ? "text-destructive" : "text-emerald-700")}>
            {binTransferFeedback.text}
          </p>
        ) : null}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AdminPanel title="Source stock" description="Search and select the stock position to transfer.">
            <div className="space-y-3 border-b border-border/50 p-4">
              <div className="flex gap-2">
                <Input
                  value={sourceSearch || binTransferMaterialQuery}
                  onChange={(event) => {
                    setSourceSearch(event.target.value);
                    onBinTransferMaterialQueryChange(event.target.value);
                  }}
                  placeholder="Material, bin, batch, or SU"
                  disabled={!canViewInventory}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenBinTransferMaterialScanner}
                  disabled={!canViewInventory}
                >
                  Scan
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{filteredSourceCandidates.length} matches</p>
            </div>
            <div className="max-h-[24rem] overflow-y-auto">
              {filteredSourceCandidates.length ? (
                filteredSourceCandidates.map((quant) => (
                  <button
                    key={quant.id}
                    type="button"
                    className={cn(
                      "flex w-full flex-col gap-1 border-b border-border/40 px-4 py-3 text-left transition-colors hover:bg-muted/30",
                      selectedBinTransferQuantId === quant.id && "bg-muted/50",
                    )}
                    onClick={() => onSelectBinTransferSource(quant)}
                    disabled={!canViewInventory}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-sm font-semibold">{quant.material_code}</span>
                      <span className="text-sm tabular-nums">
                        {quant.available_qty} {quant.uom}
                      </span>
                    </div>
                    <span className="truncate text-xs text-muted-foreground">{quant.material_name}</span>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span>{quant.bin_code ?? "No bin"}</span>
                      <span>{quant.storage_type_name ?? "—"}</span>
                      <span>{quant.batch_code ?? quant.su_no ?? "No batch / SU"}</span>
                    </div>
                  </button>
                ))
              ) : (
                <p className="p-4 text-sm text-muted-foreground">No stock positions match the current search.</p>
              )}
            </div>
          </AdminPanel>

          <AdminPanel title="Transfer action" description="Movement type 311 within the same warehouse.">
            {selectedBinTransferQuant ? (
              <div className="space-y-4 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Material</p>
                    <p className="font-mono text-sm font-semibold">{selectedBinTransferQuant.material_code}</p>
                    <p className="text-xs text-muted-foreground">{selectedBinTransferQuant.material_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Available qty</p>
                    <p className="text-sm font-medium">
                      {formatQuantityWithUom(selectedBinTransferQuant.available_qty, selectedBinTransferQuant.uom)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Warehouse</p>
                    <p className="text-sm font-medium">{selectedBinTransferQuant.warehouse_code ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Storage type</p>
                    <p className="text-sm font-medium">{selectedBinTransferQuant.storage_type_name ?? "—"}</p>
                  </div>
                </div>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">Transfer quantity</span>
                  <Input
                    type="number"
                    min={0}
                    step="0.001"
                    value={binTransferQuantity}
                    onChange={(event) => onBinTransferQuantityChange(event.target.value)}
                    placeholder={`Available ${selectedBinTransferQuant.available_qty}`}
                  />
                </label>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">From bin</span>
                  <Input
                    value={binTransferFromBinCode}
                    onChange={(event) => onBinTransferFromBinCodeChange(event.target.value)}
                    placeholder="Source bin"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">To bin</span>
                  <div className="flex gap-2">
                    <Input
                      value={binTransferToBinCode}
                      onChange={(event) => onBinTransferToBinCodeChange(event.target.value)}
                      placeholder="Scan destination bin"
                    />
                    <Button type="button" variant="outline" size="sm" onClick={onOpenBinTransferBinScanner}>
                      Scan
                    </Button>
                  </div>
                </div>

                {suggestedTransferBins.length ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Suggested empty bins</p>
                    <div className="flex flex-wrap gap-2">
                      {suggestedTransferBins.map((bin) => (
                        <Button
                          key={bin.bin_id}
                          type="button"
                          variant={binTransferToBinCode === bin.bin_code ? "default" : "outline"}
                          size="sm"
                          className="h-8 font-mono text-xs"
                          onClick={() => onBinTransferToBinCodeChange(bin.bin_code)}
                        >
                          {bin.bin_code}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">Reference</span>
                  <Input
                    value={binTransferReferenceNo}
                    onChange={(event) => onBinTransferReferenceNoChange(event.target.value)}
                    placeholder="Optional transfer reference"
                  />
                </label>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">Remarks</span>
                  <textarea
                    rows={3}
                    className="flex min-h-[5rem] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm"
                    value={binTransferRemarks}
                    onChange={(event) => onBinTransferRemarksChange(event.target.value)}
                    placeholder="Optional operator note"
                  />
                </label>

                {!canConfirmTasks ? (
                  <p className="text-sm text-muted-foreground">This user does not have transfer confirm permission.</p>
                ) : null}

                <Button
                  type="button"
                  className="w-full"
                  onClick={onSubmitBinTransfer}
                  disabled={working === "submit-bin-transfer" || !canConfirmTasks}
                >
                  {working === "submit-bin-transfer" ? "Posting transfer..." : "Post transfer"}
                </Button>
              </div>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">Select a source stock position to prepare the transfer.</p>
            )}
          </AdminPanel>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable className="min-h-[20rem] flex-1" contentClassName="flex min-h-0 flex-1 flex-col">
        <TransferListToolbar
          search={search}
          onSearchChange={setSearch}
          filteredCount={filteredTransfers.length}
          totalCount={sortedTransfers.length}
          placeholder="Search document, reference, plant, or warehouse"
          onExport={exportList}
          canCreate={canViewInventory && canConfirmTasks}
          onCreate={startCreate}
        />
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Document</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
              <AdminTableHeadCell>Reference</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Posting date</AdminTableHeadCell>
              <AdminTableHeadCell className="w-10">
                <span className="sr-only">Open</span>
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredTransfers.length ? (
              filteredTransfers.map((document) => (
                <AdminTableBodyRow key={document.id} onClick={() => void openDocument(document)}>
                  <AdminTableCell className={cn(transferCompactCellClass, "font-mono text-sm font-semibold")}>
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell className={transferCompactCellClass}>
                    <StatusBadge status={document.status} />
                  </AdminTableCell>
                  <AdminTableCell className={cn(transferCompactCellClass, "text-muted-foreground")}>
                    {document.external_reference_no ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={transferCompactCellClass}>
                    {document.warehouse_code ?? document.plant_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(transferCompactCellClass, "text-muted-foreground")}>
                    {formatDate(document.posting_date)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(transferCompactCellClass, "w-10 text-muted-foreground/50")}>
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                {sortedTransfers.length ? "No matching transfer documents." : "No bin transfer documents yet."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
