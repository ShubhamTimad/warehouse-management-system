import {api} from './config';
import {ENDPOINTS} from './endpoints';
import type {InventoryQuant} from './binTransferService';

export type BinLookup = {
  id: string;
  bin_code: string;
  bin_name: string;
  plant_code: string | null;
  warehouse_code: string | null;
  storage_location_code: string | null;
  storage_type_code: string | null;
};

export type ScanValidationResult = {
  valid: boolean;
  message: string;
  matched_entity?: {
    type: string;
    id: string;
    code: string;
    description?: string | null;
  } | null;
};

export type StorageTransferResult = {
  id: string;
  document_no: string;
  status: string;
};

class StorageLocationTransferService {
  async loadStock(binCode: string): Promise<InventoryQuant[]> {
    const response = await api.get(
      ENDPOINTS.STORAGE_LOCATION_TRANSFER.STOCK,
      {
        params: {
          bin_code: binCode.trim().toUpperCase(),
          only_positive: true,
          limit: 200,
        },
      },
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  async lookupBin(binCode: string): Promise<BinLookup> {
    const response = await api.get(
      ENDPOINTS.WAREHOUSE_UTILS.BIN_LOOKUP(
        encodeURIComponent(binCode.trim().toUpperCase()),
      ),
    );

    return response.data;
  }

  async validateScan(
    scanType: string,
    scanValue: string,
  ): Promise<ScanValidationResult> {
    const response = await api.post(
      ENDPOINTS.WAREHOUSE_UTILS.VALIDATE_SCAN,
      {
        process_type: 'STORAGE_LOCATION_TRANSFER',
        scan_type: scanType,
        scan_value: scanValue,
      },
    );

    return response.data;
  }

  async createTransfer(payload: {
    source_storage_location_code: string;
    destination_storage_location_code: string;
    source_warehouse_code?: string | null;
    destination_warehouse_code?: string | null;
    movement_code?: string;
    remarks?: string;
    items: Array<{
      material_code: string;
      quantity: number | string;
      uom: string;
      from_bin_code: string;
      to_bin_code: string;
      batch_code?: string | null;
      su_no?: string | null;
    }>;
  }) {
    const response = await api.post(
      ENDPOINTS.STORAGE_LOCATION_TRANSFER.CREATE,
      {
        source_storage_location_code:
          payload.source_storage_location_code,
        destination_storage_location_code:
          payload.destination_storage_location_code,
        source_warehouse_code:
          payload.source_warehouse_code ?? undefined,
        destination_warehouse_code:
          payload.destination_warehouse_code ?? undefined,
        movement_code: payload.movement_code ?? 'WMSD-311',
        remarks:
          payload.remarks ??
          'Storage Location Transfer via Mobile',
        items: payload.items,
      },
    );

    return response.data;
  }

  async confirmTransfer(documentId: string, remarks?: string) {
    const response = await api.post(
      ENDPOINTS.STORAGE_LOCATION_TRANSFER.CONFIRM(documentId),
      {
        item_ids: [],
        remarks:
          remarks ??
          'Storage Location Transfer completed via Mobile',
      },
    );

    return response.data;
  }

  async executeTransfer(payload: {
    source_storage_location_code: string;
    destination_storage_location_code: string;
    source_warehouse_code?: string | null;
    destination_warehouse_code?: string | null;
    movement_code?: string;
    remarks?: string;
    items: Array<{
      material_code: string;
      quantity: number | string;
      uom: string;
      from_bin_code: string;
      to_bin_code: string;
      batch_code?: string | null;
      su_no?: string | null;
    }>;
  }): Promise<StorageTransferResult> {
    const createdDocument = await this.createTransfer(payload);
    await this.confirmTransfer(createdDocument.id, payload.remarks);
    return createdDocument;
  }
}

export default new StorageLocationTransferService();
