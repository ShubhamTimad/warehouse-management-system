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
  getIssueById: async (documentId) => {
    return api.get(`/warehouse/issues/${documentId}`, { auth: true });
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
  createOrderReturn: async (orderId, payload) => {
    return api.post(`/warehouse/orders/${orderId}/returns`, payload, { auth: true });
  },
  confirmOrderReturn: async (orderId, documentId, payload) => {
    return api.post(`/warehouse/orders/${orderId}/returns/${documentId}/confirm`, payload, { auth: true });
  },
  createReservationReturn: async (reservationId, payload) => {
    return api.post(`/warehouse/reservations/${reservationId}/returns`, payload, { auth: true });
  },
  confirmReservationReturn: async (reservationId, documentId, payload) => {
    return api.post(`/warehouse/reservations/${reservationId}/returns/${documentId}/confirm`, payload, { auth: true });
  },
  downloadSupplierReturnPdf: async (documentId, documentNo = "supplier-return") => {
    const blob = await api.download(`/warehouse/supplier-returns/export-pdf?document_id=${encodeURIComponent(documentId)}`, { auth: true });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${documentNo}-return-order.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
  downloadSupplierReturnPdfByNo: async (documentNo) => {
    const blob = await api.download(`/warehouse/supplier-returns/export-pdf?document_no=${encodeURIComponent(documentNo)}`, { auth: true });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${documentNo}-return-order.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};

