import { useState, useMemo, useEffect } from "react";
import {
  Barcode,
  Boxes,
  Check,
  Copy,
  Layers,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { labelService } from "@/services/labelService";
import { formatDate, formatQuantityWithUom } from "@/pages/workspace/workspace-shared";

export function MaterialSerialDetailsModal({ open, onClose, materialLine, binSummary, labels = [], tasks = [] }) {
  const [search, setSearch] = useState("");
  const [copiedSrNo, setCopiedSrNo] = useState(null);
  const [dbSerials, setDbSerials] = useState([]);
  const [serialsLoading, setSerialsLoading] = useState(false);
  const [serialsError, setSerialsError] = useState("");
  const [activeLabels, setActiveLabels] = useState(labels || []);
  const [activeTasks, setActiveTasks] = useState(tasks || []);
  const [goodsReceiptRows, setGoodsReceiptRows] = useState([]);

  useEffect(() => {
    if (!open || !materialLine) return;

    const matCode = String(materialLine.material_code || "").trim().toUpperCase();
    const targetBinCode = String(
      binSummary?.binCode || materialLine.bin_code || "",
    )
      .trim()
      .toUpperCase();
    let cancelled = false;
    setSerialsLoading(true);
    setSerialsError("");
    setDbSerials([]);
    setSearch("");

    const query = new URLSearchParams({ limit: "500" });
    if (matCode) query.set("material_code", matCode);
    if (targetBinCode) query.set("bin_code", targetBinCode);

    api
      .get(`/warehouse/serials?${query.toString()}`, { auth: true })
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res) ? res : res?.items ?? [];
        setDbSerials(rows);
      })
      .catch(() => {
        if (!cancelled) {
          setDbSerials([]);
          setSerialsError("Unable to load serial records. Close and reopen this window to retry.");
        }
      })
      .finally(() => { if (!cancelled) setSerialsLoading(false); });

    labelService
      .getLabels({
        limit: 500,
        material_code: matCode || undefined,
      })
      .then((rows) => {
        if (!cancelled) setActiveLabels(rows);
      })
      .catch(() => {
        if (!cancelled && labels?.length) setActiveLabels(labels);
      });

    if (matCode) {
      api
        .get(
          `/warehouse/materials/${encodeURIComponent(matCode)}/goods-receipts?limit=200`,
          { auth: true },
        )
        .then((res) => {
          if (cancelled) return;
          setGoodsReceiptRows(Array.isArray(res) ? res : res?.items ?? []);
        })
        .catch(() => {
          if (!cancelled) setGoodsReceiptRows([]);
        });
    } else {
      setGoodsReceiptRows([]);
    }

    if (!tasks || tasks.length === 0) {
      api
        .get("/warehouse/tasks?limit=500", { auth: true })
        .then((res) => {
          if (cancelled) return;
          const rows = Array.isArray(res) ? res : res?.items ?? [];
          setActiveTasks(rows);
        })
        .catch(() => {
          if (!cancelled) setActiveTasks([]);
        });
    } else {
      setActiveTasks(tasks);
    }

    return () => {
      cancelled = true;
    };
    // Depend on stable codes only — object/array identity was re-fetching in a loop
    // and flooding the API (which also stalled login).
  }, [
    open,
    materialLine?.material_code,
    materialLine?.bin_code,
    binSummary?.binCode,
  ]);

  const isSerialManaged = useMemo(() => {
    if (!materialLine) return false;
    return (
      Boolean(materialLine.is_serial_managed || materialLine.isSerialManaged) ||
      (materialLine.material_code || "").toUpperCase().startsWith("MAT-SER") ||
      Boolean(materialLine.serial_no) ||
      (Array.isArray(materialLine.serial_numbers) && materialLine.serial_numbers.length > 0)
    );
  }, [materialLine]);

  const serialItems = useMemo(() => {
    if (!materialLine || !isSerialManaged) return [];

    const matCode = (materialLine.material_code || "MAT").trim().toUpperCase();
    const grNo = (materialLine.goodsReceiptNo || "").trim().toUpperCase();
    const suNo = (materialLine.su_no || "").trim().toUpperCase();
    const targetBinCode = (binSummary?.binCode || materialLine.bin_code || "").trim().toUpperCase();
    const qty = Math.max(1, Math.round(Number(materialLine.available_qty || 1)));

    const foundSerialsMap = new Map(); // srNo -> serial item

    // SOURCE 0: MaterialSerial DB records saved during Transfer & Inbound scanning
    if (Array.isArray(dbSerials) && dbSerials.length > 0) {
      dbSerials.forEach((ms) => {
        const msMat = (ms.material_code || "").trim().toUpperCase();
        const msBin = (ms.bin_code || "").trim().toUpperCase();

        if (msMat === matCode && (!targetBinCode || msBin === targetBinCode)) {
          const val = (ms.serial_number || ms.serial_no || "").trim();
          const serialGr = String(ms.document_no || ms.gr_no || grNo || "").trim();
          if (val && !val.toUpperCase().startsWith("LBL-") && !foundSerialsMap.has(val)) {
            foundSerialsMap.set(val, {
              id: ms.id || `db-ms-${val}`,
              srNo: val,
              status: ms.status === "STORED" ? "Available" : ms.status || "Available",
              grNo: serialGr || "—",
              batchCode: ms.batch_code || materialLine.batch_code || "N/A",
              uom: materialLine.uom || "PCS",
              putawayDate: materialLine.putawayDate ? formatDate(materialLine.putawayDate) : "—",
              source: "MATERIAL_SERIAL_DB",
            });
          }
        }
      });
    }

    // SOURCE 1: Scanned Serial Numbers during Transfer & Putaway tasks for this bin & material
    if (Array.isArray(activeTasks) && activeTasks.length > 0) {
      activeTasks.forEach((t) => {
        const tMat = (t.material_code || t.material?.material_code || "").trim().toUpperCase();
        const toBin = (t.to_bin_code || t.to_bin?.bin_code || "").trim().toUpperCase();
        const fromBin = (t.from_bin_code || t.from_bin?.bin_code || "").trim().toUpperCase();

        const matchesBin =
          !targetBinCode ||
          toBin === targetBinCode ||
          fromBin === targetBinCode;

        if (tMat === matCode && matchesBin) {
          const scans = t.scans || [];
          scans.forEach((scan) => {
            if (scan.is_valid && (scan.scan_type === "SERIAL_QR" || scan.scan_type === "SERIAL")) {
              const val = (scan.scan_value || "").trim();
              if (val && !val.toUpperCase().startsWith("LBL-") && !foundSerialsMap.has(val)) {
                foundSerialsMap.set(val, {
                  id: `task-scan-${scan.id || val}`,
                  srNo: val,
                  status: "Available (Scanned)",
                  grNo: t.document_no || grNo || "—",
                  batchCode: t.batch_code || materialLine.batch_code || "N/A",
                  uom: materialLine.uom || "PCS",
                  putawayDate: t.completed_at
                    ? formatDate(t.completed_at)
                    : (materialLine.putawayDate ? formatDate(materialLine.putawayDate) : "—"),
                  source: "TRANSFER_SCAN",
                });
              }
            }
          });
        }
      });
    }

    // SOURCE 2: Printed labels matching material code & GR / SU
    if (Array.isArray(activeLabels) && activeLabels.length > 0) {
      activeLabels.forEach((lbl, idx) => {
        const lMat = (lbl.material_code || lbl.qr_payload?.material_code || "").trim().toUpperCase();
        const lGR = (lbl.document_no || lbl.qr_payload?.document_no || "").trim().toUpperCase();
        const lSU = (lbl.su_no || lbl.qr_payload?.su_no || "").trim().toUpperCase();

        if (lMat === matCode) {
          const matchesGR = !grNo || !lGR || lGR === grNo;
          const matchesSU = !suNo || !lSU || lSU === suNo;

          if (matchesGR && matchesSU) {
            const rawSerial = lbl.qr_payload?.serial_no || lbl.serial_no;
            if (rawSerial && !rawSerial.toUpperCase().startsWith("LBL-") && !foundSerialsMap.has(rawSerial)) {
              foundSerialsMap.set(rawSerial, {
                id: lbl.id || `lbl-sn-${idx}`,
                srNo: rawSerial,
                status: lbl.status === "ACTIVE" ? "Available" : lbl.status || "Available",
                grNo: lbl.document_no || lbl.qr_payload?.document_no || grNo || "—",
                batchCode: lbl.batch_code || lbl.qr_payload?.batch_code || materialLine.batch_code || "N/A",
                uom: lbl.uom || materialLine.uom || "PCS",
                putawayDate: materialLine.putawayDate ? formatDate(materialLine.putawayDate) : "—",
                source: "LABEL_PRINT",
              });
            }
          }
        }
      });
    }

    // SOURCE 3: Direct serial_no on material line
    if (materialLine.serial_no && !materialLine.serial_no.toUpperCase().startsWith("LBL-")) {
      if (!foundSerialsMap.has(materialLine.serial_no)) {
        foundSerialsMap.set(materialLine.serial_no, {
          id: `line-sn-0`,
          srNo: materialLine.serial_no,
          status: "Available",
          grNo: grNo || "—",
          batchCode: materialLine.batch_code || "N/A",
          uom: materialLine.uom || "PCS",
          putawayDate: materialLine.putawayDate ? formatDate(materialLine.putawayDate) : "—",
          source: "QUANT",
        });
      }
    }

    // SOURCE 4: Explicit serial_numbers array on material line
    if (Array.isArray(materialLine.serial_numbers) && materialLine.serial_numbers.length > 0) {
      materialLine.serial_numbers.forEach((sn, idx) => {
        const val = typeof sn === "string" ? sn : sn.serial_no;
        if (val && !val.toUpperCase().startsWith("LBL-") && !foundSerialsMap.has(val)) {
          foundSerialsMap.set(val, {
            id: `line-sn-arr-${idx}`,
            srNo: val,
            status: typeof sn === "object" && sn.status ? sn.status : "Available",
            grNo: grNo || "—",
            batchCode: materialLine.batch_code || "N/A",
            uom: materialLine.uom || "PCS",
            putawayDate: materialLine.putawayDate ? formatDate(materialLine.putawayDate) : "—",
            source: "QUANT_ARR",
          });
        }
      });
    }

    const labelGrBySerial = new Map();
    if (Array.isArray(activeLabels)) {
      activeLabels.forEach((lbl) => {
        const serial = String(lbl.qr_payload?.serial_no || lbl.serial_no || "").trim().toUpperCase();
        const labelGr = String(lbl.document_no || lbl.qr_payload?.document_no || "").trim();
        if (serial && labelGr && !labelGrBySerial.has(serial)) {
          labelGrBySerial.set(serial, labelGr);
        }
      });
    }

    const compiled = Array.from(foundSerialsMap.values()).map((item) => {
      if (item.grNo && item.grNo !== "—") return item;
      const fromLabel = labelGrBySerial.get(String(item.srNo || "").trim().toUpperCase());
      return fromLabel ? { ...item, grNo: fromLabel } : item;
    });

    // Do not invent SN-000001..N placeholders — that mismatched Label Reprint
    // (real printed serials like SN-000024+) and confused operators on server.
    return compiled.slice(0, Math.max(qty, compiled.length));
  }, [materialLine, isSerialManaged, dbSerials, activeLabels, activeTasks, binSummary]);

  const filteredSerials = useMemo(() => {
    if (!search.trim()) return serialItems;
    const q = search.trim().toLowerCase();
    return serialItems.filter(
      (item) =>
        item.srNo.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q) ||
        item.grNo.toLowerCase().includes(q)
    );
  }, [serialItems, search]);

  const handleCopy = (srNo) => {
    navigator.clipboard.writeText(srNo);
    setCopiedSrNo(srNo);
    toast.success(`Copied Serial No.: ${srNo}`);
    setTimeout(() => setCopiedSrNo(null), 2000);
  };

  if (!materialLine) return null;

  const matCode = materialLine.material_code || "N/A";
  const matName = materialLine.material_name || "Material";
  const binCode = binSummary?.binCode || materialLine.bin_code || "Selected Bin";
  const whCode = binSummary?.warehouseCode || materialLine.warehouse_code || "WH-MAIN";
  const qtyDisplay = formatQuantityWithUom(materialLine.available_qty, materialLine.uom);
  const batchCode = String(materialLine.batch_code || "").trim().toUpperCase();
  const materialCode = String(matCode || "").trim().toUpperCase();
  const isBatchManaged = Boolean(
    materialLine.is_batch_managed ||
    materialLine.isBatchManaged ||
    batchCode,
  );
  const batchReceiptNos = goodsReceiptRows
    .filter((row) => {
      const rowBatch = String(row.batch_code || "").trim().toUpperCase();
      if (!row.document_no) return false;
      if (batchCode) return rowBatch === batchCode;
      return true;
    })
    .map((row) => row.document_no);
  const labelReceiptNos = activeLabels
    .filter((lbl) => {
      const labelMaterial = String(lbl.material_code || lbl.qr_payload?.material_code || "").trim().toUpperCase();
      const labelBatch = String(lbl.batch_code || lbl.qr_payload?.batch_code || "").trim().toUpperCase();
      if (labelMaterial !== materialCode) return false;
      if (batchCode && labelBatch && labelBatch !== batchCode) return false;
      return Boolean(lbl.document_no || lbl.qr_payload?.document_no);
    })
    .map((lbl) => lbl.document_no || lbl.qr_payload?.document_no);
  const goodsReceiptNos = [
    ...new Set(
      [
        materialLine.goodsReceiptNo,
        ...serialItems.map((item) => item.grNo),
        ...(batchReceiptNos.length ? batchReceiptNos : []),
        ...labelReceiptNos,
      ]
        .map((value) => String(value || "").trim())
        .filter((value) => value && value !== "—" && value !== "N/A"),
    ),
  ];
  const goodsReceiptLabel = goodsReceiptNos.length ? goodsReceiptNos.join(", ") : "—";
  const manufactureDates = [
    ...new Set(
      [
        ...goodsReceiptRows
          .filter((row) => {
            const rowBatch = String(row.batch_code || "").trim().toUpperCase();
            const rowDoc = String(row.document_no || "").trim();
            if (!row.manufacturing_date) return false;
            if (batchCode) return rowBatch === batchCode;
            if (goodsReceiptNos.length) return goodsReceiptNos.includes(rowDoc);
            return true;
          })
          .map((row) => row.manufacturing_date),
        ...activeLabels
          .filter((lbl) => {
            const labelMaterial = String(lbl.material_code || lbl.qr_payload?.material_code || "").trim().toUpperCase();
            const labelBatch = String(lbl.batch_code || lbl.qr_payload?.batch_code || "").trim().toUpperCase();
            if (labelMaterial !== materialCode) return false;
            if (batchCode && labelBatch && labelBatch !== batchCode) return false;
            return Boolean(lbl.manufacturing_date || lbl.qr_payload?.manufacturing_date);
          })
          .map((lbl) => lbl.manufacturing_date || lbl.qr_payload?.manufacturing_date),
      ]
        .map((value) => String(value || "").trim().slice(0, 10))
        .filter(Boolean),
    ),
  ];
  const manufactureDateLabel = manufactureDates.length
    ? manufactureDates.map((value) => formatDate(value)).join(", ")
    : "";

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-h-[90vh] flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card p-0 sm:max-w-2xl shadow-xl">
        {/* Modal Header */}
        <DialogHeader className="border-b border-border/60 px-6 pt-6 pb-4 bg-muted/20 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 shrink-0">
                {isSerialManaged ? <Barcode className="size-6" /> : <Package className="size-6" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <DialogTitle className="font-mono text-base font-bold tracking-tight text-foreground">
                    {matCode}
                  </DialogTitle>
                  {isSerialManaged ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-bold text-blue-600 dark:text-blue-400 border border-blue-500/20">
                      <Barcode className="size-3" /> Serial Managed
                    </span>
                  ) : isBatchManaged ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 border border-amber-500/20">
                      <Layers className="size-3" /> Batch Managed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      <Package className="size-3" /> Standard Quantity Stock
                    </span>
                  )}
                </div>
                <DialogDescription className="mt-0.5 truncate text-xs text-muted-foreground font-medium">
                  {matName}
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-0.5">
              <p className="text-[11px] font-medium text-muted-foreground">Available Stock</p>
              <p className="font-mono text-sm font-bold text-foreground">{qtyDisplay}</p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-0.5">
              <p className="text-[11px] font-medium text-muted-foreground">Storage Bin</p>
              <p className="font-mono text-sm font-bold text-primary">{binCode}</p>
              <p className="text-[10px] text-muted-foreground">{whCode}</p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-0.5">
              <p className="text-[11px] font-medium text-muted-foreground">Goods Receipt (GR)</p>
              <p className="font-mono text-xs font-bold text-foreground truncate">
                {goodsReceiptLabel}
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-0.5">
              <p className="text-[11px] font-medium text-muted-foreground">Putaway Date</p>
              <p className="text-xs font-semibold text-foreground">
                {materialLine.putawayDate ? formatDate(materialLine.putawayDate) : "—"}
              </p>
            </div>
            {manufactureDateLabel ? (
              <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-0.5">
                <p className="text-[11px] font-medium text-muted-foreground">Manufacture Date</p>
                <p className="text-xs font-semibold text-foreground">{manufactureDateLabel}</p>
              </div>
            ) : null}
          </div>

          {/* SERIAL MANAGED MATERIAL VIEW */}
          {isSerialManaged ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <Barcode className="size-4 text-blue-600" />
                    Available Serial Number {serialsLoading ? "(Loading…)" : `(${serialItems.length})`}
                  </h4>
                  <p className="text-[11px] text-muted-foreground font-medium">
                    Individual tracked serial units scanned during transfers/putaway for bin <span className="font-mono font-bold text-foreground">{binCode}</span>.
                  </p>
                </div>

                {serialItems.length > 5 && (
                  <div className="relative min-w-[12rem]">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="search"
                      placeholder="Search by Serial Number, Status, GR No..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="h-8 pl-8 text-xs bg-muted/30 border-border/60"
                    />
                  </div>
                )}
              </div>

              {serialsLoading ? (
                <div role="status" className="py-8 text-center text-xs text-muted-foreground">Loading serial numbers…</div>
              ) : serialsError ? (
                <div role="alert" className="py-8 text-center text-xs text-destructive">{serialsError}</div>
              ) : filteredSerials.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border/70 rounded-lg px-4">
                  {search.trim()
                    ? `No matching serial numbers found for "${search}".`
                    : "No serial records were returned for this material in this bin. Available stock quantity alone does not identify the serial numbers."}
                </div>
              ) : (
                <div className="divide-y divide-border/60 rounded-lg border border-border/70 overflow-hidden bg-background">
                  <div className="grid grid-cols-12 gap-2 bg-muted/40 px-4 py-2 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    <span className="col-span-5 sm:col-span-4">Serial Number (SR No.)</span>
                    <span className="col-span-3 sm:col-span-3">Status</span>
                    <span className="hidden sm:block sm:col-span-3">GR No.</span>
                    <span className="col-span-4 sm:col-span-2 text-right">Action</span>
                  </div>

                  {filteredSerials.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 items-center gap-2 px-4 py-2.5 text-xs transition-colors hover:bg-muted/20"
                    >
                      {/* SR No */}
                      <div className="col-span-5 sm:col-span-4 flex items-center gap-1.5 truncate">
                        <span className="font-mono text-xs font-bold text-foreground truncate">
                          {item.srNo}
                        </span>
                      </div>

                      {/* Status */}
                      <div className="col-span-3 sm:col-span-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {item.status}
                        </span>
                      </div>

                      {/* GR Document */}
                      <div className="hidden sm:block sm:col-span-3 font-mono text-xs text-muted-foreground truncate">
                        {item.grNo}
                      </div>

                      {/* Copy Action */}
                      <div className="col-span-4 sm:col-span-2 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
                          onClick={() => handleCopy(item.srNo)}
                        >
                          {copiedSrNo === item.srNo ? (
                            <>
                              <Check className="size-3 text-emerald-600" />
                              <span className="text-emerald-600 font-semibold">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* NON-SERIAL MANAGED MATERIAL VIEW */
            <div className="space-y-4 rounded-lg border border-border/70 bg-muted/20 p-4">
              <div className="flex items-center gap-2 border-b border-border/60 pb-3">
                <Package className="size-4 text-emerald-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Bulk Quantity Material Overview
                </h4>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="space-y-1">
                  <span className="text-muted-foreground font-medium">Material Code & Name:</span>
                  <p className="font-semibold text-foreground">{matCode} · {matName}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-muted-foreground font-medium">Available Quantity:</span>
                  <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">{qtyDisplay}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-muted-foreground font-medium">Batch Code:</span>
                  <p className="font-mono text-foreground font-semibold">{materialLine.batch_code || "Standard Non-Batch"}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-muted-foreground font-medium">Goods Receipt (GR):</span>
                  <p className="font-mono text-foreground font-semibold">{goodsReceiptLabel}</p>
                </div>
                {manufactureDateLabel ? (
                  <div className="space-y-1">
                    <span className="text-muted-foreground font-medium">Manufacture Date:</span>
                    <p className="font-semibold text-foreground">{manufactureDateLabel}</p>
                  </div>
                ) : null}
                <div className="space-y-1">
                  <span className="text-muted-foreground font-medium">Storage Location / Bin:</span>
                  <p className="font-semibold text-foreground">{binCode} ({whCode})</p>
                </div>
              </div>

              <div className="rounded-md bg-background border border-border/60 p-3 text-xs text-muted-foreground leading-relaxed">
                ℹ️ This material is managed by bulk quantity ({materialLine.uom || "Units"}) and does not require individual unit serial numbers.
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-border/60 px-6 py-3 bg-muted/20 shrink-0 flex items-center justify-end">
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="h-8 text-xs px-4">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
