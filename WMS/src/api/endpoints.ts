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
    PENDING: '/api/warehouse/putaway/pending',
    SYNC_TASKS: '/api/warehouse/putaway/tasks/sync',
    TASKS: '/api/warehouse/putaway/tasks',

    SCAN: (taskId: string) =>
      `/api/warehouse/tasks/${taskId}/scan`,

    CONFIRM: (taskId: string) =>
      `/api/warehouse/putaway/tasks/${taskId}/confirm`,
  },
};