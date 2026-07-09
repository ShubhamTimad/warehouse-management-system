export const ENDPOINTS = {
  AUTH: {
    LOGIN: "/api/login",
  },

  LABEL: {
    PENDING_PRINT: "/api/warehouse/labels/pending-print",
    LIST: "/api/warehouse/labels",
    PRINT: "/api/warehouse/labels/print",
    REPRINT: "/api/warehouse/labels/reprint",
  },

  PUTAWAY: {
    PENDING: "/api/warehouse/putaway/pending",
    SYNC_TASKS: "/api/warehouse/putaway/tasks/sync",
    TASKS: "/api/warehouse/putaway/tasks",

    SCAN: (taskId: string) =>
      `/api/warehouse/tasks/${taskId}/scan`,

    TASK: (taskId: string) =>
      `/api/warehouse/tasks/${taskId}`,

    CONFIRM: (taskId: string) =>
      `/api/warehouse/putaway/tasks/${taskId}/confirm`,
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
  },

  BIN_TRANSFER: {
    EXECUTE: "/api/warehouse/transfers/bin-to-bin/execute",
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