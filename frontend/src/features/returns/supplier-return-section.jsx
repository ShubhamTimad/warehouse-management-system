import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Search, Truck } from "lucide-react";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  formatDate,
  normalizeStatus,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

const compactCellClass = "py-2.5";

function matchesDocumentSearch(document, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    document.document_no,
    document.warehouse_code ?? "",
    document.supplier_code ?? "",
    document.supplier_name ?? "",
    document.external_reference_no ?? "",
    document.status,
    ...document.material_codes,
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

export function SupplierReturnSection({
  documents,
  selectedDocument,
  items,
  detailLoading,
  working,
  canDispatch = false,
  embedded = true,
  onOpenDocument,
  onCloseDocument,
  onDispatchDocument,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");

  const filteredDocuments = useMemo(
    () => {
      const safeDocuments = Array.isArray(documents) ? documents : [];
      return [...safeDocuments]
        .filter((document) => matchesDocumentSearch(document, search))
        .sort((left, right) => (right?.created_at ?? "").localeCompare(left?.created_at ?? ""));
    },
    [documents, search],
  );

  useEffect(() => {
    onViewChange?.(
      view,
      view === "detail" ? (selectedDocument?.document_no ?? null) : null,
    );
  }, [onViewChange, selectedDocument?.document_no, view]);

  function backToList() {
    setView("list");
    onCloseDocument();
  }

  async function openDocument(document) {
    await onOpenDocument(document);
    setView("detail");
  }

  if (view === "detail" && selectedDocument) {
    const canDispatchDocument =
      canDispatch &&
      ["OPEN", "IN_PROGRESS"].includes(selectedDocument.status.toUpperCase());

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit px-2 text-muted-foreground"
          onClick={backToList}
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </Button>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <AdminPanel
            title="Supplier return"
            description="Vendor return document Header."
          >
            {detailLoading ? (
              <p className="p-4 text-sm text-muted-foreground">
                Loading supplier return...
              </p>
            ) : (
              <>
                <dl className="divide-y divide-border/50">
                  {[
                    ["Document", selectedDocument.document_no],
                    [
                      "Date",
                      formatDate(
                        selectedDocument.document_date ??
                        selectedDocument.posting_date,
                      ),
                    ],
                    ["Plant", selectedDocument.plant_code ?? "—"],
                    ["Warehouse", selectedDocument.warehouse_code ?? "—"],
                    ["Supplier", selectedDocument.supplier_code ?? "—"],
                    [
                      "Reference",
                      selectedDocument.external_reference_no ?? "—",
                    ],
                    ["Status", normalizeStatus(selectedDocument.status)],
                    ["Lines", String(selectedDocument.item_count)],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-4 px-4 py-3"
                    >
                      <dt className="text-xs font-medium text-muted-foreground">
                        {label}
                      </dt>
                      <dd className="text-right text-sm font-medium">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="border-t border-border/50 px-4 py-3">
                  <StatusBadge status={selectedDocument.status} />
                </div>
                {canDispatchDocument ? (
                  <div className="border-t border-border/50 px-4 py-3">
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => void onDispatchDocument(selectedDocument)}
                      disabled={working === "dispatch-supplier-return"}
                    >
                      <Truck className="size-4" aria-hidden />
                      {working === "dispatch-supplier-return"
                        ? "Dispatching..."
                        : "Dispatch return"}
                    </Button>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Posts stock out of the warehouse for all open lines on
                      this supplier return.
                    </p>
                  </div>
                ) : null}
              </>
            )}
          </AdminPanel>

          <AdminDataTable
            title="Return lines"
            description="Materials returning to the supplier."
            className="min-h-[18rem]"
          >
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Line</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>From bin</AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Quantity
                  </AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {items.length ? (
                  items.map((item) => (
                    <AdminTableBodyRow key={item.id} interactive={false}>
                      <AdminTableCell className={compactCellClass}>
                        {item.line_no}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <div className="font-mono text-sm font-semibold">
                          {item.material_code}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {item.material_name}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {item.from_bin_code ?? "—"}
                      </AdminTableCell>
                      <AdminTableCell
                        className={cn(
                          compactCellClass,
                          "text-right tabular-nums",
                        )}
                      >
                        {item.quantity}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <AdminPillBadge tone="info">
                          {normalizeStatus(item.status)}
                        </AdminPillBadge>
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={5}>
                    No lines on this supplier return.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </AdminDataTable>
        </div>
      </div>
    );
  }

  const listPanel = (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
            aria-hidden
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search document, supplier, warehouse, or material"
            className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
          />
        </div>
        <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
          {filteredDocuments.length === documents.length
            ? `${documents.length} documents`
            : `${filteredDocuments.length} / ${documents.length}`}
        </span>
      </div>
      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>Document</AdminTableHeadCell>
            <AdminTableHeadCell>Supplier</AdminTableHeadCell>
            <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell className="text-right">
              Lines
            </AdminTableHeadCell>
            <AdminTableHeadCell className="w-10">
              <span className="sr-only">Open</span>
            </AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {filteredDocuments.length ? (
            filteredDocuments.map((document) => (
              <AdminTableBodyRow
                key={document.id}
                onClick={() => void openDocument(document)}
              >
                <AdminTableCell
                  className={cn(
                    compactCellClass,
                    "font-mono text-sm font-semibold",
                  )}
                >
                  {document.document_no}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {document.supplier_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  {document.warehouse_code ?? "—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge tone="info">
                    {normalizeStatus(document.status)}
                  </AdminPillBadge>
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass, "text-right tabular-nums")}
                >
                  {document.item_count}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,
                    "w-10 text-muted-foreground/50",
                  )}
                >
                  <ChevronRight className="ml-auto size-4" aria-hidden />
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={6}>
              {documents.length
                ? "No matching supplier returns."
                : "No supplier return documents yet."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {embedded ? (
        listPanel
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>
      )}
    </div>
  );
}
