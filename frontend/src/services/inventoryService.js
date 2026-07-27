import { api } from "@/lib/api";

export const inventoryService = {
  getDashboardSummary: async () => {
    return api.get("/dashboard/summary", { auth: true });
  },
  getEmptyBins: async (limit = 100) => {
    return api.get(`/warehouse/inventory/empty-bins?limit=${limit}`, { auth: true });
  },
  getInventoryQuants: async (limit = 100) => {
    return api.get(`/warehouse/inventory/quants?limit=${limit}`, { auth: true });
  },
};
