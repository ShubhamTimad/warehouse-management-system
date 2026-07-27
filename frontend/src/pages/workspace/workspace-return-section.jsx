import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { AdminDataTable } from "@/components/layout/list-page-ui";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "./workspace-shared";
import { issueReturnService } from "@/services";
import { renderError } from "./workspace-helpers";

export function WorkspaceReturnSection({
  activePage,
}) {
  const [loading, setLoading] = useState(true);
  const [returnOrders, setReturnOrders] = useState([]);
  const [returnReservations, setReturnReservations] = useState([]);
  const [supplierReturns, setSupplierReturns] = useState([]);

  async function loadReturnData() {
    try {
      const [ordersRes, reservationsRes, supplierRes] = await Promise.all([
        issueReturnService.getOrderReturns(100),
        issueReturnService.getReservationReturns(100),
        issueReturnService.getSupplierReturns(100),
      ]);
      setReturnOrders(ordersRes);
      setReturnReservations(reservationsRes);
      setSupplierReturns(supplierRes);
    } catch (err) {
      toast.error(renderError(err, "Failed to load return data"));
    }
  }

  useEffect(() => {
    setLoading(true);
    loadReturnData().finally(() => {
      setLoading(false);
    });
  }, [activePage]);

  const activeDocuments =
    activePage === "return-reservation"
      ? returnReservations
      : activePage === "return-order"
        ? returnOrders
        : supplierReturns;

  const activeTitle =
    activePage === "return-reservation"
      ? "Return against reservation"
      : activePage === "return-order"
        ? "Return against order"
        : "Supplier return";

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted-copy animate-pulse">Loading return documents...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[var(--app-section-gap)]">
      <AdminPanel
        title="Return process"
        description="Return posting APIs are available, but this desktop view still presents them as inquiry boards."
        headerActions={
          <span className="text-xs font-medium text-muted-foreground">
            Read-only visibility
          </span>
        }
        contentClassName="p-4"
      >
        <p className="rounded-lg border border-border/70 bg-muted/15 px-4 py-3 text-sm text-muted-foreground">
          Order returns, reservation returns, and supplier-return dispatch are
          now supported in the backend. The web workspace has not yet added
          interactive create and confirm forms for these flows.
        </p>
      </AdminPanel>

      <AdminDataTable
        title={activeTitle}
        headerActions={
          <span className="text-xs font-medium text-muted-foreground">
            {activeDocuments.length} documents
          </span>
        }
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Document</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {activeDocuments.length ? (
              activeDocuments.map((document) => (
                <TableRow key={document.id}>
                  <AdminTableCell className="font-medium">
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell>
                    <StatusBadge status={document.status} />
                  </AdminTableCell>
                </TableRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={2}>
                No return documents are available for this view.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
