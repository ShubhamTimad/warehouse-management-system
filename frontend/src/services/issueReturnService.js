import { api } from "@/lib/api";

export const issueReturnService = {
  getOrderIssues: async (limit = 100) => {
    const res = await api.get(`/warehouse/issues/orders?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getReservationIssues: async (limit = 100) => {
    const res = await api.get(`/warehouse/issues/reservations?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  listIssueCandidates: async (documentId) => {
    const res = await api.get(`/warehouse/issues/${documentId}/candidates`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  createIssueTasks: async (documentId, payload) => {
    return api.post(`/warehouse/issues/${documentId}/tasks`, payload, { auth: true });
  },
  confirmPickTask: async (taskId, payload) => {
    return api.post(`/warehouse/tasks/${taskId}/confirm-pick`, payload, { auth: true });
  },
  getOrderReturns: async (limit = 100) => {
    const res = await api.get(`/warehouse/returns/orders?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getReservationReturns: async (limit = 100) => {
    const res = await api.get(`/warehouse/returns/reservations?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getSupplierReturns: async (limit = 100) => {
    const res = await api.get(`/warehouse/supplier-returns?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
};
