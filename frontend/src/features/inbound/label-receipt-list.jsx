import { countReceiptSummaries } from "./label-summary-count";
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

export function LabelReceiptList({ mode, onOpen, opening = false, warehouseCode }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const pageSize = 10;
  const print = mode === "print";
  useEffect(() => {
    let active = true;
    setTotal(null);
    const timer = setTimeout(() => {
      countReceiptSummaries((params) => labelService.getReceiptSummary(mode, params), { search: search.trim() || undefined }).then(
        (count) => { if (active) setTotal(count); },
        () => { if (active) setError("Unable to load receipt totals. Please try again."); },
      );
    }, search ? 300 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [mode, search, warehouseCode]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const result = await labelService.getReceiptSummary(mode, { search: search.trim() || undefined, limit: pageSize, offset: (page - 1) * pageSize, sort_by: "created_at", sort_order: "desc" });
        if (!active) return;
        setRows(result.slice(0, pageSize));
      } catch {
        if (active) { setRows([]); setError("Unable to load label receipts. Please try again."); }
      } finally { if (active) setLoading(false); }
    }, search ? 300 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [mode, search, page, warehouseCode]);
  const headers = ["GR No.", print ? "Posting Date" : "Last Printed", "Supplier", print ? "Pending Items" : "Printed Items"];
  const exportRows = rows.map(row => [row.document_no, print ? formatDate(row.posting_date || row.document_date || row.created_at) : formatDate(row.last_printed_at), row.supplier_name || row.supplier_code || "—", print ? row.pending_items : row.printed_items]);
  return <AdminDataTable footer={<AdminTablePagination page={page} totalPages={Math.max(1, Math.ceil((total ?? 0) / pageSize))} total={total ?? 0} pageSize={pageSize} onPageChange={setPage} loading={loading || total === null} />}>
    <InboundListToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search by GR No., supplier or material..." onExport={() => downloadXlsx(`label-${mode}-page.xlsx`, headers, exportRows, "Label Receipts")} />
    <Table><TableHeader><AdminTableHeaderRow><AdminTableHeadCell>Sr. No.</AdminTableHeadCell>{headers.map(header => <AdminTableHeadCell key={header}>{header}</AdminTableHeadCell>)}<AdminTableHeadCell>Action</AdminTableHeadCell></AdminTableHeaderRow></TableHeader><TableBody>
      {loading ? <AdminTableEmptyRow colSpan={6}><PageLoader className="min-h-32" /></AdminTableEmptyRow> : rows.length ? rows.map((row, index) => <AdminTableBodyRow key={row.document_id}>
        <AdminTableCell>{search ? index + 1 : (page - 1) * pageSize + index + 1}</AdminTableCell>
        {exportRows[index].map((value, column) => <AdminTableCell key={column}>{value}</AdminTableCell>)}
        <AdminTableCell><Button variant="outline" size="xs" disabled={opening} onClick={() => onOpen(row)}>Details</Button></AdminTableCell>
      </AdminTableBodyRow>) : <AdminTableEmptyRow colSpan={6}>{error || "No matching receipts."}</AdminTableEmptyRow>}
    </TableBody></Table>
  </AdminDataTable>;
}
