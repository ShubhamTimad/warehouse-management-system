import { useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  MapPin,
  Package,
  Paperclip,
  Pencil,
  ZoomIn,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { ImageLightboxModal } from "@/components/ui/image-lightbox-modal";
import { MaterialDocViewerModal } from "./material-doc-viewer-modal";
import { PageLoader } from "@/components/ui/page-loader";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  DetailBackButton,
} from "@/components/layout/admin-ui";
import {
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import {
  formatDate,
  formatUomDisplay,
} from "@/pages/workspace/workspace-shared";
import { getRackCodeFromBin } from "@/features/inventory/stock-utils";
import { parseAttachments } from "./material-api";

function formatQty(value) {
  if (value == null || value === "") return "—";
  const num = Number(value);
  if (isNaN(num)) return String(value);
  if (Number.isInteger(num)) return num.toLocaleString();
  return num.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function formatListDate(value) {
  if (!value) return "—";
  return formatDate(value) || "—";
}

export function MaterialMasterDetailView({
  material,
  quants,
  goodsReceipts = [],
  movementHistory,
  loading,
  goodsReceiptsLoading: _goodsReceiptsLoading,
  movementHistoryLoading: _movementHistoryLoading,
  canEdit = false,
  onBack,
  onEdit,
}) {
  const auth = useAuth();
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [isDocViewerOpen, setIsDocViewerOpen] = useState(false);
  const [selectedDocAttachment, setSelectedDocAttachment] = useState(null);

  const handleOpenDocViewer = (attachment = null) => {
    setSelectedDocAttachment(attachment);
    setIsDocViewerOpen(true);
  };

  const activeWarehouseCode =
    (typeof window !== "undefined" ? localStorage.getItem("wms_active_warehouse") : "") ||
    auth?.user?.warehouse_code || "";

  const userWhQuants = activeWarehouseCode
    ? (quants || []).filter(
        (q) =>
          String(q.warehouse_code || "")
            .trim()
            .toUpperCase() === activeWarehouseCode.trim().toUpperCase(),
      )
    : (quants || []);

  const userWhAvailableQty = userWhQuants.reduce(
    (sum, quant) => sum + Number(quant.available_qty || 0),
    0,
  );
  const totalInventoryQty = (quants || []).reduce(
    (sum, quant) => sum + Number(quant.available_qty || 0),
    0,
  );
  const uomLabel = formatUomDisplay(material.base_uom);
  const attachments = useMemo(() => parseAttachments(material), [material]);

  // One row per (BIN + GR NO. [+ Batch]). If 1 bin has multiple GRs, show the bin multiple times according to GR No.
  const stockRows = useMemo(() => {
    const rawQuants = quants || [];

    // Combine goodsReceipts list and movementHistory GR transactions
    const combinedGRs = [...(goodsReceipts || [])];
    if (movementHistory) {
      Object.values(movementHistory).forEach((arr) => {
        if (Array.isArray(arr)) {
          arr.forEach((item) => {
            if (!item) return;
            const docNo = item.reference_document_no || item.document_no;
            if (
              item.reference_document_type === "GOODS_RECEIPT" ||
              (docNo && String(docNo).toUpperCase().startsWith("GR-"))
            ) {
              combinedGRs.push({
                document_no: docNo,
                batch_code: item.batch_code,
                to_bin_code: item.to_bin_code || item.bin_code,
                manufacturing_date: item.manufacturing_date || item.posted_at,
                expiry_date: item.expiry_date,
              });
            }
          });
        }
      });
    }

    if (!rawQuants.length && !combinedGRs.length) return [];

    const rows = [];

    rawQuants.forEach((quant) => {
      const quantBinCode = String(quant.bin_code || "").trim();
      const quantBatchCode = String(quant.batch_code || "").trim();

      // 1. If batch-managed, match primarily by batch code (batches uniquely identify receipts)
      let matchingGRs = [];
      if (quantBatchCode && quantBatchCode !== "—") {
        const batchGRs = combinedGRs.filter(
          (gr) =>
            String(gr.batch_code || "").trim().toUpperCase() ===
            quantBatchCode.toUpperCase(),
        );

        if (batchGRs.length > 0) {
          // If any GR also matches current bin, prefer same-bin GRs; otherwise use the batch GRs
          const sameBinGRs = batchGRs.filter((gr) => {
            const grBin = String(gr.to_bin_code || gr.bin_code || "").trim();
            return grBin && grBin === quantBinCode;
          });
          matchingGRs = sameBinGRs.length > 0 ? sameBinGRs : batchGRs;
        }
      }

      // 2. If not batch-managed or no batch match found, match by bin code
      if (matchingGRs.length === 0) {
        matchingGRs = combinedGRs.filter((gr) => {
          const grBin = String(gr.to_bin_code || gr.bin_code || "").trim();
          return grBin && grBin === quantBinCode;
        });
      }

      // 3. If still no direct match, check transfer history for stock transferred into this bin
      if (matchingGRs.length === 0 && movementHistory) {
        const binTransfers = movementHistory.bin_transfers || [];
        const incoming = binTransfers.filter(
          (t) => String(t.to_bin_code || "").trim() === quantBinCode,
        );
        for (const t of incoming) {
          const docNo = t.reference_document_no || t.document_no;
          if (
            t.reference_document_type === "GOODS_RECEIPT" ||
            (docNo && String(docNo).toUpperCase().startsWith("GR-"))
          ) {
            matchingGRs.push({
              document_no: docNo,
              batch_code: t.batch_code,
              to_bin_code: quantBinCode,
              manufacturing_date: t.posted_at,
              expiry_date: null,
            });
          } else if (t.from_bin_code) {
            // Find GRs received at source bin
            const sourceGRs = combinedGRs.filter(
              (gr) =>
                String(gr.to_bin_code || gr.bin_code || "").trim() ===
                String(t.from_bin_code).trim(),
            );
            matchingGRs.push(...sourceGRs);
          }
        }
      }

      // 4. Fallback: If only 1 unique GR exists for this material, any stock in any bin belongs to that GR
      if (matchingGRs.length === 0 && combinedGRs.length > 0) {
        const uniqueDocs = Array.from(
          new Set(
            combinedGRs
              .map((g) => String(g.document_no || "").trim())
              .filter(Boolean),
          ),
        );
        if (uniqueDocs.length === 1) {
          const singleGR = combinedGRs.find(
            (g) => String(g.document_no || "").trim() === uniqueDocs[0],
          );
          if (singleGR) {
            matchingGRs.push(singleGR);
          }
        }
      }

      if (matchingGRs.length > 0) {
        // Deduplicate matching GRs by document_no to avoid duplicate rows
        const uniqueGRs = [];
        const seenDocNos = new Set();
        matchingGRs.forEach((gr) => {
          const docKey = String(gr.document_no || "").trim();
          if (docKey && !seenDocNos.has(docKey)) {
            seenDocNos.add(docKey);
            uniqueGRs.push(gr);
          }
        });

        const grsToRender = uniqueGRs.length > 0 ? uniqueGRs : matchingGRs;

        grsToRender.forEach((gr, idx) => {
          rows.push({
            id: `${quant.id}_gr_${gr.id || gr.document_no || idx}`,
            warehouse_code: quant.warehouse_code || gr.warehouse_code,
            storage_location_code: quant.storage_location_code || gr.storage_location_code,
            rack_code: getRackCodeFromBin(quant),
            bin_code: quant.bin_code,
            gr_no: gr.document_no || "—",
            batch_code: gr.batch_code || quant.batch_code,
            manufacturing_date: gr.manufacturing_date || quant.manufacturing_date,
            expiry_date: gr.expiry_date || quant.expiry_date,
            available_qty:
              grsToRender.length === 1
                ? quant.available_qty
                : gr.quantity || gr.processed_quantity || quant.available_qty,
            uom: quant.uom || gr.uom || material.base_uom,
          });
        });
      } else {
        rows.push({
          id: quant.id,
          warehouse_code: quant.warehouse_code,
          storage_location_code: quant.storage_location_code,
          rack_code: getRackCodeFromBin(quant),
          bin_code: quant.bin_code,
          gr_no: quant.gr_no || quant.goods_receipt_no || quant.document_no || "—",
          batch_code: quant.batch_code,
          manufacturing_date: quant.manufacturing_date,
          expiry_date: quant.expiry_date,
          available_qty: quant.available_qty,
          uom: quant.uom || material.base_uom,
        });
      }
    });

    return rows.sort((a, b) => {
      const binCmp = String(a.bin_code ?? "").localeCompare(String(b.bin_code ?? ""));
      if (binCmp !== 0) return binCmp;
      const grCmp = String(a.gr_no ?? "").localeCompare(String(b.gr_no ?? ""));
      if (grCmp !== 0) return grCmp;
      return String(a.batch_code ?? "").localeCompare(String(b.batch_code ?? ""));
    });
  }, [quants, goodsReceipts, movementHistory, material.base_uom]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* 1. HERO HEADER CARD */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-5 shadow-2xs">
        <div className="flex items-start gap-4">
          <DetailBackButton
            onClick={onBack}
            className="-ml-2 mt-1 shrink-0 text-foreground hover:text-foreground"
          />

          {/* Material Image */}
          {material.image_url ? (
            <button
              type="button"
              onClick={() => setIsImageOpen(true)}
              title="Click to enlarge image"
              className="group relative size-20 shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-muted/20 shadow-xs transition-all hover:ring-2 hover:ring-primary/50 cursor-pointer text-left"
            >
              <img
                src={material.image_url}
                alt={material.material_name}
                className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                <ZoomIn className="size-5 text-white drop-shadow-md" />
              </div>
            </button>
          ) : (
            <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20">
              <Package className="size-8" aria-hidden />
            </div>
          )}

          {/* Info */}
          <div className="min-w-0 flex-1 space-y-1">
            <br />
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {material.material_name}
            </h1>
            {attachments.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {attachments.map((att, idx) => (
                  <button
                    key={att.name + idx}
                    type="button"
                    onClick={() => handleOpenDocViewer(att)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/30 px-2 py-0.5 text-xs font-medium text-foreground hover:bg-muted/70 hover:border-primary/40 transition-colors cursor-pointer"
                    title={`View ${att.name || `Attachment ${idx + 1}`} in Doc Viewer`}
                  >
                    <Paperclip className="size-3 text-primary" />
                    <span className="truncate max-w-[200px]">{att.name || `Attachment ${idx + 1}`}</span>
                    <Eye className="size-3 text-blue-600 dark:text-blue-400" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {canEdit && onEdit ? (
            <Button
              type="button"
              size="sm"
              className="h-8 shrink-0 gap-1.5"
              onClick={onEdit}
            >
              <Pencil className="size-4" aria-hidden />
              Edit
            </Button>
          ) : null}
        </div>
      </div>

      {/* 2. MATERIAL PROFILE CARD */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border/60 pb-3">
          <FileText className="size-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-bold text-foreground">Material Profile</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 md:gap-x-0 gap-y-4 text-sm pt-1">
          {/* Left Column */}
          <div className="space-y-4 md:pr-8">
            <div className="grid grid-cols-[150px_20px_1fr] items-start">
              <span className="font-bold text-foreground">Material Code</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{material.material_code}</span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-start">
              <span className="font-bold text-foreground">Material Description</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{material.material_name}</span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-start">
              <span className="font-bold text-foreground">Detailed Description</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground leading-relaxed">
                {material.material_description?.trim() || "—"}
              </span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-start">
              <span className="font-bold text-foreground">
                {attachments.length > 1 ? `Attachments (${attachments.length})` : "Attachment"}
              </span>
              <span className="font-bold text-foreground">:</span>
              {attachments.length > 0 ? (
                <div className="flex flex-col gap-2 pt-0.5">
                  {attachments.map((att, idx) => (
                    <div key={att.name + idx} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenDocViewer(att)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/30 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:underline transition-all cursor-pointer text-left"
                        title="Click to view uploaded file"
                      >
                        <FileText className="size-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                        <span className="truncate max-w-[220px]">{att.name || `Attachment ${idx + 1}`}</span>
                        <Eye className="size-3 ml-0.5 text-blue-500 shrink-0" />
                      </button>

                      <a
                        href={att.url}
                        download={att.name || `${material.material_code}-attachment-${idx + 1}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Download file"
                        className="inline-flex size-7 items-center justify-center rounded-md border border-border/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        <Download className="size-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <span className="font-normal text-muted-foreground">—</span>
              )}
            </div>
          </div>

          {/* Right Column with vertical separator */}
          <div className="space-y-4 md:border-l md:border-border/60 md:pl-8">
            <div className="grid grid-cols-[150px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Material Group</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {material.material_group || "—"}
              </span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Base Unit of Measure</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">{uomLabel}</span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Total Qty Available</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {formatQty(userWhAvailableQty)} {uomLabel}
                {activeWarehouseCode ? (
                  <span className="text-xs text-muted-foreground ml-1.5 font-normal">
                    ({activeWarehouseCode})
                  </span>
                ) : null}
              </span>
            </div>

            <div className="grid grid-cols-[150px_20px_1fr] items-center">
              <span className="font-bold text-foreground">Min. Stock Level</span>
              <span className="font-bold text-foreground">:</span>
              <span className="font-normal text-foreground">
                {material.reorder_level != null ? `${formatQty(material.reorder_level)} ${uomLabel}` : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. STOCK BY LOCATION CARD */}
      <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between p-4 border-b border-border/60">
          <div className="flex items-center gap-2">
            <MapPin className="size-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-bold text-foreground">Stock by Location</h2>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            {stockRows.length} {stockRows.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>WH</AdminTableHeadCell>
              <AdminTableHeadCell>SL</AdminTableHeadCell>
              <AdminTableHeadCell>RACK</AdminTableHeadCell>
              <AdminTableHeadCell>BIN</AdminTableHeadCell>
              <AdminTableHeadCell>GR No.</AdminTableHeadCell>
              <AdminTableHeadCell>BATCH</AdminTableHeadCell>
              <AdminTableHeadCell>MFG</AdminTableHeadCell>
              <AdminTableHeadCell>EXPIRY</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-left">AVAILABLE QTY</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={9}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : stockRows.length ? (
              stockRows.map((row) => (
                <AdminTableBodyRow key={row.id} interactive={false}>
                  <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    {row.warehouse_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    {row.storage_location_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    {row.rack_code || "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {row.bin_code ?? "—"}
                    </span>
                  </AdminTableCell>
                  <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {row.gr_no && row.gr_no !== "—" ? row.gr_no : "—"}
                    </span>
                  </AdminTableCell>
                  <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    {row.batch_code ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    {formatListDate(row.manufacturing_date)}
                  </AdminTableCell>
                  <AdminTableCell className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    {formatListDate(row.expiry_date)}
                  </AdminTableCell>
                  <AdminTableCell className="py-2.5 !text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium tabular-nums text-slate-800 dark:text-slate-100">
                        {formatQty(Number(row.available_qty))}
                      </span>
                      {row.uom ? (
                        <span className="text-xs font-normal text-muted-foreground">
                          {formatUomDisplay(row.uom)}
                        </span>
                      ) : null}
                    </div>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={9}>
                No stock in bins yet.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ImageLightboxModal
        isOpen={isImageOpen}
        onClose={() => setIsImageOpen(false)}
        src={material.image_url}
        title={material.material_code}
        subtitle={material.material_name}
      />

      <MaterialDocViewerModal
        open={isDocViewerOpen}
        onClose={() => setIsDocViewerOpen(false)}
        material={material}
        attachments={attachments}
        quants={quants}
        initialAttachment={selectedDocAttachment}
      />
    </div>
  );
}
