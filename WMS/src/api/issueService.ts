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

export type ReservationListFilters = {
  search?: string;
  material_code?: string;
  date_from?: string;
  date_to?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
  status?: string;
  process_type?: 'ISSUE' | 'RETURN';
  open_only?: boolean;
};

export type ReservationListPage = {
  items: WarehouseReservation[];
  total: number;
  skip: number;
  limit: number;
};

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

  async listReservationsPage(
    limit = 30,
    offset = 0,
    filters: ReservationListFilters = {},
  ): Promise<ReservationListPage> {
    const params: Record<string, string | number | boolean> = {
      limit,
      offset,
    };
    if (filters.search) {
      params.search = filters.search;
    }
    if (filters.material_code) {
      params.material_code = filters.material_code;
    }
    if (filters.date_from) {
      params.date_from = filters.date_from;
    }
    if (filters.date_to) {
      params.date_to = filters.date_to;
    }
    if (filters.sort_by) {
      params.sort_by = filters.sort_by;
    }
    if (filters.sort_order) {
      params.sort_order = filters.sort_order;
    }
    if (filters.status) {
      params.status = filters.status;
    }
    if (filters.process_type) {
      params.process_type = filters.process_type;
    }
    if (filters.open_only) {
      params.open_only = true;
    }

    const response = await api.get(ENDPOINTS.RESERVATIONS.LIST, {params});
    const data = response.data ?? {};
    const items: WarehouseReservation[] = Array.isArray(data.items)
      ? data.items
      : [];
    const total =
      typeof data.total === 'number' ? data.total : items.length;
    return {
      items,
      total,
      skip: typeof data.skip === 'number' ? data.skip : offset,
      limit: typeof data.limit === 'number' ? data.limit : limit,
    };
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

  async listIssueOrderDocuments(
    externalReferenceNo?: string,
  ): Promise<WarehouseDocument[]> {
    const params: Record<string, string | number> = {
      limit: 50,
      status: 'OPEN',
    };
    if (externalReferenceNo) {
      params.external_reference_no = externalReferenceNo;
    }
    const response = await api.get(ENDPOINTS.ISSUES.ORDER_DOCUMENTS, {
      params,
    });
    return Array.isArray(response.data) ? response.data : [];
  }

  async listIssueReservationDocuments(
    externalReferenceNo?: string,
  ): Promise<WarehouseDocument[]> {
    const params: Record<string, string | number> = {
      limit: 50,
      status: 'OPEN',
    };
    if (externalReferenceNo) {
      params.external_reference_no = externalReferenceNo;
    }
    const response = await api.get(
      ENDPOINTS.ISSUES.RESERVATION_DOCUMENTS,
      {params},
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

  async listTasks(
    limit = 200,
    filters?: {task_type?: string; status?: string},
  ): Promise<WarehouseTask[]> {
    const params: Record<string, string | number> = {limit};
    if (filters?.task_type) {
      params.task_type = filters.task_type;
    }
    if (filters?.status) {
      params.status = filters.status;
    }
    const response = await api.get(ENDPOINTS.TASKS.LIST, {
      params,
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
    const refNo =
      sourceType === 'order'
        ? (source as WarehouseOrder).order_number
        : (source as WarehouseReservation).reservation_number;

    const issueDocs =
      sourceType === 'order'
        ? await this.listIssueOrderDocuments(refNo)
        : await this.listIssueReservationDocuments(refNo);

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

    let [tasks, candidates] = await Promise.all([
      this.listTasks(100, {
        task_type: 'PICK',
        status: 'OPEN',
      }),
      this.getCandidates(issueDocument.id),
    ]);
    const hasOpenPickTasks = tasks.some(
      task =>
        task.document_id === issueDocument!.id &&
        task.task_type === 'PICK' &&
        isOpenDocumentStatus(task.status),
    );

    if (!hasOpenPickTasks) {
      const created = await this.createPickTasks(issueDocument.id);
      if (created.length > 0) {
        tasks = created;
      } else {
        tasks = await this.listTasks(100, {
          task_type: 'PICK',
          status: 'OPEN',
        });
      }
    }

    return {issueDocument, tasks, candidates};
  }
}

export default new IssueService();
