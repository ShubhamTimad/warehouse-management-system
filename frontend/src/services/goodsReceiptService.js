import { api } from "@/lib/api";

export const goodsReceiptService = {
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
