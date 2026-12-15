import { api } from './config';
import { ENDPOINTS } from './endpoints';

export type TransferOrderType =
  | 'BIN'
  | 'STORAGE_LOCATION'
  | 'WAREHOUSE'
  | 'PLANT';

export type TransferOrderStatus =
  | 'DRAFT'
  | 'RELEASED'
  | 'IN_PROGRESS'
  | 'IN_TRANSIT'
  | 'COMPLETED'
  | 'CANCELLED';

export type TransferOrderLine = {
  id: string;
  material_code: string;
  quantity: string | number;
  uom: string;
  source_bin_code?: string | null;
  destination_bin_code?: string | null;
  executed_quantity?: string | number;
  scanned_quantity?: string | number;
  received_quantity?: string | number;
  remaining_quantity?: string | number;
  cancelled_quantity?: string | number;
};

export type TransferOrderScan = {
  id: string;
  order_item_id: string;
  material_code: string;
  quantity: string | number;
  uom: string;
  source_bin_code: string;
  destination_bin_code?: string | null;
  serial_numbers?: string[];
  quant_id?: string | null;
  batch_code?: string | null;
  su_no?: string | null;
  state: 'PENDING' | 'IN_TRANSIT' | 'COMPLETED';
};

export type TransferOrder = {
  id: string;
  order_no: string;
  transfer_type: TransferOrderType;
  status: TransferOrderStatus;
  source_warehouse_code: string;
  destination_warehouse_code?: string | null;
  destination_plant_code?: string | null;
  source_storage_location_code?: string | null;
  destination_storage_location_code?: string | null;
  external_reference_no?: string | null;
  remarks?: string | null;
  items: TransferOrderLine[];
  scans?: TransferOrderScan[];
  created_at: string;
  updated_at: string;
};

export type TransferOrderListParams = {
  transfer_type?: TransferOrderType;
  status?: TransferOrderStatus;
  limit?: number;
  offset?: number;
};

export type TransferOrderScanPayload = {
  request_id: string;
  order_item_id: string;
  material_code: string;
  quantity: string;
  source_bin_code: string;
  destination_bin_code?: string | null;
  quant_id?: string;
  batch_code?: string | null;
  su_no?: string | null;
  serial_numbers?: string[];
};

const WORKABLE_STATUSES: TransferOrderStatus[] = [
  'RELEASED',
  'IN_PROGRESS',
  'IN_TRANSIT',
];

class TransferOrderService {
  async listOrders(params: TransferOrderListParams = {}): Promise<TransferOrder[]> {
    const response = await api.get(ENDPOINTS.TRANSFER_ORDERS.LIST, {
      params: {
        transfer_type: params.transfer_type,
        status: params.status,
        limit: params.limit ?? 500,
        offset: params.offset ?? 0,
      },
    });
    return Array.isArray(response.data) ? response.data : [];
  }

  /**
   * Loads workable orders for a type (RELEASED / IN_PROGRESS / IN_TRANSIT).
   * Merges parallel status queries because the API accepts one status at a time.
   */
  async listWorkableOrders(
    transferType: TransferOrderType,
  ): Promise<TransferOrder[]> {
    const pages = await Promise.all(
      WORKABLE_STATUSES.map(status =>
        this.listOrders({
          transfer_type: transferType,
          status,
          limit: 500,
          offset: 0,
        }).catch(() => [] as TransferOrder[]),
      ),
    );

    const seen = new Set<string>();
    const merged: TransferOrder[] = [];
    for (const page of pages) {
      for (const row of page) {
        if (seen.has(row.id)) {
          continue;
        }
        seen.add(row.id);
        merged.push(row);
      }
    }
    return merged;
  }

  async getOrder(orderId: string): Promise<TransferOrder> {
    const response = await api.get(ENDPOINTS.TRANSFER_ORDERS.DETAIL(orderId));
    return response.data;
  }

  async scan(
    orderId: string,
    payload: TransferOrderScanPayload,
  ): Promise<TransferOrder> {
    const response = await api.post(
      ENDPOINTS.TRANSFER_ORDERS.SCAN(orderId),
      payload,
    );
    return response.data;
  }

  async confirm(
    orderId: string,
    requestId: string,
  ): Promise<TransferOrder> {
    const response = await api.post(ENDPOINTS.TRANSFER_ORDERS.CONFIRM(orderId), {
      request_id: requestId,
    });
    return response.data;
  }

  async dispatch(
    orderId: string,
    requestId: string,
  ): Promise<TransferOrder> {
    const response = await api.post(ENDPOINTS.TRANSFER_ORDERS.DISPATCH(orderId), {
      request_id: requestId,
    });
    return response.data;
  }

  async receive(
    orderId: string,
    payload: {
      request_id: string;
      scan_id: string;
      destination_bin_code: string;
    },
  ): Promise<TransferOrder> {
    const response = await api.post(
      ENDPOINTS.TRANSFER_ORDERS.RECEIVE(orderId),
      payload,
    );
    return response.data;
  }

  async deleteScan(orderId: string, scanId: string): Promise<TransferOrder> {
    const response = await api.delete(
      ENDPOINTS.TRANSFER_ORDERS.DELETE_SCAN(orderId, scanId),
    );
    return response.data;
  }
}

export function createTransferRequestId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export function lineOpenScanQuantity(line: TransferOrderLine): number {
  const remaining = Number(line.remaining_quantity ?? line.quantity ?? 0);
  const scanned = Number(line.scanned_quantity ?? 0);
  const open = remaining - scanned;
  return Number.isFinite(open) ? Math.max(0, open) : 0;
}

export default new TransferOrderService();
