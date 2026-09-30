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
  is_serial_managed?: boolean;
};

export type BinTransferResult = {
  transaction_no: string;
  from_bin_code: string;
  to_bin_code: string;
  material_code: string;
  material_name: string;
  quantity: string | number;
  uom: string;
  batch_code?: string | null;
  su_no?: string | null;
  warehouse_code?: string | null;
  plant_code?: string | null;
  posted_at: string;
};

export type BinTransferBatchResult = {
  total_transferred_items: number;
  from_bin_code: string;
  to_bin_code: string;
  transactions: BinTransferResult[];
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

export type TransferItem = {
  id: string;
  quant_id: string;
  material_code: string;
  material_name: string;
  batch_code?: string | null;
  su_no?: string | null;
  serial_number?: string | null;
  serial_numbers?: string[];
  from_bin_code: string;
  available_qty: number;
  transfer_qty: number;
  uom: string;
  is_serial_managed?: boolean;
  is_verified?: boolean;
};

export type SerialLookupResult = {
  found: boolean;
  serial_number: string;
  material_code?: string;
  bin_code?: string;
  batch_code?: string;
  status?: string;
  message?: string;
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

  async loadSourceSerials(binCode: string): Promise<any[]> {
    const clean = binCode.trim().toUpperCase();
    try {
      const response = await api.get(ENDPOINTS.SERIALS.LIST, {
        params: {
          bin_code: clean,
          limit: 500,
        },
      });
      return Array.isArray(response.data) ? response.data : [];
    } catch (e) {
      console.log('Error loading source serials:', e);
      return [];
    }
  }

  async getEmptyBins(params?: {
    warehouse_id?: string;
    warehouse_code?: string;
    storage_location_id?: string;
    storage_location_code?: string;
    limit?: number;
  }): Promise<EmptyBin[]> {
    const response = await api.get(ENDPOINTS.EMPTY_BIN.LIST, { params });
    return Array.isArray(response.data) ? response.data : [];
  }

  async lookupBin(binCode: string): Promise<any> {
    const response = await api.get(
      ENDPOINTS.WAREHOUSE_UTILS.BIN_LOOKUP(
        encodeURIComponent(binCode.trim().toUpperCase()),
      ),
    );
    return response.data;
  }

  async lookupSerial(serialNo: string): Promise<SerialLookupResult> {
    const clean = serialNo.trim().toUpperCase();
    try {
      const response = await api.get(ENDPOINTS.SERIALS.LIST, {
        params: {
          search: clean,
          limit: 5,
        },
      });

      const list = Array.isArray(response.data) ? response.data : [];
      if (list.length > 0) {
        const match =
          list.find(
            (s: any) =>
              (s.serial_no || s.serial_number) &&
              String(s.serial_no || s.serial_number).trim().toUpperCase() === clean,
          ) || list[0];

        return {
          found: true,
          serial_number: match.serial_no || match.serial_number || clean,
          material_code: match.material_code || '-',
          bin_code: match.current_bin_code || match.bin_code || 'Unassigned',
          batch_code: match.batch_code || '-',
          status: match.status || 'STORED',
        };
      }
    } catch (e) {
      console.log('Serial lookup error:', e);
    }

    return {
      found: false,
      serial_number: clean,
      message: `Serial '${clean}' was not found in warehouse records.`,
    };
  }

  async executeTransfer(payload: {
    from_bin_code: string;
    to_bin_code: string;
    material_code: string;
    quantity: number | string;
    uom: string;
    batch_code?: string | null;
    su_no?: string | null;
    quant_id?: string | null;
    serial_number?: string | null;
    serial_numbers?: string[];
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
        quant_id: payload.quant_id ?? null,
        serial_number: payload.serial_number ?? null,
        serial_numbers: payload.serial_numbers ?? null,
        movement_code: payload.movement_code ?? 'WMSD-311',
        remarks: payload.remarks ?? '',
      },
    );

    return response.data;
  }

  async executeBatchTransfer(payload: {
    from_bin_code: string;
    to_bin_code: string;
    movement_code?: string;
    remarks?: string;
    items: Array<{
      material_code: string;
      quantity: number;
      uom: string;
      batch_code?: string | null;
      su_no?: string | null;
      quant_id?: string | null;
      serial_number?: string | null;
      serial_numbers?: string[];
    }>;
  }): Promise<BinTransferBatchResult> {
    const response = await api.post(
      ENDPOINTS.BIN_TRANSFER.BATCH_EXECUTE,
      {
        from_bin_code: payload.from_bin_code.trim().toUpperCase(),
        to_bin_code: payload.to_bin_code.trim().toUpperCase(),
        movement_code: payload.movement_code ?? 'WMSD-311',
        remarks: payload.remarks ?? 'Bin transfer from mobile app',
        items: payload.items,
      },
    );

    return response.data;
  }

  async saveDraft(payload: {
    transaction_type: string;
    status: string;
    source_bin_code?: string;
    destination_bin_code?: string;
    material_code?: string;
    quantity?: number;
    current_step?: string;
  }): Promise<any> {
    const response = await api.post(ENDPOINTS.DRAFTS.SAVE, payload);
    return response.data;
  }
}

export default new BinTransferService();
