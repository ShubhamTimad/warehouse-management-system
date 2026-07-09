import {api} from './config';
import {ENDPOINTS} from './endpoints';

export type InventoryQuant = {
  id: string;
  material_code: string;
  material_name: string;
  available_qty: string | number;
  uom: string;
  batch_code?: string | null;
  su_no?: string | null;
  bin_code?: string | null;
  warehouse_code?: string | null;
  plant_code?: string | null;
  storage_location_code?: string | null;
};

export type BinTransferResult = {
  transaction_no: string;
  from_bin_code: string;
  to_bin_code: string;
  material_code: string;
  material_name: string;
  quantity: string;
  uom: string;
  batch_code?: string | null;
  su_no?: string | null;
  warehouse_code?: string | null;
  plant_code?: string | null;
  posted_at: string;
};

export type EmptyBin = {
  bin_id: string;
  bin_code: string;
  bin_name?: string | null;
  warehouse_code?: string | null;
  plant_code?: string | null;
  storage_location_code?: string | null;
  storage_type_code?: string | null;
};

class BinTransferService {
  async loadSourceQuants(binCode: string): Promise<InventoryQuant[]> {
    const response = await api.get(ENDPOINTS.INVENTORY.QUANTS, {
      params: {
        bin_code: binCode.trim().toUpperCase(),
        only_positive: true,
        limit: 200,
      },
    });

    return Array.isArray(response.data) ? response.data : [];
  }

  async getEmptyBins(): Promise<EmptyBin[]> {
    const response = await api.get(ENDPOINTS.EMPTY_BIN.LIST);
    return Array.isArray(response.data) ? response.data : [];
  }

  async executeTransfer(payload: {
    from_bin_code: string;
    to_bin_code: string;
    material_code: string;
    quantity: number | string;
    uom: string;
    batch_code?: string | null;
    su_no?: string | null;
    movement_code?: string;
    remarks?: string;
  }): Promise<BinTransferResult> {
    const response = await api.post(
      ENDPOINTS.BIN_TRANSFER.EXECUTE,
      {
        from_bin_code: payload.from_bin_code.trim().toUpperCase(),
        to_bin_code: payload.to_bin_code.trim().toUpperCase(),
        material_code: payload.material_code.trim().toUpperCase(),
        quantity: Number(payload.quantity),
        uom: payload.uom,
        batch_code: payload.batch_code ?? null,
        su_no: payload.su_no ?? null,
        movement_code: payload.movement_code ?? 'WMSD-311',
        remarks: payload.remarks ?? '',
      },
    );

    return response.data;
  }
}

export default new BinTransferService();
