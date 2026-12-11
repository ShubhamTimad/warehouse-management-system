import {api} from './config';
import {ENDPOINTS} from './endpoints';

export type EmptyBinItem = {
  bin_id: string;
  bin_code: string;
  bin_name?: string | null;
  rack_id?: string | null;
  rack_code?: string | null;
  rack_name?: string | null;
  storage_location_id: string;
  storage_location_code: string;
  storage_location_name?: string | null;
  warehouse_id: string;
  warehouse_code: string;
  warehouse_name?: string | null;
  plant_id: number;
  plant_code: string;
  plant_name?: string | null;
};

export type EmptyBinListFilters = {
  search?: string;
  rack_code?: string;
  storage_location_code?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
};

class EmptyBinService {
  async getEmptyBins(limit: number = 500): Promise<EmptyBinItem[]> {
    const response = await api.get(
      ENDPOINTS.EMPTY_BIN.LIST,
      { params: { limit } },
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  async getEmptyBinsPage(
    limit: number = 20,
    offset: number = 0,
    filters?: EmptyBinListFilters,
  ): Promise<EmptyBinItem[]> {
    const params: Record<string, string | number> = { limit, offset };
    if (filters?.search && filters.search.trim()) {
      params.search = filters.search.trim();
    }
    if (filters?.rack_code && filters.rack_code.trim()) {
      params.rack_code = filters.rack_code.trim();
    }
    if (
      filters?.storage_location_code &&
      filters.storage_location_code.trim()
    ) {
      params.storage_location_code = filters.storage_location_code.trim();
    }
    if (filters?.sort_by) {
      params.sort_by = filters.sort_by;
    }
    if (filters?.sort_order) {
      params.sort_order = filters.sort_order;
    }
    const response = await api.get(ENDPOINTS.EMPTY_BIN.LIST, { params });
    return Array.isArray(response.data) ? response.data : [];
  }
}

export default new EmptyBinService();