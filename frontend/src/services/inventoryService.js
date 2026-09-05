import { api } from "@/lib/api";

export const inventoryService = {
  getDashboardSummary: async () => {
    return api.get("/dashboard/summary", { auth: true });
  },
  getEmptyBins: async (limitOrParams = 200) => {
    const params =
      typeof limitOrParams === "object" && limitOrParams !== null
        ? { limit: 200, ...limitOrParams }
        : { limit: limitOrParams };
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        query.set(key, String(value));
      }
    });
    return api.get(`/warehouse/inventory/empty-bins?${query.toString()}`, {
      auth: true,
    });
  },
  getInventoryQuants: async (limitOrParams = 300, options = {}) => {
    const params =
      typeof limitOrParams === "object" && limitOrParams !== null
        ? {
            limit: 300,
            only_positive: true,
            ...limitOrParams,
          }
        : {
            limit: limitOrParams,
            only_positive: options.onlyPositive !== false,
            warehouse_code: options.warehouseCode,
            warehouse_id: options.warehouseId,
          };
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || String(value).trim() === "") {
        return;
      }
      if (typeof value === "boolean") {
        query.set(key, value ? "true" : "false");
        return;
      }
      query.set(key, String(value));
    });
    return api.get(`/warehouse/inventory/quants?${query.toString()}`, {
      auth: true,
    });
  },
};
