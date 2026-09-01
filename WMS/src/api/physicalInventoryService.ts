import {api} from './config';
import {ENDPOINTS} from './endpoints';

export type PhysicalInventoryDocument = {
  id: string;
  pi_no: string;
  plant_id: number;
  plant_code?: string | null;
  plant_name?: string | null;
  warehouse_id: string;
  warehouse_code?: string | null;
  warehouse_name?: string | null;
  status:
    | 'DRAFT'
    | 'COUNTING'
    | 'RECOUNT_REQUIRED'
    | 'PENDING_APPROVAL'
    | 'APPROVED'
    | 'POSTED'
    | 'COMPLETED'
    | 'CANCELLED';
  freeze_book_qty: boolean;
  count_due_date?: string | null;
  created_by_user_id?: number | null;
  created_by_name?: string | null;
  verified_by_user_id?: number | null;
  verified_by_name?: string | null;
  approved_by_user_id?: number | null;
  approved_by_name?: string | null;
  approved_at?: string | null;
  rejected_by_user_id?: number | null;
  rejected_by_name?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  posted_by_user_id?: number | null;
  posted_by_name?: string | null;
  posted_at?: string | null;
  remarks?: string | null;
  item_count: number;
  counted_item_count: number;
  verified_item_count: number;
  difference_item_count: number;
  recount_required_item_count: number;
  recounted_item_count: number;
  created_at: string;
  updated_at: string;
};

export type PhysicalInventoryItem = {
  id: string;
  document_id: string;
  pi_no: string;
  bin_id: string;
  bin_code: string;
  material_id: string;
  material_code: string;
  material_name: string;
  batch_id?: string | null;
  batch_code?: string | null;
  storage_unit_id?: string | null;
  su_no?: string | null;
  book_qty: number | string;
  system_quantity: number | string;
  first_physical_quantity?: number | string | null;
  recount_quantity?: number | string | null;
  final_physical_quantity?: number | string | null;
  difference?: number | string | null;
  counted_qty?: number | string | null;
  variance_qty?: number | string | null;
  uom: string;
  barcode?: string | null;
  recount_required: boolean;
  recount_status: string;
  is_discrepancy: boolean;
  is_serial_managed: boolean;
  is_batch_managed: boolean;
  system_serials?: string[];
  counted_serials?: string[];
  missing_serials?: string[];
  count_status: string;
  count_history?: any[];
  counted_by_user_id?: number | null;
  counted_by_name?: string | null;
  counted_at?: string | null;
  remarks?: string | null;
};

export type PhysicalInventoryRecountScanBinResponse = {
  bin_id: string;
  bin_code: string;
  total_recount_items: number;
  completed_recount_items: number;
  materials: PhysicalInventoryItem[];
};

class PhysicalInventoryService {
  async listDocuments(params?: {
    status?: string;
    plant_id?: number;
    warehouse_id?: string;
    limit?: number;
  }): Promise<PhysicalInventoryDocument[]> {
    const cleanParams: any = {limit: params?.limit || 200};
    if (params?.status && params.status !== 'ALL') {
      cleanParams.status = params.status;
    }
    if (params?.plant_id) {
      cleanParams.plant_id = params.plant_id;
    }
    if (params?.warehouse_id) {
      cleanParams.warehouse_id = params.warehouse_id;
    }

    const response = await api.get(ENDPOINTS.PHYSICAL_INVENTORY.DOCUMENTS, {
      params: cleanParams,
    });
    return Array.isArray(response.data) ? response.data : [];
  }

  async getDocument(documentId: string): Promise<PhysicalInventoryDocument> {
    const response = await api.get(ENDPOINTS.PHYSICAL_INVENTORY.DOCUMENT(documentId));
    return response.data;
  }

  async listDocumentItems(documentId: string): Promise<PhysicalInventoryItem[]> {
    const response = await api.get(ENDPOINTS.PHYSICAL_INVENTORY.ITEMS(documentId));
    return Array.isArray(response.data) ? response.data : [];
  }

