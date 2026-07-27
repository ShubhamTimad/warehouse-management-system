import { api } from "@/lib/api";

export const draftService = {
  saveDraft: async (payload) => {
    return api.post("/warehouse/drafts", payload, { auth: true });
  },
  getDrafts: async (transactionType = null) => {
    const url = transactionType
      ? `/warehouse/drafts?transaction_type=${transactionType}`
      : "/warehouse/drafts";
    return api.get(url, { auth: true });
  },
  deleteDraft: async (draftId) => {
    return api.delete(`/warehouse/drafts/${draftId}`, { auth: true });
  },
};
