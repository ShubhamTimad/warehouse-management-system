import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Printer, Search } from "lucide-react";
import {
  InboundListToolbar,
  inboundCompactCellClass,
} from "@/features/inbound/inbound-list-toolbar";
import {
  buildLabelPrintReceiptSummaries,
  buildLabelPrintTarget,
  downloadXlsx,
  downloadCsv,
  formatItemQuantity,
  managementTypeLabel,
  resolveAutoPrintCopies,
  resolveLabelPrintDocument,
  resolveLabelPrintLineItems,
} from "@/features/inbound/inbound-shared";
import { AdminPanel, AdminPillBadge, DetailPageHeader } from "@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
} from "@/components/layout/list-page-ui";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn, displayLineNo } from "@/lib/utils";
import {
  formatDate,
  formatDateTime,
  formatQuantityWithUom,
  formatUomDisplay,
} from "@/pages/workspace/workspace-shared";

import { fuzzyMatch } from "@/lib/fuzzy-search";

function matchesReceiptSummarySearch(summary, query) {
  return fuzzyMatch(summary.searchText, query);
}

export function LabelPrintInboundView({
  loading = false,
  onSearchQueue,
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
  lineItemPrinters = {},
  labelSize = "large",
  codeType = "qr",
  canPrintLabels,
  working,
  activeWarehouseCode ="",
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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const [stage, setStage] = useState("list");
  const [openingDocument, setOpeningDocument] = useState(null);
  const [lineSearch, setLineSearch] = useState("");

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
    const active = String(activeWarehouseCode ||"").trim().toUpperCase();
    const allowed = Array.isArray(allowedWarehouseCodes)
      ? new Set(
          allowedWarehouseCodes
            .map((code) => String(code ||"").trim().toUpperCase())
            .filter(Boolean),
        )
      : null;

    return (pendingPrintItems || []).filter((item) => {
      const code = String(item.warehouse_code ||"").trim().toUpperCase();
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

  const totalPages = Math.max(1, Math.ceil(filteredReceipts.length / pageSize));
  const paginatedReceipts = useMemo(() => {
    return filteredReceipts.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredReceipts, page, pageSize]);

  const lineItems = useMemo(() => {
    if (!activeDocument) return [];
    return resolveLabelPrintLineItems(
      activeDocument.id,
      scopedPendingPrintItems,
      goodsReceiptItems,
    );
  }, [activeDocument, goodsReceiptItems, scopedPendingPrintItems]);

  const filteredLineItems = useMemo(() => {
    const query = lineSearch.trim().toLowerCase();
    if (!query) return lineItems;
    return lineItems.filter((item) => {
      const code = String(item.material_code || "").toLowerCase();
      const name = String(item.material_name || "").toLowerCase();
      const batch = String(item.batch_code || "").toLowerCase();
      const type = String(managementTypeLabel(item, { materialsMap }) || "").toLowerCase();
      return (
        code.includes(query) ||
        name.includes(query) ||
        batch.includes(query) ||
        type.includes(query)
      );
    });
  }, [lineItems, lineSearch, materialsMap]);

  const activeLineItem = useMemo(() => {
    if (
      selectedGoodsReceiptItem &&
      lineItems.some((item) => item.id === selectedGoodsReceiptItem.id)
    ) {
      return selectedGoodsReceiptItem;
    }
    return lineItems[0] ?? null;
  }, [lineItems, selectedGoodsReceiptItem]);

  const packType = String(activeLineItem?.pack_type || activeLineItem?.meta_json?.pack_type || "").trim();
  const unitsPerPack = activeLineItem?.unit_per_pack
    ?? activeLineItem?.meta_json?.unit_per_pack
    ?? scopedPendingPrintItems.find((item) => item.item_id === activeLineItem?.id)?.unit_per_pack;
  const packUom = String(activeLineItem?.uom || "").trim();
  const packTypeDisplay = packType && unitsPerPack != null && unitsPerPack !== ""
    ? `${formatQuantityWithUom(unitsPerPack)}${packUom ? ` ${packUom}` : ""} / ${packType}`
    : packType || "—";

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
          label.status ==="ACTIVE",
      )
      .reduce((total, label) => total + label.print_count, 0);
  }, [activeLineItem, labels]);

  const autoCopyCount = useMemo(
    () => (activeLineItem ? resolveAutoPrintCopies(activeLineItem, { materialsMap }).copies : 1),
    [activeLineItem, materialsMap],
  );

  const canPrintActiveLine = activeLineItem
    ? lineItems.some((item) => item.id === activeLineItem.id)
    : false;

  useEffect(() => {
    if (!selectedGoodsReceipt && !openingDocument) {
      setStage("list");
    }
  }, [selectedGoodsReceipt, openingDocument]);

  useEffect(() => {
    if (stage !=="detail" || !activeDocument) {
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
    setLineSearch("");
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
    setLineSearch("");
    setStage("list");
    setOpeningDocument(null);
    onViewChange?.("list", null);
    onCloseDocument?.();
  }

  function exportList() {
    downloadXlsx(
      "label-print-gr-list.xlsx",
      ["GR No.", "Posting Date", "Supplier", "Pending items", "Pending qty"],
      filteredReceipts.map((summary) => [
        summary.documentNo,
        formatDateTime(summary.createdAt || summary.postingDate),
        summary.supplierLabel,
        summary.pendingItemCount,
        summary.pendingQuantityDisplay,
      ]),
      "Label Print Receipts",
    );
  }

  if (stage ==="detail" && activeDocument) {
    if (working === `goods-receipt-${activeDocument.id}`) {
      return <PageLoader />;
    }
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <DetailPageHeader title="Label Print" onBack={backToList} />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <AdminDataTable
            title="Line Item"
            className="min-h-[18rem]"
            headerActions={
              <div className="relative w-52 sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground/70"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={lineSearch}
                  onChange={(event) => setLineSearch(event.target.value)}
                  placeholder="Search Material, Batch, Type..."
                  className="h-8 border-border/60 bg-background pl-8 text-xs shadow-none"
                />
              </div>
            }
          >
            <Table
              containerClassName={
                filteredLineItems.length > 10
                  ? "max-h-[480px] overflow-y-auto"
                  : undefined
              }
            >
              <TableHeader
                className={
                  filteredLineItems.length > 10
                    ? "sticky top-0 z-10"
                    : undefined
                }
              >
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="!text-[13px] w-14">
                    Sr. No.
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-[13px]">
                    Material Code
                  </AdminTableHeadCell>

                  <AdminTableHeadCell className="!text-[13px]">
                    Material Description
                  </AdminTableHeadCell>

                  <AdminTableHeadCell className="!text-[13px]">
                    Type
                  </AdminTableHeadCell>

                  <AdminTableHeadCell className="!text-[13px] !text-left">
                    Quantity
                  </AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredLineItems.length ? (
                  filteredLineItems.map((item, idx) => {
                    const isSelected = activeLineItem?.id === item.id;
                    return (
                    <AdminTableBodyRow
                      key={item.id}
                      onClick={() => onSelectItem(item)}
                      className={
                        isSelected
                          ? "!bg-blue-50 hover:!bg-blue-100/70 dark:!bg-blue-950/40"
                          : undefined
                      }
                    >
                      <AdminTableCell className={cn(inboundCompactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                        {idx + 1}
                      </AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <div className="text-sm font-normal">
                          {item.material_code}
                        </div>
                        {lineItemPrinters?.[item.id] ? (
                          <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 font-normal">
                            <Printer className="size-3 text-primary shrink-0" />
                            <span className="truncate max-w-[120px]">{lineItemPrinters[item.id]}</span>
                          </div>
                        ) : null}
                      </AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <div className="text-sm font-normal">
                          {item.material_name}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className={inboundCompactCellClass}>
                        <AdminPillBadge tone={managementTypeLabel(item, { materialsMap }) ==="Serial" ?"info" :"neutral"}>
                          {managementTypeLabel(item, { materialsMap })}
                        </AdminPillBadge>
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          inboundCompactCellClass,"!text-left tabular-nums",
                        )}
                      >
                        {formatItemQuantity(item)}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={5}>
                    {lineItems.length
                      ? "No matching line items found."
                      : "All lines on this GR have already been printed."}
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
                    <p className="text-xs font-normal text-black dark:text-white">
                      {activePrintTarget.documentNo}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-black dark:text-white">Material Description</p>
                    {/* <p className="text-xs font-normal text-black dark:text-white">
                      {activePrintTarget.materialCode}
                    </p> */}
                    <p className="text-xs font-normal text-black dark:text-white">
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
                    <p className="text-xs font-bold text-black dark:text-white">Package Type</p>
                    <p className="text-xs font-normal text-black dark:text-white">
                      {packTypeDisplay}
                    </p>
                  </div>
                </div>

                {!canPrintLabels ? (
                  <p className="text-xs font-normal text-black dark:text-white">
                    This user can view the print queue but does not have print
                    permission.
                  </p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 text-xs">
                    <span className="text-xs font-bold text-black dark:text-white">
                      Label Count
                    </span>
                    <div className="flex h-9 w-full items-center rounded-md border border-input bg-muted/30 px-3 text-xs font-semibold tabular-nums text-foreground">
                      {autoCopyCount}
                    </div>
                  </div>
                  <label className="space-y-1.5 text-xs">
                    <span className="text-xs font-bold text-black dark:text-white">
                      Printer Name
                    </span>
                    <Input
                      value={printerName}
                      onChange={(event) =>
                        onSelectPrinterName(event.target.value)
                      }
                      placeholder="Optional Printer Mapping"
                    />
                  </label>
                </div>

                {/* <div className="rounded-lg border border-blue-200/80 bg-blue-50/40 p-4 text-xs dark:border-blue-900/50 dark:bg-blue-950/20">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold tracking-wide text-blue-700 uppercase dark:text-blue-400">
                      Label Summary ({activePrintTarget.isSerialManaged ?"Serial Managed" :"Standard"})
                    </p>
                    {activePrintTarget.isSerialManaged ? (
                      <span className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {activePrintTarget.totalUnits ?? Math.round(activePrintTarget.quantity)} Serial Labels
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-foreground">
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
                      <div className="flex items-center justify-between text-xs text-[11px] text-muted-foreground">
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

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm"
                    onClick={handleOpenPreview}
                    disabled={
                      working === "print-labels" ||
                      !canPrintLabels ||
                      !canPrintActiveLine
                    }
                  >
                    {working === "print-labels"
                      ? "Printing..."
                      : "Print Preview"}
                  </Button>

                  {lineItems.length > 1 && onPrintAllDocumentLabels ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-medium border-border/80 text-foreground hover:bg-muted/50"
                      onClick={onPrintAllDocumentLabels}
                      disabled={working ==="print-labels" || !canPrintLabels}
                    >
                      Print All
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">
                Select a line item to prepare label printing.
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
          onSearchChange={(value) => { setSearch(value); onSearchQueue?.(value); }}
          filteredCount={filteredReceipts.length}
          totalCount={receiptSummaries.length}
          placeholder="Search by GR No., Supplier, Pending Item..."
          onExport={exportList}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="!text-[13px] w-14">
                Sr. No.
              </AdminTableHeadCell>

              <AdminTableHeadCell className="!text-[13px]">
                GR No.
              </AdminTableHeadCell>

              <AdminTableHeadCell className="!text-[13px]">
                Date & Time
              </AdminTableHeadCell>

              <AdminTableHeadCell className="!text-[13px]">
                Supplier
              </AdminTableHeadCell>

              <AdminTableHeadCell className="!text-[13px] !text-left">
                Pending Item
              </AdminTableHeadCell>

              {/* <AdminTableHeadCell className="!text-[13px] !text-left">
                Pending Qty
              </AdminTableHeadCell> */}

              <AdminTableHeadCell className="!text-[13px]">Action</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={6}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : filteredReceipts.length ? (
              paginatedReceipts.map((summary, idx) => (
                <AdminTableBodyRow
                  key={summary.documentId}
                  interactive={false}
                >
                  <AdminTableCell className={cn(inboundCompactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.documentNo}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {formatDateTime(summary.createdAt || summary.postingDate)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.supplierLabel}
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}>
                    {summary.pendingItemCount}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,"w-16",
                    )}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        void openDocument(summary);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                {receiptSummaries.length
                  ?"No matching goods receipts."
                  :"No GRs are waiting for label print."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
        <AdminTablePagination
          page={page}
          totalPages={totalPages}
          total={filteredReceipts.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </AdminDataTable>
    </div>
  );
}
