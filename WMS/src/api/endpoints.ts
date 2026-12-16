export const ENDPOINTS = {
  AUTH: {
    LOGIN: "/api/login",
    REFRESH: "/api/refresh",
    ME: "/api/me",
  },

  LABEL: {
    PENDING_PRINT: "/api/warehouse/labels/pending-print",
    PENDING_PRINT_SUMMARY: "/api/warehouse/labels/pending-print/summary",
    PENDING_PRINT_BY_DOCUMENT: (documentId: string) =>
      `/api/warehouse/labels/pending-print/${documentId}`,
    PENDING_PRINT_PREVIEW: (documentId: string) =>
      `/api/warehouse/labels/pending-print/${documentId}/preview`,
    LIST: "/api/warehouse/labels",
    LIST_SUMMARY: "/api/warehouse/labels/summary",
    BY_DOCUMENT: (documentId: string) =>
      `/api/warehouse/labels/by-document/${documentId}`,
    MATERIALS: "/api/warehouse/materials",
    SUPPLIERS: "/api/warehouse/suppliers",
    FILTERS: "/api/warehouse/filters",
    PRINT: "/api/warehouse/labels/print",
    REPRINT: "/api/warehouse/labels/reprint",
    BARCODE_SVG: (labelNo: string) =>
      `/api/warehouse/labels/${encodeURIComponent(labelNo)}/barcode.svg`,
  },

  PUTAWAY: {
    PENDING: "/api/warehouse/putaway/pending",
    SUMMARY: "/api/warehouse/putaway/summary",
    TASKS_BY_DOCUMENT: (documentId: string) =>
      `/api/warehouse/putaway/tasks/by-document/${documentId}`,
    SYNC_TASKS: "/api/warehouse/putaway/tasks/sync",
    TASKS: "/api/warehouse/putaway/tasks",

    SCAN: (taskId: string) =>
      `/api/warehouse/tasks/${taskId}/scan`,

    TASK: (taskId: string) =>
      `/api/warehouse/tasks/${taskId}`,

    CONFIRM: (taskId: string) =>
      `/api/warehouse/putaway/tasks/${taskId}/confirm`,

    UNSCAN: (taskId: string) =>
      `/api/warehouse/tasks/${taskId}/unscan`,
  },

  EMPTY_BIN: {
    LIST: "/api/warehouse/inventory/empty-bins",
  },

  INVENTORY: {
    QUANTS: "/api/warehouse/inventory/quants",
  },

  WAREHOUSE_UTILS: {
    BIN_LOOKUP: (binCode: string) =>
      `/api/warehouse/utils/bins/${binCode}`,
    VALIDATE_SCAN: "/api/warehouse/utils/validate",
    BARCODE_SVG: "/api/warehouse/utils/barcode.svg",
  },

  BIN_TRANSFER: {
    EXECUTE: "/api/warehouse/transfers/bin-to-bin/execute",
    BATCH_EXECUTE: "/api/warehouse/transfers/bin-to-bin/batch-execute",
  },

  TRANSFER_ORDERS: {
    LIST: "/api/warehouse/transfer-orders",
    DETAIL: (orderId: string) => `/api/warehouse/transfer-orders/${orderId}`,
    SCAN: (orderId: string) => `/api/warehouse/transfer-orders/${orderId}/scan`,
    SCAN_DESTINATION: (orderId: string, scanId: string) =>
      `/api/warehouse/transfer-orders/${orderId}/scans/${scanId}/destination`,
    DELETE_SCAN: (orderId: string, scanId: string) =>
      `/api/warehouse/transfer-orders/${orderId}/scans/${scanId}`,
    CONFIRM: (orderId: string) =>
      `/api/warehouse/transfer-orders/${orderId}/confirm`,
    DISPATCH: (orderId: string) =>
      `/api/warehouse/transfer-orders/${orderId}/dispatch`,
    RECEIVE: (orderId: string) =>
      `/api/warehouse/transfer-orders/${orderId}/receive`,
  },
  SERIALS: {
    LIST: "/api/warehouse/serials",
  },
  DRAFTS: {
    LIST: "/api/warehouse/drafts",
    SAVE: "/api/warehouse/drafts",
  },

  PHYSICAL_INVENTORY: {
    DOCUMENTS: "/api/warehouse/inventory-count/documents",
    DOCUMENT: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}`,
    ITEMS: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/items`,
    GENERATE_ITEMS: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/generate-items`,
    START_COUNTING: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/start-counting`,
    SAVE_COUNTS: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/save-counts`,
    COUNT_ITEM: (itemId: string) =>
      `/api/warehouse/inventory-count/items/${itemId}/count`,
    RECOUNT_SCAN_BIN: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/recount/scan-bin`,
    RECOUNT_SCAN_MATERIAL: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/recount/scan-material`,
    RECOUNT_SAVE: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/recount/save`,
    RECOUNT_COMPLETE_BIN: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/recount/complete-bin`,
    DISCREPANCY: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/discrepancy`,
    SUBMIT_FOR_APPROVAL: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/submit-for-approval`,
    APPROVE: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/approve`,
    REJECT: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/reject`,
    POST_ADJUSTMENT: (documentId: string) =>
      `/api/warehouse/inventory-count/documents/${documentId}/post-adjustment`,
    OPTIONS: "/api/warehouse/goods-receipts/form-options",
  },

  PHYSICAL_SCAN: {
    SESSIONS: "/api/warehouse/physical-scan/sessions",
    SESSION: (sessionId: string) =>
      `/api/warehouse/physical-scan/sessions/${sessionId}`,
    LINES: (sessionId: string) =>
      `/api/warehouse/physical-scan/sessions/${sessionId}/lines`,
    LINE: (sessionId: string, lineId: string) =>
      `/api/warehouse/physical-scan/sessions/${sessionId}/lines/${lineId}`,
    COMPLETE: (sessionId: string) =>
      `/api/warehouse/physical-scan/sessions/${sessionId}/complete`,
    REPORT: (sessionId: string) =>
      `/api/warehouse/physical-scan/sessions/${sessionId}/report`,
    COMPARE: "/api/warehouse/physical-scan/sessions/compare",
  },

  MATERIALS: {
    LIST: "/api/warehouse/materials",
  },

  ADMIN: {
    WAREHOUSES: "/api/admin/warehouses",
    STORAGE_LOCATIONS: "/api/admin/storage-locations",
  },
  STORAGE_LOCATION_TRANSFER: {
    STOCK: "/api/warehouse/inventory/quants",

    CREATE:
      "/api/warehouse/transfers/storage-location-to-storage-location",

    CONFIRM: (documentId: string) =>
      `/api/warehouse/transfers/storage-location-to-storage-location/${documentId}/confirm`,
  },

  ORDERS: {
    LIST: "/api/warehouse/orders",
    DETAIL: (orderId: string) => `/api/warehouse/orders/${orderId}`,
    CREATE_ISSUE: (orderId: string) =>
      `/api/warehouse/orders/${orderId}/issues`,
    CREATE_RETURN: (orderId: string) =>
      `/api/warehouse/orders/${orderId}/returns`,
    CONFIRM_RETURN: (orderId: string, documentId: string) =>
      `/api/warehouse/orders/${orderId}/returns/${documentId}/confirm`,
  },

  RESERVATIONS: {
    LIST: "/api/warehouse/reservations",
    DETAIL: (reservationId: string) =>
      `/api/warehouse/reservations/${reservationId}`,
    CREATE_ISSUE: (reservationId: string) =>
      `/api/warehouse/reservations/${reservationId}/issues`,
    CREATE_RETURN: (reservationId: string) =>
      `/api/warehouse/reservations/${reservationId}/returns`,
    CONFIRM_RETURN: (reservationId: string, documentId: string) =>
      `/api/warehouse/reservations/${reservationId}/returns/${documentId}/confirm`,
  },

  ISSUES: {
    ORDER_DOCUMENTS: "/api/warehouse/issues/orders",
    RESERVATION_DOCUMENTS: "/api/warehouse/issues/reservations",
    CANDIDATES: (documentId: string) =>
      `/api/warehouse/issues/${documentId}/candidates`,
    CREATE_TASKS: (documentId: string) =>
      `/api/warehouse/issues/${documentId}/tasks`,
  },

  RETURNS: {
    ORDER_ITEMS: (documentId: string) =>
      `/api/warehouse/returns/orders/${documentId}/items`,
    RESERVATION_ITEMS: (documentId: string) =>
      `/api/warehouse/returns/reservations/${documentId}/items`,
  },

  TASKS: {
    LIST: "/api/warehouse/tasks",
    CONFIRM_PICK: (taskId: string) =>
      `/api/warehouse/tasks/${taskId}/confirm-pick`,
  },
};