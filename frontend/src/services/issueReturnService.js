import { api } from "@/lib/api";

function triggerBlobDownload(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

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
  listIssueCandidates: async (documentId, limit = 500) => {
    const res = await api.get(`/warehouse/issues/${documentId}/candidates?limit=${limit}`, { auth: true });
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
  getSupplierReturnPdfBlob: async (documentId) => {
    const blob = await api.download(
      `/warehouse/supplier-returns/export-pdf?document_id=${encodeURIComponent(documentId)}`,
      { auth: true },
    );
    return blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
  },
  getSupplierReturnPdfBlobByNo: async (documentNo) => {
    const blob = await api.download(
      `/warehouse/supplier-returns/export-pdf?document_no=${encodeURIComponent(documentNo)}`,
      { auth: true },
    );
    return blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
  },
  downloadSupplierReturnPdf: async (documentId, documentNo = "supplier-return") => {
    const blob = await issueReturnService.getSupplierReturnPdfBlob(documentId);
    triggerBlobDownload(blob, `${documentNo}-return-order.pdf`);
  },
  downloadSupplierReturnPdfByNo: async (documentNo) => {
    const blob = await issueReturnService.getSupplierReturnPdfBlobByNo(documentNo);
    triggerBlobDownload(blob, `${documentNo}-return-order.pdf`);
  },
  triggerBlobDownload,
};

