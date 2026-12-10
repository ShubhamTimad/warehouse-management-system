import { useState, useEffect } from"react";
import { toast } from"sonner";
import { useAuth } from"@/context/auth-context";
import { PageLoader } from"@/components/ui/page-loader";
import { ReturnAgainstMasterSection } from"@/features/return/return-against-master-section";
import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from"@/components/layout/admin-ui";
import { AdminDataTable } from"@/components/layout/list-page-ui";
import { Table, TableBody, TableHeader, TableRow } from"@/components/ui/table";
import { StatusBadge } from"./workspace-shared";
import {
  issueReturnService,
  orderService,
  inventoryService,
} from"@/services";
import { renderError } from"./workspace-helpers";
import { displayLineNo } from"@/lib/utils";

export function WorkspaceReturnSection({
  activePage,
  onViewChange,
  navResetKey,
  initialTab = "all",
  warehouseCode = "",
  initialFromDate = "",
  initialToDate = "",
}) {
  const auth = useAuth();
  const permissions = auth.permissions;
  const canConfirmTasks = permissions.includes("warehouse_ops.tasks.confirm");

  useEffect(() => {
    setSelectedOrder(null);
    setSelectedReservation(null);
    onViewChange?.("list", null);
  }, [activePage, navResetKey]);

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);

  const [warehouseOrders, setWarehouseOrders] = useState([]);
  const [warehouseReservations, setWarehouseReservations] = useState([]);
  const [emptyBins, setEmptyBins] = useState([]);
  const [supplierReturns, setSupplierReturns] = useState([]);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [reservationDetailLoading, setReservationDetailLoading] = useState(false);

  async function loadReturnData() {
    try {
      const [ordersRes, reservationsRes, emptyBinsRes, supplierRes] = await Promise.all([
        orderService.getWarehouseOrders(200),
        orderService.getWarehouseReservations(200),
        inventoryService.getEmptyBins({
          limit: 200,
          warehouse_code: warehouseCode || undefined,
        }),
        issueReturnService.getSupplierReturns(100),
      ]);
      setWarehouseOrders(Array.isArray(ordersRes) ? ordersRes : []);
      setWarehouseReservations(Array.isArray(reservationsRes) ? reservationsRes : []);
      setEmptyBins(Array.isArray(emptyBinsRes) ? emptyBinsRes : []);
      setSupplierReturns(Array.isArray(supplierRes) ? supplierRes : []);
    } catch (err) {
      toast.error(renderError(err,"Failed to load return data"));
    }
  }

  useEffect(() => {
    setLoading(true);
    loadReturnData().finally(() => {
      setLoading(false);
    });
  }, [activePage, warehouseCode]);

  async function openOrderDetail(order) {
    setOrderDetailLoading(true);
    try {
      const detail = await orderService.getWarehouseOrderById(order.id);
      setSelectedOrder(detail);
    } finally {
      setOrderDetailLoading(false);
    }
  }

  function closeOrderDetail() {
    setSelectedOrder(null);
  }

  async function openReservationDetail(reservation) {
    setReservationDetailLoading(true);
    try {
      const detail = await orderService.getWarehouseReservationById(reservation.id);
      setSelectedReservation(detail);
    } finally {
      setReservationDetailLoading(false);
    }
  }

  function closeReservationDetail() {
    setSelectedReservation(null);
  }

  async function handleConfirmOrderReturn({ line, toBinCode, quantity }) {
    if (!selectedOrder) return;
    setWorking("confirm-return");
    try {
      const returnDoc = await issueReturnService.createOrderReturn(selectedOrder.id, {
        to_bin_code: toBinCode,
        remarks: `Returned from order ${selectedOrder.order_number}`,
        items: [
          {
            order_item_id: line.id,
            quantity: quantity,
            to_bin_code: toBinCode,
          },
        ],
      });

      await issueReturnService.confirmOrderReturn(selectedOrder.id, returnDoc.id, {
        item_ids: (returnDoc.items || []).map((i) => i.id),
        remarks: `Confirmed return for line ${displayLineNo(line.line_no)}`,
      });

      toast.success("Return putaway confirmed.");
      await loadReturnData();
      const refreshed = await orderService.getWarehouseOrderById(selectedOrder.id);
      setSelectedOrder(refreshed);
    } catch (caught) {
      toast.error(renderError(caught,"Unable to confirm order return."));
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmReservationReturn({ line, toBinCode, quantity }) {
    if (!selectedReservation) return;
    setWorking("confirm-return");
    try {
      const returnDoc = await issueReturnService.createReservationReturn(selectedReservation.id, {
        to_bin_code: toBinCode,
        remarks: `Returned from reservation ${selectedReservation.reservation_number}`,
        items: [
          {
            reservation_item_id: line.id,
            quantity: quantity,
            to_bin_code: toBinCode,
          },
        ],
      });

      await issueReturnService.confirmReservationReturn(selectedReservation.id, returnDoc.id, {
        item_ids: (returnDoc.items || []).map((i) => i.id),
        remarks: `Confirmed return for line ${displayLineNo(line.line_no)}`,
      });

      toast.success("Return putaway confirmed.");
      await loadReturnData();
      const refreshed = await orderService.getWarehouseReservationById(selectedReservation.id);
      setSelectedReservation(refreshed);
    } catch (caught) {
      toast.error(renderError(caught,"Unable to confirm reservation return."));
    } finally {
      setWorking(null);
    }
  }

  if (activePage ==="return-order") {
    return (
      <ReturnAgainstMasterSection
        sourceType="order"
        loading={loading}
        navResetKey={navResetKey}
        orders={warehouseOrders}
        reservations={warehouseReservations}
        emptyBins={emptyBins}
        warehouseCode={warehouseCode}
        selectedOrder={selectedOrder}
        selectedReservation={null}
        detailLoading={orderDetailLoading}
        working={working}
        canReturn={canConfirmTasks}
        onOpenOrder={openOrderDetail}
        onOpenReservation={openReservationDetail}
        onCloseSource={closeOrderDetail}
        onConfirmReturn={handleConfirmOrderReturn}
        onViewChange={onViewChange}
        initialTab={initialTab}
        initialFromDate={initialFromDate}
        initialToDate={initialToDate}
      />
    );
  }

  if (activePage ==="return-reservation") {
    return (
      <ReturnAgainstMasterSection
        sourceType="reservation"
        loading={loading}
        navResetKey={navResetKey}
        orders={warehouseOrders}
        reservations={warehouseReservations}
        emptyBins={emptyBins}
        warehouseCode={warehouseCode}
        selectedOrder={null}
        selectedReservation={selectedReservation}
        detailLoading={reservationDetailLoading}
        working={working}
        canReturn={canConfirmTasks}
        onOpenOrder={openOrderDetail}
        onOpenReservation={openReservationDetail}
        onCloseSource={closeReservationDetail}
        onConfirmReturn={handleConfirmReservationReturn}
        onViewChange={onViewChange}
        initialTab={initialTab}
        initialFromDate={initialFromDate}
        initialToDate={initialToDate}
      />
    );
  }

  return (
    <div className="flex flex-col gap-[var(--app-section-gap)]">
      <AdminPanel
        title="Supplier return process"
        description="Supplier returns list"
        contentClassName="p-4"
      >
        <p className="rounded-lg border border-border/70 bg-muted/15 px-4 py-3 text-sm text-muted-foreground">
          Supplier returns dispatch process.
        </p>
      </AdminPanel>

      <AdminDataTable title="Supplier returns">
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>Document</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={3}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : supplierReturns.length ? (
              supplierReturns.map((document, idx) => (
                <TableRow key={document.id}>
                  <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                    {idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className="font-medium">
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell>
                    <StatusBadge status={document.status} />
                  </AdminTableCell>
                </TableRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={3}>
                No supplier return documents found.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    </div>
  );
}
