import { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AdminPillBadge,
} from "@/components/layout/admin-ui";
import { api } from "@/lib/api";
import { displayLineNo } from "@/lib/utils";
import {
  BookmarkCheck,
  RotateCcw,
  History,
  Boxes,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateTime } from "@/pages/workspace/workspace-shared";

export function OrderReservationModal({ order, open, onOpenChange, onUpdated }) {
  const [activeTab, setActiveTab] = useState("reserve");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [candidates, setCandidates] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [audits, setAudits] = useState([]);

  // Reservation form draft: map of `${item_id}_${bin_id}_${batch_id || 'none'}` -> quantity
  const [allocations, setAllocations] = useState({});

  // Release dialog state
  const [releasingReservation, setReleasingReservation] = useState(null);
  const [releaseReason, setReleaseReason] = useState("");
  const [releaseQty, setReleaseQty] = useState("");
  const [releasing, setReleasing] = useState(false);

  const fetchCandidates = async () => {
    if (!order?.id) return;
    try {
      setLoading(true);
      const res = await api.get(
        `/api/v1/warehouse-ops/orders/${order.id}/reservations/candidates`,
        { auth: true }
      );
      setCandidates(res);
    } catch (err) {
      toast.error("Failed to load stock candidates: " + (err?.message || "Unknown error"));
    } finally {
      setLoading(false);
    }
  };

  const fetchReservations = async () => {
    if (!order?.id) return;
    try {
      const res = await api.get(
        `/api/v1/warehouse-ops/orders/${order.id}/reservations`,
        { auth: true }
      );
      setReservations(res || []);
    } catch (err) {
      toast.error("Failed to load reservations: " + (err?.message || "Unknown error"));
    }
  };

  const fetchAudits = async () => {
    if (!order?.id) return;
    try {
      const res = await api.get(
        `/api/v1/warehouse-ops/orders/${order.id}/reservations/audits`,
        { auth: true }
      );
      setAudits(res || []);
    } catch (err) {
      toast.error("Failed to load audit history: " + (err?.message || "Unknown error"));
    }
  };

  useEffect(() => {
    if (open && order?.id) {
      fetchCandidates();
      fetchReservations();
      fetchAudits();
      setAllocations({});
    }
  }, [open, order?.id]);

  const handleAllocationChange = (key, val, maxAvail) => {
    const num = val === "" ? "" : Math.max(0, Number(val));
    setAllocations((prev) => ({
      ...prev,
      [key]: num,
    }));
  };

  // Auto-allocate max available stock up to line requirement
  const autoAllocate = () => {
    if (!candidates?.items) return;
    const newAlloc = {};

    candidates.items.forEach((item) => {
      let needed = Number(item.remaining_reservable_quantity || 0);
      if (needed <= 0) return;

      (item.stock_candidates || []).forEach((sc) => {
        if (needed <= 0) return;
        const avail = Number(sc.available_stock || 0);
        if (avail <= 0) return;

        const take = Math.min(needed, avail);
        const key = `${item.order_item_id}_${sc.bin_id}_${sc.batch_id || "none"}`;
        newAlloc[key] = take;
        needed -= take;
      });
    });

    setAllocations(newAlloc);
    toast.success("Auto-filled available stock allocations.");
  };

  const totalAllocatedCount = useMemo(() => {
    return Object.values(allocations).filter((v) => Number(v) > 0).length;
  }, [allocations]);

  const handleSaveReservations = async () => {
    if (!candidates?.items) return;
    const linesToReserve = [];

    candidates.items.forEach((item) => {
      (item.stock_candidates || []).forEach((sc) => {
        const key = `${item.order_item_id}_${sc.bin_id}_${sc.batch_id || "none"}`;
        const qty = Number(allocations[key] || 0);
        if (qty > 0) {
          linesToReserve.push({
            order_item_id: item.order_item_id,
            bin_id: sc.bin_id,
            batch_id: sc.batch_id || null,
            storage_unit_id: sc.storage_unit_id || null,
            quantity: qty,
            remarks: `Reserved for ${order.order_number}`,
          });
        }
      });
    });

    if (linesToReserve.length === 0) {
      toast.error("Please enter a reservation quantity for at least one bin.");
      return;
    }

    try {
      setSubmitting(true);
      await api.post(
        `/api/v1/warehouse-ops/orders/${order.id}/reservations`,
        { reservations: linesToReserve },
        { auth: true }
      );
      toast.success(`Successfully created ${linesToReserve.length} stock reservation(s)!`);
      setAllocations({});
      await Promise.all([fetchCandidates(), fetchReservations(), fetchAudits()]);
      onUpdated?.();
      setActiveTab("active");
    } catch (err) {
      toast.error("Reservation failed: " + (err?.message || "Unknown error"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRelease = async () => {
    if (!releasingReservation) return;
    if (!releaseReason.trim()) {
      toast.error("Please enter a release reason.");
      return;
    }

    try {
      setReleasing(true);
      const parsedQty = releaseQty ? Number(releaseQty) : null;
      await api.post(
        `/api/v1/warehouse-ops/orders/reservations/${releasingReservation.id}/release`,
        {
          reason: releaseReason.trim(),
          quantity: parsedQty,
        },
        { auth: true }
      );
      toast.success("Reservation released back to available stock.");
      setReleasingReservation(null);
      setReleaseReason("");
      setReleaseQty("");
      await Promise.all([fetchCandidates(), fetchReservations(), fetchAudits()]);
      onUpdated?.();
    } catch (err) {
      toast.error("Failed to release reservation: " + (err?.message || "Unknown error"));
    } finally {
      setReleasing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                <BookmarkCheck className="size-5 text-primary" />
                Reserve Stock Against Order
              </DialogTitle>
              <DialogDescription className="mt-1">
                Order <strong className="font-mono text-foreground">{order?.order_number}</strong> &bull;{" "}
                Plant <strong className="font-medium text-foreground">{order?.plant_code || "—"}</strong> &bull;{" "}
                Warehouse <strong className="font-medium text-foreground">{order?.warehouse_code || "—"}</strong>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="reserve" className="flex items-center gap-1.5 text-xs">
              <Boxes className="size-4" />
              <span>Reserve Stock</span>
            </TabsTrigger>
            <TabsTrigger value="active" className="flex items-center gap-1.5 text-xs">
              <CheckCircle2 className="size-4" />
              <span>Active Reservations ({reservations.length})</span>
            </TabsTrigger>
            <TabsTrigger value="audit" className="flex items-center gap-1.5 text-xs">
              <History className="size-4" />
              <span>Audit Trail ({audits.length})</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: RESERVE STOCK */}
          <TabsContent value="reserve" className="space-y-4 pt-3">
            <div className="flex items-center justify-between rounded-lg border border-border/80 bg-muted/30 p-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">Stock Allocation Policy</p>
                <p className="text-muted-foreground">
                  Available Stock = Physical Stock &minus; Reserved Stock. Physical stock is not deducted until physical issue.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={autoAllocate}
                disabled={loading || submitting}
                className="h-8 gap-1 text-xs"
              >
                <Sparkles className="size-3.5 text-amber-500" />
                Auto-Allocate
              </Button>
            </div>

            {loading ? (
              <PageLoader className="min-h-32" />
            ) : !candidates?.items?.length ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No items on this order available for reservation.
              </p>
            ) : (
              <div className="space-y-4">
                {candidates.items.map((item) => (
                  <div
                    key={item.order_item_id}
                    className="space-y-2.5 rounded-xl border border-border/70 bg-card p-3.5 shadow-xs"
                  >
                    {/* Line Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold">
                            Line {displayLineNo(item.line_no)}
                          </span>
                          <strong className="font-mono text-sm">{item.material_code}</strong>
                          <span className="text-xs text-muted-foreground">— {item.material_name}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-muted-foreground">
                          Order Qty: <strong className="text-foreground">{item.order_quantity} {item.uom}</strong>
                        </span>
                        <span className="text-muted-foreground">
                          Reserved: <strong className="text-blue-600 dark:text-blue-400">{item.current_reserved_quantity} {item.uom}</strong>
                        </span>
                        <span className="text-muted-foreground">
                          Unreserved Open: <strong className="text-foreground">{item.remaining_reservable_quantity} {item.uom}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Stock Candidates Breakdown */}
                    {item.stock_candidates?.length === 0 ? (
                      <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 p-2.5 text-xs text-amber-600 dark:text-amber-400">
                        <AlertCircle className="size-4 shrink-0" />
                        <span>No physical inventory available in warehouse bins for this material.</span>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <Table className="text-xs">
                          <TableHeader>
                            <TableRow className="bg-muted/20">
                              <TableHead className="py-2">Warehouse / SLoc</TableHead>
                              <TableHead className="py-2">Bin Location</TableHead>
                              <TableHead className="py-2">Batch / SU</TableHead>
                              <TableHead className="py-2 text-right">Physical</TableHead>
                              <TableHead className="py-2 text-right">Reserved</TableHead>
                              <TableHead className="py-2 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                                Available
                              </TableHead>
                              <TableHead className="py-2 text-right w-36">Reserve Qty</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {item.stock_candidates.map((sc) => {
                              const key = `${item.order_item_id}_${sc.bin_id}_${sc.batch_id || "none"}`;
                              const val = allocations[key] ?? "";
                              const avail = Number(sc.available_stock || 0);

                              return (
                                <TableRow key={sc.quant_id}>
                                  <TableCell className="py-2 font-mono">
                                    {sc.warehouse_code} / {sc.storage_location_code}
                                  </TableCell>
                                  <TableCell className="py-2 font-mono font-semibold">
                                    {sc.bin_code}
                                  </TableCell>
                                  <TableCell className="py-2 font-mono text-muted-foreground">
                                    {sc.batch_code || sc.su_no || "—"}
                                  </TableCell>
                                  <TableCell className="py-2 text-right tabular-nums text-muted-foreground">
                                    {sc.physical_stock}
                                  </TableCell>
                                  <TableCell className="py-2 text-right tabular-nums text-amber-600 dark:text-amber-400">
                                    {sc.allocated_stock}
                                  </TableCell>
                                  <TableCell className="py-2 text-right tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                                    {sc.available_stock}
                                  </TableCell>
                                  <TableCell className="py-2 text-right">
                                    <Input
                                      type="number"
                                      step="0.001"
                                      min="0"
                                      max={avail}
                                      value={val}
                                      onChange={(e) =>
                                        handleAllocationChange(key, e.target.value, avail)
                                      }
                                      placeholder="0"
                                      disabled={avail <= 0 || item.remaining_reservable_quantity <= 0}
                                      className="h-7 w-28 text-right text-xs tabular-nums"
                                    />
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                ))}

                <Button
                  type="button"
                  className="w-full font-semibold"
                  disabled={submitting || totalAllocatedCount === 0}
                  onClick={handleSaveReservations}
                >
                  {submitting
                    ? "Reserving Stock..."
                    : `Confirm Stock Reservation (${totalAllocatedCount} bins allocated)`}
                </Button>
              </div>
            )}
          </TabsContent>

          {/* TAB 2: ACTIVE RESERVATIONS */}
          <TabsContent value="active" className="space-y-4 pt-3">
            {reservations.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No active stock reservations found for this order.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border/80">
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow className="bg-muted/20">
                      <TableHead className="py-2.5">Reservation No</TableHead>
                      <TableHead className="py-2.5">Line / Material</TableHead>
                      <TableHead className="py-2.5">Bin / Batch</TableHead>
                      <TableHead className="py-2.5 text-right">Reserved</TableHead>
                      <TableHead className="py-2.5 text-right">Issued</TableHead>
                      <TableHead className="py-2.5 text-right font-semibold">Open</TableHead>
                      <TableHead className="py-2.5">Status</TableHead>
                      <TableHead className="py-2.5 text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reservations.map((res) => {
                      const canRelease =
                        ["RESERVED", "PARTIALLY_ISSUED"].includes(res.status) &&
                        Number(res.open_quantity) > 0;

                      return (
                        <TableRow key={res.id}>
                          <TableCell className="py-2.5 font-mono font-bold">
                            {res.reservation_no}
                          </TableCell>
                          <TableCell className="py-2.5">
                            <span className="font-mono font-semibold">{res.material_code}</span>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {res.material_name}
                            </div>
                          </TableCell>
                          <TableCell className="py-2.5 font-mono">
                            <div>{res.bin_code || "—"}</div>
                            {res.batch_code && (
                              <div className="text-[11px] text-muted-foreground">
                                Batch: {res.batch_code}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="py-2.5 text-right tabular-nums">
                            {res.reserved_quantity} {res.uom}
                          </TableCell>
                          <TableCell className="py-2.5 text-right tabular-nums text-muted-foreground">
                            {res.issued_quantity} {res.uom}
                          </TableCell>
                          <TableCell className="py-2.5 text-right tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                            {res.open_quantity} {res.uom}
                          </TableCell>
                          <TableCell className="py-2.5">
                            <AdminPillBadge
                              tone={
                                res.status === "RESERVED"
                                  ? "info"
                                  : res.status === "FULLY_ISSUED"
                                  ? "success"
                                  : res.status === "PARTIALLY_ISSUED"
                                  ? "warning"
                                  : "neutral"
                              }
                            >
                              {res.status}
                            </AdminPillBadge>
                          </TableCell>
                          <TableCell className="py-2.5 text-right">
                            {canRelease && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setReleasingReservation(res);
                                  setReleaseReason("");
                                  setReleaseQty(String(res.open_quantity));
                                }}
                                className="h-7 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                              >
                                <RotateCcw className="size-3 mr-1" />
                                Release
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* TAB 3: AUDIT TRAIL */}
          <TabsContent value="audit" className="space-y-4 pt-3">
            {audits.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No reservation audit logs recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border/80">
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow className="bg-muted/20">
                      <TableHead className="py-2.5">Timestamp</TableHead>
                      <TableHead className="py-2.5">Material</TableHead>
                      <TableHead className="py-2.5">Action</TableHead>
                      <TableHead className="py-2.5 text-right">Qty Change</TableHead>
                      <TableHead className="py-2.5 text-right">New Balance</TableHead>
                      <TableHead className="py-2.5">Status</TableHead>
                      <TableHead className="py-2.5">User</TableHead>
                      <TableHead className="py-2.5">Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {audits.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="py-2 text-muted-foreground whitespace-nowrap">
                          {formatDateTime(a.created_at)}
                        </TableCell>
                        <TableCell className="py-2 font-mono font-semibold">
                          {a.material_code}
                        </TableCell>
                        <TableCell className="py-2">
                          <span className="font-semibold">{a.action}</span>
                        </TableCell>
                        <TableCell className="py-2 text-right tabular-nums font-mono font-bold text-foreground">
                          {Number(a.change_quantity) > 0 ? `+${a.change_quantity}` : a.change_quantity}
                        </TableCell>
                        <TableCell className="py-2 text-right tabular-nums text-muted-foreground">
                          {a.new_quantity}
                        </TableCell>
                        <TableCell className="py-2">
                          <AdminPillBadge tone="info">{a.new_status}</AdminPillBadge>
                        </TableCell>
                        <TableCell className="py-2 text-muted-foreground">
                          {a.user_name || "System"}
                        </TableCell>
                        <TableCell className="py-2 text-muted-foreground">
                          {a.remarks || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>

      {/* Nested Dialog: Confirm Release */}
      {releasingReservation && (
        <Dialog
          open={Boolean(releasingReservation)}
          onOpenChange={(v) => !v && setReleasingReservation(null)}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-rose-600 dark:text-rose-400">
                <RotateCcw className="size-4" />
                Release Reserved Stock
              </DialogTitle>
              <DialogDescription>
                Release unissued reservation back to available inventory for reservation{" "}
                <strong className="font-mono text-foreground">{releasingReservation.reservation_no}</strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-xs">
              <label className="space-y-1 block">
                <span className="font-medium text-foreground">Release Quantity</span>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  max={Number(releasingReservation.open_quantity)}
                  value={releaseQty}
                  onChange={(e) => setReleaseQty(e.target.value)}
                  className="h-8 text-xs tabular-nums"
                />
                <span className="text-[11px] text-muted-foreground">
                  Max available to release: {releasingReservation.open_quantity} {releasingReservation.uom}
                </span>
              </label>

              <label className="space-y-1 block">
                <span className="font-medium text-foreground">Reason / Remarks *</span>
                <Input
                  value={releaseReason}
                  onChange={(e) => setReleaseReason(e.target.value)}
                  placeholder="e.g. Order requirement reduced / production cancelled"
                  className="h-8 text-xs"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReleasingReservation(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={releasing || !releaseReason.trim()}
                onClick={handleConfirmRelease}
              >
                {releasing ? "Releasing..." : "Confirm Release"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Dialog>
  );
}
