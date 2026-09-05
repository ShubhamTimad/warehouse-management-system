import { api } from "@/lib/api";

export const transferService = {
  getPlantTransfers: async (limit = 100) => {
    return api.get(`/warehouse/transfers/plant-to-plant?limit=${limit}`, { auth: true });
  },
  getPlantTransferItems: async (documentId) => {
    return api.get(`/warehouse/transfers/plant-to-plant/${documentId}/items`, { auth: true });
  },
  getBinTransfers: async (limit = 200) => {
    return api.get(`/warehouse/transfers/bin-to-bin?limit=${limit}`, { auth: true });
  },
  getBinTransferItems: async (documentId) => {
    return api.get(`/warehouse/transfers/bin-to-bin/${documentId}/items`, { auth: true });
  },
  getStorageLocationTransfers: async (limit = 200) => {
    return api.get(
      `/warehouse/transfers/storage-location-to-storage-location?limit=${limit}`,
      { auth: true },
    );
  },
  getStorageLocationTransferItems: async (documentId) => {
    return api.get(
      `/warehouse/transfers/storage-location-to-storage-location/${documentId}/items`,
      { auth: true },
    );
  },
  executeBinTransfer: async (payload) => {
    return api.post("/warehouse/transfers/bin-to-bin/execute", payload, { auth: true });
  },
  executeStorageLocationTransfer: async (payload) => {
    let createBody = payload;
    if (!payload.items && payload.material_code) {
      createBody = {
        source_storage_location_code: payload.from_storage_location_code || payload.source_storage_location_code,
        destination_storage_location_code: payload.to_storage_location_code || payload.destination_storage_location_code,
        movement_code: payload.movement_code || "WMSD-311",
        remarks: payload.remarks || "Storage-location transfer",
        items: [
          {
            material_code: payload.material_code,
            quantity: payload.quantity,
            uom: payload.uom,
            from_bin_code: payload.from_bin_code,
            to_bin_code: payload.to_bin_code,
            batch_code: payload.batch_code || undefined,
            su_no: payload.su_no || undefined,
          },
        ],
      };
    }
    const doc = await api.post("/warehouse/transfers/storage-location-to-storage-location", createBody, { auth: true });
    if (doc?.id) {
      return await api.post(
        `/warehouse/transfers/storage-location-to-storage-location/${doc.id}/confirm`,
        { remarks: createBody.remarks || "Storage-location transfer confirmed" },
        { auth: true }
      );
    }
    return doc;
  },
  executePlantTransfer: async (payload) => {
    return api.post("/warehouse/transfers/plant-to-plant", payload, { auth: true });
  },
  createPlantTransfer: async (payload) => {
    return api.post("/warehouse/transfers/plant-to-plant", payload, { auth: true });
  },
  confirmPlantTransfer: async (documentId, payload = {}) => {
    return api.post(`/warehouse/transfers/plant-to-plant/${documentId}/confirm`, payload, { auth: true });
  },
  confirmStorageLocationTransfer: async (documentId, payload = {}) => {
    return api.post(`/warehouse/transfers/storage-location-to-storage-location/${documentId}/confirm`, payload, { auth: true });
  },
};
