import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import { api } from "@/lib/api";
import { IssueAgainstMasterSection } from "@/features/issue/issue-against-master-section";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { StatusBadge } from "./workspace-shared";
import {
  goodsReceiptService,
  inventoryService,
  orderService,
  issueReturnService,
} from "@/services";
import {
  isOpenDocumentStatus,
  findOpenIssueDocumentForOrder,
  findOpenIssueDocumentForReservation,
  renderError,
} from "./workspace-helpers";

export function WorkspaceIssueDocumentsSection({
  activePage,
  onViewChange,
  navResetKey,
}) {
  const auth = useAuth();
  const permissions = auth.permissions;
  const canConfirmTasks = permissions.includes("warehouse_ops.tasks.confirm");

  useEffect(() => {
    setSelectedIssueOrder(null);
    setSelectedIssueReservation(null);
    setSelectedIssueDocument(null);
    onViewChange?.("list", null);
  }, [activePage, navResetKey]);

  // Loading
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);

  // Lists
  const [warehouseOrders, setWarehouseOrders] = useState([]);
  const [warehouseReservations, setWarehouseReservations] = useState([]);
  const [issueOrders, setIssueOrders] = useState([]);
  const [issueReservations, setIssueReservations] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [inventoryQuants, setInventoryQuants] = useState([]);

  // Selections
  const [selectedIssueDocument, setSelectedIssueDocument] = useState(null);
  const [selectedIssueOrder, setSelectedIssueOrder] = useState(null);
  const [selectedIssueReservation, setSelectedIssueReservation] = useState(null);

  // States
  const [taskPriority, setTaskPriority] = useState("MEDIUM");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [preparingIssueExecution, setPreparingIssueExecution] = useState(false);
  const [issueOrderDetailLoading, setIssueOrderDetailLoading] = useState(false);
  const [issueReservationDetailLoading, setIssueReservationDetailLoading] = useState(false);

  async function loadIssueData() {
    try {
      const [ordersRes, reservationsRes, orderIssues, reservationIssues, taskRows, quants] = await Promise.all([
        orderService.getWarehouseOrders(200),
        orderService.getWarehouseReservations(200),
        issueReturnService.getOrderIssues(100),
        issueReturnService.getReservationIssues(100),
        api.get("/warehouse/tasks?limit=500", { auth: true }),
        inventoryService.getInventoryQuants(200),
      ]);
      setWarehouseOrders(ordersRes);
      setWarehouseReservations(reservationsRes);
      setIssueOrders(orderIssues);
      setIssueReservations(reservationIssues);
      setTasks(taskRows);
      setInventoryQuants(quants);
    } catch (err) {
      toast.error(renderError(err, "Failed to load issue data"));
    }
  }

  useEffect(() => {
    setLoading(true);
    loadIssueData().finally(() => {
      setLoading(false);
    });
  }, [activePage]);

  // Derived lists
  const issueWarehouseOrders = useMemo(() => {
    if (!Array.isArray(warehouseOrders)) return [];
    return warehouseOrders.filter((order) => order?.process_type === "ISSUE");
  }, [warehouseOrders]);

  const issueWarehouseReservations = useMemo(() => {
    if (!Array.isArray(warehouseReservations)) return [];
    return warehouseReservations.filter((res) => res?.process_type === "ISSUE");
  }, [warehouseReservations]);

  const issueDocuments = useMemo(() => {
    const safeOrders = Array.isArray(issueOrders) ? issueOrders : [];
    const safeReservations = Array.isArray(issueReservations) ? issueReservations : [];
    return [...safeOrders, ...safeReservations];
  }, [issueOrders, issueReservations]);

  const activeIssueDocumentId = useMemo(() => {
    if (selectedIssueOrder) {
      return findOpenIssueDocumentForOrder(selectedIssueOrder, issueOrders)?.id ?? null;
    }
    if (selectedIssueReservation) {
      return findOpenIssueDocumentForReservation(selectedIssueReservation, issueReservations)?.id ?? null;
    }
    return null;
  }, [selectedIssueOrder, selectedIssueReservation, issueOrders, issueReservations]);

  // Handlers
  async function openIssueOrderDetail(order) {
    setIssueOrderDetailLoading(true);
    try {
      const detail = await orderService.getWarehouseOrderById(order.id);
      setSelectedIssueOrder(detail);
    } finally {
      setIssueOrderDetailLoading(false);
    }
  }

  function closeIssueOrderDetail() {
    setSelectedIssueOrder(null);
  }

  async function openIssueReservationDetail(reservation) {
    setIssueReservationDetailLoading(true);
    try {
      const detail = await orderService.getWarehouseReservationById(reservation.id);
      setSelectedIssueReservation(detail);
    } finally {
      setIssueReservationDetailLoading(false);
    }
  }

  function closeIssueReservationDetail() {
    setSelectedIssueReservation(null);
  }

  async function handleCreateTasks() {
    if (!selectedIssueDocument) return;
    setWorking("create-tasks");
    try {
      await api.post(
        `/warehouse/issues/${selectedIssueDocument.id}/tasks`,
        {
          assigned_to_user_id: auth.user?.id ?? null,
          priority: taskPriority,
          due_at: taskDueAt ? new Date(taskDueAt).toISOString() : null,
        },
        { auth: true }
      );
      toast.success("Issue tasks created.");
      await loadIssueData();
    } catch (caught) {
      toast.error(renderError(caught, "Unable to create issue tasks."));
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmIssueTask(payload) {
    setWorking("confirm-issue");
    try {
      const allocations = Array.isArray(payload.allocations) && payload.allocations.length
        ? payload.allocations
        : [
            {
              sourceBinId: payload.sourceBinId,
              storageUnitId: payload.storageUnitId,
              confirmedQty: payload.confirmedQty,
              binCode: payload.binCode,
            },
          ];

      let taskId = payload.task?.id;
      if (!taskId) {
        throw new Error("Issue pick task is missing.");
      }

      for (const allocation of allocations) {
        const normalizedQty = Number(allocation.confirmedQty);
        if (!Number.isFinite(normalizedQty) || normalizedQty <= 0) {
          throw new Error("Enter a valid confirmed quantity.");
        }
        const sourceBinId = String(allocation.sourceBinId || "").trim();
        if (!sourceBinId) {
          throw new Error("Select a source bin before confirming the pick.");
        }

        await api.post(
          `/warehouse/tasks/${taskId}/confirm-pick`,
          {
            source_bin_id: sourceBinId,
            storage_unit_id: allocation.storageUnitId || null,
            confirmed_qty: normalizedQty,
            serial_numbers: payload.serialNumbers || [],
          },
          { auth: true },
        );
      }

      toast.success(
        allocations.length > 1
          ? `Issued from ${allocations.length} bins.`
          : "Pick confirmed.",
      );
      await loadIssueData();
      let refreshedOrder = null;
      let refreshedRes = null;
      if (selectedIssueOrder) {
        refreshedOrder = await orderService.getWarehouseOrderById(selectedIssueOrder.id);
        setSelectedIssueOrder(refreshedOrder);
      }
      if (selectedIssueReservation) {
        refreshedRes = await orderService.getWarehouseReservationById(selectedIssueReservation.id);
        setSelectedIssueReservation(refreshedRes);
      }

      // After short issue: close remaining open qty so status becomes CLOSED (not OPEN).
      if (payload?.closeRemaining) {
        const orderId = selectedIssueOrder?.id ?? refreshedOrder?.id;
        const reservationId = selectedIssueReservation?.id ?? refreshedRes?.id;
        if (reservationId) {
          setWorking("close-remaining");
          await api.post(
            `/warehouse/reservations/${reservationId}/close-remaining`,
            {},
            { auth: true },
          );
          toast.success("Reservation closed. Remaining quantity cleared.");
          const closed = await orderService.getWarehouseReservationById(reservationId);
          setSelectedIssueReservation(closed);
          await loadIssueData();
          return;
        }
        if (orderId) {
          setWorking("close-remaining");
          await api.post(`/warehouse/orders/${orderId}/close-remaining`, {}, { auth: true });
          toast.success("Order closed. Remaining quantity cleared.");
          const closed = await orderService.getWarehouseOrderById(orderId);
          setSelectedIssueOrder(closed);
          await loadIssueData();
          return;
        }
      }

      if (payload?.skipPrepareAfter) {
        return;
      }

      if (refreshedOrder && refreshedOrder.status !== "CLOSED" && Number(refreshedOrder.open_item_count) > 0) {
        await handlePrepareIssueExecution(refreshedOrder, null);
      } else if (refreshedRes && refreshedRes.status !== "CLOSED" && Number(refreshedRes.open_item_count) > 0) {
        await handlePrepareIssueExecution(null, refreshedRes);
      }
    } catch (caught) {
      toast.error(renderError(caught, "Unable to confirm the issue task."));
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  async function handlePrepareIssueExecution(overrideOrder, overrideRes) {
    const order = overrideOrder ?? selectedIssueOrder;
    const reservation = overrideRes ?? selectedIssueReservation;
    if (!order && !reservation) return;

    if (order && (order.status === "CLOSED" || Number(order.open_item_count) === 0)) {
      return;
    }
    if (reservation && (reservation.status === "CLOSED" || Number(reservation.open_item_count) === 0)) {
      return;
    }

    setPreparingIssueExecution(true);
    try {
      const issueDocs = order
        ? await issueReturnService.getOrderIssues(100)
        : await issueReturnService.getReservationIssues(100);

      let issueDocument = order
        ? findOpenIssueDocumentForOrder(order, issueDocs)
        : findOpenIssueDocumentForReservation(reservation, issueDocs);

      if (!issueDocument) {
        if (order) {
          issueDocument = await api.post(
            `/warehouse/orders/${order.id}/issues`,
            { remarks: `Issued from warehouse order ${order.order_number}` },
            { auth: true }
          );
        } else {
          issueDocument = await api.post(
            `/warehouse/reservations/${reservation.id}/issues`,
            { remarks: `Issued from warehouse reservation ${reservation.reservation_number}` },
            { auth: true }
          );
        }
      }

      if (!issueDocument) return;

      const taskRows = await api.get("/warehouse/tasks?limit=200", { auth: true });
      const hasOpenPickTasks = taskRows.some(
        (task) =>
          task.document_id === issueDocument.id &&
          task.task_type === "PICK" &&
          isOpenDocumentStatus(task.status)
      );

      if (!hasOpenPickTasks && Number(order?.open_item_count ?? reservation?.open_item_count ?? 1) > 0) {
        try {
          await api.post(
            `/warehouse/issues/${issueDocument.id}/tasks`,
            {
              assigned_to_user_id: auth.user?.id ?? null,
              priority: taskPriority,
              due_at: taskDueAt ? new Date(taskDueAt).toISOString() : null,
            },
            { auth: true }
          );
        } catch {
          // Ignored if no open lines available
        }
      }
      await loadIssueData();
    } catch (caught) {
      toast.error(renderError(caught, "Unable to prepare issue execution."));
    } finally {
      setPreparingIssueExecution(false);
    }
  }

  async function handleRefreshIssueSource() {
    await loadIssueData();
    if (selectedIssueOrder) {
      const refreshed = await orderService.getWarehouseOrderById(selectedIssueOrder.id);
      setSelectedIssueOrder(refreshed);
    }
    if (selectedIssueReservation) {
      const refreshed = await orderService.getWarehouseReservationById(selectedIssueReservation.id);
      setSelectedIssueReservation(refreshed);
    }
  }

  async function handleCloseRemaining() {
    const order = selectedIssueOrder;
    const reservation = selectedIssueReservation;
    if (!order && !reservation) {
      throw new Error("No open order or reservation selected.");
    }

    setWorking("close-remaining");
    try {
      if (reservation) {
        await api.post(
          `/warehouse/reservations/${reservation.id}/close-remaining`,
          {},
          { auth: true },
        );
        toast.success("Reservation closed. Remaining quantity cleared.");
        const refreshed = await orderService.getWarehouseReservationById(reservation.id);
        setSelectedIssueReservation(refreshed);
      } else {
        await api.post(`/warehouse/orders/${order.id}/close-remaining`, {}, {
          auth: true,
        });
        toast.success("Order closed. Remaining quantity cleared.");
        const refreshed = await orderService.getWarehouseOrderById(order.id);
        setSelectedIssueOrder(refreshed);
      }
      await loadIssueData();
    } catch (caught) {
      toast.error(renderError(caught, "Unable to close remaining open quantity."));
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted-copy animate-pulse">Loading issue operations...</div>
      </div>
    );
  }

  if (activePage === "issue-order") {
    return (
      <IssueAgainstMasterSection
        sourceType="order"
        navResetKey={navResetKey}
        orders={issueWarehouseOrders}
        reservations={issueWarehouseReservations}
        issueDocumentId={activeIssueDocumentId}
        tasks={tasks}
        inventoryQuants={inventoryQuants}
        selectedOrder={selectedIssueOrder}
        selectedReservation={null}
        detailLoading={issueOrderDetailLoading}
        working={working}
        preparingExecution={preparingIssueExecution}
        canIssue={canConfirmTasks}
        onOpenOrder={openIssueOrderDetail}
        onOpenReservation={openIssueReservationDetail}
        onCloseSource={closeIssueOrderDetail}
        onPrepareExecution={() => void handlePrepareIssueExecution()}
        onConfirmPick={(payload) => handleConfirmIssueTask(payload)}
        onCloseRemaining={handleCloseRemaining}
        onRefreshSource={() => void handleRefreshIssueSource()}
        onViewChange={onViewChange}
      />
    );
  }

  if (activePage === "issue-reservation") {
    return (
      <IssueAgainstMasterSection
        sourceType="reservation"
        navResetKey={navResetKey}
        orders={issueWarehouseOrders}
        reservations={issueWarehouseReservations}
        issueDocumentId={activeIssueDocumentId}
        tasks={tasks}
        inventoryQuants={inventoryQuants}
        selectedOrder={null}
        selectedReservation={selectedIssueReservation}
        detailLoading={issueReservationDetailLoading}
        working={working}
        preparingExecution={preparingIssueExecution}
        canIssue={canConfirmTasks}
        onOpenOrder={openIssueOrderDetail}
        onOpenReservation={openIssueReservationDetail}
        onCloseSource={closeIssueReservationDetail}
        onPrepareExecution={() => void handlePrepareIssueExecution()}
        onConfirmPick={(payload) => handleConfirmIssueTask(payload)}
        onCloseRemaining={handleCloseRemaining}
        onRefreshSource={() => void handleRefreshIssueSource()}
        onViewChange={onViewChange}
      />
    );
  }

  // Fallback to legacy "issue-documents" view
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <AdminDataTable
        title="Issue documents"
        description="Legacy inquiry for seeded issue documents."
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Type</AdminTableHeadCell>
              <AdminTableHeadCell>Document</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Reference</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {issueDocuments.length ? (
              issueDocuments.map((document) => (
                <AdminTableBodyRow
                  key={document.id}
                  onClick={() => setSelectedIssueDocument(document)}
                  data-state={selectedIssueDocument?.id === document.id ? "selected" : undefined}
                >
                  <AdminTableCell>{document.document_type}</AdminTableCell>
                  <AdminTableCell className="font-mono text-sm font-semibold">
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell>{document.warehouse_code ?? "—"}</AdminTableCell>
                  <AdminTableCell>{document.external_reference_no ?? "—"}</AdminTableCell>
                  <AdminTableCell>
                    <StatusBadge status={document.status} />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={5}>
                No issue documents found.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>

      <AdminPanel
        title="Create pick tasks"
        description="Generate pick tasks for the selected issue document."
      >
        {selectedIssueDocument ? (
          <div className="space-y-4 p-4">
            <dl className="grid gap-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Document</dt>
                <dd className="font-medium">{selectedIssueDocument.document_no}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Reference</dt>
                <dd className="font-medium">{selectedIssueDocument.external_reference_no ?? "—"}</dd>
              </div>
            </dl>
            <label className="block space-y-1.5 text-sm">
              <span className="text-xs font-medium text-muted-foreground">Priority</span>
              <select
                className="h-9 w-full rounded-md border border-border/60 bg-background px-3 text-sm"
                value={taskPriority}
                onChange={(event) => setTaskPriority(event.target.value)}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-xs font-medium text-muted-foreground">Due at</span>
              <input
                type="datetime-local"
                className="h-9 w-full rounded-md border border-border/60 bg-background px-3 text-sm"
                value={taskDueAt}
                onChange={(event) => setTaskDueAt(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
              onClick={() => void handleCreateTasks()}
              disabled={working === "create-tasks" || !canConfirmTasks}
            >
              {working === "create-tasks" ? "Creating..." : "Create issue tasks"}
            </button>
          </div>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">
            Select an issue document to create pick tasks.
          </p>
        )}
      </AdminPanel>
    </div>
  );
}
