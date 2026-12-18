import { api } from "@/lib/api";

export const labelService = {
  /** Server-paginated GR summary for print/reprint lists (uses X-Total-Count). */
  getReceiptSummaryPage: async (mode, params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim()) {
        query.set(key, String(value));
      }
    });
    const path = mode === "print" ? "pending-print/summary" : "summary";
    return api.getPage(`/warehouse/labels/${path}?${query}`, { auth: true });
  },
  /** Legacy array-only helper. Prefer getReceiptSummaryPage. */
  getReceiptSummary: async (mode, params = {}) => {
    const result = await labelService.getReceiptSummaryPage(mode, params);
    return Array.isArray(result?.items) ? result.items : [];
  },
  getPendingPrintByDocument: async (id) => {
    const result = await api.get(`/warehouse/labels/pending-print/${id}`, { auth: true });
    return Array.isArray(result) ? result : result?.items ?? [];
  },
  getLabelsByDocument: async (id) => {
    const result = await api.get(`/warehouse/labels/by-document/${id}`, { auth: true });
    return Array.isArray(result) ? result : result?.items ?? [];
  },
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
