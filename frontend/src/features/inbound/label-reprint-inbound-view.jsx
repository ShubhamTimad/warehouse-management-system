import { groupReprintMaterials, groupReprintReceipts, reprintReceiptKey, reprintMaterialKey } from "./reprint-material-groups";
import { AppSelect } from "@/components/ui/select";
import { useEffect, useMemo, useState } from"react";
import { ChevronRight } from"lucide-react";
import {
  InboundListToolbar,
  inboundCompactCellClass,
} from"@/features/inbound/inbound-list-toolbar";
import { downloadXlsx, downloadCsv, parseTimestamp } from "@/features/inbound/inbound-shared";
import { AdminPanel, AdminPillBadge, DetailPageHeader } from"@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
} from "@/components/layout/list-page-ui";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import { Input } from"@/components/ui/input";
import { PageLoader } from"@/components/ui/page-loader";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { cn } from"@/lib/utils";
import {
  formatDate,
  formatQuantityWithUom,
  StatusBadge,
} from"@/pages/workspace/workspace-shared";

export const REPRINT_REASON_OPTIONS = ["Damaged Label","Barcode Not Scanning","Lost Label","Incorrect Label Information","Printer Error","Duplicate Label Required","Other",
];

function resolveLabelSerialNo(label) {
  if (!label) return "";
  const direct = label.serial_number || label.serial_no || label.serialNumber;
  if (direct) return String(direct).trim();
  if (label.qr_payload && typeof label.qr_payload === "object") {
    const nested = label.qr_payload.serial_no || label.qr_payload.serial_number;
    if (nested) return String(nested).trim();
  }
  return "";
}

import { fuzzyMatchFields } from "@/lib/fuzzy-search";

function matchesLabelSearch(label, query) {
  return fuzzyMatchFields(
    [
      label.label_no,
      label.document_no,
      label.material_code,
      label.material_name,
      label.pack_type,
      label.batch_code,
      label.su_no,
      label.serial_number,
      label.serial_no,
      label.qr_payload?.serial_no,
      label.warehouse_code,
    ],
    query,
  );
}

