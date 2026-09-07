import { ClipboardList, Layers3, Pencil, Truck, Warehouse } from "lucide-react";
import {
  HeroStatCard,
  KpiCard,
  KpiGrid,
} from "@/components/dashboard/dashboard-kpi";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn, displayLineNo } from "@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
} from "@/pages/workspace/workspace-shared";

const compactCellClass = "py-3";

function formatItemQuantity(item) {
  return formatQuantityWithUom(item.quantity, item.uom);
}

function formatGoodsReceiptDisplayNumber(documentNo) {
  if (typeof documentNo !== "string") {
    return documentNo ?? "—";
  }
  return documentNo.replace(/^GR-/i, "") || "—";
}

function summarizeMovementCodes(document) {
  const codes =
    document.movement_codes.length > 0 ? document.movement_codes : ["WMSD-101"];
  if (codes.length === 1) return codes[0];
  return `${codes[0]} +${codes.length - 1}`;
}

function ProfileRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/50 px-4 py-3 last:border-b-0">
      <dt className="shrink-0 text-xs font-bold text-black dark:text-white">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-sm font-normal text-black dark:text-white">
        {value}
      </dd>
    </div>
  );
}

export function GoodsReceiptDetailView({
  document,
  items,
  loading,
  canEdit = false,
  onBack,
  onEdit,
}) {
  const materialCount = new Set(items.map((item) => item.material_code)).size;
  const totalQtyLabel = formatQuantityWithUom(
    document.total_quantity,
    document.quantity_uom,
  );
  const displayDocumentNo = formatGoodsReceiptDisplayNumber(document.document_no);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <AdminPanel
          title="GR Profile"
          contentClassName="p-0"
          onBack={onBack}
          headerActions={
            canEdit && onEdit ? (
              <Button
                type="button"
                size="sm"
                className="h-8 gap-1.5"
                onClick={onEdit}
              >
                <Pencil className="size-4" aria-hidden />
                Edit
              </Button>
            ) : null
          }
        >
          <dl>
            <ProfileRow label="GR Number" value={displayDocumentNo} />
            <ProfileRow
              label="Posting Date"
              value={formatDate(document.posting_date)}
            />
            <ProfileRow
              label="PO Date"
              value={formatDate(document.document_date)}
            />
            <ProfileRow label="Plant" value={document.plant_code ?? "—"} />
            <ProfileRow
              label="Warehouse"
              value={document.warehouse_code ?? "—"}
            />
            <ProfileRow
              label="Supplier"
              value={document.supplier_name || document.supplier_code || "—"}
            />

            <ProfileRow
              label="PO Number"
              value={document.po_no || document.meta_json?.po_no || "—"}
            />
            <ProfileRow
              label="Reference No."
              value={document.reference_no || document.meta_json?.reference_no || "—"}
            />
            <ProfileRow
              label="Remarks"
              value={
                <span className="block max-w-[14rem] text-right text-sm leading-relaxed font-normal text-muted-foreground">
                  {document.remarks?.trim() || "—"}
                </span>
              }
            />
          </dl>
        </AdminPanel>

        <AdminDataTable
          title="Line items"
          description={
            loading
              ? "Loading...."
              : items.length
                ? `${items.length} line${items.length === 1 ? "" : "s"} on this document`
                : "No lines recorded on this goods receipt"
          }
          className="min-h-[16rem]"
        >
          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell className="!text-[12px]">
                  Line items
                </AdminTableHeadCell>

                <AdminTableHeadCell className="!text-[12px]">
                  Material
                </AdminTableHeadCell>

                <AdminTableHeadCell className="!text-[12px]">
                  Batch No.
                </AdminTableHeadCell>

                <AdminTableHeadCell className="!text-[12px] text-right">
                  Quantity
                </AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <AdminTableEmptyRow colSpan={4}>
                  <PageLoader className="min-h-32" />
                </AdminTableEmptyRow>
              ) : items.length ? (
                items.map((item) => (
                  <AdminTableBodyRow key={item.id} interactive={false}>
                    <AdminTableCell
                      className={cn(
                        compactCellClass,
                        "tabular-nums text-muted-foreground",
                      )}
                    >
                      <p className="font-mono text-sm  text-foreground">
                      {displayLineNo(item.line_no)}</p>
                    </AdminTableCell>
                    <AdminTableCell className={compactCellClass}>
                      <div className="min-w-0">
                        
                        <p className="font-mono text-sm  text-foreground">
                          {item.material_name}
                        </p>
                      </div>
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(
                        compactCellClass,
                        "font-mono text-xs text-muted-foreground",
                      )}
                    >
                      {item.batch_code ?? item.su_no ?? "—"}
                    </AdminTableCell>
                    <AdminTableCell
                      className={cn(compactCellClass, "text-right")}
                    >
                      <span className="text-base  tabular-nums text-foreground">
                        {formatItemQuantity(item)}
                      </span>
                      {/* {item.movement_code ? (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {item.movement_code}
                        </span>
                      ) : null} */}
                    </AdminTableCell>
                  </AdminTableBodyRow>
                ))
              ) : (
                <AdminTableEmptyRow colSpan={4}>
                  No line items on this goods receipt.
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      </div>
    </div>
  );
}
