import { api } from "@/lib/api";

export const labelService = {
  getPendingLabels: async (limit = 100) => {
    const res = await api.get(`/warehouse/labels/pending-print?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getLabels: async (limit = 100) => {
    const res = await api.get(`/warehouse/labels?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getLabelHistory: async (limit = 100) => {
    const res = await api.get(`/warehouse/labels?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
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
