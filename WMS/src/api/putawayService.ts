import {api} from './config';
import {ENDPOINTS} from './endpoints';

class PutawayService {
  // Sync Putaway Tasks
  async syncTasks(limit: number = 500) {
    const response = await api.post(
      ENDPOINTS.PUTAWAY.SYNC_TASKS,
      null,
      {
        params: {limit},
      },
    );

    return response.data;
  }

  // Scan Material QR / Destination Bin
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

  // Confirm Putaway Task
  async confirm(
    taskId: string,
    data: {
      destination_bin_id: string;
      storage_unit_id: string;
      confirmed_qty: number;
    },
  ) {
    const response = await api.post(
      ENDPOINTS.PUTAWAY.CONFIRM(taskId),
      data,
    );

    return response.data;
  }
}

export default new PutawayService();