import {api} from './config';
import {ENDPOINTS} from './endpoints';

class EmptyBinService {
  async getEmptyBins() {
    const response = await api.get(
      ENDPOINTS.EMPTY_BIN.LIST,
    );

    return response.data;
  }
}

export default new EmptyBinService();