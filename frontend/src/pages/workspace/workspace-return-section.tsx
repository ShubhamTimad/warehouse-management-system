import type { WarehouseDocumentPublic } from "../../types/api";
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

interface WorkspaceReturnSectionProps {
  activePage: "return-reservation" | "return-order" | "supplier-return";
  returnOrders: WarehouseDocumentPublic[];
  returnReservations: WarehouseDocumentPublic[];
  supplierReturns: WarehouseDocumentPublic[];
}

export function WorkspaceReturnSection({
  activePage,
  returnOrders,
  returnReservations,
  supplierReturns,
}: WorkspaceReturnSectionProps) {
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

  return (
    <div className="flex flex-col gap-[var(--app-section-gap)]">
      <AdminPanel
        title="Return process"
        description="Return posting APIs are available, but this desktop view still presents them as inquiry boards."
        headerActions={<span className="text-xs font-medium text-muted-foreground">Read-only visibility</span>}
        contentClassName="p-4"
      >
        <p className="rounded-lg border border-border/70 bg-muted/15 px-4 py-3 text-sm text-muted-foreground">
          Order returns, reservation returns, and supplier-return dispatch are now supported in the backend. The web
          workspace has not yet added interactive create and confirm forms for these flows.
        </p>
      </AdminPanel>

      <AdminDataTable
        title={activeTitle}
        headerActions={
          <span className="text-xs font-medium text-muted-foreground">{activeDocuments.length} documents</span>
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
                  <AdminTableCell className="font-medium">{document.document_no}</AdminTableCell>
                  <AdminTableCell>
                    <StatusBadge status={document.status} />
                  </AdminTableCell>
                </TableRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={2}>No return documents are available for this view.</AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
