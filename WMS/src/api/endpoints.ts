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
};