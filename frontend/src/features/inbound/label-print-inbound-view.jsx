import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  InboundListToolbar,
  inboundCompactCellClass,
} from "@/features/inbound/inbound-list-toolbar";
import {
  buildLabelPrintReceiptSummaries,
  buildLabelPrintTarget,
  downloadCsv,
  formatItemQuantity,
  managementTypeLabel,
  resolveLabelPrintDocument,
  resolveLabelPrintLineItems,
} from "@/features/inbound/inbound-shared";
import { AdminPanel, AdminPillBadge } from "@/components/layout/admin-ui";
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
  formatUomDisplay,
} from "@/pages/workspace/workspace-shared";

function matchesReceiptSummarySearch(summary, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return summary.searchText.includes(normalized);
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
  onCloseDocument,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("list");
  const [openingDocument, setOpeningDocument] = useState(null);

  const activeDocument = selectedGoodsReceipt ?? openingDocument;

  useEffect(() => {
    if (selectedGoodsReceipt) {
      setOpeningDocument(null);
    }
  }, [selectedGoodsReceipt]);

  const receiptSummaries = useMemo(
    () => buildLabelPrintReceiptSummaries(pendingPrintItems, goodsReceipts),
    [goodsReceipts, pendingPrintItems],
  );

  const filteredReceipts = useMemo(
    () =>
      receiptSummaries.filter((summary) =>
        matchesReceiptSummarySearch(summary, search),
      ),
    [receiptSummaries, search],
  );

  const lineItems = useMemo(() => {
    if (!activeDocument) return [];
    return resolveLabelPrintLineItems(
      activeDocument.id,
      pendingPrintItems,
      goodsReceiptItems,
    );
  }, [activeDocument, goodsReceiptItems, pendingPrintItems]);

  const activeLineItem = useMemo(() => {
    if (
      selectedGoodsReceiptItem &&
      lineItems.some((item) => item.id === selectedGoodsReceiptItem.id)
    ) {
      return selectedGoodsReceiptItem;
    }
    return lineItems[0] ?? null;
  }, [lineItems, selectedGoodsReceiptItem]);

  const activePrintTarget = useMemo(() => {
    if (!activeLineItem) return null;
    if (printTarget?.itemId === activeLineItem.id) {
      return printTarget;
    }
    return buildLabelPrintTarget(activeLineItem, activeDocument);
  }, [activeDocument, activeLineItem, printTarget]);

  const printedCount = useMemo(() => {
    if (!activeLineItem) return 0;
    return labels
      .filter(
        (label) =>
          label.document_item_id === activeLineItem.id &&
          label.status === "ACTIVE",
      )
      .reduce((total, label) => total + label.print_count, 0);
  }, [activeLineItem, labels]);

  const canPrintActiveLine = activeLineItem
    ? lineItems.some((item) => item.id === activeLineItem.id)
    : false;

  useEffect(() => {
    if (stage !== "detail" || !activeDocument) {
      return;
    }

    const hasPrintableLines = pendingPrintItems.some(
      (item) => item.document_id === activeDocument.id,
    );
    if (!hasPrintableLines) {
      setStage("list");
      setOpeningDocument(null);
      onViewChange?.("list", null);
      onCloseDocument?.();
    }
  }, [activeDocument, onCloseDocument, onViewChange, pendingPrintItems, stage]);

  function handleOpenPreview() {
    if (activeLineItem) {
      onSelectItem(activeLineItem);
    }
    onOpenLabelPreview();
  }

  async function openDocument(summary) {
    const document = resolveLabelPrintDocument(summary, goodsReceipts);
    setOpeningDocument(document);
    setStage("detail");
    onViewChange?.("detail", document.document_no);

    try {
      const loaded = await onOpenDocument(document);
      if (!loaded) {
        setStage("list");
        setOpeningDocument(null);
        onViewChange?.("list", null);
        return;
      }

      const pendingLines = resolveLabelPrintLineItems(
        document.id,
        pendingPrintItems,
        goodsReceiptItems,
      );
      if (pendingLines[0]) {
        onSelectItem(pendingLines[0]);
      }
    } catch {
      setStage("list");
      setOpeningDocument(null);
      onViewChange?.("list", null);
    }
  }

  function backToList() {
    setStage("list");
    setOpeningDocument(null);
    onViewChange?.("list", null);
    onCloseDocument?.();
  }

  function exportList() {
    downloadCsv(
      "label-print-gr-list.csv",
      ["GR No", "GR Date", "Supplier", "Pending items", "Pending qty"],
      filteredReceipts.map((summary) => [
        summary.documentNo,
        formatDate(summary.postingDate),
        summary.supplierLabel,
        summary.pendingItemCount,
        summary.pendingQuantityDisplay,
      ]),
    );
  }

  if (stage === "detail" && activeDocument) {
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
            description={`Pending label print lines for ${activeDocument.document_no}.`}
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>Type</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Open qty
                  </AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {lineItems.length ? (
                  lineItems.map((item) => (
                    <AdminTableBodyRow
                      key={item.id}
                      onClick={() => onSelectItem(item)}
                      className={
                        activeLineItem?.id === item.id
                          ? "bg-muted/40"
                          : undefined
                      }
                    >
                      <AdminTableCell className={inboundCompactCellClass}>
                        {item.line_no}
                      </AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <div className="font-mono text-sm font-semibold">
                          {item.material_code}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {item.material_name}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <AdminPillBadge tone="neutral">
                          {managementTypeLabel(item)}
                        </AdminPillBadge>
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          inboundCompactCellClass,
                          "text-right tabular-nums",
                        )}
                      >
                        {formatItemQuantity(item)}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={4}>
                    All lines on this GR have already been printed.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>

          <AdminPanel
            title="Print summary"
            description="Review the selected line and print labels."
          >
            {activeLineItem && activePrintTarget ? (
              <div className="space-y-4 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold text-black dark:text-white">GR no.</p>
                    <p className="font-mono text-xs font-normal text-black dark:text-white">
                      {activePrintTarget.documentNo}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-black dark:text-white">Material</p>
                    <p className="font-mono text-xs font-normal text-black dark:text-white">
                      {activePrintTarget.materialCode}
                    </p>
                    <p className="text-xs font-normal text-black dark:text-white">
                      {activePrintTarget.materialName}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-black dark:text-white">Open qty</p>
                    <p className="text-xs font-normal text-black dark:text-white">
                      {formatItemQuantity(activeLineItem)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-black dark:text-white">
                      Printed labels
                    </p>
                    <p className="text-xs font-normal text-black dark:text-white">{printedCount}</p>
                  </div>
                </div>

                {!canPrintLabels ? (
                  <p className="text-xs font-normal text-black dark:text-white">
                    This user can view the print queue but does not have print
                    permission.
                  </p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-xs">
                    <span className="text-xs font-bold text-black dark:text-white">
                      Copies
                    </span>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={printCopies}
                      onChange={(event) =>
                        onSelectPrintCopies(Number(event.target.value))
                      }
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="text-xs font-bold text-black dark:text-white">
                      Printer name
                    </span>
                    <Input
                      value={printerName}
                      onChange={(event) =>
                        onSelectPrinterName(event.target.value)
                      }
                      placeholder="Optional printer mapping"
                    />
                  </label>
                </div>

                <div className="rounded-lg border border-border/60 bg-muted/20 p-4 text-xs">
                  <p className="text-xs font-bold tracking-wide text-black uppercase dark:text-white">
                    Label preview
                  </p>
                  <p className="mt-2 font-mono text-xs font-normal text-black dark:text-white">
                    {activePrintTarget.materialCode}
                  </p>
                  <p className="text-xs font-normal text-black dark:text-white">
                    {activePrintTarget.materialName}
                  </p>
                  <p className="mt-3 text-xs font-bold text-black dark:text-white">GR / Qty</p>
                  <p className="text-xs font-normal text-black dark:text-white">
                    {activePrintTarget.documentNo} ·{" "}
                    {formatQuantityWithUom(
                      activePrintTarget.quantity,
                      activePrintTarget.uom,
                    )}
                  </p>
                  <p className="mt-1 text-xs font-normal text-black dark:text-white">
                    UOM: {formatUomDisplay(activeLineItem.uom)}
                  </p>
                </div>

                <Button
                  type="button"
                  className="w-full"
                  onClick={handleOpenPreview}
                  disabled={
                    working === "print-labels" ||
                    !canPrintLabels ||
                    !canPrintActiveLine
                  }
                >
                  {working === "print-labels"
                    ? "Printing..."
                    : printCopies > 1
                      ? `Print ${printCopies} labels`
                      : "Print label"}
                </Button>
              </div>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">
                Select a GR line item to prepare label printing.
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
        <InboundListToolbar
          search={search}
          onSearchChange={setSearch}
          filteredCount={filteredReceipts.length}
          totalCount={receiptSummaries.length}
          placeholder="Search GR no., supplier, plant, or warehouse"
          onExport={exportList}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>GR number</AdminTableHeadCell>
              <AdminTableHeadCell>GR date</AdminTableHeadCell>
              <AdminTableHeadCell>Supplier</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">
                Pending items
              </AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">
                Pending qty
              </AdminTableHeadCell>
              <AdminTableHeadCell className="w-10">
                <span className="sr-only">Open</span>
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredReceipts.length ? (
              filteredReceipts.map((summary) => (
                <AdminTableBodyRow
                  key={summary.documentId}
                  onClick={() => void openDocument(summary)}
                >
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "font-mono text-sm font-semibold",
                    )}
                  >
                    {summary.documentNo}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-muted-foreground",
                    )}
                  >
                    {formatDate(summary.postingDate)}
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    {summary.supplierLabel}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-right tabular-nums",
                    )}
                  >
                    {summary.pendingItemCount}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-right tabular-nums",
                    )}
                  >
                    {summary.pendingQuantityDisplay}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "w-10 text-muted-foreground/50",
                    )}
                  >
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                {receiptSummaries.length
                  ? "No matching goods receipts."
                  : "No GRs are waiting for label print."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
