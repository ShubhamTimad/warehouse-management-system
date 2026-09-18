import { useMemo, useState } from "react";
import {
  downloadCsv,
  matchesTransferDocumentSearch,
} from "@/features/transfer/transfer-shared";
import { TransferListToolbar } from "@/features/transfer/transfer-list-toolbar";
import { AdminDataTable, AdminTableBodyRow } from "@/components/layout/list-page-ui";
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

/** Bin/SL transfer docs use BTR-/SLT- numbers — not GR document numbers. */
function transferNumberLabel() {
  return "Transfer No";
}

function CodeCell({ code }) {
  return <span className="font-mono text-sm font-medium text-slate-800 dark:text-slate-100">{code || "—"}</span>;
}

export function TransferDocumentListPanel({
  documents = [],
  loading = false,
  searchPlaceholder = "Search transfer by document no, warehouse, or material...",
  emptyMessage = "No transfer documents found.",
  exportFileName = "transfers.csv",
  columns = "bin",
  canCreate = true,
  createLabel = "Plant to Plant Transfer",
  onCreate,
  onOpenDocument,
}) {
  const [search, setSearch] = useState("");
  const isSl = columns === "sl";

  const filtered = useMemo(
    () =>
      documents.filter((document) =>
        matchesTransferDocumentSearch(document, search),
      ),
    [documents, search],
  );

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
        document.plant_code ||
        "—",
      fromName:
        meta.from_bin_name ||
        document.warehouse_name ||
        document.plant_name ||
        null,
      toCode:
        meta.to_bin_code ||
        document.warehouse_code ||
        document.plant_code ||
        "—",
      toName:
        meta.to_bin_name ||
        document.warehouse_name ||
        document.plant_name ||
        null,
    };
  }

  function exportList() {
    const headers = [
      "Transfer No",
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

    downloadCsv(exportFileName, headers, rows);
  }

  return (
    <AdminDataTable className="min-h-[20rem] flex-1">
      <TransferListToolbar
        search={search}
        onSearchChange={setSearch}
        filteredCount={filtered.length}
        totalCount={documents.length}
        placeholder={searchPlaceholder}
        onExport={exportList}
        canCreate={canCreate}
        onCreate={onCreate}
        createLabel={createLabel}
      />

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>{transferNumberLabel()}</AdminTableHeadCell>
            <AdminTableHeadCell>
              {isSl ? "Origin SLoc" : "Origin Bin"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>
              {isSl ? "Destination SLoc" : "Destination Bin"}
            </AdminTableHeadCell>
            <AdminTableHeadCell>Posting Date</AdminTableHeadCell>
            <AdminTableHeadCell className="!text-left">Items</AdminTableHeadCell>
            <AdminTableHeadCell className="w-16 text-right">Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <AdminTableEmptyRow colSpan={6}>
              <PageLoader className="min-h-32" />
            </AdminTableEmptyRow>
          ) : filtered.length === 0 ? (
            <AdminTableEmptyRow colSpan={6}>
              <div className="py-8 text-center text-xs text-muted-foreground">
                {documents.length
                  ? "No matching transfer documents."
                  : emptyMessage}
              </div>
            </AdminTableEmptyRow>
          ) : (
            filtered.map((document) => {
              const { fromCode, toCode } = resolveFromTo(document);
              return (
                <AdminTableBodyRow
                  key={document.id}
                  onClick={() => onOpenDocument?.(document)}
                >
                  <AdminTableCell className="font-mono text-sm font-medium text-slate-800 dark:text-slate-100">
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell>
                    <CodeCell code={fromCode} />
                  </AdminTableCell>
                  <AdminTableCell>
                    <CodeCell code={toCode} />
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {formatDate(
                      document.posting_date || document.document_date,
                    )}
                  </AdminTableCell>
                  <AdminTableCell className="!text-left text-sm font-medium text-slate-800 dark:text-slate-100 tabular-nums">
                    {document.item_count ?? 0}
                  </AdminTableCell>
                  <AdminTableCell className="w-40">
                    <div className="flex flex-wrap gap-1">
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
                    </div>
                  </AdminTableCell>
                </AdminTableBodyRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );
}
