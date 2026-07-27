import { api } from "@/lib/api";

export const transferService = {
  getPlantTransfers: async (limit = 100) => {
    return api.get(`/warehouse/transfers/plant-to-plant?limit=${limit}`, { auth: true });
  },
  getPlantTransferItems: async (documentId) => {
    return api.get(`/warehouse/transfers/plant-to-plant/${documentId}/items`, { auth: true });
  },
  executeBinTransfer: async (payload) => {
    return api.post("/warehouse/transfers/bin-to-bin/execute", payload, { auth: true });
  },
  executeStorageLocationTransfer: async (payload) => {
    return api.post("/warehouse/transfers/storage-location-to-storage-location", payload, { auth: true });
  },
  executePlantTransfer: async (payload) => {
    return api.post("/warehouse/transfers/plant-to-plant", payload, { auth: true });
  },
  createPlantTransfer: async (payload) => {
    return api.post("/warehouse/transfers/plant-to-plant", payload, { auth: true });
  },
};
