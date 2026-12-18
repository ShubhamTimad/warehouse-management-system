import { api } from "@/lib/api";

const DEFAULT_PAGE_SIZE = 20;

export const goodsReceiptService = {
  /** Server-paginated GR list. Prefer this over the legacy limit-only helper. */
  getGoodsReceiptsPage: async ({
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
    warehouseId,
    documentNo,
    status,
  } = {}) => {
    const params = new URLSearchParams({
      page: String(Math.max(1, page)),
      page_size: String(Math.min(500, Math.max(1, pageSize))),
    });
    if (warehouseId) params.set("warehouse_id", String(warehouseId));
    if (documentNo) params.set("document_no", String(documentNo).trim());
    if (status) params.set("status", String(status).trim());
    return api.getPage(`/warehouse/goods-receipts?${params.toString()}`, { auth: true });
  },

  getGoodsReceipts: async ({ limit } = {}) => {
    return api.get(`/warehouse/goods-receipts?limit=${limit ?? 100}`, { auth: true });
  },
  getGoodsReceiptItems: async (documentId) => {
    return api.get(`/warehouse/goods-receipts/${documentId}/items`, { auth: true });
  },
  getPlants: async () => {
    return api.get("/admin/plants", { auth: true });
  },
  getWarehouses: async () => {
    return api.get("/warehouse/master/warehouses", { auth: true });
  },
  getSuppliers: async () => {
    return api.get("/warehouse/master/suppliers", { auth: true });
  },
  getMaterials: async () => {
    return api.get("/warehouse/materials?limit=500", { auth: true });
  },
  listMaterials: async () => {
    return api.get("/warehouse/materials?limit=500", { auth: true });
  },
};

export const GOODS_RECEIPT_LIST_PAGE_SIZE = DEFAULT_PAGE_SIZE;
