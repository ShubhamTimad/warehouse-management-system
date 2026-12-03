import { useEffect, useMemo, useState } from"react";
import { ChevronRight, Eye, FileDown, Printer, Search, Truck } from"lucide-react";
import { PdfPreviewDialog } from "@/components/reports/pdf-preview-dialog";
import { PageLoader } from"@/components/ui/page-loader";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
} from "@/components/layout/list-page-ui";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import { Input } from"@/components/ui/input";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { cn, displayLineNo } from"@/lib/utils";
import {
  formatDate,
  normalizeStatus,
  StatusBadge,
} from"@/pages/workspace/workspace-shared";
import { issueReturnService } from"@/services/issueReturnService";
import { toast } from"sonner";

const compactCellClass ="py-2.5";

function matchesDocumentSearch(document, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    document.document_no,
    document.warehouse_code ??"",
    document.supplier_code ??"",
    document.supplier_name ??"",
    document.external_reference_no ??"",
    document.status,
    ...document.material_codes,
  ]
    .join("")
    .toLowerCase()
    .includes(normalized);
}

export function SupplierReturnSection({
  documents,
  selectedDocument,
  items,
  detailLoading,
  working,
  canDispatch = false,
  embedded = true,
  onOpenDocument,
  onCloseDocument,
  onDispatchDocument,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [view, setView] = useState("list");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState({ open: false, title: "", docNo: "", blob: null });

  useEffect(() => {
    setPage(1);
  }, [search]);

  async function handleViewPdf(documentId, documentNo) {
    if (!documentId) return;
    try {
      setPdfLoading(true);
      const blob = await issueReturnService.getSupplierReturnPdfBlob(documentId);
      setPdfPreview({
        open: true,
        title: `Return Order — ${documentNo || "PDF"}`,
        docNo: documentNo || "supplier-return",
        blob,
      });
    } catch (err) {
      toast.error(err?.message || "Failed to load Return Order PDF preview.");
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleDownloadPdf(documentId, documentNo) {
    if (!documentId) return;
    try {
      setPdfLoading(true);
      toast.info("Generating Return Order PDF...");
      await issueReturnService.downloadSupplierReturnPdf(documentId, documentNo);
      toast.success("Return Order PDF downloaded successfully.");
    } catch (err) {
      toast.error(err?.message ||"Failed to download Return Order PDF.");
    } finally {
      setPdfLoading(false);
    }
  }

  const filteredDocuments = useMemo(
    () => {
      const safeDocuments = Array.isArray(documents) ? documents : [];
      return [...safeDocuments]
        .filter((document) => matchesDocumentSearch(document, search))
        .sort((left, right) => (right?.created_at ??"").localeCompare(left?.created_at ??""));
    },
    [documents, search],
  );

  const totalPages = Math.max(1, Math.ceil(filteredDocuments.length / pageSize));
  const paginatedDocuments = useMemo(() => {
    return filteredDocuments.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredDocuments, page, pageSize]);

  useEffect(() => {
    onViewChange?.(
      view,
      view ==="detail" ? (selectedDocument?.document_no ?? null) : null,
    );
  }, [onViewChange, selectedDocument?.document_no, view]);

  function backToList() {
    setView("list");
    onCloseDocument();
  }

  async function openDocument(document) {
    await onOpenDocument(document);
    setView("detail");
  }

  if (view ==="detail" && selectedDocument) {
    const canDispatchDocument =
      canDispatch &&
      ["OPEN","IN_PROGRESS"].includes(selectedDocument.status.toUpperCase());

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <AdminPanel
            title="Supplier return"
            description="Vendor return document Header."
            onBack={backToList}
          >
            {detailLoading ? (
              <PageLoader className="min-h-40" />
            ) : (
              <>
                <dl className="divide-y divide-border/50">
                  {[
                    ["Document", selectedDocument.document_no],
                    ["Date",
                      formatDate(
                        selectedDocument.document_date ??
                        selectedDocument.posting_date,
                      ),
                    ],
                    ["Plant", selectedDocument.plant_code ??"—"],
                    ["Warehouse", selectedDocument.warehouse_code ??"—"],
                    ["Supplier", selectedDocument.supplier_code ??"—"],
                    ["Reference",
                      selectedDocument.external_reference_no ??"—",
                    ],
                    ["Status", normalizeStatus(selectedDocument.status)],
                    ["Lines", String(selectedDocument.item_count)],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-4 px-4 py-3"
                    >
                      <dt className="text-xs font-medium text-muted-foreground">
                        {label}
                      </dt>
                      <dd className="text-right text-sm font-medium">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="border-t border-border/50 px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">Document Status</span>
                    <StatusBadge status={selectedDocument.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full text-xs font-semibold gap-1.5 shadow-2xs border-sky-500 text-sky-600 hover:bg-sky-50"
                      onClick={() => handleViewPdf(selectedDocument.id, selectedDocument.document_no)}
                      disabled={pdfLoading}
                    >
                      <Eye className="size-4" />
                      {pdfLoading ? "Loading..." : "View PDF"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full text-xs font-semibold gap-1.5 shadow-2xs"
                      onClick={() => handleDownloadPdf(selectedDocument.id, selectedDocument.document_no)}
                      disabled={pdfLoading}
                    >
                      <FileDown className="size-4 text-primary" />
                      {pdfLoading ?"Generating..." :"Download PDF"}
                    </Button>
                  </div>

                  {canDispatchDocument ? (
                    <Button
                      type="button"
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-2xs gap-1.5"
                      onClick={() => void onDispatchDocument(selectedDocument)}
                      disabled={working ==="dispatch-supplier-return"}
                    >
                      <Truck className="size-4" aria-hidden />
                      {working ==="dispatch-supplier-return"
                        ?"Dispatching..."
                        :"Dispatch return"}
                    </Button>
                  ) : null}
                  {canDispatchDocument ? (
                    <p className="mt-1 text-2xs text-muted-foreground">
                      Posts stock out of the warehouse for all open lines on this supplier return.
                    </p>
                  ) : null}
                </div>
              </>
            )}
          </AdminPanel>

          <AdminDataTable
            title="Return lines"
            description="Materials returning to the supplier."
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                  <AdminTableHeadCell>From bin</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left">
                    Quantity
                  </AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {items.length ? (
                  items.map((item) => (
                    <AdminTableBodyRow key={item.id} interactive={false}>
                      <AdminTableCell className={compactCellClass}>
                        {displayLineNo(item.line_no)}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <div className="text-sm font-semibold">
                          {item.material_code}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {item.material_name}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {item.from_bin_code ??"—"}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,"!text-left tabular-nums",
                        )}
                      >
                        {item.quantity}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <AdminPillBadge tone="info">
                          {normalizeStatus(item.status)}
                        </AdminPillBadge>
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={5}>
                    No lines on this supplier return.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>

        <PdfPreviewDialog
          open={pdfPreview.open}
          title={pdfPreview.title || "Return Order PDF"}
          blob={pdfPreview.blob}
          onClose={() => setPdfPreview({ open: false, title: "", docNo: "", blob: null })}
          onDownload={() => {
            if (pdfPreview.blob && pdfPreview.docNo) {
              issueReturnService.triggerBlobDownload(
                pdfPreview.blob,
                `${pdfPreview.docNo}-return-order.pdf`,
              );
            }
          }}
        />
      </div>
    );
  }

  const listPanel = (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
            aria-hidden
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by Document, Supplier, Warehouse, Status..."
            className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
          />
        </div>
      </div>
      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>Document</AdminTableHeadCell>
            <AdminTableHeadCell>Supplier</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="!text-left">
              Lines
            </AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {filteredDocuments.length ? (
            paginatedDocuments.map((document, idx) => (
              <AdminTableBodyRow
                key={document.id}
                interactive={false}
              >
                <AdminTableCell
                  className={cn(
                    compactCellClass, "w-14 font-mono text-xs text-muted-foreground",
                  )}
                >
                  {(page - 1) * pageSize + idx + 1}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100",
                  )}
                >
                  {document.document_no}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {document.supplier_code ??"—"}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {document.warehouse_code ??"—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge tone="info">
                    {normalizeStatus(document.status)}
                  </AdminPillBadge>
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass,"!text-left tabular-nums text-sm font-medium text-slate-900 dark:text-slate-100")}
                >
                  {document.item_count}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,"w-16",
                  )}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-7 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      void openDocument(document);
                    }}
                  >
                    Details
                  </Button>
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={7}>
              {documents.length
                ?"No matching supplier returns."
                :"No supplier return documents yet."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
      <AdminTablePagination
        page={page}
        totalPages={totalPages}
        total={filteredDocuments.length}
        pageSize={pageSize}
        onPageChange={setPage}
      />
    </AdminDataTable>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {embedded ? (
        listPanel
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>
      )}
    </div>
  );
}
