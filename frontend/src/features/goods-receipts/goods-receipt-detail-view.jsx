import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Boxes,
  ChevronLeft,
  ChevronRight,
  FileText,
  Pencil,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from "@/pages/workspace/workspace-shared";

function formatItemQuantity(item) {
  return formatQuantityWithUom(item.quantity, item.uom);
}

function formatGoodsReceiptDisplayNumber(documentNo) {
  if (typeof documentNo !== "string") {
    return documentNo ?? "—";
  }
  return documentNo.replace(/^GR-/i, "") || "—";
}

export function GoodsReceiptDetailView({
  document = {},
  items = [],
  loading = false,
  canEdit = false,
  onBack,
  onEdit,
}) {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const displayDocumentNo = formatGoodsReceiptDisplayNumber(document?.document_no);

  const filteredItems = useMemo(() => {
    const safeItems = Array.isArray(items) ? items : [];
    const query = search.trim().toLowerCase();
    if (!query) return safeItems;

    return safeItems.filter((item, index) => {
      const lineStr = String(item.line_no ?? index + 1).toLowerCase();
      const matName = (item.material_name ?? "").toLowerCase();
      const matCode = (item.material_code ?? "").toLowerCase();
      const batchCode = (item.batch_code ?? item.su_no ?? "").toLowerCase();
      return (
        lineStr.includes(query) ||
        matName.includes(query) ||
        matCode.includes(query) ||
        batchCode.includes(query)
      );
    });
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredItems.slice(startIndex, startIndex + pageSize);
  }, [filteredItems, currentPage, pageSize]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* Top Bar: Back Link and Edit Button */}
      <div className="flex items-center justify-between">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <ArrowLeft className="size-4" />
            Back to Goods Receipts
          </button>
        ) : <div />}

        {canEdit && onEdit ? (
          <Button
            type="button"
            size="sm"
            className="h-8 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg px-3 shadow-2xs gap-1.5"
            onClick={onEdit}
          >
            <Pencil className="size-3.5" aria-hidden />
            Edit
          </Button>
        ) : null}
      </div>

      {/* Card 1: GR Profile */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-2xs space-y-5">
        {/* Card Header */}
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <FileText className="size-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">GR Profile</h2>
            <p className="text-xs text-muted-foreground">Basic information for this goods receipt</p>
          </div>
        </div>

        {/* 2-Column Key-Value Grid with Colons and Middle Divider */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 md:gap-x-0 gap-y-4 text-sm pt-1 border-t border-border/40 pt-4">
          {/* Left Column */}
          <div className="space-y-4 md:pr-8">
            <div className="grid grid-cols-[130px_20px_1fr] items-center">
              <span className="font-bold text-foreground">GR Number</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{displayDocumentNo}</span>
            </div>

            <div className="grid grid-cols-[130px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Posting Date</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{formatDate(document.posting_date) || "—"}</span>
            </div>

            <div className="grid grid-cols-[130px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Plant</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{document.plant_code ?? "—"}</span>
            </div>

            <div className="grid grid-cols-[130px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Warehouse</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{document.warehouse_code ?? "—"}</span>
            </div>
          </div>

          {/* Right Column with vertical separator */}
          <div className="space-y-4 md:border-l md:border-border/60 md:pl-8">
            <div className="grid grid-cols-[130px_20px_1fr] items-center">
              <span className="font-bold text-foreground">PO Number</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {document.po_no || document.meta_json?.po_no || "—"}
              </span>
            </div>

            <div className="grid grid-cols-[130px_20px_1fr] items-center">
              <span className="font-bold text-foreground">PO Date</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{formatDate(document.document_date) || "—"}</span>
            </div>

            <div className="grid grid-cols-[130px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Supplier</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {document.supplier_name || document.supplier_code || "—"}
              </span>
            </div>

            <div className="grid grid-cols-[130px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Reference No.</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {document.reference_no || document.meta_json?.reference_no || document.external_reference_no || "—"}
              </span>
            </div>

            <div className="grid grid-cols-[130px_20px_1fr] items-start">
              <span className="font-bold text-foreground">Remarks</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground leading-relaxed">
                {document.remarks?.trim() || (items.length ? `This GR has ${items.length} material${items.length === 1 ? "" : "s"}` : "—")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Line Items */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card overflow-hidden shadow-2xs">
        {/* Card Header with Search */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 border-b border-border/60">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Boxes className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Line Items ({items.length})
              </h2>
              <p className="text-xs text-muted-foreground">List of materials received in this GR</p>
            </div>
          </div>

          <div className="relative w-full sm:w-72 md:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search material, batch no. or line no..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 pl-9 text-xs bg-background border-border/70 rounded-xl"
            />
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/20">
              <TableRow className="border-b border-border/60 hover:bg-transparent">
                <TableHead className="w-16 pl-6 text-left text-xs font-bold text-foreground">#</TableHead>
                <TableHead className="text-left text-xs font-bold text-foreground">Material Code</TableHead>
                <TableHead className="text-left text-xs font-bold text-foreground">Material Description</TableHead>
                <TableHead className="text-left text-xs font-bold text-foreground">Batch No.</TableHead>
                <TableHead className="text-right text-xs font-bold text-foreground pr-6">Quantity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center">
                    <PageLoader className="min-h-32" />
                  </TableCell>
                </TableRow>
              ) : paginatedItems.length ? (
                paginatedItems.map((item, idx) => (
                  <TableRow key={item.id || idx} className="border-b border-border/40 hover:bg-muted/10">
                    <TableCell className="pl-6 font-mono text-xs font-medium text-foreground">
                      {(currentPage - 1) * pageSize + idx + 1}
                    </TableCell>
                    <TableCell className="py-3.5 font-mono text-xs font-semibold text-foreground">
                      {item.material_code || "—"}
                    </TableCell>
                    <TableCell className="py-3.5 text-xs font-medium text-foreground">
                      {item.material_name || "—"}
                    </TableCell>
                    <TableCell className="py-3.5 font-mono text-xs font-medium text-foreground">
                      {item.batch_code ?? item.su_no ?? "—"}
                    </TableCell>
                    <TableCell className="py-3.5 text-right font-medium text-foreground pr-6">
                      <span className="text-xs font-bold tabular-nums">
                        {formatItemQuantity(item)}
                      </span>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-xs text-muted-foreground">
                    {search ? "No matching line items found." : "No line items recorded on this goods receipt."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Footer with Item Count & Pagination */}
        <div className="flex items-center justify-between border-t border-border/60 bg-muted/10 px-5 py-3 text-xs">
          <div className="font-bold text-foreground">
            Total Items: {filteredItems.length}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 rounded-lg border-border/70 cursor-pointer"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-4" />
            </Button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <Button
                key={pageNum}
                type="button"
                variant={currentPage === pageNum ? "default" : "outline"}
                size="sm"
                className={cn(
                  "size-8 p-0 text-xs font-bold rounded-lg cursor-pointer",
                  currentPage === pageNum
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "border-border/70 hover:bg-muted"
                )}
                onClick={() => setCurrentPage(pageNum)}
              >
                {pageNum}
              </Button>
            ))}

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 rounded-lg border-border/70 cursor-pointer"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
