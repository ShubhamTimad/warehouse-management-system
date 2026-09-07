import {api} from './config';
import {ENDPOINTS} from './endpoints';
import type {InventoryQuant} from './binTransferService';
import type {
  IssueStockCandidate,
  MasterSourceType,
  WarehouseDocument,
  WarehouseOrder,
  WarehouseReservation,
  WarehouseTask,
} from '../types/warehouse-masters';
import {
  findOpenIssueDocumentForOrder,
  findOpenIssueDocumentForReservation,
  isOpenDocumentStatus,
} from '../utils/issue-return-shared';

class IssueService {
  async listOrders(limit = 200): Promise<WarehouseOrder[]> {
    const response = await api.get(ENDPOINTS.ORDERS.LIST, {
      params: {limit},
    });
    return response.data?.items ?? [];
  }

  async listReservations(limit = 200): Promise<WarehouseReservation[]> {
    const response = await api.get(ENDPOINTS.RESERVATIONS.LIST, {
      params: {limit},
    });
    return response.data?.items ?? [];
  }

  async getOrder(orderId: string): Promise<WarehouseOrder> {
    const response = await api.get(ENDPOINTS.ORDERS.DETAIL(orderId));
    return response.data;
  }

  async getReservation(
    reservationId: string,
  ): Promise<WarehouseReservation> {
    const response = await api.get(
      ENDPOINTS.RESERVATIONS.DETAIL(reservationId),
    );
    return response.data;
  }

  async listIssueOrderDocuments(): Promise<WarehouseDocument[]> {
    const response = await api.get(ENDPOINTS.ISSUES.ORDER_DOCUMENTS, {
      params: {limit: 100},
    });
    return Array.isArray(response.data) ? response.data : [];
  }

  async listIssueReservationDocuments(): Promise<WarehouseDocument[]> {
    const response = await api.get(
      ENDPOINTS.ISSUES.RESERVATION_DOCUMENTS,
      {params: {limit: 100}},
    );
    return Array.isArray(response.data) ? response.data : [];
  }

  async createIssueFromOrder(
    orderId: string,
    remarks: string,
  ): Promise<WarehouseDocument> {
    const response = await api.post(
      ENDPOINTS.ORDERS.CREATE_ISSUE(orderId),
      {remarks},
    );
    return response.data;
  }

  async createIssueFromReservation(
    reservationId: string,
    remarks: string,
  ): Promise<WarehouseDocument> {
    const response = await api.post(
      ENDPOINTS.RESERVATIONS.CREATE_ISSUE(reservationId),
      {remarks},
    );
    return response.data;
  }

  async createPickTasks(documentId: string): Promise<WarehouseTask[]> {
    const response = await api.post(
      ENDPOINTS.ISSUES.CREATE_TASKS(documentId),
      {
        assigned_to_user_id: null,
        priority: 'NORMAL',
        due_at: null,
      },
    );
    return Array.isArray(response.data) ? response.data : [];
  }

  async listTasks(limit = 200): Promise<WarehouseTask[]> {
    const response = await api.get(ENDPOINTS.TASKS.LIST, {
      params: {limit},
    });
    return Array.isArray(response.data) ? response.data : [];
  }

  async getCandidates(
    documentId: string,
  ): Promise<IssueStockCandidate[]> {
    const response = await api.get(
      ENDPOINTS.ISSUES.CANDIDATES(documentId),
      {params: {limit: 500}},
    );
    return Array.isArray(response.data) ? response.data : [];
  }

  async loadStockByBin(binCode: string): Promise<InventoryQuant[]> {
    const response = await api.get(ENDPOINTS.INVENTORY.QUANTS, {
      params: {
        bin_code: binCode.trim().toUpperCase(),
        only_positive: true,
        limit: 200,
      },
    });
    return Array.isArray(response.data) ? response.data : [];
  }

  async lookupBin(binCode: string): Promise<{id: string; bin_code: string}> {
    const response = await api.get(
      ENDPOINTS.WAREHOUSE_UTILS.BIN_LOOKUP(
        binCode.trim().toUpperCase(),
      ),
    );
    return response.data;
  }

  async confirmPick(
    taskId: string,
    payload: {
      source_bin_id: string;
      storage_unit_id: string | null;
      confirmed_qty: number | string;
      serial_numbers?: string[];
    },
  ): Promise<WarehouseTask> {
    const body: Record<string, any> = {
      source_bin_id: payload.source_bin_id,
      storage_unit_id: payload.storage_unit_id,
      confirmed_qty: Number(payload.confirmed_qty),
    };

    if (payload.serial_numbers && payload.serial_numbers.length > 0) {
      body.serial_numbers = payload.serial_numbers;
    }

    const response = await api.post(
      ENDPOINTS.TASKS.CONFIRM_PICK(taskId),
      body,
    );
    return response.data;
  }

  async prepareIssueExecution(
    sourceType: MasterSourceType,
    source: WarehouseOrder | WarehouseReservation,
  ): Promise<{
    issueDocument: WarehouseDocument;
    tasks: WarehouseTask[];
    candidates: IssueStockCandidate[];
  }> {
    const issueDocs =
      sourceType === 'order'
        ? await this.listIssueOrderDocuments()
        : await this.listIssueReservationDocuments();

    let issueDocument =
      sourceType === 'order'
        ? findOpenIssueDocumentForOrder(
            source as WarehouseOrder,
            issueDocs,
          )
        : findOpenIssueDocumentForReservation(
            source as WarehouseReservation,
            issueDocs,
          );

    if (!issueDocument) {
      if (sourceType === 'order') {
        const order = source as WarehouseOrder;
        issueDocument = await this.createIssueFromOrder(
          order.id,
          `Issued from warehouse order ${order.order_number}`,
        );
      } else {
        const reservation = source as WarehouseReservation;
        issueDocument = await this.createIssueFromReservation(
          reservation.id,
          `Issued from warehouse reservation ${reservation.reservation_number}`,
        );
      }
    }

    let tasks = await this.listTasks();
    const hasOpenPickTasks = tasks.some(
      task =>
        task.document_id === issueDocument!.id &&
        task.task_type === 'PICK' &&
        isOpenDocumentStatus(task.status),
    );

    if (!hasOpenPickTasks) {
      await this.createPickTasks(issueDocument.id);
      tasks = await this.listTasks();
    }

    const candidates = await this.getCandidates(issueDocument.id);

    return {issueDocument, tasks, candidates};
  }
}

export default new IssueService();
