import {api} from './config';
import {ENDPOINTS} from './endpoints';
import type {
  MasterSourceType,
  WarehouseDocument,
  WarehouseDocumentItem,
  WarehouseOrder,
  WarehouseReservation,
} from '../types/warehouse-masters';

class ReturnService {
  async listOrders(limit = 200): Promise<WarehouseOrder[]> {
    const response = await api.get(ENDPOINTS.ORDERS.LIST, {
      params: {limit},
    });
    return response.data?.items ?? [];
  }

  async listReservations(limit = 200): Promise<WarehouseReservation[]> {
    const response = await api.get(ENDPOINTS.RESERVATIONS.LIST, {
      params: {limit},
    });
    return response.data?.items ?? [];
  }

  async getOrder(orderId: string): Promise<WarehouseOrder> {
    const response = await api.get(ENDPOINTS.ORDERS.DETAIL(orderId));
    return response.data;
  }

  async getReservation(
    reservationId: string,
  ): Promise<WarehouseReservation> {
    const response = await api.get(
      ENDPOINTS.RESERVATIONS.DETAIL(reservationId),
    );
    return response.data;
  }

  async returnFromOrder(
    order: WarehouseOrder,
    payload: {
      lineItemId: string;
      quantity: string;
      toBinCode: string;
    },
  ): Promise<WarehouseOrder> {
    const document: WarehouseDocument = (
      await api.post(ENDPOINTS.ORDERS.CREATE_RETURN(order.id), {
        to_bin_code: payload.toBinCode,
        items: [
          {
            order_item_id: payload.lineItemId,
            quantity: payload.quantity,
            to_bin_code: payload.toBinCode,
          },
        ],
        remarks: `Return from warehouse order ${order.order_number}`,
      })
    ).data;

    const items: WarehouseDocumentItem[] = (
      await api.get(ENDPOINTS.RETURNS.ORDER_ITEMS(document.id))
    ).data;

    await api.post(
      ENDPOINTS.ORDERS.CONFIRM_RETURN(order.id, document.id),
      {item_ids: items.map(item => item.id)},
    );

    return this.getOrder(order.id);
  }

  async returnFromReservation(
    reservation: WarehouseReservation,
    payload: {
      lineItemId: string;
      quantity: string;
      toBinCode: string;
    },
  ): Promise<WarehouseReservation> {
    const document: WarehouseDocument = (
      await api.post(
        ENDPOINTS.RESERVATIONS.CREATE_RETURN(reservation.id),
        {
          to_bin_code: payload.toBinCode,
          items: [
            {
              reservation_item_id: payload.lineItemId,
              quantity: payload.quantity,
              to_bin_code: payload.toBinCode,
            },
          ],
          remarks: `Return from warehouse reservation ${reservation.reservation_number}`,
        },
      )
    ).data;

    const items: WarehouseDocumentItem[] = (
      await api.get(
        ENDPOINTS.RETURNS.RESERVATION_ITEMS(document.id),
      )
    ).data;

    await api.post(
      ENDPOINTS.RESERVATIONS.CONFIRM_RETURN(
        reservation.id,
        document.id,
      ),
      {item_ids: items.map(item => item.id)},
    );

    return this.getReservation(reservation.id);
  }

  async postReturn(
    sourceType: MasterSourceType,
    source: WarehouseOrder | WarehouseReservation,
    payload: {
      lineItemId: string;
      quantity: string;
      toBinCode: string;
    },
  ): Promise<WarehouseOrder | WarehouseReservation> {
    if (sourceType === 'order') {
      return this.returnFromOrder(source as WarehouseOrder, payload);
    }
    return this.returnFromReservation(
      source as WarehouseReservation,
      payload,
    );
  }
}

export default new ReturnService();
