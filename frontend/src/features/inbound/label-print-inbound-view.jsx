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
  materials,
  selectedGoodsReceipt,
  selectedGoodsReceiptItem,
  printCopies,
  printTarget,
  printerName,
  labelSize = "large",
  codeType = "qr",
  canPrintLabels,
  working,
  activeWarehouseCode = "",
  allowedWarehouseCodes = null,
  onOpenDocument,
  onSelectItem,
  onSelectPrintCopies,
  onSelectPrinterName,
  onSelectLabelSize,
  onSelectCodeType,
  onOpenLabelPreview,
  onPrintAllDocumentLabels,
  onCloseDocument,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("list");
  const [openingDocument, setOpeningDocument] = useState(null);

  const materialsMap = useMemo(
    () => new Map((materials ?? []).map((m) => [m.material_code, m])),
    [materials],
  );

  const activeDocument = selectedGoodsReceipt ?? openingDocument;

  useEffect(() => {
    if (selectedGoodsReceipt) {
      setOpeningDocument(null);
    }
  }, [selectedGoodsReceipt]);

  const scopedPendingPrintItems = useMemo(() => {
    const active = String(activeWarehouseCode || "").trim().toUpperCase();
    const allowed = Array.isArray(allowedWarehouseCodes)
      ? new Set(
          allowedWarehouseCodes
            .map((code) => String(code || "").trim().toUpperCase())
            .filter(Boolean),
        )
      : null;

    return (pendingPrintItems || []).filter((item) => {
      const code = String(item.warehouse_code || "").trim().toUpperCase();
      if (active) return code === active;
      if (allowed && allowed.size > 0) return allowed.has(code);
      return true;
    });
  }, [activeWarehouseCode, allowedWarehouseCodes, pendingPrintItems]);

  const receiptSummaries = useMemo(
    () => buildLabelPrintReceiptSummaries(scopedPendingPrintItems, goodsReceipts),
    [goodsReceipts, scopedPendingPrintItems],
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
      scopedPendingPrintItems,
      goodsReceiptItems,
    );
  }, [activeDocument, goodsReceiptItems, scopedPendingPrintItems]);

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
    if (printTarget?.itemId === activeLineItem.id && printTarget?.isSerialManaged) {
      return printTarget;
    }
    return buildLabelPrintTarget(activeLineItem, activeDocument, { materialsMap });
  }, [activeDocument, activeLineItem, materialsMap, printTarget]);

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
    if (!selectedGoodsReceipt && !openingDocument) {
      setStage("list");
    }
  }, [selectedGoodsReceipt, openingDocument]);

  useEffect(() => {
    if (stage !== "detail" || !activeDocument) {
      return;
    }

    const hasPrintableLines = scopedPendingPrintItems.some(
      (item) => item.document_id === activeDocument.id,
    );
    if (!hasPrintableLines) {
      setStage("list");
      setOpeningDocument(null);
      onViewChange?.("list", null);
      onCloseDocument?.();
    }
  }, [activeDocument, onCloseDocument, onViewChange, scopedPendingPrintItems, stage]);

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
        scopedPendingPrintItems,
        loaded,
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

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <AdminDataTable
            title="GR Line Item"
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="!text-[13px]">
                    Line
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-[13px]">
                    Material Code
                  </AdminTableHeadCell>

                  <AdminTableHeadCell className="!text-[13px]">
                    Material
                  </AdminTableHeadCell>

                  <AdminTableHeadCell className="!text-[13px]">
                    Type
                  </AdminTableHeadCell>

                  <AdminTableHeadCell className="!text-[13px] text-right">
                    Quantity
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
                        <div className="font-mono text-sm font-normal">
                          {item.material_code}
                        </div>

                      </AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <div className="font-mono text-sm font-normal">
                          {item.material_name}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <AdminPillBadge tone={managementTypeLabel(item, { materialsMap }) === "Serial" ? "info" : "neutral"}>
                          {managementTypeLabel(item, { materialsMap })}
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
            title="Print Summary"
          >
            {activeLineItem && activePrintTarget ? (
              <div className="space-y-4 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold text-black dark:text-white">GR No.</p>
                    <p className="font-mono text-xs font-normal text-black dark:text-white">
                      {activePrintTarget.documentNo}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-black dark:text-white">Material</p>
                    {/* <p className="font-mono text-xs font-normal text-black dark:text-white">
                      {activePrintTarget.materialCode}
                    </p> */}
                    <p className="font-mono text-xs font-normal text-black dark:text-white">
                      {activePrintTarget.materialName}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-black dark:text-white">Quantity</p>
                    <p className="text-xs font-normal text-black dark:text-white">
                      {formatItemQuantity(activeLineItem)}
                    </p>
                  </div>
                  <div>
                    {/* <p className="text-xs font-bold text-black dark:text-white">
                      Printed Labels
                    </p> */}
                    {/* <p className="text-xs font-normal text-black dark:text-white">{printedCount}</p> */}
                  </div>
                </div>

                {!canPrintLabels ? (
                  <p className="text-xs font-normal text-black dark:text-white">
                    This user can view the print queue but does not have print
                    permission.
                  </p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1.5 text-xs">
                    <span className="text-xs font-bold text-black dark:text-white">
                      Copies
                    </span>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={printCopies === "" ? "" : printCopies}
                      onChange={(event) => {
                        const raw = event.target.value;
                        if (raw === "") {
                          onSelectPrintCopies("");
                        } else {
                          const num = parseInt(raw, 10);
                          onSelectPrintCopies(isNaN(num) ? "" : num);
                        }
                      }}
                      onBlur={() => {
                        if (!printCopies || Number(printCopies) < 1) {
                          onSelectPrintCopies(1);
                        }
                      }}
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="text-xs font-bold text-black dark:text-white">
                      Printer Name
                    </span>
                    <Input
                      value={printerName}
                      onChange={(event) =>
                        onSelectPrinterName(event.target.value)
                      }
                      placeholder="Optional printer mapping"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="text-xs font-bold text-black dark:text-white">
                      Label Size
                    </span>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground font-medium cursor-pointer"
                      value={labelSize}
                      onChange={(event) => onSelectLabelSize?.(event.target.value)}
                    >
                      <option value="micro">Micro</option>
                      <option value="small">Small</option>
                      <option value="medium">Medium</option>
                      <option value="large">Large</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="text-xs font-bold text-black dark:text-white">
                      Code Format
                    </span>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground font-medium cursor-pointer"
                      value={codeType}
                      onChange={(event) => onSelectCodeType?.(event.target.value)}
                    >
                      <option value="qr">QR Code (2D)</option>
                      <option value="barcode">Barcode (1D / Code 128)</option>
                    </select>
                  </label>
                </div>

                {/* <div className="rounded-lg border border-blue-200/80 bg-blue-50/40 p-4 text-xs dark:border-blue-900/50 dark:bg-blue-950/20">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold tracking-wide text-blue-700 uppercase dark:text-blue-400">
                      Label Summary ({activePrintTarget.isSerialManaged ? "Serial Managed" : "Standard"})
                    </p>
                    {activePrintTarget.isSerialManaged ? (
                      <span className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {activePrintTarget.totalUnits ?? Math.round(activePrintTarget.quantity)} Serial Labels
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 font-mono text-sm font-semibold text-foreground">
                    {activePrintTarget.materialCode}
                  </p>
                  <p className="text-xs font-normal text-muted-foreground">
                    {activePrintTarget.materialName}
                  </p>

                  {activePrintTarget.isSerialManaged ? (
                    <div className="mt-3 space-y-1.5 border-t border-blue-200/60 pt-2.5 dark:border-blue-900/40">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">Label Quantity:</span>
                        <span className="font-medium text-blue-600 dark:text-blue-400">1.000 {formatUomDisplay(activeLineItem.uom)} / Label</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">Total Labels to Print:</span>
                        <span className="font-bold text-foreground">{activePrintTarget.totalUnits ?? Math.round(activePrintTarget.quantity)} Individual QR Labels</span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono text-[11px] text-muted-foreground">
                        <span>Serial Pattern:</span>
                        <span>SN-000001...</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 border-t border-border/40 pt-2 text-xs">
                      <p className="font-bold text-foreground">GR / Qty</p>
                      <p className="text-muted-foreground">
                        {activePrintTarget.documentNo} · {formatQuantityWithUom(activePrintTarget.quantity, activePrintTarget.uom)}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        UOM: {formatUomDisplay(activeLineItem.uom)}
                      </p>
                    </div>
                  )}
                </div> */}

                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    type="button"
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm"
                    onClick={handleOpenPreview}
                    disabled={
                      working === "print-labels" ||
                      !canPrintLabels ||
                      !canPrintActiveLine
                    }
                  >
                    {working === "print-labels"
                      ? "Printing..."
                      : activePrintTarget?.serialLabels?.length > 1
                        ? `Print All ${activePrintTarget.serialLabels.length} Serial Label`
                        : "Print All Label"}
                  </Button>

                  {lineItems.length > 1 && onPrintAllDocumentLabels ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full font-medium border-border/80 text-foreground hover:bg-muted/50"
                      onClick={onPrintAllDocumentLabels}
                      disabled={working === "print-labels" || !canPrintLabels}
                    >
                      Print All Document Line ({lineItems.length})
                    </Button>
                  ) : null}
                </div>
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
              <AdminTableHeadCell className="!text-[13px]">
                GR Number
              </AdminTableHeadCell>

              <AdminTableHeadCell className="!text-[13px]">
                GR Date
              </AdminTableHeadCell>

              <AdminTableHeadCell className="!text-[13px]">
                Supplier
              </AdminTableHeadCell>

              <AdminTableHeadCell className="!text-[13px] text-right">
                Pending Items
              </AdminTableHeadCell>

              {/* <AdminTableHeadCell className="!text-[13px] text-right">
                Pending Qty
              </AdminTableHeadCell> */}

              <AdminTableHeadCell className="!text-[13px] w-10">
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
                      "font-mono text-sm font-normal",
                    )}
                  >
                    {summary.documentNo}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-normal",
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
                  {/* <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-right tabular-nums",
                    )}
                  >
                    {summary.pendingQuantityDisplay}
                  </AdminTableCell> */}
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
