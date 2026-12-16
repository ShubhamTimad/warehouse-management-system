import { api } from "@/lib/api";

export const labelService = {
  getPendingLabels: async (limitOrParams = 100) => {
    const params = typeof limitOrParams === "object" ? limitOrParams : { limit: limitOrParams };
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim()) query.set(key, String(value));
    });
    const res = await api.get(`/warehouse/labels/pending-print?${query}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getLabels: async (limitOrParams = 100) => {
    const params =
      typeof limitOrParams === "object" && limitOrParams !== null
        ? { limit: 500, ...limitOrParams }
        : { limit: limitOrParams };
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        query.set(key, String(value));
      }
    });
    const res = await api.get(`/warehouse/labels?${query.toString()}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getLabelHistory: async (limitOrParams = 100) => {
    return labelService.getLabels(limitOrParams);
  },
  printLabels: async (payload) => {
    return api.post("/warehouse/labels/print", payload, { auth: true });
  },
  printLabel: async (id, copies, printerName) => {
    return api.post(
      `/warehouse/labels/${id}/print`,
      { copies: Number(copies), printer_name: printerName },
      { auth: true }
    );
  },
  reprintLabel: async (payloadOrId, copies, reason) => {
    if (typeof payloadOrId === "object" && payloadOrId !== null) {
      return api.post("/warehouse/labels/reprint", payloadOrId, { auth: true });
    }
    return api.post(
      `/warehouse/labels/${payloadOrId}/reprint`,
      { copies: Number(copies), reason },
      { auth: true }
    );
  },
};
