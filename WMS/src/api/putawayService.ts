import {api} from './config';
import {ENDPOINTS} from './endpoints';

class PutawayService {
  async getSummary(
    limit: number = 30,
    offset: number = 0,
    filters?: {
      search?: string;
      status?: string;
      material_code?: string;
      supplier_code?: string;
      date_from?: string;
      date_to?: string;
      sort_by?: string;
      sort_order?: string;
    },
  ) {
    const response = await api.get(ENDPOINTS.PUTAWAY.SUMMARY, {
      params: {
        limit,
        offset,
        ...filters,
      },
    });
    return Array.isArray(response.data) ? response.data : [];
  }

  async getTasksByDocument(documentId: string) {
    const response = await api.get(
      ENDPOINTS.PUTAWAY.TASKS_BY_DOCUMENT(documentId),
    );
    return Array.isArray(response.data) ? response.data : [];
  }

  async syncTasks(limit: number = 50, offset: number = 0) {
    const response = await api.post(
      ENDPOINTS.PUTAWAY.SYNC_TASKS,
      null,
      {
        params: {limit, offset, printed_only: true},
      },
    );

    return response.data;
  }

  async getTask(taskId: string) {
    const response = await api.get(ENDPOINTS.PUTAWAY.TASK(taskId));
    return response.data;
  }

  async scan(
    taskId: string,
    data: {
      scan_type: string;
      scan_value: string;
    },
  ) {
    const response = await api.post(
      ENDPOINTS.PUTAWAY.SCAN(taskId),
      data,
    );

    return response.data;
  }

  async confirm(
    taskId: string,
    data: {
      destination_bin_id: string;
      storage_unit_id: string | null;
      confirmed_qty: number;
    },
  ) {
    const response = await api.post(
      ENDPOINTS.PUTAWAY.CONFIRM(taskId),
      data,
    );

    return response.data;
  }

  async unscan(
    taskId: string,
    serialCode: string,
  ) {
    const response = await api.post(
      ENDPOINTS.PUTAWAY.UNSCAN(taskId),
      {
        scan_type: 'SERIAL_QR',
        scan_value: serialCode,
      },
    );

    return response.data;
  }
}

export default new PutawayService();