export function LabelReprintInboundView({
  loading = false,
  onSearchQueue,
  labels,
  selectedLabel,
  reprintCopies,
  reprintReason = "",
  printerName,
  labelSize ="large",
  codeType ="qr",
  canReprintLabels,
  working,
  onSelectLabel,
  onReprintCopiesChange,
  onReprintReasonChange,
  onSelectPrinterName,
  onSelectLabelSize,
  onSelectCodeType,
  onOpenReprintPreview,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const [stage, setStage] = useState("list");

  useEffect(() => {
    if (!selectedLabel) {
      setStage("list");
    }
  }, [selectedLabel]);

  const activeLabel = useMemo(() => {
    if (!selectedLabel) return null;
    return (
      labels.find((label) => label.id === selectedLabel.id) ?? selectedLabel
    );
  }, [labels, selectedLabel]);

  const filteredLabels = useMemo(
    () =>
      [...labels]
        .filter((label) => matchesLabelSearch(label, search))
        .sort((left, right) => {
          const timeLeft =
            parseTimestamp(left.created_at) ||
            parseTimestamp(left.createdAt) ||
            parseTimestamp(left.last_printed_at);
          const timeRight =
            parseTimestamp(right.created_at) ||
            parseTimestamp(right.createdAt) ||
            parseTimestamp(right.last_printed_at);
          const diff = timeRight - timeLeft;
          if (diff !== 0) return diff;
          return (right.label_no ??"").localeCompare(left.label_no ??"");
        }),
    [labels, search],
  );

  const materialGroups = useMemo(() => groupReprintReceipts(filteredLabels), [filteredLabels]);
  const receiptMaterials = useMemo(() => activeLabel
    ? groupReprintMaterials(labels.filter((label) => reprintReceiptKey(label) === reprintReceiptKey(activeLabel)))
    : [], [labels, activeLabel]);
  const activeMaterialLabels = useMemo(() => activeLabel
    ? labels.filter((label) => reprintMaterialKey(label) === reprintMaterialKey(activeLabel))
    : [], [labels, activeLabel]);
  const totalPages = Math.max(1, Math.ceil(materialGroups.length / pageSize));
  const paginatedLabels = useMemo(() => {
    return materialGroups.slice((page - 1) * pageSize, page * pageSize);
  }, [materialGroups, page, pageSize]);

  function openLabel(label) {
    onSelectLabel(label);
    onReprintReasonChange?.("");
    setStage("detail");
    onViewChange?.("detail", label.label_no);
  }

  function backToList() {
    setStage("list");
    onViewChange?.("list", null);
  }

  function exportList() {
    downloadXlsx(
      "label-reprint-list.xlsx",
      ["GR No.", "Material Code", "Material Description", "Pack Type", "SR no. / Batch no.", "Printed", "Last printed", "Status"],
      filteredLabels.map((label) => [
        label.document_no ?? "",
        label.material_code ?? "",
        label.material_name ?? label.material_code ?? "",
        label.pack_type || "",
        resolveLabelSerialNo(label) || label.batch_code || label.su_no || "",
        label.print_count,
        formatDate(label.last_printed_at),
        label.status,
      ]),
      "Label Reprint",
    );
  }

  if (stage ==="detail" && activeLabel) {
    const activeSerialNo = resolveLabelSerialNo(activeLabel);
    const activeBatchNo = activeLabel.batch_code || activeLabel.su_no || "";
    const trackingLabel = activeSerialNo ? "Serial No." : "Batch";
    const trackingValue = activeSerialNo || activeBatchNo || "—";

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <DetailPageHeader title="Label Reprint" onBack={backToList} />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AdminPanel
            title="Label Detail"
            description=""
          >
            <dl className="divide-y divide-border/50">
              {[
                ["GR No.", activeLabel.document_no ??"—"],
                ["Material Code", activeLabel.material_code],
                ["Material Description", activeLabel.material_name],
                ["Pack Type", activeLabel.pack_type || "—"],
                ["Quantity",
                  formatQuantityWithUom(activeLabel.quantity, activeLabel.uom),
                ],
                [trackingLabel, trackingValue],
                ["Printed Count", String(activeLabel.print_count)],
                ["Last Printed", formatDate(activeLabel.last_printed_at)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-start justify-between gap-4 px-4 py-3"
                >
                  <dt className="text-xs font-bold text-black dark:text-white">
                    {label}
                  </dt>
                  <dd className="text-right text-xs font-normal text-black dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-border/50 px-4 py-3">
              <StatusBadge status={activeLabel.status} />
            </div>
          </AdminPanel>

          <AdminPanel title="Reprint Label">
            <div className="space-y-4 p-4">
              {/* <p className="text-xs font-normal text-black dark:text-white">
                Use reprint only when the original label is missing, damaged,
                unreadable, or otherwise unusable.
              </p> */}
              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold">Material<span className="ml-1 text-destructive">*</span></span>
                <AppSelect
                  value={reprintMaterialKey(activeLabel)}
                  onChange={(event) => {
                    const material = receiptMaterials.find((entry) => entry.groupKey === event.target.value);
                    if (material) onSelectLabel(material.labels[0]);
                  }}
                  disabled={working === "reprint-label"}
                  className="h-9 w-full text-xs"
                  aria-label="Select material to reprint"
                >
                  {receiptMaterials.map((material) => (
                    <option key={material.groupKey} value={material.groupKey}>
                      {material.material_code} — {material.material_name || material.material_code}
                    </option>
                  ))}
                </AppSelect>
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold">{activeSerialNo ? "Serial Number" : "Batch / Label"}<span className="ml-1 text-destructive">*</span></span>
                <AppSelect
                  visibleOptionCount={5}
                  value={String(activeLabel.id)}
                  onChange={(event) => {
                    const label = activeMaterialLabels.find((entry) => String(entry.id) === event.target.value);
                    if (label) onSelectLabel(label);
                  }}
                  disabled={working === "reprint-label"}
                  className="h-9 w-full text-xs"
                  aria-label={activeSerialNo ? "Select one serial number" : "Select one batch or label"}
                >
                  {activeMaterialLabels.map((label) => (
                    <option key={label.id} value={String(label.id)}>
                      {resolveLabelSerialNo(label) || label.batch_code || "Standard"}
                      {label.pack_type ? ` · ${label.pack_type}` : ""}
                      {!resolveLabelSerialNo(label) ? ` · ${formatQuantityWithUom(label.quantity, label.uom)}` : ""}
                    </option>
                  ))}
                </AppSelect>
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="text-xs font-bold text-black dark:text-white">
                  Reason
                  <span className="ml-1 font-bold text-destructive">*</span>
                </span>
                <AppSelect
                  required
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 text-foreground"
                  value={
                    REPRINT_REASON_OPTIONS.includes(reprintReason)
                      ? reprintReason
                      : ""
                  }
                  onChange={(event) =>
                    onReprintReasonChange(event.target.value)
                  }
                >
                  <option value="" disabled>
                    Select Reason
                  </option>
                  {REPRINT_REASON_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </AppSelect>
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="text-xs font-bold text-black dark:text-white">
                  Printer Name
                </span>
                <Input
                  value={printerName}
                  onChange={(event) => onSelectPrinterName(event.target.value)}
                  placeholder="Optional Printer Mapping"
                />
              </label>
              {!canReprintLabels ? (
                <p className="text-sm text-muted-foreground">
                  This user does not have reprint permission.
                </p>
              ) : null}
              <Button
                type="button"
                className="w-full"
                onClick={onOpenReprintPreview}
                disabled={
                  working ==="reprint-label" ||
                  !reprintReason.trim() ||
                  !canReprintLabels
                }
              >
                {working === "reprint-label"
                  ? "Reprinting..."
                  : "Reprint Preview"}
              </Button>
            </div>
          </AdminPanel>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <InboundListToolbar
          search={search}
          onSearchChange={(value) => { setSearch(value); onSearchQueue?.(value); }}
          filteredCount={materialGroups.length}
          totalCount={materialGroups.length}
          placeholder="Search by GR No., Material Code, Material Description, SR No. / Batch No..."
          onExport={exportList}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>GR No.</AdminTableHeadCell>
              {/* <AdminTableHeadCell>Material Code</AdminTableHeadCell> */}
              <AdminTableHeadCell>Materials</AdminTableHeadCell>
              <AdminTableHeadCell>SR No. / Batch No.</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-left">
                Printed
              </AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
              <AdminTableHeadCell>Action</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={7}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : filteredLabels.length ? (
              paginatedLabels.map((label, idx) => (
                <AdminTableBodyRow
                  key={label.groupKey}
                  interactive={false}
                  className="label-reprint-list-row"
                >
                  <AdminTableCell className={cn(inboundCompactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    {label.document_no ?? "—"}
                  </AdminTableCell>
                  {/* Material column hidden.
<AdminTableCell className={inboundCompactCellClass}>
                    {(() => {
                      const codes = [...new Set(label.labels.map((entry) => entry.material_code).filter(Boolean))];
                      if (codes.length <= 1) return codes[0] || "—";
                      return (
                        <details className="group/materials" onClick={(event) => event.stopPropagation()}>
                          <summary className="flex cursor-pointer list-none items-center gap-2 text-xs [&::-webkit-details-marker]:hidden">
                            <span>{codes[0]}</span>
                            <span className="text-primary hover:underline">
                              <span className="group-open/materials:hidden">+{codes.length - 1} View</span>
                              <span className="hidden group-open/materials:inline">Hide</span>
                            </span>
                          </summary>
                          <ol aria-label="Material codes" className="mt-2 max-h-[calc(4.5rem+1px)] list-inside list-decimal overflow-y-auto overscroll-contain border-t border-dashed border-border text-xs font-normal [&>li]:h-6 [&>li]:leading-6">
                            {codes.map((code) => <li key={code}>{code}</li>)}
                          </ol>
                        </details>
                      );
                    })()}
                  </AdminTableCell>
*/}
                  <AdminTableCell className={inboundCompactCellClass}>
                    {new Set(label.labels.map((entry) => entry.material_code)).size} Material
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    Select in details
                  </AdminTableCell>
                  <AdminTableCell className={cn(inboundCompactCellClass, "tabular-nums")}>
                    {label.labels.reduce((total, entry) => total + Number(entry.print_count || 0), 0)}
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    <AdminPillBadge
                      tone={label.status === "ACTIVE" ? "success" : "neutral"}
                    >
                      {label.status}
                    </AdminPillBadge>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass, "w-16",
                    )}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        openLabel(label);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={7}>
                {labels.length
                  ?"No matching printed labels."
                  :"No printed labels are available for reprint."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
        <AdminTablePagination
          page={page}
          totalPages={totalPages}
          total={materialGroups.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </AdminDataTable>
    </div>
  );
}
