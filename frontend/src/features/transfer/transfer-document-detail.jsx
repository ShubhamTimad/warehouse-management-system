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
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from "@/pages/workspace/workspace-shared";
import { transferStatusBucket } from "@/features/transfer/transfer-shared";

function isCompletedTransfer(status) {
  return transferStatusBucket(status) === "completed";
}

export function TransferStatusPill({ status, label }) {
  const bucket = transferStatusBucket(status);
  const text = label || status || "Open";
  const toneClass =
    bucket === "completed"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
      : bucket === "cancelled"
        ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
        : "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold",
        toneClass,
      )}
    >
      {text}
    </span>
  );
}

export function TransferInfoGrid({
  cells = [],
  colsClass = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  className,
}) {
  if (!cells.length) return null;
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs dark:border-border/70 dark:bg-card",
        className,
      )}
    >
      <div className={cn("-mb-px -mr-px grid", colsClass)}>
        {cells.map((cell, idx) => (
          <div
            key={cell.key || idx}
            className={cn(
              "min-w-0 border-b border-r border-slate-200/80 px-4 py-3.5 dark:border-border/60",
              cell.colSpanClass,
            )}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
              {cell.label}
            </div>
            <div className="mt-1.5 break-words text-sm font-medium text-slate-900 dark:text-foreground">
              {cell.content ?? "—"}
            </div>
            {cell.subtext ? (
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-muted-foreground">
                {cell.subtext}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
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
  const completed = isCompletedTransfer(document?.status);
  const originHeader = isSl ? "Origin SLoc" : "Origin Bin";
  const destHeader = isSl ? "Destination SLoc" : "Destination Bin";
  const originDocCode = isSl
    ? meta.source_storage_location_code || "—"
    : meta.from_bin_code || "—";
  const destDocCode = isSl
    ? meta.destination_storage_location_code || "—"
    : meta.to_bin_code || "—";

  const summaryCells = [
    {
      key: "doc_no",
      label: "Transfer No.",
      content: document?.document_no || "—",
    },
    {
      key: "warehouse",
      label: "Warehouse",
      content: document?.warehouse_code || "—",
      subtext: document?.warehouse_name || null,
    },
    {
      key: "plant",
      label: "Plant",
      content: document?.plant_code || document?.plant_name || "—",
    },
    {
      key: "date",
      label: "Posting Date",
      content: formatDate(document?.posting_date || document?.document_date),
    },
    {
      key: "status",
      label: "Status",
      content: (
        <TransferStatusPill
          status={document?.status}
          label={completed ? "Completed" : "Open"}
        />
      ),
    },
    {
      key: "origin",
      label: originHeader,
      content: originDocCode,
    },
    {
      key: "destination",
      label: destHeader,
      content: destDocCode,
    },
    {
      key: "line_items",
      label: "Line Items",
      content: (
        <span className="tabular-nums">
          {document?.item_count ?? items.length ?? 0}
        </span>
      ),
    },
    {
      key: "ref_no",
      label: "Reference No.",
      content: document?.external_reference_no || "—",
    },
    {
      key: "remarks",
      label: "Remarks",
      content: document?.remarks || "—",
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminPanel className="p-4" contentClassName="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <DetailBackButton onClick={onBack} className="-ml-2 mt-0.5 text-foreground hover:text-foreground" />
            <div>
              <h2 className="text-base font-bold tracking-tight text-foreground">{title}</h2>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {document?.document_no || "—"}
              </p>
            </div>
          </div>
          <TransferStatusPill
            status={document?.status}
            label={completed ? "Completed operation" : "Open operation"}
          />
        </div>

        <TransferInfoGrid cells={summaryCells} />

        <div className="overflow-hidden rounded-xl border border-border/60">
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell>Material Code</AdminTableHeadCell>
                <AdminTableHeadCell>Material Description</AdminTableHeadCell>
                <AdminTableHeadCell>{originHeader}</AdminTableHeadCell>
                <AdminTableHeadCell>{destHeader}</AdminTableHeadCell>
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
                    <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.material_code || item.material?.material_code || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.material_name || item.material?.material_name || item.material_description || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.from_bin_code || (isSl ? meta.source_storage_location_code : null) || "—"}
                    </AdminTableCell>
                    <AdminTableCell className="py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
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
