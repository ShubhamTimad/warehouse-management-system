import { ArrowLeft } from "lucide-react";
import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { AdminTableBodyRow } from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import {
  formatDate,
  formatQuantityWithUom,
} from "@/pages/workspace/workspace-shared";
import { transferStatusBucket } from "@/features/transfer/transfer-shared";

function isCompletedTransfer(status) {
  return transferStatusBucket(status) === "completed";
}

export function TransferDocumentDetailPanel({
  title = "Transfer detail",
  document,
  items = [],
  itemsLoading = false,
  columns = "bin",
  onBack,
}) {
  const meta = document?.meta_json || {};
  const isSl = columns === "sl";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5" onClick={onBack}>
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to list
        </Button>
      </div>

      <AdminPanel className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight text-foreground">{title}</h2>
            <p className="mt-1 font-mono text-sm font-semibold text-primary">
              {document?.document_no || "—"}
            </p>
          </div>
          <span className="rounded-md border border-border/70 bg-muted/40 px-2.5 py-1 text-xs font-semibold text-foreground">
            {isCompletedTransfer(document?.status)
              ? "Completed operation"
              : "Open operation"}
          </span>
        </div>

        <div className="grid gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="font-medium text-muted-foreground">Date</div>
            <div className="mt-0.5 font-semibold text-foreground">
              {formatDate(document?.posting_date || document?.document_date)}
            </div>
          </div>
          <div>
            <div className="font-medium text-muted-foreground">Warehouse</div>
            <div className="mt-0.5 font-mono font-semibold text-foreground">
              {document?.warehouse_code || "—"}
            </div>
          </div>
          <div>
            <div className="font-medium text-muted-foreground">Plant</div>
            <div className="mt-0.5 font-semibold text-foreground">
              {document?.plant_code || document?.plant_name || "—"}
            </div>
          </div>
          <div>
            <div className="font-medium text-muted-foreground">Line items</div>
            <div className="mt-0.5 font-semibold tabular-nums text-foreground">
              {document?.item_count ?? items.length ?? 0}
            </div>
          </div>
          {isSl ? (
            <>
              <div>
                <div className="font-medium text-muted-foreground">From SLoc</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  {meta.source_storage_location_code || "—"}
                </div>
              </div>
              <div>
                <div className="font-medium text-muted-foreground">To SLoc</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  {meta.destination_storage_location_code || "—"}
                </div>
              </div>
            </>
          ) : null}
          {document?.remarks ? (
            <div className="sm:col-span-2 lg:col-span-4">
              <div className="font-medium text-muted-foreground">Remarks</div>
              <div className="mt-0.5 text-foreground">{document.remarks}</div>
            </div>
          ) : null}
        </div>

        <div className="overflow-hidden rounded-lg border border-border/60">
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Material</AdminTableHeadCell>
                <AdminTableHeadCell>Batch / SR</AdminTableHeadCell>
                <AdminTableHeadCell>From bin</AdminTableHeadCell>
                <AdminTableHeadCell>To bin</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">Qty</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {itemsLoading ? (
                <AdminTableEmptyRow colSpan={5}>Loading items...</AdminTableEmptyRow>
              ) : items.length ? (
                items.map((item) => (
                  <AdminTableBodyRow key={item.id}>
                    <AdminTableCell>
                      <div className="font-mono text-sm font-semibold text-primary">
                        {item.material_code || item.material?.material_code || "—"}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {item.material_name || item.material?.material_name || ""}
                      </div>
                    </AdminTableCell>
                    <AdminTableCell className="font-mono text-xs">
                      {item.batch_code || item.su_no || item.serial_number || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="font-mono text-xs">
                      {item.from_bin_code || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="font-mono text-xs">
                      {item.to_bin_code || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="text-right tabular-nums">
                      {formatQuantityWithUom(
                        item.quantity ?? item.planned_quantity,
                        item.uom,
                      )}
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={5}>
                  No material lines on this transfer.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </div>
      </AdminPanel>
    </div>
  );
}
