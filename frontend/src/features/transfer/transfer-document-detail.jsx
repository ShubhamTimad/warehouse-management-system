import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailBackButton,
} from "@/components/layout/admin-ui";
import { AdminTableBodyRow } from "@/components/layout/list-page-ui";
import { PageLoader } from "@/components/ui/page-loader";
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
      <AdminPanel className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <DetailBackButton onClick={onBack} className="-ml-2 mt-0.5 text-foreground hover:text-foreground" />
            <div>
              <h2 className="text-base font-bold tracking-tight text-foreground">{title}</h2>
              <p className="mt-1 font-mono text-sm font-semibold text-primary">
                {document?.document_no || "—"}
              </p>
            </div>
          </div>
          <span className="rounded-md border border-border/70 bg-muted/40 px-2.5 py-1 text-xs font-semibold text-foreground">
            {isCompletedTransfer(document?.status)
              ? "Completed operation"
              : "Open operation"}
          </span>
        </div>

        <div className="grid gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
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
                <div className="font-medium text-muted-foreground">Origin SLoc</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  {meta.source_storage_location_code || "—"}
                </div>
              </div>
              <div>
                <div className="font-medium text-muted-foreground">Destination SLoc</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  {meta.destination_storage_location_code || "—"}
                </div>
              </div>
            </>
          ) : null}
          <div>
            <div className="font-medium text-muted-foreground">Date</div>
            <div className="mt-0.5 font-semibold text-foreground">
              {formatDate(document?.posting_date || document?.document_date)}
            </div>
          </div>
          {document?.remarks ? (
            <div className="sm:col-span-2 lg:col-span-3">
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
                <AdminTableHeadCell>Description</AdminTableHeadCell>
                <AdminTableHeadCell>{isSl ? "Origin SLoc" : "Origin Bin"}</AdminTableHeadCell>
                <AdminTableHeadCell>{isSl ? "Destination SLoc" : "Destination Bin"}</AdminTableHeadCell>
                <AdminTableHeadCell className="!text-left">Qty</AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {itemsLoading ? (
                <AdminTableEmptyRow colSpan={5}>
                  <PageLoader className="min-h-32" />
                </AdminTableEmptyRow>
              ) : items.length ? (
                items.map((item) => (
                  <AdminTableBodyRow key={item.id} interactive={false}>
                    <AdminTableCell className="py-2.5 font-mono text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.material_code || item.material?.material_code || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.material_name || item.material?.material_name || item.material_description || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 font-mono text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.from_bin_code || (isSl ? meta.source_storage_location_code : null) || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 font-mono text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.to_bin_code || (isSl ? meta.destination_storage_location_code : null) || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 !text-left text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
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
