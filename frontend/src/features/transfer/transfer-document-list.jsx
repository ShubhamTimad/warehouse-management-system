import { useEffect, useMemo, useState } from "react";
import {
  downloadXlsx,
  downloadCsv,
  matchesTransferDocumentSearch,
} from "@/features/transfer/transfer-shared";
import { TransferListToolbar } from "@/features/transfer/transfer-list-toolbar";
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
import { PageLoader } from "@/components/ui/page-loader";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { formatDate } from "@/pages/workspace/workspace-shared";

function isoDay(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Bin/SL transfer docs use BTR-/SLT- numbers — not GR document numbers. */
function transferNumberLabel() {
  return "Transfer No.";
}

function CodeCell({ code }) {
  return <span>{code || "—"}</span>;
}

export function TransferDocumentListPanel({
  documents = [],
  loading = false,
  searchPlaceholder = "Search transfer by document no, warehouse, or material...",
  emptyMessage = "No transfer documents found.",
  exportFileName = "transfers.xlsx",
  columns = "bin",
  canCreate = true,
  createLabel = "Plant to Plant Transfer",
  initialFromDate = "",
  initialToDate = "",
  onCreate,
  onOpenDocument,
}) {
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState(initialFromDate || "");
  const [toDate, setToDate] = useState(initialToDate || "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [search, fromDate, toDate]);
  const isSl = columns === "sl";

  useEffect(() => {
    if (initialFromDate !== undefined) setFromDate(initialFromDate || "");
    if (initialToDate !== undefined) setToDate(initialToDate || "");
  }, [initialFromDate, initialToDate]);

  const dateFiltered = useMemo(() => {
    const safeDocs = Array.isArray(documents)
      ? documents
      : Array.isArray(documents?.items)
      ? documents.items
      : Array.isArray(documents?.data)
      ? documents.data
      : [];
    return safeDocs.filter((doc) => {
      if (!fromDate && !toDate) return true;
      const day = isoDay(doc.posting_date || doc.document_date || doc.completed_at || doc.created_at);
      if (!day) return true;
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });
  }, [documents, fromDate, toDate]);

  const filtered = useMemo(
    () =>
      dateFiltered.filter((document) =>
        matchesTransferDocumentSearch(document, search),
      ),
    [dateFiltered, search],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = useMemo(() => {
    return filtered.slice((page - 1) * pageSize, page * pageSize);
  }, [filtered, page, pageSize]);

  function resolveFromTo(document) {
    const meta = document?.meta_json || {};
    if (isSl) {
      return {
        fromCode: meta.source_storage_location_code || "—",
        fromName: meta.source_storage_location_name || document.warehouse_name || null,
        toCode: meta.destination_storage_location_code || "—",
        toName:
          meta.destination_storage_location_name ||
          meta.destination_warehouse_name ||
          null,
      };
    }

    return {
      fromCode:
        meta.from_bin_code ||
        document.warehouse_code ||
        document.plant_code || "—",
      fromName:
        meta.from_bin_name ||
        document.warehouse_name ||
        document.plant_name ||
        null,
      toCode:
        meta.to_bin_code ||
        document.warehouse_code ||
        document.plant_code || "—",
      toName:
        meta.to_bin_name ||
        document.warehouse_name ||
        document.plant_name ||
        null,
    };
  }

  function exportList() {
    const headers = [
      "Transfer No.",
      isSl ? "Origin SLoc" : "Origin Bin",
      isSl ? "Destination SLoc" : "Destination Bin",
      "Posting Date",
      "Items",
    ];

    const rows = filtered.map((document) => {
      const { fromCode, toCode } = resolveFromTo(document);
      return [
        document.document_no,
        fromCode,
        toCode,
        document.posting_date || document.document_date || "",
        document.item_count ?? 0,
      ];
    });

    downloadXlsx(exportFileName, headers, rows);
  }

  return (
    <AdminDataTable className="min-h-[20rem] flex-1">
      <TransferListToolbar
        search={search}
        onSearchChange={setSearch}
        filteredCount={filtered.length}
        totalCount={dateFiltered.length}
        placeholder={searchPlaceholder}
        onExport={exportList}
        canCreate={canCreate}
        onCreate={onCreate}
        createLabel={createLabel}
        fromDate={fromDate}
        toDate={toDate}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onClearDateFilter={() => {
          setFromDate("");
          setToDate("");
        }}
      />

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>{transferNumberLabel()}</AdminTableHeadCell>
            <AdminTableHeadCell>
              {isSl ?"Origin SLoc" :"Origin Bin"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>
              {isSl ?"Destination SLoc" :"Destination Bin"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>Posting Date</AdminTableHeadCell>
            <AdminTableHeadCell className="!text-left">Items</AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <AdminTableEmptyRow colSpan={7}>
              <PageLoader className="min-h-32" />
            </AdminTableEmptyRow>
          ) : filtered.length === 0 ? (
            <AdminTableEmptyRow colSpan={7}>
              <div className="py-8 text-center text-xs text-muted-foreground">
                {documents.length
                  ?"No matching transfer documents."
                  : emptyMessage}
              </div>
            </AdminTableEmptyRow>
          ) : (
            paginated.map((document, idx) => {
              const { fromCode, toCode } = resolveFromTo(document);
              return (
                <AdminTableBodyRow
                  key={document.id}
                  interactive={false}
                >
                  <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell>
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell>
                    <CodeCell code={fromCode} />
                  </AdminTableCell>
                  <AdminTableCell>
                    <CodeCell code={toCode} />
                  </AdminTableCell>
                  <AdminTableCell>
                    {formatDate(
                      document.posting_date || document.document_date,
                    )}
                  </AdminTableCell>
                  <AdminTableCell className="!text-left tabular-nums">
                    {document.item_count ?? 0}
                  </AdminTableCell>
                  <AdminTableCell>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenDocument?.(document);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              );
            })
          )}
        </TableBody>
      </Table>
      <AdminTablePagination
        page={page}
        totalPages={totalPages}
        total={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </AdminDataTable>
  );
}
