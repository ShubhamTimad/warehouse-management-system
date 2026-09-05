import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  InboundListToolbar,
  inboundCompactCellClass,
} from "@/features/inbound/inbound-list-toolbar";
import { downloadCsv, parseTimestamp } from "@/features/inbound/inbound-shared";
import { AdminPanel, AdminPillBadge } from "@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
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
  formatQuantityWithUom,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

export const REPRINT_REASON_OPTIONS = [
  "Damaged Label",
  "Barcode Not Scanning",
  "Lost Label",
  "Incorrect Label Information",
  "Printer Error",
  "Duplicate Label Required",
  "Other",
];

function matchesLabelSearch(label, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    label.label_no,
    label.document_no ?? "",
    label.material_code,
    label.material_name,
    label.batch_code ?? "",
    label.su_no ?? "",
    label.serial_number ?? "",
    label.serial_no ?? "",
    label.qr_payload?.serial_no ?? "",
    label.warehouse_code ?? "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

export function LabelReprintInboundView({
  labels,
  selectedLabel,
  reprintCopies,
  reprintReason,
  printerName,
  labelSize = "large",
  codeType = "qr",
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
          return (right.label_no ?? "").localeCompare(left.label_no ?? "");
        }),
    [labels, search],
  );

  function openLabel(label) {
    onSelectLabel(label);
    setStage("detail");
    onViewChange?.("detail", label.label_no);
  }

  function backToList() {
    setStage("list");
    onViewChange?.("list", null);
  }

  function exportList() {
    downloadCsv(
      "label-reprint-list.csv",
      [
        "Label No.",
        "GR no.",
        "Material",
        "Batch",
        "Printed",
        "Last printed",
        "Status",
      ],
      filteredLabels.map((label) => [
        label.label_no,
        label.document_no ?? "",
        label.material_code,
        label.batch_code ?? label.su_no ?? "",
        label.print_count,
        formatDate(label.last_printed_at),
        label.status,
      ]),
    );
  }

  if (stage === "detail" && activeLabel) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-fit gap-1.5 px-2 text-muted-foreground hover:text-foreground"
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

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AdminPanel
            title="Label Details"
            description=""
          >
            <dl className="divide-y divide-border/50">
              {[
                ["Label No.", activeLabel.label_no],
                ["GR No.", activeLabel.document_no ?? "—"],
                ["Material", activeLabel.material_code],
                ["Description", activeLabel.material_name],
                [
                  "Quantity",
                  formatQuantityWithUom(activeLabel.quantity, activeLabel.uom),
                ],
                [
                  "Batch ",
                  activeLabel.batch_code ?? activeLabel.su_no ?? "—",
                ],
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

          <AdminPanel
            title="Reprint Label"
          // description=""
          >
            <div className="space-y-4 p-4">
              {/* <p className="text-xs font-normal text-black dark:text-white">
                Use reprint only when the original label is missing, damaged,
                unreadable, or otherwise unusable.
              </p> */}
              <label className="block space-y-1.5 text-xs">
                <span className="text-xs font-bold text-black dark:text-white">
                  Reason
                  <span className="ml-1 font-bold text-destructive">*</span>
                </span>
                <select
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
                    Select Reason *
                  </option>
                  {REPRINT_REASON_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="text-xs font-bold text-black dark:text-white">
                  Copies
                </span>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={reprintCopies === "" ? "" : reprintCopies}
                  onChange={(event) => {
                    const raw = event.target.value;
                    if (raw === "") {
                      onReprintCopiesChange("");
                    } else {
                      const num = parseInt(raw, 10);
                      onReprintCopiesChange(isNaN(num) ? "" : num);
                    }
                  }}
                  onBlur={() => {
                    if (!reprintCopies || Number(reprintCopies) < 1) {
                      onReprintCopiesChange(1);
                    }
                  }}
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="text-xs font-bold text-black dark:text-white">
                  Printer Name
                </span>
                <Input
                  value={printerName}
                  onChange={(event) => onSelectPrinterName(event.target.value)}
                  placeholder="Optional printer mapping"
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="text-xs font-bold text-black dark:text-white">
                  Label Size
                </span>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground font-medium cursor-pointer"
                  value={labelSize}
                  onChange={(event) => onSelectLabelSize?.(event.target.value)}
                >
                  <option value="micro">Micro</option>
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="text-xs font-bold text-black dark:text-white">
                  Code Format
                </span>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground font-medium cursor-pointer"
                  value={codeType}
                  onChange={(event) => onSelectCodeType?.(event.target.value)}
                >
                  <option value="qr">QR Code (2D)</option>
                  <option value="barcode">Barcode (1D / Code 128)</option>
                </select>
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
                  working === "reprint-label" ||
                  !reprintReason.trim() ||
                  !canReprintLabels
                }
              >
                {working === "reprint-label"
                  ? "Reprinting..."
                  : "Review & Reprint Label"}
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
          onSearchChange={setSearch}
          filteredCount={filteredLabels.length}
          totalCount={labels.length}
          placeholder="Search label no., GR no., material, or batch"
          onExport={exportList}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Label / SR no.</AdminTableHeadCell>
              <AdminTableHeadCell>GR no.</AdminTableHeadCell>
              <AdminTableHeadCell>Material</AdminTableHeadCell>
              <AdminTableHeadCell>Batch</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">
                Printed
              </AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
              <AdminTableHeadCell className="w-10">
                <span className="sr-only">Open</span>
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredLabels.length ? (
              filteredLabels.map((label) => (
                <AdminTableBodyRow
                  key={label.id}
                  onClick={() => openLabel(label)}
                >
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "font-mono text-sm font-normal",
                    )}
                  >
                    {label.serial_number || label.serial_no || label.label_no}
                    {label.serial_number || label.serial_no ? (
                      <span className="block text-[10px] text-muted-foreground font-normal">
                        Label: {label.label_no}
                      </span>
                    ) : null}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(inboundCompactCellClass, "font-mono text-sm")}
                  >
                    {label.document_no ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={inboundCompactCellClass}>
                    <div className="font-mono text-sm font-normal">
                      {label.material_code}
                    </div>
                    <div className="truncate text-xs font-normal">
                      {label.material_name}
                    </div>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-muted-foreground",
                    )}
                  >
                    {label.batch_code ?? label.su_no ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      inboundCompactCellClass,
                      "text-right tabular-nums",
                    )}
                  >
                    {label.print_count}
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
                      inboundCompactCellClass,
                      "w-10 text-muted-foreground/50",
                    )}
                  >
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={7}>
                {labels.length
                  ? "No matching printed labels."
                  : "No printed labels are available for reprint."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
