import {api} from './config';
import {ENDPOINTS} from './endpoints';

class PutawayService {
  // Pending Putaway List
  async getPending(params?: {
    warehouse_id?: string;
    material_code?: string;
    limit?: number;
  }) {
    const response = await api.get(
      ENDPOINTS.PUTAWAY.PENDING,
      {
        params,
      },
    );

    return response.data;
  }

  // Confirm Putaway
  async confirm(taskId: string, data: {
    destination_bin_id: string;
    storage_unit_id: string;
    confirmed_qty: number;
  }) {
    const response = await api.post(
      `${ENDPOINTS.PUTAWAY.TASKS}/${taskId}/confirm`,
      data,
    );

    return response.data;
  }
}

export default new PutawayService();