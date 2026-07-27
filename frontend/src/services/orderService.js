import { api } from "@/lib/api";

export const orderService = {
  getWarehouseOrders: async (limit = 100) => {
    const res = await api.get(`/warehouse/orders?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getWarehouseReservations: async (limit = 100) => {
    const res = await api.get(`/warehouse/reservations?limit=${limit}`, { auth: true });
    return Array.isArray(res) ? res : res?.items ?? [];
  },
  getWarehouseOrderById: async (id) => {
    return api.get(`/warehouse/orders/${id}`, { auth: true });
  },
  getWarehouseReservationById: async (id) => {
    return api.get(`/warehouse/reservations/${id}`, { auth: true });
  },
};
