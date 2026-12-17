import { groupTransferOrderLines, selectableTransferMaterials } from "./transfer-selection";
import { useEffect, useMemo, useState } from "react";
import { Plus, Send, Trash2, X, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailPageHeader,
} from "@/components/layout/admin-ui";
import { AdminTableBodyRow } from "@/components/layout/list-page-ui";
import { TransferInfoGrid } from "@/features/transfer/transfer-document-detail";
import { MasterField } from "@/features/admin/components/master-setup-ui";
import { formatDateTime } from "@/pages/workspace/workspace-shared";

export const TRANSFER_ORDER_TYPES = {
  BIN: "Bin to Bin",
  STORAGE_LOCATION: "SL to SL",
  WAREHOUSE: "WH to WH",
  PLANT: "Plant to Plant",
};

export const TRANSFER_ORDER_STATUS_META = {
  DRAFT: { label: "Draft", tone: "neutral" },
  RELEASED: { label: "Released", tone: "info" },
  IN_PROGRESS: { label: "In Progress", tone: "warning" },
  IN_TRANSIT: { label: "In Transit", tone: "primary" },
  COMPLETED: { label: "Completed", tone: "success" },
  PENDING: { label: "Pending", tone: "warning" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
};

export const TRANSFER_ORDER_TYPE_TONES = {
  BIN: "info",
  STORAGE_LOCATION: "primary",
  WAREHOUSE: "warning",
  PLANT: "success",
};

export const TRANSFER_ORDERS_BASE_PATH = "/warehouse/transfer-orders";

export const blankTransferOrderLine = () => ({
  material_code: "",
  quantity: "",
  uom: "",
  source_bin_code: "",
  destination_bin_code: "",
});

export function createNextTransferOrderLine(items = [], stockRows = []) {
  const lastWithBin = [...items].reverse().find((item) => item?.source_bin_code);
  if (!lastWithBin) return blankTransferOrderLine();
  const binCode = lastWithBin.source_bin_code;
  const binMaterials = stockRows.filter((row) => row.bin_code === binCode);
  const usedMaterials = new Set(
    items
      .filter((item) => item?.source_bin_code === binCode && item?.material_code)
      .map((item) => item.material_code),
  );
  const hasRemainingMaterialInBin = binMaterials.some(
    (row) => !usedMaterials.has(row.material_code),
  );
  if (!hasRemainingMaterialInBin) return blankTransferOrderLine();
  return {
    ...blankTransferOrderLine(),
    source_bin_code: binCode,
    lock_source_bin: true,
  };
}

export function formatTransferOrderDateTime(value) {
  return formatDateTime(value);
}

export function formatPlantLabel(plant) {
  if (!plant) return "—";
  return plant.name ? `${plant.code} — ${plant.name}` : plant.code || "—";
}

export function getUniqueOrderMaterialCodes(items) {
  return [
    ...new Set((items || []).map((item) => item?.material_code).filter(Boolean)),
  ];
}

export function OrderMaterialCell({ items }) {
  const uniqueCodes = getUniqueOrderMaterialCodes(items);
  if (uniqueCodes.length === 0) return "—";
  if (uniqueCodes.length === 1) return uniqueCodes[0];
  return (
    <details className="group/materials order-material-codes" onClick={(event) => event.stopPropagation()}>
      <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
        <span>{uniqueCodes[0]}</span>
        <span className="text-xs font-normal text-primary hover:underline">
          <span className="group-open/materials:hidden">+{uniqueCodes.length - 1} View</span>
          <span className="hidden group-open/materials:inline">Hide</span>
        </span>
      </summary>
      <ol aria-label="Material codes" className="mt-2 max-h-[calc(4.5rem+1px)] list-inside list-decimal overflow-y-auto overscroll-contain border-t border-dashed border-border text-xs font-normal [&>li]:h-6 [&>li]:leading-6">
        {uniqueCodes.map((code) => <li key={code}>{code}</li>)}
      </ol>
    </details>
  );
}

export function OrderMaterialsDialog({ order, onClose }) {
  if (!order) return null;
  const uniqueCodes = getUniqueOrderMaterialCodes(order.items);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl space-y-4 animate-in fade-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-blue-600 dark:text-blue-400">
            Material Code
          </h3>
          <p className="text-xs text-muted-foreground">{order.order_no}</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {uniqueCodes.map((code) => (
            <span
              key={code}
              className="inline-flex items-center rounded-full border border-border bg-background px-3 py-1 font-mono text-xs font-medium text-foreground shadow-2xs"
            >
              {code}
            </span>
          ))}
        </div>

        <div className="pt-1">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

export function useTransferOrderSourceStock(active, sourceWhCode, sourceSlCode) {
  const [stockState, setStockState] = useState({
    key: "",
    rows: [],
    loading: false,
    error: "",
  });

  const stockKey = `${sourceWhCode || ""}|${sourceSlCode || ""}`;

  useEffect(() => {
    if (!active || !sourceWhCode) {
      setStockState({ key: "", rows: [], loading: false, error: "" });
      return;
    }
    let alive = true;
    setStockState({ key: stockKey, rows: [], loading: true, error: "" });
    const query = new URLSearchParams({ warehouse_code: sourceWhCode });
    const locations = sourceSlCode.split(",").filter(Boolean);
    if (locations.length === 1) query.set("storage_location_code", locations[0]);
    api
      .get(`${TRANSFER_ORDERS_BASE_PATH}/source-stock?${query}`, { auth: true })
      .then((rows) => {
        if (alive) {
          setStockState({
            key: stockKey,
            rows: (Array.isArray(rows) ? rows : []).filter(row => !locations.length || locations.includes(row.storage_location_code)),
            loading: false,
            error: "",
          });
        }
      })
      .catch((e) => {
        if (alive) {
          setStockState({
            key: stockKey,
            rows: [],
            loading: false,
            error: e.message,
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [active, stockKey, sourceWhCode, sourceSlCode]);

  return stockState.key === stockKey
    ? stockState
    : {
      rows: [],
      loading: Boolean(active && sourceWhCode),
      error: "",
    };
}

export function TransferOrderDetailRow({ label, value }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/50 pb-2 text-sm">
      <span className="font-semibold text-black dark:text-white">{label}</span>
      <span className="font-medium text-black dark:text-white text-right">
        {value ?? "—"}
      </span>
    </div>
  );
}

export function TransferOrderErrorBanner({ error, onDismiss }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
    >
      <span>{error}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs font-semibold text-rose-600 hover:text-rose-800"
      >
        Dismiss
      </button>
    </div>
  );
}

export function TransferOrderBinGroups({ items, stockState, routeReady, busy, onChange, singleBin = false, showDestinationBin = false, destLocationSelected = false, destBinOptions = [] }) {
  const groups = groupTransferOrderLines(items, singleBin);
  const binOptions = [...new Set(stockState.rows.map(row => row.bin_code))].map(value => ({ value, label: value }));
  return <div className="space-y-4">{groups.map((group, groupIndex) => {
    const indexes = new Set(group.entries.map(entry => entry.index));
    const used = new Set(group.entries.map(entry => entry.item.material_code).filter(Boolean));
    const canAdd = group.binCode && stockState.rows.some(row => row.bin_code === group.binCode && !used.has(row.material_code));
    return <div key={group.key} className="relative space-y-4 rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
      <div className="flex items-end gap-3 pr-8"><div className="min-w-0 w-full max-w-md"><MasterField label="Source Bin" required>
        <SearchableSelect value={group.binCode} options={binOptions} disabled={busy || !routeReady || stockState.loading} placeholder={routeReady ? "Select source bin" : "Complete Step 1 details first"} onChange={value => onChange(items.map((item, index) => indexes.has(index) ? { ...blankTransferOrderLine(), source_bin_code: value } : item))} />
      </MasterField></div>
        <Button type="button" variant="ghost" size="icon" className="absolute right-3 top-3" disabled={busy || !routeReady} aria-label={`Remove bin line ${groupIndex + 1}`} onClick={() => { const next = items.filter((_, i) => !indexes.has(i)); onChange(next.length ? next : [blankTransferOrderLine()]); }}><X className="size-4" /></Button>
      </div>
      <div className="space-y-3">{group.entries.map(({ item, index }) => <TransferOrderLineRow key={index} index={index} line={item} allLines={items} stockState={stockState} warehouseSelected={routeReady} routeReady={routeReady} showDestinationBin={showDestinationBin} destLocationSelected={destLocationSelected} destBinOptions={destBinOptions} multiSource embedded onAddMaterial={index === group.entries[group.entries.length - 1].index ? () => onChange([...items, { ...blankTransferOrderLine(), source_bin_code: group.binCode }]) : undefined} addMaterialDisabled={busy || !routeReady || stockState.loading || !canAdd || items.length >= 200 || group.entries.some(entry => !entry.item.material_code)} canRemove={group.entries.length > 1} busy={busy} onChange={patch => onChange(items.map((row, i) => i === index ? { ...row, ...patch } : row))} onRemove={() => onChange(items.filter((_, i) => i !== index))} />)}</div>


    </div>;
  })}</div>;
}

export function TransferOrderLineRow({
  index,
  line,
  allLines = [],
  stockState,
  warehouseSelected,
  routeReady = warehouseSelected,
  showDestinationBin = false,
  destLocationSelected = false,
  destBinOptions = [],
  multiSource = false,
  embedded = false,
  canRemove,
  busy,
  onChange,
  onRemove,
  onAddMaterial,
  addMaterialDisabled = false,
}) {
  const bins = useMemo(
    () => [...new Set(stockState.rows.map((row) => row.bin_code))],
    [stockState.rows],
  );
  const filteredDestBins = useMemo(
    () =>
      (destBinOptions || []).filter(
        (b) => b.bin_code && b.bin_code !== line.source_bin_code,
      ),
    [destBinOptions, line.source_bin_code],
  );
  const usedInSameBin = useMemo(
    () =>
      new Set(
        (allLines || [])
          .filter(
            (other, n) =>
              n !== index &&
              other?.source_bin_code === line.source_bin_code &&
              other?.material_code,
          )
          .map((other) => other.material_code),
      ),
    [allLines, index, line.source_bin_code],
  );
  const materials = useMemo(
    () => selectableTransferMaterials(stockState.rows, allLines, index),
    [stockState.rows, allLines, index],
  );
  const selectedMaterial = useMemo(
    () => materials.find((row) => row.material_code === line.material_code),
    [materials, line.material_code],
  );
  const otherAllocated = useMemo(
    () =>
      (allLines || []).reduce((sum, other, n) => {
        if (
          n !== index &&
          other?.source_bin_code === line.source_bin_code &&
          other?.material_code === line.material_code
        ) {
          return sum + (Number(other.quantity) || 0);
        }
        return sum;
      }, 0),
    [allLines, index, line.source_bin_code, line.material_code],
  );

  const qtyNum = Number(line.quantity);
  const availNum = selectedMaterial
    ? Number(selectedMaterial.available_quantity)
    : null;
  const remainingAvail =
    availNum !== null && Number.isFinite(availNum)
      ? Math.max(0, availNum - otherAllocated)
      : null;
  const exceedsStock =
    selectedMaterial &&
    line.quantity !== "" &&
    Number.isFinite(qtyNum) &&
    remainingAvail !== null &&
    qtyNum > remainingAvail;

  return (
    <div className={embedded ? "rounded-lg border border-border/60 p-3" : "rounded-xl border border-border/80 bg-card p-4 shadow-2xs"}>
      {!embedded ? <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
        {!embedded ? <span className="inline-flex h-6 items-center rounded-md bg-muted px-2.5 text-xs font-semibold text-black dark:text-white">
          Line #{index + 1}
        </span> : <span />}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={!canRemove || busy}
          onClick={onRemove}
          aria-label="Remove Line"
          title="Remove Line"
          className="h-7 w-7 text-black hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 dark:text-white"
        >
          <Trash2 className="size-4" />
        </Button>
      </div> : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        {!embedded ? <MasterField label="Source Bin" required className="md:col-span-3">
          <SearchableSelect
            value={line.source_bin_code}
            disabled={
              !routeReady ||
              stockState.loading ||
              (!multiSource && index > 0 && Boolean(line.lock_source_bin))
            }
            allowClear={multiSource || !(index > 0 && Boolean(line.lock_source_bin))}
            triggerClassName="text-black dark:text-white"
            placeholder={
              !routeReady
                ? "Complete Step 1 details first"
                : stockState.loading
                  ? "Loading bins…"
                  : "Select source bin"
            }
            options={bins.map((value) => ({ value, label: value }))}
            onChange={(value) =>
              onChange({
                source_bin_code: value,
                ...(line.destination_bin_code === value
                  ? { destination_bin_code: "" }
                  : {}),
                material_code: "",
                quantity: "",
                uom: "",
              })
            }
          />
          {routeReady &&
            !stockState.loading &&
            !stockState.error &&
            bins.length === 0 ? (
            <p className="text-xs text-amber-700">
              No stocked bins in this source location.
            </p>
          ) : null}
        </MasterField> : null}

        <MasterField
          label="Material"
          required
          labelSuffix={selectedMaterial ? (
            <AdminPillBadge tone={exceedsStock ? "danger" : "success"}>
              Available: {selectedMaterial.available_quantity} {selectedMaterial.uom}
            </AdminPillBadge>
          ) : null}
          className={embedded ? (showDestinationBin ? (onAddMaterial ? "md:col-span-4" : "md:col-span-5") : (onAddMaterial ? "md:col-span-6" : "md:col-span-7")) : showDestinationBin ? "md:col-span-3" : "md:col-span-5"}
        >
          <SearchableSelect
            value={line.material_code}
            disabled={!routeReady || !line.source_bin_code || stockState.loading}
            triggerClassName="text-black dark:text-white"
            placeholder={
              !routeReady
                ? "Complete Step 1 details first"
                : line.source_bin_code
                  ? "Select material in bin"
                  : "Select source bin first"
            }
            options={materials.map((row) => ({
              value: row.material_code,
              label: `${row.material_code} — ${row.material_name}`,
              searchText: `${row.material_code} ${row.material_name} ${row.available_quantity} ${row.uom}`,
            }))}
            onChange={(value) => {
              if (value && usedInSameBin.has(value)) return;
              const mat = materials.find((row) => row.material_code === value);
              onChange({
                material_code: value,
                quantity: "",
                uom: mat?.uom || "",
              });
            }}
          />
          {line.material_code && usedInSameBin.has(line.material_code) ? (
            <p role="alert" className="text-xs text-destructive">This material is already selected in this bin. Choose another material or remove this row.</p>
          ) : null}
        </MasterField>

        {showDestinationBin ? (
          <MasterField label="Destination Bin" required className="md:col-span-3">
            <SearchableSelect
              value={line.destination_bin_code || ""}
              disabled={!routeReady || !destLocationSelected}
              triggerClassName="text-black dark:text-white"
              placeholder={
                !routeReady
                  ? "Complete Step 1 details first"
                  : destLocationSelected
                    ? "Select destination bin"
                    : "Select storage location first"
              }
              options={filteredDestBins.map((b) => ({
                value: b.bin_code,
                label: b.bin_code,
                searchText: `${b.bin_code} ${b.bin_name || ""}`,
              }))}
              onChange={(value) => onChange({ destination_bin_code: value })}
            />
            {routeReady && destLocationSelected && filteredDestBins.length === 0 ? (
              <p className="text-xs text-amber-700">
                No active destination bins in this location.
              </p>
            ) : null}
          </MasterField>
        ) : null}

        <MasterField
          label="Transfer Quantity"
          required
          className="md:col-span-2"
        >
          <Input
            required
            type="number"
            min="0.001"
            step="0.001"
            disabled={!routeReady || !line.material_code || busy}
            max={
              remainingAvail !== null ? remainingAvail : undefined
            }
            placeholder="0.000"
            value={line.quantity}
            className={cn(
              "h-9 text-sm font-medium text-black dark:text-white disabled:cursor-not-allowed disabled:bg-muted/40 disabled:opacity-60",
              exceedsStock && "border-rose-400 focus-visible:ring-rose-200",
            )}
            onChange={(e) => onChange({ quantity: e.target.value })}
          />
          {exceedsStock ? (
            <p className="text-xs text-rose-600">
              Exceeds {remainingAvail} {selectedMaterial.uom}
            </p>
          ) : null}
        </MasterField>

        <MasterField
          label="UOM"
          required
          className={onAddMaterial ? (showDestinationBin ? "md:col-span-3" : "md:col-span-4") : showDestinationBin ? "md:col-span-1" : "md:col-span-2"}
        >
          <div className="flex items-center gap-2">
          <Input
            required
            readOnly
            value={line.uom}
            placeholder="—"
            className={cn("h-9 min-w-0 bg-muted/40 text-sm font-medium text-black dark:text-white", onAddMaterial && "w-20 shrink-0")}
          />
          {onAddMaterial ? <>
            <Button type="button" variant="outline" size="sm" disabled={addMaterialDisabled} onClick={onAddMaterial}><Plus className="size-4" />Add Material</Button>
            <Button type="button" variant="ghost" size="icon" disabled={!canRemove || busy} onClick={onRemove} aria-label={`Remove material ${line.material_code || index + 1}`} title="Remove Material"><Trash2 className="size-4" /></Button>
          </> : null}
          </div>
        </MasterField>
        {embedded && !onAddMaterial ? (
          <div className={cn("flex min-h-9 flex-wrap items-center justify-end gap-1 self-end", onAddMaterial ? "md:col-span-2" : "md:col-span-1")}>
            <Button type="button" variant="ghost" size="icon" disabled={!canRemove || busy} onClick={onRemove} aria-label={`Remove material ${line.material_code || index + 1}`} title="Remove Material" className="size-9 text-foreground hover:bg-rose-50 hover:text-rose-600">
              <Trash2 className="size-4" />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function TransferOrderDetailActions({
  detail,
  canWrite,
  busy,
  onAction,
  onSetDetail,
  onEdit,
}) {
  if (!canWrite || !detail) return null;
  const canReleaseOrEdit = detail.status === "DRAFT";
  const canCancel = !["COMPLETED", "CANCELLED", "IN_TRANSIT"].includes(
    detail.status,
  );
  if (!canReleaseOrEdit && !canCancel) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-4">
      {canReleaseOrEdit ? (
        <>
          <Button
            disabled={busy}
            className="gap-1.5"
            onClick={() =>
              void onAction(async () =>
                onSetDetail(
                  await api.post(
                    `${TRANSFER_ORDERS_BASE_PATH}/${detail.id}/release`,
                    {},
                    { auth: true },
                  ),
                ),
              )
            }
          >
            <Send className="size-4" />
            Release for Execution
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onEdit(detail)}
          >
            Edit
          </Button>
        </>
      ) : null}
      {canCancel ? (
        <Button
          variant="outline"
          disabled={busy}
          className="gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          onClick={() =>
            void onAction(async () =>
              onSetDetail(
                await api.post(
                  `${TRANSFER_ORDERS_BASE_PATH}/${detail.id}/cancel`,
                  {},
                  { auth: true },
                ),
              ),
            )
          }
        >
          <XCircle className="size-4" />
          Cancel Remaining
        </Button>
      ) : null}
    </div>
  );
}

export function TransferOrderDetailView({
  title = "Transfer Order Details",
  detail,
  sourcePlant,
  destPlant,
  canWrite,
  busy,
  onBack,
  onAction,
  onSetDetail,
  onEdit,
}) {
  if (!detail) return null;

  const statusMeta = TRANSFER_ORDER_STATUS_META[detail.status] || {
    label: detail.status,
    tone: "neutral",
  };
  const lineCount = String(detail.items?.length || 0);

  const isBin = detail.transfer_type === "BIN";
  const colsClass = isBin
    ? "grid-cols-2 lg:grid-cols-4"
    : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";

  const showDestBinCol =
    isBin ||
    detail.transfer_type === "STORAGE_LOCATION" ||
    (detail.items || []).some((i) => i.destination_bin_code);

  const row1 = isBin
    ? [
      { key: "order_no", label: "Order No.", content: detail.order_no },
      {
        key: "type",
        label: "Transfer Type",
        content:
          TRANSFER_ORDER_TYPES[detail.transfer_type] || detail.transfer_type,
      },
      {
        key: "created",
        label: "Date / Time",
        content: formatTransferOrderDateTime(detail.created_at),
      },
      {
        key: "status",
        label: "Status",
        content: (
          <AdminPillBadge tone={statusMeta.tone}>
            {statusMeta.label}
          </AdminPillBadge>
        ),
      },
    ]
    : [
      { key: "order_no", label: "Order No.", content: detail.order_no },
      {
        key: "type",
        label: "Transfer Type",
        content:
          TRANSFER_ORDER_TYPES[detail.transfer_type] || detail.transfer_type,
      },
      {
        key: "created",
        label: "Date / Time",
        content: formatTransferOrderDateTime(detail.created_at),
      },
      { key: "items", label: "Line Item", content: lineCount },
      {
        key: "status",
        label: "Status",
        content: (
          <AdminPillBadge tone={statusMeta.tone}>
            {statusMeta.label}
          </AdminPillBadge>
        ),
      },
    ];

  let row2 = [];
  if (isBin) {
    row2 = [
      {
        key: "warehouse",
        label: "Warehouse",
        content: detail.source_warehouse_code,
      },
      {
        key: "sloc",
        label: "Storage Location",
        content: detail.source_storage_location_codes?.join(", ") || detail.source_storage_location_code || "—",
      },
      { key: "items", label: "Line Item", content: lineCount },
      { key: "remarks", label: "Remark", content: detail.remarks || "—" },
    ];
  } else if (detail.transfer_type === "STORAGE_LOCATION") {
    row2 = [
      {
        key: "plant",
        label: "Plant",
        content: sourcePlant?.code || "—",
      },
      {
        key: "warehouse",
        label: "Warehouse",
        content: detail.source_warehouse_code,
      },
      {
        key: "src_sloc",
        label: "Source Storage Location",
        content: detail.source_storage_location_codes?.join(", ") || detail.source_storage_location_code || "—",
      },
      {
        key: "dst_sloc",
        label: "Destination Storage Location",
        content: detail.destination_storage_location_code || "—",
      },
      { key: "remarks", label: "Remark", content: detail.remarks || "—" },
    ];
  } else if (detail.transfer_type === "PLANT") {
    row2 = [
      {
        key: "src_plant",
        label: "Source Plant",
        content: formatPlantLabel(sourcePlant),
      },
      {
        key: "src_wh",
        label: "Source Warehouse",
        content: detail.source_warehouse_code,
      },
      {
        key: "src_sloc",
        label: "Source Storage Location",
        content: detail.source_storage_location_codes?.join(", ") || detail.source_storage_location_code || "—",
      },
      {
        key: "dst_plant",
        label: "Destination Plant",
        content: formatPlantLabel(destPlant),
      },
      { key: "remarks", label: "Remark", content: detail.remarks || "—" },
    ];
  } else {
    row2 = [
      {
        key: "plant",
        label: "Plant",
        content: sourcePlant?.code || "—",
      },
      {
        key: "src_wh",
        label: "Source Warehouse",
        content: detail.source_warehouse_code,
      },
      {
        key: "src_sloc",
        label: "Source Storage Location",
        content: detail.source_storage_location_codes?.join(", ") || detail.source_storage_location_code || "—",
      },
      {
        key: "dst_wh",
        label: "Destination Warehouse",
        content: detail.destination_warehouse_code || "—",
      },
      { key: "remarks", label: "Remark", content: detail.remarks || "—" },
    ];
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <DetailPageHeader title={title} onBack={onBack} />
      <AdminPanel className="p-4" contentClassName="space-y-5">

        <TransferInfoGrid cells={[...row1, ...row2]} colsClass={colsClass} />

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">
            Line Item
          </h3>
          <div className="overflow-hidden rounded-xl border border-border/60">
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-16">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Material</AdminTableHeadCell>
                  <AdminTableHeadCell>Source Bin</AdminTableHeadCell>
                  {showDestBinCol ? (
                    <AdminTableHeadCell>Destination Bin</AdminTableHeadCell>
                  ) : null}
                  <AdminTableHeadCell className="text-right">
                    Transfer Qty.
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Executed Qty.
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Received Qty.
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="text-right">
                    Remaining
                  </AdminTableHeadCell>
                  {/* <AdminTableHeadCell>UOM</AdminTableHeadCell> */}
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {(detail.items || []).length ? (
                  (detail.items || []).map((i, idx) => (
                    <AdminTableBodyRow key={i.id} interactive={false}>
                      <AdminTableCell className="text-black dark:text-white tabular-nums">
                        {idx + 1}
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white">
                        {i.material_code}
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white">
                        {i.source_bin_code || "—"}
                      </AdminTableCell>
                      {showDestBinCol ? (
                        <AdminTableCell className="text-black dark:text-white">
                          {i.destination_bin_code || "—"}
                        </AdminTableCell>
                      ) : null}
                      <AdminTableCell className="text-right text-black dark:text-white tabular-nums">
                        {i.quantity} {i.uom}
                      </AdminTableCell>
                      <AdminTableCell className="text-right text-black dark:text-white tabular-nums">
                        {i.executed_quantity}
                      </AdminTableCell>
                      <AdminTableCell className="text-right text-black dark:text-white tabular-nums">
                        {i.received_quantity}
                      </AdminTableCell>
                      <AdminTableCell className="text-right text-black dark:text-white tabular-nums">
                        {i.remaining_quantity} {i.uom}
                      </AdminTableCell>
                      {/* <AdminTableCell className="text-black dark:text-white">
                        {i.uom}
                      </AdminTableCell> */}
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={showDestBinCol ? 8 : 7}>
                    No order line items.
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {detail.scans?.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">
              Mobile Scan Executions ({detail.scans.length})
            </h3>
            <div className="overflow-hidden rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <AdminTableHeaderRow>
                    <AdminTableHeadCell>Material</AdminTableHeadCell>
                    <AdminTableHeadCell>Source Bin</AdminTableHeadCell>
                    <AdminTableHeadCell>Destination Bin</AdminTableHeadCell>
                    <AdminTableHeadCell className="text-right">
                      Qty
                    </AdminTableHeadCell>
                    <AdminTableHeadCell>Status</AdminTableHeadCell>
                    <AdminTableHeadCell>Tx No.</AdminTableHeadCell>
                  </AdminTableHeaderRow>
                </TableHeader>
                <TableBody>
                  {detail.scans.map((s) => (
                    <AdminTableBodyRow key={s.id} interactive={false}>
                      <AdminTableCell className="font-semibold text-black dark:text-white">
                        {s.material_code}
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white">
                        {s.source_bin_code}
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white">
                        {s.destination_bin_code || "—"}
                      </AdminTableCell>
                      <AdminTableCell className="text-right text-black dark:text-white tabular-nums">
                        {s.quantity} {s.uom}
                      </AdminTableCell>
                      <AdminTableCell>
                        <AdminPillBadge
                          tone={
                            TRANSFER_ORDER_STATUS_META[s.state]?.tone ||
                            "neutral"
                          }
                        >
                          {TRANSFER_ORDER_STATUS_META[s.state]?.label ||
                            s.state}
                        </AdminPillBadge>
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white">
                        {s.transaction_no || "—"}
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : null}

        <TransferOrderDetailActions
          detail={detail}
          canWrite={canWrite}
          busy={busy}
          onAction={onAction}
          onSetDetail={onSetDetail}
          onEdit={onEdit}
        />
      </AdminPanel>
    </div>
  );
}
