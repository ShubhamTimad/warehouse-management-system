import {api} from './config';
import {ENDPOINTS} from './endpoints';

export type PhysicalScanLine = {
  id: string;
  session_id: string;
  bin_code: string;
  material_code: string;
  material_name?: string | null;
  uom: string;
  quantity: string | number;
  serial_number?: string | null;
  scanned_at: string;
  scanned_by_user_id?: number | null;
};

export type PhysicalScanSession = {
  id: string;
  session_no: string;
  warehouse_code: string;
  plant_code?: string | null;
  status: string;
  remarks?: string | null;
  started_at: string;
  completed_at?: string | null;
  created_by_user_id?: number | null;
  line_count: number;
  assigned_bins?: string[];
  lines: PhysicalScanLine[];
  created_at: string;
  updated_at: string;
};

export type BinMaterial = {
  material_code: string;
  material_name: string;
  uom: string;
  is_serial_managed: boolean;
  available_qty: number;
};

function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }
  if (data && typeof data === 'object' && Array.isArray((data as any).items)) {
    return (data as any).items as T[];
  }
  return [];
}

class PhysicalScanService {
  async listSessions(params?: {
    warehouse_code?: string;
    status?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
    limit?: number;
    offset?: number;
  }): Promise<PhysicalScanSession[]> {
    const query: Record<string, string | number> = {
      limit: params?.limit ?? 20,
      offset: params?.offset ?? 0,
    };
    if (params?.warehouse_code) {
      query.warehouse_code = params.warehouse_code;
    }
    if (params?.status) {
      query.status = params.status;
    }
    if (params?.search && params.search.trim()) {
      query.search = params.search.trim();
    }
    if (params?.date_from) {
      query.from = params.date_from;
    }
    if (params?.date_to) {
      query.to = params.date_to;
    }
    const response = await api.get(ENDPOINTS.PHYSICAL_SCAN.SESSIONS, {
      params: query,
    });
    return asList<PhysicalScanSession>(response.data);
  }

  async createSession(payload: {
    warehouse_code: string;
    plant_code?: string | null;
    remarks?: string | null;
  }): Promise<PhysicalScanSession> {
    const response = await api.post(ENDPOINTS.PHYSICAL_SCAN.SESSIONS, payload);
    return response.data;
  }

  async getSession(sessionId: string): Promise<PhysicalScanSession> {
    const response = await api.get(ENDPOINTS.PHYSICAL_SCAN.SESSION(sessionId));
    return response.data;
  }

  async getReport(sessionId: string): Promise<PhysicalScanSession> {
    const response = await api.get(ENDPOINTS.PHYSICAL_SCAN.REPORT(sessionId));
    return response.data;
  }

  async addLine(
    sessionId: string,
    payload: {
      bin_code: string;
      material_code: string;
      material_name?: string | null;
      uom?: string;
      quantity?: number | string;
      serial_number?: string | null;
    },
  ): Promise<PhysicalScanSession> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_SCAN.LINES(sessionId),
      payload,
    );
    return response.data;
  }

  async updateLine(
    sessionId: string,
    lineId: string,
    quantity: number | string,
  ): Promise<PhysicalScanSession> {
    const response = await api.patch(
      ENDPOINTS.PHYSICAL_SCAN.LINE(sessionId, lineId),
      {quantity},
    );
    return response.data;
  }

  async deleteLine(
    sessionId: string,
    lineId: string,
  ): Promise<PhysicalScanSession> {
    const response = await api.delete(
      ENDPOINTS.PHYSICAL_SCAN.LINE(sessionId, lineId),
    );
    return response.data;
  }

  async completeSession(sessionId: string): Promise<PhysicalScanSession> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_SCAN.COMPLETE(sessionId),
    );
    return response.data;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await api.delete(ENDPOINTS.PHYSICAL_SCAN.SESSION(sessionId));
  }

  async listStorageLocations(warehouseId?: string | number | null) {
    const response = await api.get(ENDPOINTS.ADMIN.STORAGE_LOCATIONS, {
      params: {
        warehouse_id: warehouseId || undefined,
        limit: 500,
        is_active: true,
      },
    });
    return asList<any>(response.data);
  }

  async listWarehouses() {
    const response = await api.get(ENDPOINTS.ADMIN.WAREHOUSES, {
      params: {limit: 200},
    });
    return asList<any>(response.data);
  }

  async getFormOptions() {
    const response = await api.get(ENDPOINTS.PHYSICAL_INVENTORY.OPTIONS);
    return response.data;
  }

  async listQuants(params: Record<string, string | number | boolean | undefined>) {
    const response = await api.get(ENDPOINTS.INVENTORY.QUANTS, {params});
    return asList<any>(response.data);
  }

  async searchMaterials(search: string, limit = 20) {
    const response = await api.get(ENDPOINTS.MATERIALS.LIST, {
      params: {search, limit},
    });
    return asList<any>(response.data);
  }

  async searchSerials(search: string, limit = 20) {
    const response = await api.get(ENDPOINTS.SERIALS.LIST, {
      params: {search, limit},
    });
    return asList<any>(response.data);
  }

  async resolveWarehouseId(warehouseCode: string): Promise<string | null> {
    const code = warehouseCode.trim().toUpperCase();
    if (!code) {
      return null;
    }

    try {
      const opts = await this.getFormOptions();
      const warehouses = asList<any>(opts?.warehouses ?? opts?.items ?? opts);
      const match = warehouses.find(
        (w: any) =>
          String(w.warehouse_code || w.code || '')
            .trim()
            .toUpperCase() === code,
      );
      if (match?.id || match?.warehouse_id) {
        return String(match.id || match.warehouse_id);
      }
    } catch {
      // fall through
    }

    const warehouses = await this.listWarehouses();
    const match = warehouses.find(
      (w: any) =>
        String(w.warehouse_code || w.code || '')
          .trim()
          .toUpperCase() === code,
    );
    return match?.id ? String(match.id) : null;
  }

  aggregateBinMaterials(quants: any[]): BinMaterial[] {
    const map = new Map<string, BinMaterial>();
    quants.forEach(q => {
      const code = String(q.material_code || '')
        .trim()
        .toUpperCase();
      if (!code) {
        return;
      }
      const qtyNum =
        Number(q.available_qty || 0) +
        Number(q.allocated_qty || 0) +
        Number(q.blocked_qty || 0);
      const existing = map.get(code);
      if (existing) {
        existing.available_qty += qtyNum;
        return;
      }
      map.set(code, {
        material_code: code,
        material_name: q.material_name || code,
        uom: q.uom || 'EA',
        is_serial_managed: Boolean(q.is_serial_managed),
        available_qty: qtyNum,
      });
    });
    return Array.from(map.values());
  }
}

export default new PhysicalScanService();
