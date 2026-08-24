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
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
  normalizeStatus,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

export function PlantTransferInboundView({
  plantTransfers,
  plantTransferSourceCandidates,
  selectedPlantTransfer,
  selectedPlantTransferItems,
  selectedPlantTransferQuant,
  selectedPlantTransferQuantId,
  selectedPlantTransferDestination,
  plantTransferMaterialQuery,
  plantTransferQuantity,
  plantTransferFromBinCode,
  plantTransferToBinCode,
  plantTransferReferenceNo,
  plantTransferRemarks,
  plantTransferFeedback,
  suggestedPlantTransferBins,
  canViewInventory,
  canConfirmTasks,
  working,
  onOpenDocument,
  onStartNewTransfer,
  onPlantTransferMaterialQueryChange,
  onSelectPlantTransferSource,
  onPlantTransferQuantityChange,
  onPlantTransferFromBinCodeChange,
  onPlantTransferToBinCodeChange,
  onPlantTransferReferenceNoChange,
  onPlantTransferRemarksChange,
  onSubmitPlantTransfer,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [sourceSearch, setSourceSearch] = useState("");
  const [stage, setStage] = useState("list");

  const sortedTransfers = useMemo(
    () =>
      [...plantTransfers].sort((left, right) => {
        const leftDate = left.posting_date ?? "";
        const rightDate = right.posting_date ?? "";
        if (leftDate !== rightDate) return rightDate.localeCompare(leftDate);
        return left.document_no.localeCompare(right.document_no);
      }),
    [plantTransfers],
  );

  const filteredTransfers = useMemo(
    () =>
      sortedTransfers.filter((document) =>
        matchesTransferDocumentSearch(document, search),
      ),
    [search, sortedTransfers],
  );

  const filteredSourceCandidates = useMemo(() => {
    const query = sourceSearch || plantTransferMaterialQuery;
    return plantTransferSourceCandidates.filter((quant) =>
      matchesTransferSourceSearch(quant, query),
    );
  }, [plantTransferMaterialQuery, plantTransferSourceCandidates, sourceSearch]);

  useEffect(() => {
    setSearch("");
    setSourceSearch("");
    setStage("list");
  }, []);

  function backToList() {
    setStage("list");
    onViewChange?.("list", null);
  }

  async function openDocument(document) {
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
      "plant-transfers.csv",
      [
        "Document",
        "Status",
        "Reference",
        "Warehouse",
        "Plant",
        "Posting date",
        "Items",
      ],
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

  if (stage === "detail" && selectedPlantTransfer) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit gap-1.5 px-2 text-muted-foreground hover:text-foreground"
          onClick={backToList}
        >
          <svg 
            viewBox="0 0 24 24" 
            width="24" 
            height="24" 
            fill="none" 
            stroke="currentColor" 
            stroke-width="2.5" 
            stroke-linecap="round" 
            stroke-linejoin="round" 
            aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </Button>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <AdminPanel
            title="Transfer summary"
            description="Posted plant-to-plant movement document."
          >
            <dl className="divide-y divide-border/50">
              {[
                ["Document", selectedPlantTransfer.document_no],
                ["Status", normalizeStatus(selectedPlantTransfer.status)],
                [
                  "Reference",
                  selectedPlantTransfer.external_reference_no ?? "—",
                ],
                ["Source plant", selectedPlantTransfer.plant_code ?? "—"],
                ["Warehouse", selectedPlantTransfer.warehouse_code ?? "—"],
                [
                  "Posting date",
                  formatDate(selectedPlantTransfer.posting_date),
                ],
                ["Items", String(selectedPlantTransfer.item_count)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-start justify-between gap-4 px-4 py-3"
                >
                  <dt className="text-xs font-medium text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="text-right text-sm font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-border/50 px-4 py-3">
              <StatusBadge status={selectedPlantTransfer.status} />
            </div>
          </AdminPanel>

          <AdminDataTable
            title="Transfer lines"
            description="Material movements across plants."
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>From</AdminTableHeadCell>
                  <AdminTableHeadCell>To</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Qty
                  </AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {selectedPlantTransferItems.length ? (
                  selectedPlantTransferItems.map((item) => (
                    <AdminTableBodyRow key={item.id} interactive={false}>
                      <AdminTableCell className={transferCompactCellClass}>
                        {item.line_no}
                      </AdminTableCell>
                      <AdminTableCell className={transferCompactCellClass}>
                        <div className="font-mono text-sm font-semibold">
                          {item.material_code}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {item.material_name}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className={transferCompactCellClass}>
                        <div className="text-sm">
                          {item.from_plant_code ?? "—"}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {item.from_bin_code ?? "—"}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className={transferCompactCellClass}>
                        <div className="text-sm">
                          {item.to_plant_code ?? "—"}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {item.to_bin_code ?? "—"}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          transferCompactCellClass,
                          "text-right tabular-nums",
                        )}
                      >
                        {formatQuantityWithUom(item.quantity, item.uom)}
                      </AdminTableCell>
                      <AdminTableCell className={transferCompactCellClass}>
                        <StatusBadge status={item.status} />
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={6}>
                    No line items are available for this document.
                  </AdminTableEmptyRow>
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
          <svg 
            viewBox="0 0 24 24" 
            width="24" 
            height="24" 
            fill="none" 
            stroke="currentColor" 
            stroke-width="2.5" 
            stroke-linecap="round" 
            stroke-linejoin="round" 
            aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </Button>

        {!canViewInventory ? (
          <p className="text-sm text-muted-foreground">
            Live source-stock search needs inventory view permission.
          </p>
        ) : null}

        {plantTransferFeedback ? (
          <p
            className={cn(
              "text-sm",
              plantTransferFeedback.type === "error"
                ? "text-destructive"
                : "text-emerald-700",
            )}
          >
            {plantTransferFeedback.text}
          </p>
        ) : null}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AdminPanel
            title="Source stock"
            description="Search and select stock in the source plant."
          >
            <div className="space-y-3 border-b border-border/50 p-4">
              <Input
                value={sourceSearch || plantTransferMaterialQuery}
                onChange={(event) => {
                  setSourceSearch(event.target.value);
                  onPlantTransferMaterialQueryChange(event.target.value);
                }}
                placeholder="Material, bin, batch, plant, or SU"
                disabled={!canViewInventory}
              />

              <p className="text-xs text-muted-foreground">
                {filteredSourceCandidates.length} matches
              </p>
            </div>
            <div className="max-h-[24rem] overflow-y-auto">
              {filteredSourceCandidates.length ? (
                filteredSourceCandidates.map((quant) => (
                  <button
                    key={quant.id}
                    type="button"
                    className={cn(
                      "flex w-full flex-col gap-1 border-b border-border/40 px-4 py-3 text-left transition-colors hover:bg-muted/30",
                      selectedPlantTransferQuantId === quant.id &&
                        "bg-muted/50",
                    )}
                    onClick={() => onSelectPlantTransferSource(quant)}
                    disabled={!canViewInventory}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-sm font-semibold">
                        {quant.material_code}
                      </span>
                      <span className="text-sm tabular-nums">
                        {quant.available_qty} {quant.uom}
                      </span>
                    </div>
                    <span className="truncate text-xs text-muted-foreground">
                      {quant.material_name}
                    </span>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span>{quant.bin_code ?? "No bin"}</span>
                      <span>{quant.warehouse_code ?? "—"}</span>
                      <span>{quant.plant_code ?? "—"}</span>
                    </div>
                  </button>
                ))
              ) : (
                <p className="p-4 text-sm text-muted-foreground">
                  No stock positions match the current search.
                </p>
              )}
            </div>
          </AdminPanel>

          <AdminPanel
            title="Transfer action"
            description="Movement type 351 to a destination bin in another plant."
          >
            {selectedPlantTransferQuant ? (
              <div className="space-y-4 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Material</p>
                    <p className="font-mono text-sm font-semibold">
                      {selectedPlantTransferQuant.material_code}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {selectedPlantTransferQuant.material_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Available qty
                    </p>
                    <p className="text-sm font-medium">
                      {formatQuantityWithUom(
                        selectedPlantTransferQuant.available_qty,
                        selectedPlantTransferQuant.uom,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Source plant
                    </p>
                    <p className="text-sm font-medium">
                      {selectedPlantTransferQuant.plant_code ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Source warehouse
                    </p>
                    <p className="text-sm font-medium">
                      {selectedPlantTransferQuant.warehouse_code ?? "—"}
                    </p>
                  </div>
                </div>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">
                    Transfer quantity
                  </span>
                  <Input
                    value={plantTransferQuantity}
                    onChange={(event) =>
                      onPlantTransferQuantityChange(event.target.value)
                    }
                    placeholder={`Available ${selectedPlantTransferQuant.available_qty}`}
                  />
                </label>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">
                    Source bin
                  </span>
                  <Input
                    value={plantTransferFromBinCode}
                    onChange={(event) =>
                      onPlantTransferFromBinCodeChange(event.target.value)
                    }
                    placeholder="Source bin"
                  />
                </label>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">
                    Destination bin
                  </span>
                  <Input
                    value={plantTransferToBinCode}
                    onChange={(event) =>
                      onPlantTransferToBinCodeChange(event.target.value)
                    }
                    placeholder="Destination bin in another plant"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Destination plant
                    </p>
                    <p className="text-sm font-medium">
                      {selectedPlantTransferDestination?.plant_code ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Destination warehouse
                    </p>
                    <p className="text-sm font-medium">
                      {selectedPlantTransferDestination?.warehouse_code ?? "—"}
                    </p>
                  </div>
                </div>

                {suggestedPlantTransferBins.length ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Suggested destination bins
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {suggestedPlantTransferBins.map((bin) => (
                        <Button
                          key={bin.bin_id}
                          type="button"
                          variant={
                            plantTransferToBinCode === bin.bin_code
                              ? "default"
                              : "outline"
                          }
                          size="sm"
                          className="h-8 font-mono text-xs"
                          onClick={() =>
                            onPlantTransferToBinCodeChange(bin.bin_code)
                          }
                        >
                          {bin.bin_code}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">
                    Reference
                  </span>
                  <Input
                    value={plantTransferReferenceNo}
                    onChange={(event) =>
                      onPlantTransferReferenceNoChange(event.target.value)
                    }
                    placeholder="Optional transfer reference"
                  />
                </label>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">
                    Remarks
                  </span>
                  <textarea
                    rows={3}
                    className="flex min-h-[5rem] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm"
                    value={plantTransferRemarks}
                    onChange={(event) =>
                      onPlantTransferRemarksChange(event.target.value)
                    }
                    placeholder="Optional operator note"
                  />
                </label>

                {!canConfirmTasks ? (
                  <p className="text-sm text-muted-foreground">
                    This user does not have transfer confirm permission.
                  </p>
                ) : null}

                <Button
                  type="button"
                  className="w-full"
                  onClick={onSubmitPlantTransfer}
                  disabled={
                    working === "submit-plant-transfer" || !canConfirmTasks
                  }
                >
                  {working === "submit-plant-transfer"
                    ? "Posting transfer..."
                    : "Post transfer"}
                </Button>
              </div>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">
                Select a source stock position to prepare the transfer.
              </p>
            )}
          </AdminPanel>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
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
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
              <AdminTableHeadCell>Posting date</AdminTableHeadCell>
              <AdminTableHeadCell className="w-10">
                <span className="sr-only">Open</span>
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredTransfers.length ? (
              filteredTransfers.map((document) => (
                <AdminTableBodyRow
                  key={document.id}
                  onClick={() => void openDocument(document)}
                >
                  <AdminTableCell
                    className={cn(
                      transferCompactCellClass,
                      "font-mono text-sm font-semibold",
                    )}
                  >
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell className={transferCompactCellClass}>
                    <StatusBadge status={document.status} />
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      transferCompactCellClass,
                      "text-muted-foreground",
                    )}
                  >
                    {document.external_reference_no ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={transferCompactCellClass}>
                    {document.plant_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      transferCompactCellClass,
                      "text-muted-foreground",
                    )}
                  >
                    {formatDate(document.posting_date)}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      transferCompactCellClass,
                      "w-10 text-muted-foreground/50",
                    )}
                  >
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                {sortedTransfers.length
                  ? "No matching transfer documents."
                  : "No plant transfer documents yet."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
