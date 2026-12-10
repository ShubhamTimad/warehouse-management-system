import { api } from "@/lib/api";

export const draftService = {
  saveDraft: async (payload) => {
    return api.post("/warehouse/drafts", payload, { auth: true });
  },
  getDrafts: async (transactionType = null, limit = 200) => {
    const url = transactionType
      ? `/warehouse/drafts?transaction_type=${transactionType}&limit=${limit}`
      : `/warehouse/drafts?limit=${limit}`;
    return api.get(url, { auth: true, dedupe: true });
  },
  deleteDraft: async (draftId) => {
    return api.delete(`/warehouse/drafts/${draftId}`, { auth: true });
  },
};
