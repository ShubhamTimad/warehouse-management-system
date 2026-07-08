import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { InboundListToolbar, inboundCompactCellClass } from "@/features/inbound/inbound-list-toolbar";
import { downloadCsv, formatItemQuantity, managementTypeLabel } from "@/features/inbound/inbound-shared";
import { AdminPanel, AdminPillBadge } from "@/components/layout/admin-ui";
import { AdminDataTable, AdminTableBodyRow } from "@/components/layout/list-page-ui";
import { AdminTableCell, AdminTableEmptyRow, AdminTableHeadCell, AdminTableHeaderRow } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatQuantityWithUom, formatUomDisplay } from "@/pages/workspace/workspace-shared";
import type {
  PendingLabelItemPublic,
  WarehouseDocumentItemPublic,
  WarehouseDocumentPublic,
  WarehouseLabelPublic,
} from "@/types/api";
import type { LabelPrintTarget } from "@/pages/workspace/workspace-types";

export type LabelPrintView = "list" | "detail";

interface LabelPrintInboundViewProps {
  goodsReceipts: WarehouseDocumentPublic[];
  goodsReceiptItems: WarehouseDocumentItemPublic[];
  pendingPrintItems: PendingLabelItemPublic[];
  labels: WarehouseLabelPublic[];
  selectedGoodsReceipt: WarehouseDocumentPublic | null;
  selectedGoodsReceiptItem: WarehouseDocumentItemPublic | null;
  printCopies: number;
  printTarget: LabelPrintTarget | null;
  printerName: string;
  canPrintLabels: boolean;
  working: string | null;
  onOpenDocument: (document: WarehouseDocumentPublic) => Promise<boolean>;
  onSelectItem: (item: WarehouseDocumentItemPublic) => void;
  onSelectPrintCopies: (value: number) => void;
  onSelectPrinterName: (value: string) => void;
  onOpenLabelPreview: () => void;
  onViewChange?: (view: LabelPrintView, documentNo?: string | null) => void;
}

