import { api } from "@/lib/api";

export const inventoryService = {
  getDashboardSummary: async () => {
    return api.get("/dashboard/summary", { auth: true });
  },
  getEmptyBins: async (limit = 2000) => {
    return api.get(`/warehouse/inventory/empty-bins?limit=${limit}`, { auth: true });
  },
  getInventoryQuants: async (limit = 1000, { onlyPositive = true } = {}) => {
    const params = new URLSearchParams({
      limit: String(limit),
      only_positive: onlyPositive ? "true" : "false",
    });
    return api.get(`/warehouse/inventory/quants?${params.toString()}`, { auth: true });
  },
};