  async createDocument(payload: {
    pi_no?: string;
    plant_id: number;
    warehouse_id: string;
    bin_ids?: string[];
    storage_location_id?: string;
    freeze_book_qty?: boolean;
    count_due_date?: string;
    remarks?: string;
  }): Promise<PhysicalInventoryDocument> {
    const response = await api.post(ENDPOINTS.PHYSICAL_INVENTORY.DOCUMENTS, payload);
    return response.data;
  }

  async generateItems(documentId: string): Promise<PhysicalInventoryItem[]> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.GENERATE_ITEMS(documentId),
    );
    return Array.isArray(response.data) ? response.data : [];
  }

  async startCounting(documentId: string): Promise<PhysicalInventoryDocument> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.START_COUNTING(documentId),
    );
    return response.data;
  }

  async saveCounts(
    documentId: string,
    payload: {
      items: Array<{
        item_id: string;
        first_physical_quantity: number;
        counted_serials?: string[];
        remarks?: string;
      }>;
    },
  ): Promise<PhysicalInventoryDocument> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.SAVE_COUNTS(documentId),
      payload,
    );
    return response.data;
  }

  async countItem(
    itemId: string,
    payload: {
      counted_qty: number;
      remarks?: string;
    },
  ): Promise<PhysicalInventoryItem> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.COUNT_ITEM(itemId),
      payload,
    );
    return response.data;
  }

  async recountScanBin(
    documentId: string,
    binCode: string,
  ): Promise<PhysicalInventoryRecountScanBinResponse> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.RECOUNT_SCAN_BIN(documentId),
      {bin_code: binCode.trim().toUpperCase()},
    );
    return response.data;
  }

  async recountScanMaterial(
    documentId: string,
    payload: {
      bin_id: string;
      material_code_or_barcode: string;
    },
  ): Promise<PhysicalInventoryItem> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.RECOUNT_SCAN_MATERIAL(documentId),
      payload,
    );
    return response.data;
  }

  async saveRecount(
    documentId: string,
    payload: {
      item_id: string;
      recount_quantity: number;
      recounted_serials?: string[];
      remarks?: string;
    },
  ): Promise<PhysicalInventoryItem> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.RECOUNT_SAVE(documentId),
      payload,
    );
    return response.data;
  }

  async recountCompleteBin(
    documentId: string,
    binId: string,
  ): Promise<PhysicalInventoryDocument> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.RECOUNT_COMPLETE_BIN(documentId),
      {bin_id: binId},
    );
    return response.data;
  }

  async recordDiscrepancy(
    documentId: string,
    payload: {
      bin_id: string;
      material_code: string;
      physical_quantity: number;
      remarks?: string;
    },
  ): Promise<PhysicalInventoryItem> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.DISCREPANCY(documentId),
      payload,
    );
    return response.data;
  }

  async submitForApproval(documentId: string): Promise<PhysicalInventoryDocument> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.SUBMIT_FOR_APPROVAL(documentId),
    );
    return response.data;
  }

  async approve(
    documentId: string,
    payload?: {remarks?: string},
  ): Promise<PhysicalInventoryDocument> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.APPROVE(documentId),
      payload || {},
    );
    return response.data;
  }

  async reject(
    documentId: string,
    payload: {reason: string},
  ): Promise<PhysicalInventoryDocument> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.REJECT(documentId),
      payload,
    );
    return response.data;
  }

  async postAdjustment(
    documentId: string,
    payload?: {remarks?: string},
  ): Promise<PhysicalInventoryDocument> {
    const response = await api.post(
      ENDPOINTS.PHYSICAL_INVENTORY.POST_ADJUSTMENT(documentId),
      payload || {},
    );
    return response.data;
  }

  async getFormOptions(): Promise<any> {
    const response = await api.get(ENDPOINTS.PHYSICAL_INVENTORY.OPTIONS);
    return response.data;
  }
}

export default new PhysicalInventoryService();