function matchesGrSearch(document: WarehouseDocumentPublic, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    document.document_no,
    document.external_reference_no ?? "",
    document.supplier_code ?? "",
    document.supplier_name ?? "",
    document.plant_code ?? "",
    document.warehouse_code ?? "",
    document.material_codes.join(" "),
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

export function LabelPrintInboundView({
  goodsReceipts,
  goodsReceiptItems,
  pendingPrintItems,
  labels,
  selectedGoodsReceipt,
  selectedGoodsReceiptItem,
  printCopies,
  printTarget,
  printerName,
  canPrintLabels,
  working,
  onOpenDocument,
  onSelectItem,
  onSelectPrintCopies,
  onSelectPrinterName,
  onOpenLabelPreview,
  onViewChange,
}: LabelPrintInboundViewProps) {
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState<LabelPrintView>("list");

  const pendingItemIds = useMemo(() => new Set(pendingPrintItems.map((item) => item.item_id)), [pendingPrintItems]);

  const receiptsWithPending = useMemo(
    () => goodsReceipts.filter((document) => pendingPrintItems.some((item) => item.document_id === document.id)),
    [goodsReceipts, pendingPrintItems],
  );

  const filteredReceipts = useMemo(
    () =>
      receiptsWithPending
        .filter((document) => matchesGrSearch(document, search))
        .sort((left, right) => left.document_no.localeCompare(right.document_no)),
    [receiptsWithPending, search],
  );

  const lineItems = useMemo(() => {
    if (!selectedGoodsReceipt) return [];
    return goodsReceiptItems.filter(
      (item) => item.document_id === selectedGoodsReceipt.id && pendingItemIds.has(item.id),
    );
  }, [goodsReceiptItems, pendingItemIds, selectedGoodsReceipt]);

  const printedCount = useMemo(() => {
    if (!selectedGoodsReceiptItem) return 0;
    return labels
      .filter((label) => label.document_item_id === selectedGoodsReceiptItem.id && label.status === "ACTIVE")
      .reduce((total, label) => total + label.print_count, 0);
  }, [labels, selectedGoodsReceiptItem]);

  const isPending = selectedGoodsReceiptItem ? pendingItemIds.has(selectedGoodsReceiptItem.id) : false;

  async function openDocument(document: WarehouseDocumentPublic) {
    const loaded = await onOpenDocument(document);
    if (loaded) {
      setStage("detail");
      onViewChange?.("detail", document.document_no);
    }
  }

  function backToList() {
    setStage("list");
    onViewChange?.("list", null);
  }

  function exportList() {
    downloadCsv(
      "label-print-gr-list.csv",
      ["GR No", "GR Date", "Supplier", "Items", "Total Qty"],
      filteredReceipts.map((document) => [
        document.document_no,
        formatDate(document.posting_date),
        document.supplier_name || document.supplier_code || "",
        document.item_count,
        formatQuantityWithUom(document.total_quantity, document.quantity_uom),
      ]),
    );
  }

  if (stage === "detail" && selectedGoodsReceipt) {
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

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <AdminDataTable
            title="GR line items"
            description={`Pending label print lines for ${selectedGoodsReceipt.document_no}.`}
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>Type</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">Open qty</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {lineItems.length ? (
                  lineItems.map((item) => (
                    <AdminTableBodyRow
                      key={item.id}
                      onClick={() => onSelectItem(item)}
                      className={selectedGoodsReceiptItem?.id === item.id ? "bg-muted/40" : undefined}
                    >
                      <AdminTableCell className={inboundCompactCellClass}>{item.line_no}</AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <div className="font-mono text-sm font-semibold">{item.material_code}</div>
                        <div className="truncate text-xs text-muted-foreground">{item.material_name}</div>
                      </AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <AdminPillBadge tone="neutral">{managementTypeLabel(item)}</AdminPillBadge>
                      </AdminTableCell>
                      <AdminTableCell className={cn(inboundCompactCellClass, "text-right tabular-nums")}>
                        {formatItemQuantity(item)}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={4}>All lines on this GR have already been printed.</AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>

          <AdminPanel title="Print summary" description="Review the selected line and print labels.">
            {selectedGoodsReceiptItem && printTarget && isPending ? (
              <div className="space-y-4 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">GR no.</p>
                    <p className="font-mono text-sm font-semibold">{printTarget.documentNo}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Material</p>
                    <p className="font-mono text-sm font-semibold">{printTarget.materialCode}</p>
                    <p className="text-xs text-muted-foreground">{printTarget.materialName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Open qty</p>
                    <p className="text-sm font-medium">{formatItemQuantity(selectedGoodsReceiptItem)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Printed labels</p>
                    <p className="text-sm font-medium">{printedCount}</p>
                  </div>
                </div>

                {!canPrintLabels ? (
                  <p className="text-sm text-muted-foreground">
                    This user can view the print queue but does not have print permission.
                  </p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm">
                    <span className="text-xs font-medium text-muted-foreground">Copies</span>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={printCopies}
                      onChange={(event) => onSelectPrintCopies(Number(event.target.value))}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span className="text-xs font-medium text-muted-foreground">Printer name</span>
                    <Input
                      value={printerName}
                      onChange={(event) => onSelectPrinterName(event.target.value)}
                      placeholder="Optional printer mapping"
                    />
                  </label>
                </div>

                <div className="rounded-lg border border-border/60 bg-muted/20 p-4 text-sm">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Label preview</p>
                  <p className="mt-2 font-mono font-semibold">{printTarget.materialCode}</p>
                  <p className="text-muted-foreground">{printTarget.materialName}</p>
                  <p className="mt-3 text-xs text-muted-foreground">GR / Qty</p>
                  <p className="font-medium">
                    {printTarget.documentNo} · {formatQuantityWithUom(printTarget.quantity, printTarget.uom)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    UOM: {formatUomDisplay(selectedGoodsReceiptItem.uom)}
                  </p>
                </div>

                <Button
                  type="button"
                  className="w-full"
                  onClick={onOpenLabelPreview}
                  disabled={working === "print-labels" || !canPrintLabels || !isPending}
                >
                  {working === "print-labels" ? "Printing..." : printCopies > 1 ? `Print ${printCopies} labels` : "Print label"}
                </Button>
              </div>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">Select a GR line item to prepare label printing.</p>
            )}
          </AdminPanel>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable className="min-h-[20rem] flex-1" contentClassName="flex min-h-0 flex-1 flex-col">
        <InboundListToolbar
          search={search}
          onSearchChange={setSearch}
          filteredCount={filteredReceipts.length}
          totalCount={receiptsWithPending.length}
          placeholder="Search GR no., supplier, plant, or warehouse"
          onExport={exportList}
        />
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>GR number</AdminTableHeadCell>
              <AdminTableHeadCell>GR date</AdminTableHeadCell>
              <AdminTableHeadCell>Supplier</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">Items</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">Total qty</AdminTableHeadCell>
              <AdminTableHeadCell className="w-10">
                <span className="sr-only">Open</span>
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredReceipts.length ? (
              filteredReceipts.map((document) => (
                <AdminTableBodyRow key={document.id} onClick={() => void openDocument(document)}>
                  <AdminTableCell className={cn(inboundCompactCellClass, "font-mono text-sm font-semibold")}>
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "text-muted-foreground")}>
                    {formatDate(document.posting_date)}
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    {document.supplier_name || document.supplier_code || "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "text-right tabular-nums")}>
                    {document.item_count}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "text-right tabular-nums")}>
                    {formatQuantityWithUom(document.total_quantity, document.quantity_uom)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "w-10 text-muted-foreground/50")}>
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                {receiptsWithPending.length ? "No matching goods receipts." : "No GRs are waiting for label print."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
