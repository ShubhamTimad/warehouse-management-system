import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronRight,
  Download,
  Inbox,
  Package,
  PackageCheck,
  Plus,
  QrCode,
  Scan,
  Search,
  Truck,
  Warehouse,
} from "lucide-react";
import {
  downloadCsv,
  matchesTransferDocumentSearch,
  matchesTransferSourceSearch,
} from "@/features/transfer/transfer-shared";
import { TransferListToolbar } from "@/features/transfer/transfer-list-toolbar";
import { AdminPanel } from "@/components/layout/admin-ui";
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
  normalizeStatus,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";
import { toast } from "sonner";
import { parseScannedQrText } from "@/utils/qr-scan-parser";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";

export function WarehouseTransferInboundView({
  warehouseTransfers = [],
  warehouseTransferSourceCandidates = [],
  selectedWarehouseTransfer,
  selectedWarehouseTransferItems = [],
  allWarehouses = [],
  emptyBins = [],
  activeWarehouseCode = "",
  canViewInventory,
  canConfirmTasks,
  working,
  onOpenDocument,
  onStartNewTransfer,
  onSubmitWarehouseTransfer,
  onConfirmWarehouseTransferReceipt,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState("all"); // 'all' | 'in_transit' | 'completed' | 'my_inbound'
  const [stage, setStage] = useState("list"); // 'list' | 'create' | 'detail'

  // Creation Wizard States (Source WH)
  const [sourceBinSearch, setSourceBinSearch] = useState("");
  const [selectedSourceBin, setSelectedSourceBin] = useState("");
  const [selectedQuant, setSelectedQuant] = useState(null);
  const [transferQuantity, setTransferQuantity] = useState("");
  const [selectedDestinationWarehouse, setSelectedDestinationWarehouse] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [creationFeedback, setCreationFeedback] = useState(null);

  // Receiving Modal State (Destination WH)
  const [receivingDocument, setReceivingDocument] = useState(null);
  const [receivingItems, setReceivingItems] = useState([]);
  const [destinationBinInput, setDestinationBinInput] = useState("");
  const [receivingFeedback, setReceivingFeedback] = useState(null);
  const [cameraScanTarget, setCameraScanTarget] = useState(null); // 'source-bin' | 'dest-bin'

  // Scoped stock candidates for the user's active warehouse
  const scopedSourceCandidates = useMemo(() => {
    if (!activeWarehouseCode) return warehouseTransferSourceCandidates || [];
    return (warehouseTransferSourceCandidates || []).filter(
      (q) => !q.warehouse_code || q.warehouse_code === activeWarehouseCode || q.warehouse_name === activeWarehouseCode,
    );
  }, [warehouseTransferSourceCandidates, activeWarehouseCode]);

  // Derived source bins that currently hold available stock
  const sourceBinOptions = useMemo(() => {
    const binsMap = new Map();
    scopedSourceCandidates.forEach((quant) => {
      if (quant.bin_code && Number.parseFloat(quant.available_qty) > 0) {
        if (!binsMap.has(quant.bin_code)) {
          binsMap.set(quant.bin_code, {
            bin_code: quant.bin_code,
            warehouse_code: quant.warehouse_code,
            warehouse_name: quant.warehouse_name,
            plant_code: quant.plant_code,
            item_count: 1,
          });
        } else {
          binsMap.get(quant.bin_code).item_count += 1;
        }
      }
    });
    return Array.from(binsMap.values());
  }, [scopedSourceCandidates]);

  // Quants located in the chosen source bin
  const quantsInSelectedBin = useMemo(() => {
    if (!selectedSourceBin) return [];
    return scopedSourceCandidates.filter(
      (q) => q.bin_code === selectedSourceBin && Number.parseFloat(q.available_qty) > 0,
    );
  }, [scopedSourceCandidates, selectedSourceBin]);

  // Available target warehouses (excluding current source warehouse)
  const availableTargetWarehouses = useMemo(() => {
    const sourceWh = selectedQuant?.warehouse_code || activeWarehouseCode;
    return (allWarehouses || []).filter(
      (w) => !sourceWh || (w.warehouse_code !== sourceWh && w.code !== sourceWh),
    );
  }, [allWarehouses, selectedQuant, activeWarehouseCode]);

  // Filter transfers for the main table
  const sortedTransfers = useMemo(
    () =>
      [...warehouseTransfers].sort((left, right) => {
        const leftDate = left.posting_date ?? "";
        const rightDate = right.posting_date ?? "";
        if (leftDate !== rightDate) return rightDate.localeCompare(leftDate);
        return (left.document_no || "").localeCompare(right.document_no || "");
      }),
    [warehouseTransfers],
  );

  const filteredTransfers = useMemo(() => {
    return sortedTransfers.filter((document) => {
      const matchesSearch = matchesTransferDocumentSearch(document, search);
      if (!matchesSearch) return false;

      const isCompleted = ["POSTED", "CONFIRMED", "COMPLETED", "CLOSED"].includes(
        (document.status || "").toUpperCase(),
      );
      if (statusTab === "in_transit") {
        return !isCompleted;
      }
      if (statusTab === "my_inbound") {
        const isTargetMyWh = !activeWarehouseCode || 
          document.meta_json?.destination_warehouse_code === activeWarehouseCode ||
          document.meta_json?.destination_warehouse_name === activeWarehouseCode;
        return !isCompleted && isTargetMyWh;
      }
      if (statusTab === "completed") {
        return isCompleted;
      }
      return true;
    });
  }, [search, statusTab, sortedTransfers, activeWarehouseCode]);

  const inTransitCount = useMemo(() => {
    return sortedTransfers.filter((d) =>
      !["POSTED", "CONFIRMED", "COMPLETED", "CLOSED"].includes((d.status || "").toUpperCase()),
    ).length;
  }, [sortedTransfers]);

  const myInboundCount = useMemo(() => {
    if (!activeWarehouseCode) return 0;
    return sortedTransfers.filter((d) => {
      const isCompleted = ["POSTED", "CONFIRMED", "COMPLETED", "CLOSED"].includes((d.status || "").toUpperCase());
      const isTargetMyWh = d.meta_json?.destination_warehouse_code === activeWarehouseCode ||
        d.meta_json?.destination_warehouse_name === activeWarehouseCode;
      return !isCompleted && isTargetMyWh;
    }).length;
  }, [sortedTransfers, activeWarehouseCode]);

  useEffect(() => {
    setSearch("");
    setStage("list");
  }, []);

  function backToList() {
    setStage("list");
    setReceivingDocument(null);
    onViewChange?.("list", null);
  }

  async function openDocument(document) {
    const loaded = await onOpenDocument?.(document);
    if (loaded !== false) {
      setStage("detail");
      onViewChange?.("detail", document.document_no);
    }
  }

  function startCreate() {
    setSelectedSourceBin("");
    setSelectedQuant(null);
    setTransferQuantity("");
    setSelectedDestinationWarehouse("");
    setReferenceNo("");
    setRemarks("");
    setCreationFeedback(null);
    onStartNewTransfer?.();
    setStage("create");
    onViewChange?.("create", "Dispatch Warehouse Transfer");
  }

  function handleSourceBinSelect(binCode) {
    const cleanBin = (binCode || "").trim().toUpperCase();
    setSelectedSourceBin(cleanBin);
    setSelectedQuant(null);
    setTransferQuantity("");
    setCreationFeedback(null);
  }

  function handleSelectQuant(quant) {
    setSelectedQuant(quant);
    setTransferQuantity(String(quant.available_qty || ""));
    setCreationFeedback(null);
  }

  async function handleDispatchTransfer() {
    if (!selectedSourceBin) {
      toast.error("Please select a source bin.");
      return;
    }
    if (!selectedQuant) {
      toast.error("Please pick a material from the source bin.");
      return;
    }
    if (!transferQuantity || Number(transferQuantity) <= 0) {
      toast.error("Please enter a valid transfer quantity.");
      return;
    }
    if (Number(transferQuantity) > Number(selectedQuant.available_qty)) {
      toast.error(`Quantity exceeds available stock (${selectedQuant.available_qty} ${selectedQuant.uom}).`);
      return;
    }
    if (!selectedDestinationWarehouse) {
      toast.error("Please select a destination warehouse.");
      return;
    }

    try {
      setCreationFeedback(null);
      await onSubmitWarehouseTransfer?.({
        from_bin_code: selectedSourceBin,
        destination_warehouse_code: selectedDestinationWarehouse,
        material_code: selectedQuant.material_code,
        quantity: Number(transferQuantity),
        uom: selectedQuant.uom,
        batch_code: selectedQuant.batch_code || undefined,
        reference_no: referenceNo.trim() || undefined,
        remarks: remarks.trim() || undefined,
      });
      toast.success("Transfer order dispatched in-transit to destination warehouse.");
      backToList();
    } catch (err) {
      setCreationFeedback({
        type: "error",
        text: err?.message || "Failed to dispatch warehouse transfer order.",
      });
    }
  }

  async function startReceivingFlow(document) {
    setReceivingDocument(document);
    setDestinationBinInput("");
    setReceivingFeedback(null);
    try {
      const items = await onOpenDocument?.(document);
      if (Array.isArray(items)) {
        setReceivingItems(items);
      }
    } catch (e) {
      // items will be loaded via props
    }
  }

  async function handleConfirmReceipt() {
    if (!destinationBinInput.trim()) {
      toast.error("Please scan or enter destination bin.");
      return;
    }
    if (!receivingDocument) return;

    try {
      setReceivingFeedback(null);
      await onConfirmWarehouseTransferReceipt?.({
        document: receivingDocument,
        destination_bin_code: destinationBinInput.trim().toUpperCase(),
      });
      toast.success(`Stock successfully received into ${destinationBinInput.toUpperCase()}!`);
      setReceivingDocument(null);
      backToList();
    } catch (err) {
      setReceivingFeedback({
        type: "error",
        text: err?.message || "Failed to confirm receipt at destination warehouse.",
      });
    }
  }

  function exportList() {
    downloadCsv(
      "warehouse-transfers.csv",
      [
        "Document",
        "Status",
        "Reference",
        "Source Warehouse",
        "Dest Warehouse",
        "Posting date",
        "Items",
      ],
      filteredTransfers.map((document) => [
        document.document_no,
        document.status,
        document.external_reference_no ?? "",
        document.warehouse_code ?? "",
        document.meta_json?.destination_warehouse_code ?? "",
        formatDate(document.posting_date),
        document.item_count,
      ]),
    );
  }

  // ==========================================
  // DETAIL VIEW
  // ==========================================
  if (stage === "detail" && selectedWarehouseTransfer) {
    const isCompleted = ["POSTED", "CONFIRMED", "COMPLETED", "CLOSED"].includes(
      (selectedWarehouseTransfer.status || "").toUpperCase(),
    );

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-fit gap-1.5 px-2 text-muted-foreground hover:text-foreground"
            onClick={backToList}
          >
            <ChevronRight className="size-4 rotate-180" />
            Back to transfers
          </Button>

          {!isCompleted ? (
            <Button
              type="button"
              size="sm"
              className="bg-emerald-600 font-semibold text-white hover:bg-emerald-700"
              onClick={() => void startReceivingFlow(selectedWarehouseTransfer)}
            >
              <PackageCheck className="mr-1.5 size-4" />
              Receive & Select Bin
            </Button>
          ) : null}
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <AdminPanel
            title="Transfer Order Summary"
            description="Warehouse-to-Warehouse movement details."
          >
            <dl className="divide-y divide-border/50">
              {[
                ["Document No", selectedWarehouseTransfer.document_no],
                ["Status", normalizeStatus(selectedWarehouseTransfer.status)],
                [
                  "Reference No",
                  selectedWarehouseTransfer.external_reference_no ?? "—",
                ],
                ["Source Warehouse", selectedWarehouseTransfer.warehouse_code ?? "—"],
                ["Source Plant", selectedWarehouseTransfer.plant_code ?? "—"],
                [
                  "Destination Warehouse",
                  selectedWarehouseTransfer.meta_json?.destination_warehouse_code ??
                    selectedWarehouseTransfer.meta_json?.destination_warehouse_name ??
                    "Pending Allocation",
                ],
                [
                  "Posting Date",
                  formatDate(selectedWarehouseTransfer.posting_date),
                ],
                [
                  "Total Items",
                  String(selectedWarehouseTransfer.item_count ?? selectedWarehouseTransferItems.length),
                ],
                ["Remarks", selectedWarehouseTransfer.remarks ?? "—"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-start justify-between gap-4 px-4 py-3"
                >
                  <dt className="text-xs font-bold text-black dark:text-white">
                    {label}
                  </dt>
                  <dd className="text-right text-xs font-normal text-black dark:text-white">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </AdminPanel>

          <AdminPanel
            title="Transfer Line Items"
            description="Material line allocations and stock movements."
          >
            <div className="p-4">
              <div className="overflow-x-auto rounded-lg border border-border/60">
                <Table>
                  <TableHeader>
                    <AdminTableHeaderRow>
                      <AdminTableHeadCell>Line</AdminTableHeadCell>
                      <AdminTableHeadCell>Material</AdminTableHeadCell>
                      <AdminTableHeadCell>From Bin</AdminTableHeadCell>
                      <AdminTableHeadCell>To Bin</AdminTableHeadCell>
                      <AdminTableHeadCell align="right">Qty</AdminTableHeadCell>
                      <AdminTableHeadCell align="right">Status</AdminTableHeadCell>
                    </AdminTableHeaderRow>
                  </TableHeader>
                  <TableBody>
                    {selectedWarehouseTransferItems.length === 0 ? (
                      <AdminTableEmptyRow
                        colSpan={6}
                        label="No transfer line items."
                      />
                    ) : (
                      selectedWarehouseTransferItems.map((item) => (
                        <AdminTableBodyRow key={item.id}>
                          <AdminTableCell className="font-mono text-xs">
                            {item.line_no}
                          </AdminTableCell>
                          <AdminTableCell>
                            <div className="font-medium text-xs text-black dark:text-white">
                              {item.material_code}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                              {item.material_name}
                            </div>
                            {item.batch_code ? (
                              <div className="text-[10px] font-mono text-muted-foreground">
                                Batch: {item.batch_code}
                              </div>
                            ) : null}
                          </AdminTableCell>
                          <AdminTableCell className="font-mono text-xs">
                            {item.from_bin_code || "—"}
                          </AdminTableCell>
                          <AdminTableCell className="font-mono text-xs">
                            {item.to_bin_code || (
                              <span className="italic text-amber-600 dark:text-amber-400">
                                Awaiting Putaway
                              </span>
                            )}
                          </AdminTableCell>
                          <AdminTableCell
                            align="right"
                            className="font-semibold text-xs text-black dark:text-white"
                          >
                            {formatQuantityWithUom(item.quantity, item.uom)}
                          </AdminTableCell>
                          <AdminTableCell align="right">
                            <StatusBadge status={item.status} />
                          </AdminTableCell>
                        </AdminTableBodyRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </AdminPanel>
        </div>
      </div>
    );
  }

  // ==========================================
  // CREATE DISPATCH FLOW (Source WH User)
  // ==========================================
  if (stage === "create") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-fit gap-1.5 px-2 text-muted-foreground hover:text-foreground"
            onClick={backToList}
          >
            <ChevronRight className="size-4 rotate-180" />
            Back to transfers
          </Button>
        </div>

        <AdminPanel
          title="Dispatch Warehouse-to-Warehouse Transfer"
          description="Scan source bin and material, specify transfer quantity, and choose destination warehouse for receiving."
        >
          <div className="space-y-6 p-6">
            {creationFeedback ? (
              <div
                className={cn(
                  "rounded-lg p-3 text-sm font-medium",
                  creationFeedback.type === "error"
                    ? "bg-destructive/10 text-destructive border border-destructive/20"
                    : "bg-emerald-50 text-emerald-800 border border-emerald-200",
                )}
              >
                {creationFeedback.text}
              </div>
            ) : null}

            {/* STEP 1: Scan Source Bin */}
            <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                    1
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-black dark:text-white">
                    Scan or Select Source Bin
                  </h3>
                </div>
                {selectedSourceBin ? (
                  <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Active: {selectedSourceBin}
                  </span>
                ) : null}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Scan / type source bin (e.g. BIN-A1-01)..."
                    className="pl-9 font-mono text-xs"
                    value={sourceBinSearch || selectedSourceBin}
                    onChange={(e) => {
                      setSourceBinSearch(e.target.value);
                      if (!e.target.value.trim()) setSelectedSourceBin("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && sourceBinSearch.trim()) {
                        handleSourceBinSelect(sourceBinSearch);
                      }
                    }}
                  />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 border-blue-200 text-blue-600 hover:bg-blue-50"
                  onClick={() => setCameraScanTarget("source-bin")}
                >
                  <Scan className="size-4" />
                  Scan Bin
                </Button>
              </div>

              {/* Quick Bin Suggestions with Stock */}
              {sourceBinOptions.length > 0 && !selectedSourceBin ? (
                <div className="mt-3">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Available Bins with Stock:
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {sourceBinOptions.map((bin) => (
                      <button
                        key={bin.bin_code}
                        type="button"
                        onClick={() => handleSourceBinSelect(bin.bin_code)}
                        className="rounded-md border border-border/80 bg-slate-50 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {bin.bin_code} ({bin.item_count} items)
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* STEP 2: Pick Material from Selected Bin */}
            {selectedSourceBin ? (
              <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
                <div className="flex items-center gap-2 pb-3 border-b border-border/50">
                  <span className="flex size-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                    2
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-black dark:text-white">
                    Select Material from {selectedSourceBin}
                  </h3>
                </div>

                {quantsInSelectedBin.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    No available stock found in source bin {selectedSourceBin}.
                  </div>
                ) : (
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {quantsInSelectedBin.map((quant) => {
                      const isSelected = selectedQuant?.id === quant.id;
                      return (
                        <button
                          key={quant.id}
                          type="button"
                          onClick={() => handleSelectQuant(quant)}
                          className={cn(
                            "flex flex-col items-start rounded-xl border p-3.5 text-left transition-all",
                            isSelected
                              ? "border-blue-600 bg-blue-50/80 shadow-xs dark:bg-blue-950/40 ring-1 ring-blue-600"
                              : "border-border/70 bg-card hover:border-slate-300 hover:bg-muted/40",
                          )}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="font-bold text-xs text-black dark:text-white">
                              {quant.material_code}
                            </span>
                            {isSelected ? (
                              <CheckCircle2 className="size-4 text-blue-600" />
                            ) : null}
                          </div>
                          <div className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">
                            {quant.material_name}
                          </div>
                          {quant.batch_code ? (
                            <div className="mt-1 font-mono text-[10px] text-slate-500">
                              Batch: {quant.batch_code}
                            </div>
                          ) : null}
                          <div className="mt-2 flex w-full items-center justify-between border-t border-border/40 pt-2 text-[11px]">
                            <span className="text-muted-foreground">Available:</span>
                            <span className="font-bold text-black dark:text-white">
                              {formatQuantityWithUom(quant.available_qty, quant.uom)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {/* STEP 3: Transfer Details & Destination Warehouse */}
            {selectedQuant ? (
              <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 shadow-2xs dark:border-blue-900/40 dark:bg-blue-950/20">
                <div className="flex items-center gap-2 pb-3 border-b border-blue-200/60 dark:border-blue-800/60">
                  <span className="flex size-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                    3
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-black dark:text-white">
                    Transfer Quantity & Destination Warehouse
                  </h3>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-black dark:text-white">
                      Transfer Quantity ({selectedQuant.uom})
                    </label>
                    <Input
                      type="number"
                      min="0.001"
                      step="any"
                      max={Number(selectedQuant.available_qty)}
                      placeholder="e.g. 50"
                      value={transferQuantity}
                      onChange={(e) => setTransferQuantity(e.target.value)}
                      className="mt-1 font-bold text-sm bg-white dark:bg-slate-900"
                    />
                    <span className="text-[10px] text-muted-foreground">
                      Max: {selectedQuant.available_qty} {selectedQuant.uom}
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-black dark:text-white">
                      Destination Warehouse (Receiver)
                    </label>
                    <select
                      value={selectedDestinationWarehouse}
                      onChange={(e) => setSelectedDestinationWarehouse(e.target.value)}
                      className="mt-1 flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs font-semibold shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-slate-900"
                    >
                      <option value="">-- Select Destination Warehouse --</option>
                      {availableTargetWarehouses.map((wh) => (
                        <option
                          key={wh.warehouse_code || wh.code || wh.id}
                          value={wh.warehouse_code || wh.code}
                        >
                          {wh.warehouse_code || wh.code} - {wh.warehouse_name || wh.name}
                        </option>
                      ))}
                    </select>
                    <span className="text-[10px] text-muted-foreground">
                      Order will appear in destination warehouse's inbound queue
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-black dark:text-white">
                      Reference / Transfer Note (Optional)
                    </label>
                    <Input
                      placeholder="e.g. STO-2026-001"
                      value={referenceNo}
                      onChange={(e) => setReferenceNo(e.target.value)}
                      className="mt-1 text-xs bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 border-t border-border/60 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={backToList}
                disabled={working != null}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="bg-blue-600 font-semibold text-white hover:bg-blue-700"
                disabled={
                  !selectedSourceBin ||
                  !selectedQuant ||
                  !transferQuantity ||
                  Number(transferQuantity) <= 0 ||
                  !selectedDestinationWarehouse ||
                  working != null
                }
                onClick={handleDispatchTransfer}
              >
                <Truck className="mr-1.5 size-4" />
                {working === "submit-warehouse-transfer"
                  ? "Dispatching..."
                  : "Dispatch Transfer Order to Destination WH"}
              </Button>
            </div>
          </div>
        </AdminPanel>
      </div>
    );
  }

  // ==========================================
  // MAIN TRANSFERS LIST VIEW
  // ==========================================
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <AdminPanel
        title="Warehouse-to-Warehouse Transfers"
        description="Dispatch transfer orders to other warehouses and receive incoming transfer orders with bin putaway."
      >
        <div className="space-y-4 p-4">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStatusTab("all")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                  statusTab === "all"
                    ? "bg-blue-50 text-blue-700 shadow-2xs dark:bg-blue-950/60 dark:text-blue-300"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                All Transfers ({sortedTransfers.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusTab("in_transit")}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                  statusTab === "in_transit"
                    ? "bg-amber-50 text-amber-800 shadow-2xs dark:bg-amber-950/60 dark:text-amber-300"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Truck className="size-3.5" />
                All In-Transit
                {inTransitCount > 0 ? (
                  <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] text-white">
                    {inTransitCount}
                  </span>
                ) : null}
              </button>
              {activeWarehouseCode ? (
                <button
                  type="button"
                  onClick={() => setStatusTab("my_inbound")}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                    statusTab === "my_inbound"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-blue-700 bg-blue-50/70 hover:bg-blue-100 dark:text-blue-300 dark:bg-blue-950/40",
                  )}
                >
                  <Inbox className="size-3.5" />
                  Incoming to {activeWarehouseCode}
                  {myInboundCount > 0 ? (
                    <span className="rounded-full bg-white text-blue-700 font-bold px-1.5 py-0.2 text-[10px]">
                      {myInboundCount}
                    </span>
                  ) : null}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setStatusTab("completed")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                  statusTab === "completed"
                    ? "bg-emerald-50 text-emerald-800 shadow-2xs dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Completed
              </button>
            </div>

            <Button
              type="button"
              size="sm"
              className="bg-blue-600 font-semibold text-white hover:bg-blue-700 shadow-xs"
              onClick={startCreate}
            >
              <Plus className="mr-1.5 size-4" />
              + New WH Transfer Order
            </Button>
          </div>

          <TransferListToolbar
            search={search}
            onSearchChange={setSearch}
            onExportCsv={exportList}
            onStartNewTransfer={startCreate}
            startActionLabel="+ New WH Transfer"
            placeholder="Search transfer by document no, warehouse, or material..."
          />

          <div className="overflow-x-auto rounded-lg border border-border/60">
            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell>Document No</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell>Source WH</AdminTableHeadCell>
                  <AdminTableHeadCell>Destination WH</AdminTableHeadCell>
                  <AdminTableHeadCell>Posting Date</AdminTableHeadCell>
                  <AdminTableHeadCell align="right">Items</AdminTableHeadCell>
                  <AdminTableHeadCell align="right">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredTransfers.length === 0 ? (
                  <AdminTableEmptyRow
                    colSpan={7}
                    label="No warehouse transfers found for the selected filter."
                  />
                ) : (
                  filteredTransfers.map((document) => {
                    const isCompleted = [
                      "POSTED",
                      "CONFIRMED",
                      "COMPLETED",
                      "CLOSED",
                    ].includes((document.status || "").toUpperCase());

                    return (
                      <AdminTableBodyRow
                        key={document.id}
                        onClick={() => void openDocument(document)}
                        className="cursor-pointer hover:bg-muted/50"
                      >
                        <AdminTableCell className="font-semibold text-xs text-blue-600 dark:text-blue-400">
                          {document.document_no}
                        </AdminTableCell>
                        <AdminTableCell>
                          {!isCompleted ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:border-amber-800/60 dark:text-amber-300">
                              <Truck className="size-3" />
                              In-Transit
                            </span>
                          ) : (
                            <StatusBadge status={document.status} />
                          )}
                        </AdminTableCell>
                        <AdminTableCell className="text-xs font-medium text-black dark:text-white">
                          {document.warehouse_code || document.plant_code || "—"}
                        </AdminTableCell>
                        <AdminTableCell className="text-xs font-medium text-black dark:text-white">
                          {document.meta_json?.destination_warehouse_code || (
                            <span className="italic text-muted-foreground">
                              Target WH
                            </span>
                          )}
                        </AdminTableCell>
                        <AdminTableCell className="text-xs text-muted-foreground">
                          {formatDate(document.posting_date)}
                        </AdminTableCell>
                        <AdminTableCell
                          align="right"
                          className="font-semibold text-xs text-black dark:text-white"
                        >
                          {document.item_count ?? 1}
                        </AdminTableCell>
                        <AdminTableCell align="right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!isCompleted ? (
                              <Button
                                type="button"
                                size="sm"
                                className="h-7 gap-1 bg-emerald-600 px-2 text-xs font-semibold text-white hover:bg-emerald-700"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void startReceivingFlow(document);
                                }}
                              >
                                <PackageCheck className="size-3.5" />
                                Receive
                              </Button>
                            ) : null}

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 gap-1 px-2 text-xs font-medium text-blue-600 hover:text-blue-700"
                              onClick={(e) => {
                                e.stopPropagation();
                                void openDocument(document);
                              }}
                            >
                              View
                              <ChevronRight className="size-3.5" />
                            </Button>
                          </div>
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </AdminPanel>

      {/* ==========================================
          DESTINATION WH RECEIVING / PUTAWAY MODAL
          ========================================== */}
      {receivingDocument ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-border/80 bg-card p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <PackageCheck className="size-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-black dark:text-white">
                  Receive Transfer Order {receivingDocument.document_no}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceivingDocument(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {receivingFeedback ? (
                <div
                  className={cn(
                    "rounded-lg p-3 text-xs font-medium",
                    receivingFeedback.type === "error"
                      ? "bg-destructive/10 text-destructive border border-destructive/20"
                      : "bg-emerald-50 text-emerald-800 border border-emerald-200",
                  )}
                >
                  {receivingFeedback.text}
                </div>
              ) : null}

              {/* Order Info Card */}
              <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Source WH:</span>
                  <span className="font-bold">{receivingDocument.warehouse_code || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Destination WH:</span>
                  <span className="font-bold text-blue-600">
                    {receivingDocument.meta_json?.destination_warehouse_code || "This Warehouse"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reference / Date:</span>
                  <span>{formatDate(receivingDocument.posting_date)}</span>
                </div>
              </div>

              {/* Destination Bin Selection */}
              <div>
                <label className="text-xs font-bold uppercase text-black dark:text-white">
                  Select or Scan Destination Bin for Putaway
                </label>
                <div className="mt-1.5 flex gap-2">
                  <Input
                    placeholder="Scan / type destination bin (e.g. BIN-B1-01)..."
                    value={destinationBinInput}
                    onChange={(e) => setDestinationBinInput(e.target.value.toUpperCase())}
                    className="font-mono text-sm font-bold bg-white dark:bg-slate-900"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                    onClick={() => setCameraScanTarget("dest-bin")}
                  >
                    <Scan className="size-4" />
                    Scan
                  </Button>
                </div>
              </div>

              {/* Suggested Empty Bins */}
              {emptyBins.length > 0 ? (
                <div>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Suggested Empty Bins:
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                    {emptyBins.slice(0, 8).map((bin) => (
                      <button
                        key={bin.bin_code || bin.id}
                        type="button"
                        onClick={() => setDestinationBinInput(bin.bin_code)}
                        className="rounded-md border border-border/80 bg-card px-2 py-1 font-mono text-[11px] font-medium text-black hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 dark:text-white"
                      >
                        {bin.bin_code}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Confirm Actions */}
              <div className="flex items-center justify-end gap-2.5 border-t border-border/60 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReceivingDocument(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="bg-emerald-600 font-semibold text-white hover:bg-emerald-700"
                  disabled={!destinationBinInput.trim() || working != null}
                  onClick={handleConfirmReceipt}
                >
                  <PackageCheck className="mr-1.5 size-4" />
                  {working ? "Receiving..." : "Confirm Receipt & Putaway"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Camera QR Modal */}
      {cameraScanTarget ? (
        <CameraQrModal
          key={cameraScanTarget}
          title={
            cameraScanTarget === "source-bin"
              ? "Scan Source Bin Barcode / QR"
              : "Scan Destination Bin Barcode / QR"
          }
          onClose={() => setCameraScanTarget(null)}
          onResult={(val) => {
            const target = cameraScanTarget;
            setCameraScanTarget(null);
            if (!val) return;
            const parsed = parseScannedQrText(val, "BIN");
            if (target === "source-bin") {
              handleSourceBinSelect(parsed);
            } else if (target === "dest-bin") {
              setDestinationBinInput(parsed.toUpperCase());
            }
          }}
        />
      ) : null}
    </div>
  );
}
