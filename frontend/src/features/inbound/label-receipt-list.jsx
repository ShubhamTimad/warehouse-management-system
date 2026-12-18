import { useEffect, useState } from "react";
import { labelService } from "@/services/labelService";
import { AdminDataTable, AdminTableBodyRow, AdminTablePagination } from "@/components/layout/list-page-ui";
import { AdminTableCell, AdminTableHeadCell, AdminTableHeaderRow, AdminTableEmptyRow } from "@/components/layout/admin-ui";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";
import { InboundListToolbar } from "./inbound-list-toolbar";
import { downloadXlsx } from "./inbound-shared";
import { formatDate } from "@/pages/workspace/workspace-shared";

const PAGE_SIZE = 20;

export function LabelReceiptList({ mode, onOpen, opening = false, warehouseCode }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const print = mode === "print";

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const result = await labelService.getReceiptSummaryPage(mode, {
          search: search.trim() || undefined,
          warehouse_code: String(warehouseCode || "").trim().toUpperCase() || undefined,
          page,
          page_size: PAGE_SIZE,
          sort_by: "created_at",
          sort_order: "desc",
        });
        if (!active) return;
        const items = Array.isArray(result?.items) ? result.items : [];
        setRows(items);
        setTotal(Number.isFinite(result?.total) ? result.total : items.length);
      } catch {
        if (active) {
          setRows([]);
          setTotal(0);
          setError("Unable to load label receipts. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }, search ? 300 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mode, search, page, warehouseCode]);

  const headers = [
    "GR No.",
    print ? "Posting Date" : "Last Printed",
    "Supplier",
    print ? "Pending Items" : "Printed Items",
  ];
  const exportRows = rows.map((row) => [
    row.document_no,
    print
      ? formatDate(row.posting_date || row.document_date || row.created_at)
      : formatDate(row.last_printed_at),
    row.supplier_name || row.supplier_code || "—",
    print ? row.pending_items : row.printed_items,
  ]);

  return (
    <AdminDataTable
      footer={
        <AdminTablePagination
          page={page}
          totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
          total={total}
          pageSize={PAGE_SIZE}
          itemLabel="Goods Receipt"
          onPageChange={setPage}
          loading={loading}
        />
      }
    >
      <InboundListToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder="Search by GR No., supplier or material..."
        onExport={() =>
          downloadXlsx(`label-${mode}-page.xlsx`, headers, exportRows, "Label Receipts")
        }
      />
      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>Sr. No.</AdminTableHeadCell>
            {headers.map((header) => (
              <AdminTableHeadCell key={header}>{header}</AdminTableHeadCell>
            ))}
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <AdminTableEmptyRow colSpan={6}>
              <PageLoader className="min-h-32" />
            </AdminTableEmptyRow>
          ) : rows.length ? (
            rows.map((row, index) => (
              <AdminTableBodyRow key={row.document_id}>
                <AdminTableCell>
                  {(page - 1) * PAGE_SIZE + index + 1}
                </AdminTableCell>
                {exportRows[index].map((value, column) => (
                  <AdminTableCell key={column}>{value}</AdminTableCell>
                ))}
                <AdminTableCell>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={opening}
                    onClick={() => onOpen(row)}
                  >
                    Details
                  </Button>
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={6}>
              {error || "No matching receipts."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );
}
