import { AppSelect } from "@/components/ui/select";
import { useState, useEffect, useMemo } from"react";
import { toast } from"sonner";

const issueToast = { duration: 3000, position:"top-center" };
import { useAuth } from"@/context/auth-context";
import { api } from"@/lib/api";
import { IssueAgainstMasterSection } from"@/features/issue/issue-against-master-section";
import { PageLoader } from"@/components/ui/page-loader";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from"@/components/layout/list-page-ui";
import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from"@/components/layout/admin-ui";
import { StatusBadge } from"./workspace-shared";
import {
  goodsReceiptService,
  inventoryService,
  orderService,
  issueReturnService,
} from"@/services";
import {
  isOpenDocumentStatus,
  findOpenIssueDocumentForOrder,
  findOpenIssueDocumentForReservation,
  renderError,
  resolveAllowedWarehouseCodes,
  filterRowsByWarehouseScope,
} from"./workspace-helpers";

export function WorkspaceIssueDocumentsSection({
  activePage,
  onViewChange,
  navResetKey,
  warehouseCode ="",
  initialTab = "open",
  initialFromDate = "",
  initialToDate = "",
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
      toast.error(renderError(err,"Failed to load issue data"), issueToast);
    }
  }

  useEffect(() => {
    setLoading(true);
    loadIssueData().finally(() => {
      setLoading(false);
    });
  }, [activePage]);

  // Scoped lists by warehouse permissions
  const allowedWarehouseCodes = useMemo(
    () => resolveAllowedWarehouseCodes({ activeWarehouseCode: warehouseCode, user: auth.user }),
    [warehouseCode, auth.user],
  );

  const scopedWarehouseOrders = useMemo(
    () => filterRowsByWarehouseScope(warehouseOrders, allowedWarehouseCodes, (order) => order.warehouse_code),
    [warehouseOrders, allowedWarehouseCodes],
  );

  const scopedWarehouseReservations = useMemo(
    () => filterRowsByWarehouseScope(warehouseReservations, allowedWarehouseCodes, (res) => res.warehouse_code),
    [warehouseReservations, allowedWarehouseCodes],
  );

  const scopedIssueOrders = useMemo(
    () => filterRowsByWarehouseScope(issueOrders, allowedWarehouseCodes, (order) => order.warehouse_code),
    [issueOrders, allowedWarehouseCodes],
  );

  const scopedIssueReservations = useMemo(
    () => filterRowsByWarehouseScope(issueReservations, allowedWarehouseCodes, (res) => res.warehouse_code),
    [issueReservations, allowedWarehouseCodes],
  );

  // Derived lists
  const issueWarehouseOrders = useMemo(() => {
    if (!Array.isArray(scopedWarehouseOrders)) return [];
    return scopedWarehouseOrders.filter((order) => order?.process_type ==="ISSUE");
  }, [scopedWarehouseOrders]);

  const issueWarehouseReservations = useMemo(() => {
    if (!Array.isArray(scopedWarehouseReservations)) return [];
    return scopedWarehouseReservations.filter((res) => res?.process_type ==="ISSUE");
  }, [scopedWarehouseReservations]);

  const issueDocuments = useMemo(() => {
    const safeOrders = Array.isArray(scopedIssueOrders) ? scopedIssueOrders : [];
    const safeReservations = Array.isArray(scopedIssueReservations) ? scopedIssueReservations : [];
    return [...safeOrders, ...safeReservations];
  }, [scopedIssueOrders, scopedIssueReservations]);

  const activeIssueDocumentId = useMemo(() => {
    if (selectedIssueOrder) {
      return findOpenIssueDocumentForOrder(selectedIssueOrder, scopedIssueOrders)?.id ?? null;
    }
    if (selectedIssueReservation) {
      return findOpenIssueDocumentForReservation(selectedIssueReservation, scopedIssueReservations)?.id ?? null;
    }
    return null;
  }, [selectedIssueOrder, selectedIssueReservation, scopedIssueOrders, scopedIssueReservations]);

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
      toast.success("Issue Task Created.", issueToast);
      await loadIssueData();
    } catch (caught) {
      toast.error(renderError(caught,"Unable to create issue tasks."), issueToast);
    } finally {
      setWorking(null);
    }
  }

  async function handleConfirmIssueTask(payload) {
    setWorking("confirm-issue");
    try {
      let picks = Array.isArray(payload.batch) && payload.batch.length
        ? payload.batch
        : [payload];

      if (picks.some((pick) => !pick.task?.id)) {
        const documentId = await handlePrepareIssueExecution();
        let list = [];
        if (documentId) {
          try {
            const created = await api.post(
              `/warehouse/issues/${documentId}/tasks`,
              { priority: taskPriority ||"MEDIUM" },
              { auth: true },
            );
            list = Array.isArray(created) ? created : [];
          } catch {
            const taskRows = await api.get("/warehouse/tasks?limit=500", { auth: true });
            list = Array.isArray(taskRows) ? taskRows : [];
          }
        }
        if (!list.length) {
          const taskRows = await api.get("/warehouse/tasks?limit=500", { auth: true });
          list = Array.isArray(taskRows) ? taskRows : [];
        }
        const used = new Set();
        picks = picks.map((pick) => {
          if (pick.task?.id && !used.has(String(pick.task.id))) {
            used.add(String(pick.task.id));
            return pick;
          }
          const material = String(
            pick.materialCode || pick.task?.material_code ||"",
          )
            .trim()
            .toUpperCase();
          const lineNo = Number(pick.lineNo);
          const openPicks = list.filter((candidate) => {
            if (used.has(String(candidate.id))) return false;
            if (String(candidate.task_type ||"").toUpperCase() !=="PICK") return false;
            return ["OPEN","IN_PROGRESS"].includes(String(candidate.status ||"").toUpperCase());
          });
          const onDocument = documentId
            ? openPicks.filter((candidate) => String(candidate.document_id) === String(documentId))
            : openPicks;
          const task =
            onDocument.find(
              (candidate) =>
                String(candidate.material_code ||"").trim().toUpperCase() === material,
            ) ||
            onDocument.find((candidate) => Number(candidate.line_no) === lineNo) ||
            openPicks.find(
              (candidate) =>
                String(candidate.material_code ||"").trim().toUpperCase() === material,
            );
          if (task) used.add(String(task.id));
          return { ...pick, task: task || pick.task };
        });
        const leftover = list.filter((candidate) => {
          if (used.has(String(candidate.id))) return false;
          if (String(candidate.task_type ||"").toUpperCase() !=="PICK") return false;
          if (!["OPEN","IN_PROGRESS"].includes(String(candidate.status ||"").toUpperCase())) {
            return false;
          }
          if (documentId && String(candidate.document_id) !== String(documentId)) return false;
          return true;
        });
        picks = picks.map((pick) => {
          if (pick.task?.id) return pick;
          const task = leftover.shift();
          if (task) used.add(String(task.id));
          return { ...pick, task: task || pick.task };
        });
      }

      for (const pick of picks) {
        const allocations = Array.isArray(pick.allocations) && pick.allocations.length
          ? pick.allocations
          : [
              {
                sourceBinId: pick.sourceBinId,
                storageUnitId: pick.storageUnitId,
                confirmedQty: pick.confirmedQty,
                binCode: pick.binCode,
              },
            ];

        const taskId = pick.task?.id;
        if (!taskId) {
          throw new Error("Issue Pick Task Is Missing.");
        }

        const remainingSerials = [...(pick.serialNumbers || [])];
        for (const allocation of allocations) {
          const normalizedQty = Number(allocation.confirmedQty);
          if (!Number.isFinite(normalizedQty) || normalizedQty <= 0) {
            throw new Error("Enter a Valid Confirmed Quantity.");
          }
          const sourceBinId = String(allocation.sourceBinId ||"").trim();
          if (!sourceBinId) {
            throw new Error("Select a Source Bin Before Confirming the Pick.");
          }
          const issuedSerials = remainingSerials.splice(0, Math.floor(normalizedQty));

          await api.post(
            `/warehouse/tasks/${taskId}/confirm-pick`,
            {
              source_bin_id: sourceBinId,
              storage_unit_id: allocation.storageUnitId || null,
              confirmed_qty: normalizedQty,
              serial_numbers: issuedSerials,
            },
            { auth: true },
          );
        }
      }

      toast.success(
        picks.length > 1
          ? `Issued ${picks.length} materials.`
          :"Pick confirmed.",
        issueToast,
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

      // Issued quantity closes the source. Any leftover open qty is cleared.
      const orderId = selectedIssueOrder?.id ?? refreshedOrder?.id;
      const reservationId = selectedIssueReservation?.id ?? refreshedRes?.id;
      const closeRemarks = encodeURIComponent("Closed after issue. Remaining open quantity cleared.",
      );
      if (reservationId && refreshedRes?.status !=="CLOSED") {
        setWorking("close-remaining");
        await api.post(
          `/warehouse/reservations/${reservationId}/close-remaining?remarks=${closeRemarks}`,
          {},
          { auth: true },
        );
        toast.success("Reservation Closed. Remaining Quantity Cleared.", issueToast);
        const closed = await orderService.getWarehouseReservationById(reservationId);
        setSelectedIssueReservation(closed);
        await loadIssueData();
        return;
      }
      if (orderId && refreshedOrder?.status !=="CLOSED") {
        setWorking("close-remaining");
        await api.post(
          `/warehouse/orders/${orderId}/close-remaining?remarks=${closeRemarks}`,
          {},
          { auth: true },
        );
        toast.success("Order Closed. Remaining Quantity Cleared.", issueToast);
        const closed = await orderService.getWarehouseOrderById(orderId);
        setSelectedIssueOrder(closed);
        await loadIssueData();
        return;
      }

      if (payload?.skipPrepareAfter) {
        return;
      }

      if (refreshedOrder && refreshedOrder.status !=="CLOSED" && Number(refreshedOrder.open_item_count) > 0) {
        await handlePrepareIssueExecution(refreshedOrder, null);
      } else if (refreshedRes && refreshedRes.status !=="CLOSED" && Number(refreshedRes.open_item_count) > 0) {
        await handlePrepareIssueExecution(null, refreshedRes);
      }
    } catch (caught) {
      toast.error(renderError(caught,"Unable to confirm the issue task."), issueToast);
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  async function handlePrepareIssueExecution(overrideOrder, overrideRes) {
    const order = overrideOrder ?? selectedIssueOrder;
    const reservation = overrideRes ?? selectedIssueReservation;
    if (!order && !reservation) return;

    if (order && (order.status ==="CLOSED" || Number(order.open_item_count) === 0)) {
      return;
    }
    if (reservation && (reservation.status ==="CLOSED" || Number(reservation.open_item_count) === 0)) {
      return;
    }

    setPreparingIssueExecution(true);
    try {
      let issueDocument = null;
      if (order) {
        issueDocument = await api.post(
          `/warehouse/orders/${order.id}/issues`,
          { remarks: `Issued from warehouse order ${order.order_number}` },
          { auth: true },
        );
      } else {
        issueDocument = await api.post(
          `/warehouse/reservations/${reservation.id}/issues`,
          { remarks: `Issued from warehouse reservation ${reservation.reservation_number}` },
          { auth: true },
        );
      }

      if (!issueDocument) return;

      const taskRows = await api.get("/warehouse/tasks?limit=500", { auth: true });
      const openPickTasks = (Array.isArray(taskRows) ? taskRows : []).filter(
        (task) =>
          String(task.document_id) === String(issueDocument.id) &&
          task.task_type ==="PICK" &&
          isOpenDocumentStatus(task.status)
      );
      const openLineCount = Number(order?.open_item_count ?? reservation?.open_item_count ?? 0);

      if (openPickTasks.length < openLineCount) {
        try {
          await api.post(
            `/warehouse/issues/${issueDocument.id}/tasks`,
            {
              ...(Number.isInteger(Number(auth.user?.id))
                ? { assigned_to_user_id: Number(auth.user.id) }
                : {}),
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
      return issueDocument.id;
    } catch (caught) {
      toast.error(renderError(caught,"Unable to prepare issue execution."), issueToast);
      return null;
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
      throw new Error("No Open Order or Reservation Selected.");
    }

    setWorking("close-remaining");
    try {
      if (reservation) {
        await api.post(
          `/warehouse/reservations/${reservation.id}/close-remaining`,
          {},
          { auth: true },
        );
        toast.success("Reservation Closed. Remaining Quantity Cleared.", issueToast);
        const refreshed = await orderService.getWarehouseReservationById(reservation.id);
        setSelectedIssueReservation(refreshed);
      } else {
        await api.post(`/warehouse/orders/${order.id}/close-remaining`, {}, {
          auth: true,
        });
        toast.success("Order Closed. Remaining Quantity Cleared.", issueToast);
        const refreshed = await orderService.getWarehouseOrderById(order.id);
        setSelectedIssueOrder(refreshed);
      }
      await loadIssueData();
    } catch (caught) {
      toast.error(renderError(caught,"Unable to close remaining open quantity."), issueToast);
      throw caught;
    } finally {
      setWorking(null);
    }
  }

  if (activePage ==="issue-order") {
    return (
      <IssueAgainstMasterSection
        sourceType="order"
        loading={loading}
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
        warehouseCode={warehouseCode}
        initialTab={initialTab}
        initialFromDate={initialFromDate}
        initialToDate={initialToDate}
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

  if (activePage ==="issue-reservation") {
    return (
      <IssueAgainstMasterSection
        sourceType="reservation"
        loading={loading}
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
        warehouseCode={warehouseCode}
        initialTab={initialTab}
        initialFromDate={initialFromDate}
        initialToDate={initialToDate}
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

  // Fallback to legacy"issue-documents" view
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <AdminDataTable
        title="Issue Document"
        description="Legacy Inquiry for Seeded Issue Document."
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>Type</AdminTableHeadCell>
              <AdminTableHeadCell>Document</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Reference</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={6}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : issueDocuments.length ? (
              issueDocuments.map((document, idx) => (
                <AdminTableBodyRow
                  key={document.id}
                  onClick={() => setSelectedIssueDocument(document)}
                  data-state={selectedIssueDocument?.id === document.id ?"selected" : undefined}
                >
                  <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                    {idx + 1}
                  </AdminTableCell>
                  <AdminTableCell>{document.document_type}</AdminTableCell>
                  <AdminTableCell className="text-sm font-semibold">
                    {document.document_no}
                  </AdminTableCell>
                  <AdminTableCell>{document.warehouse_code ??"—"}</AdminTableCell>
                  <AdminTableCell>{document.external_reference_no ??"—"}</AdminTableCell>
                  <AdminTableCell>
                    <StatusBadge status={document.status} />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                No issue documents found.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>

      <AdminPanel
        title="Create Pick Task"
        description="Generate Pick Task for the Selected Issue Document."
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
                <dd className="font-medium">{selectedIssueDocument.external_reference_no ??"—"}</dd>
              </div>
            </dl>
            <label className="block space-y-1.5 text-sm">
              <span className="text-xs font-medium text-muted-foreground">Priority</span>
              <AppSelect
                className="h-9 w-full rounded-md border border-border/60 bg-background px-3 text-sm"
                value={taskPriority}
                onChange={(event) => setTaskPriority(event.target.value)}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </AppSelect>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-xs font-medium text-muted-foreground">Due At</span>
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
              disabled={working ==="create-tasks" || !canConfirmTasks}
            >
              {working ==="create-tasks" ?"Creating..." :"Create issue tasks"}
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
