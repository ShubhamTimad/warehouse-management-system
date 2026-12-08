import {api} from './config';
import {ENDPOINTS} from './endpoints';

class LabelService {
  // ==========================
  // Pending Print List
  // ==========================
  async getPendingPrint(limit: number = 200) {
    const response = await api.get(
      ENDPOINTS.LABEL.PENDING_PRINT,
      {
        params: {limit},
      },
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  // ==========================
  // Printed Labels List
  // ==========================
  async getLabels(params?: {
    label_no?: string;
    document_no?: string;
    material_code?: string;
    su_no?: string;
    limit?: number;
  }) {
    const response = await api.get(
      ENDPOINTS.LABEL.LIST,
      {
        params: {
          limit: 200,
          ...params,
        },
      },
    );

    return response.data;
  }

  // ==========================
  // Print Labels
  // ==========================
  async print(data: any) {
    const response = await api.post(
      ENDPOINTS.LABEL.PRINT,
      data,
    );

    return response.data;
  }

  // ==========================
  // Reprint Labels
  // ==========================
  async reprint(data: any) {
    const response = await api.post(
      ENDPOINTS.LABEL.REPRINT,
      data,
    );

    return response.data;
  }
}

export default new LabelService();