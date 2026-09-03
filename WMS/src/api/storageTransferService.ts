import {api} from './config';
import {ENDPOINTS} from './endpoints';
import type {EmptyBin, InventoryQuant, SerialLookupResult, TransferItem} from './binTransferService';

export type BinLookup = {
  id: string;
  bin_code: string;
  bin_name: string;
  plant_code: string | null;
  warehouse_code: string | null;
  storage_location_code: string | null;
  storage_type_code: string | null;
};

export type StorageLocationItem = {
  id?: string;
  code?: string;
  storage_location_code?: string;
  name?: string;
  storage_location_name?: string;
  plant_code?: string | null;
  warehouse_code?: string | null;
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
  total_transferred_items?: number;
  from_bin_code?: string;
  to_bin_code?: string;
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

  async loadSourceSerials(binCode: string): Promise<any[]> {
    try {
      const response = await api.get('/warehouse/serials', {
        params: {
          bin_code: binCode.trim().toUpperCase(),
          limit: 200,
        },
      });
      return Array.isArray(response.data) ? response.data : [];
    } catch {
      return [];
    }
  }

  async lookupSerial(serialNumber: string): Promise<SerialLookupResult> {
    try {
      const response = await api.get('/warehouse/serials', {
        params: {
          search: serialNumber.trim().toUpperCase(),
          limit: 5,
        },
      });
      const items = Array.isArray(response.data) ? response.data : [];
      if (items.length > 0) {
        const match =
          items.find(
            (s: any) =>
              (s.serial_no || s.serial_number)?.toUpperCase() ===
              serialNumber.trim().toUpperCase(),
          ) || items[0];
        return {
          found: true,
          serial_number: match.serial_no || match.serial_number,
          material_code: match.material_code,
          bin_code: match.current_bin_code || match.bin_code || 'Unassigned',
          batch_code: match.batch_code,
          status: match.status,
        };
      }
      return {found: false, serial_number: serialNumber};
    } catch {
      return {found: false, serial_number: serialNumber};
    }
  }

  async getEmptyBins(limit: number = 500): Promise<EmptyBin[]> {
    try {
      const response = await api.get('/warehouse/inventory/empty-bins', {
        params: {limit},
      });
      return Array.isArray(response.data) ? response.data : [];
    } catch {
      return [];
    }
  }

  async getStorageLocations(): Promise<StorageLocationItem[]> {
    try {
      const response = await api.get('/admin/storage-locations', {
        params: {limit: 200},
      });
      return Array.isArray(response.data) ? response.data : [];
    } catch {
      return [];
    }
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

  async confirmTransfer(documentId: string, remarks?: string, serialNumbers?: string[]) {
    const response = await api.post(
      ENDPOINTS.STORAGE_LOCATION_TRANSFER.CONFIRM(documentId),
      {
        item_ids: [],
        remarks:
          remarks ??
          'Storage Location Transfer completed via Mobile',
        serial_numbers: serialNumbers ?? [],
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
    serial_numbers?: string[];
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
    await this.confirmTransfer(createdDocument.id, payload.remarks, payload.serial_numbers);
    return createdDocument;
  }
}

export default new StorageLocationTransferService();
