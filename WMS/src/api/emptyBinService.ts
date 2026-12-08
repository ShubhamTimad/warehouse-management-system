import {api} from './config';
import {ENDPOINTS} from './endpoints';

class EmptyBinService {
  async getEmptyBins(limit: number = 500) {
    const response = await api.get(
      ENDPOINTS.EMPTY_BIN.LIST,
      { params: { limit } },
    );

    return response.data;
  }
}

export default new EmptyBinService();