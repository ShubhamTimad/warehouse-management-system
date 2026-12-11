import { useMemo, useState } from"react";
import {
  Boxes,
  FileText,
  Pencil,
  Search,
} from"lucide-react";
import { Button } from"@/components/ui/button";
import { Input } from"@/components/ui/input";
import { PageLoader } from"@/components/ui/page-loader";
import {
  AdminDetailField,
  AdminDetailGrid,
  AdminPanel,
  AdminPrimaryButton,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailPageHeader,
} from "@/components/layout/admin-ui";
import { AdminTableBodyRow, AdminTablePagination } from"@/components/layout/list-page-ui";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { cn } from"@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from"@/pages/workspace/workspace-shared";

function formatItemQuantity(item) {
  return formatQuantityWithUom(item.quantity, item.uom);
}

function formatGoodsReceiptDisplayNumber(documentNo) {
  if (typeof documentNo !=="string") {
    return documentNo ??"—";
  }
  return documentNo.replace(/^GR-/i,"") ||"—";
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
  const [pageSize, setPageSize] = useState(10);

  const displayDocumentNo = formatGoodsReceiptDisplayNumber(document?.document_no);

  const filteredItems = useMemo(() => {
    const safeItems = Array.isArray(items) ? items : [];
    const query = search.trim().toLowerCase();
    if (!query) return safeItems;

    return safeItems.filter((item, index) => {
      const lineStr = String(item.line_no ?? index + 1).toLowerCase();
      const matName = (item.material_name ??"").toLowerCase();
      const matCode = (item.material_code ??"").toLowerCase();
      const batchCode = (item.batch_code ?? item.su_no ??"").toLowerCase();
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
    <div className="flex min-h-0 flex-1 flex-col gap-4 pb-6">
      <DetailPageHeader
        title={`GR ${displayDocumentNo}`}
        actions={
          canEdit && onEdit ? (
            <AdminPrimaryButton type="button" className="h-9 gap-1.5" onClick={onEdit}>
              <Pencil className="size-3.5" aria-hidden />
              Edit
            </AdminPrimaryButton>
          ) : null
        }
        onBack={onBack}
      />

      <AdminPanel className="shrink-0 overflow-hidden p-0">
        <div className="border-b border-border/60 bg-muted/15 px-[var(--app-card-padding)] py-3">
          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground">
            Goods Receipt Detail
          </p>
        </div>
        <div className="px-[var(--app-card-padding)] py-4">
          <AdminDetailGrid className="sm:grid-cols-2 lg:grid-cols-4">
            <AdminDetailField label="GR No." value={displayDocumentNo} />
            <AdminDetailField label="Posting Date" value={formatDate(document.posting_date) || "—"} />
            <AdminDetailField label="Plant" value={document.plant_code ?? "—"} />
            <AdminDetailField label="Warehouse" value={document.warehouse_code ?? "—"} />
            <AdminDetailField label="PO No." value={document.po_no || document.meta_json?.po_no || "—"} />
            <AdminDetailField label="PO Date" value={formatDate(document.document_date) || "—"} />
            <AdminDetailField label="Supplier" value={document.supplier_name || document.supplier_code || "—"} />
            <AdminDetailField
              label="Reference No."
              value={document.reference_no || document.meta_json?.reference_no || document.external_reference_no || "—"}
            />
            {document.remarks?.trim() ? (
              <AdminDetailField
                label="Remark"
                value={document.remarks.trim()}
                className="sm:col-span-2 lg:col-span-4"
              />
            ) : null}
          </AdminDetailGrid>
        </div>
      </AdminPanel>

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
                Line Item
              </h2>
              {/* <p className="text-xs text-muted-foreground">List of materials received in this GR</p> */}
            </div>
          </div>

          <div className="relative w-full sm:w-72 md:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search by Material Code, Material Description, Batch No..."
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
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell className="w-16 pl-6">Sr. No.</AdminTableHeadCell>
                <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                <AdminTableHeadCell>Batch No.</AdminTableHeadCell>
                <AdminTableHeadCell className="!text-right pr-6">Quantity</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <AdminTableEmptyRow colSpan={5}>
                  <PageLoader className="min-h-32" />
                </AdminTableEmptyRow>
              ) : paginatedItems.length ? (
                paginatedItems.map((item, idx) => (
                  <AdminTableBodyRow key={item.id || idx} interactive={false}>
                    <AdminTableCell className="py-2.5 pl-6 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {(currentPage - 1) * pageSize + idx + 1}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {item.material_code ||"—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {item.material_name ||"—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {item.batch_code ?? item.su_no ??"—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 text-right font-medium text-slate-800 dark:text-slate-100 pr-6">
                      <span className="text-sm font-medium tabular-nums">
                        {formatItemQuantity(item)}
                      </span>
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={5}>
                  {search ?"No matching line item found." :"No line items recorded on this goods receipt."}
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Footer with Pagination */}
        <AdminTablePagination
          page={currentPage}
          totalPages={totalPages}
          total={filteredItems.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
}
