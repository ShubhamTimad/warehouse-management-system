import {api} from './config';
import {ENDPOINTS} from './endpoints';
import type {
  MasterSourceType,
  WarehouseDocument,
  WarehouseDocumentItem,
  WarehouseOrder,
  WarehouseReservation,
} from '../types/warehouse-masters';

function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }
  if (data && typeof data === 'object' && Array.isArray((data as any).items)) {
    return (data as any).items as T[];
  }
  return [];
}

class ReturnService {
  async listOrders(limit = 200): Promise<WarehouseOrder[]> {
    const response = await api.get(ENDPOINTS.ORDERS.LIST, {
      params: {limit},
    });
    return asList<WarehouseOrder>(response.data);
  }

  async listReservations(limit = 200): Promise<WarehouseReservation[]> {
    const response = await api.get(ENDPOINTS.RESERVATIONS.LIST, {
      params: {limit},
    });
    return asList<WarehouseReservation>(response.data);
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

  private async confirmReturnDocument(params: {
    sourceType: MasterSourceType;
    sourceId: string;
    documentId: string;
    materialCode?: string;
    remarks?: string;
  }): Promise<void> {
    const itemsPath =
      params.sourceType === 'order'
        ? ENDPOINTS.RETURNS.ORDER_ITEMS(params.documentId)
        : ENDPOINTS.RETURNS.RESERVATION_ITEMS(params.documentId);

    const items = asList<WarehouseDocumentItem>(
      (await api.get(itemsPath)).data,
    );

    const openItems = items.filter(item => {
      const status = String((item as any).status || 'OPEN').toUpperCase();
      return status === 'OPEN' || status === 'IN_PROGRESS' || !status;
    });

    const material = String(params.materialCode || '')
      .trim()
      .toUpperCase();
    const matched = material
      ? openItems.filter(
          item =>
            String(item.material_code || '')
              .trim()
              .toUpperCase() === material,
        )
      : openItems;

    const itemIds = (matched.length ? matched : openItems).map(item => item.id);

    const confirmPath =
      params.sourceType === 'order'
        ? ENDPOINTS.ORDERS.CONFIRM_RETURN(params.sourceId, params.documentId)
        : ENDPOINTS.RESERVATIONS.CONFIRM_RETURN(
            params.sourceId,
            params.documentId,
          );

    // Empty item_ids = confirm all open lines (same as web).
    await api.post(confirmPath, {
      item_ids: itemIds,
      remarks: params.remarks,
    });
  }

  async returnFromOrder(
    order: WarehouseOrder,
    payload: {
      lineItemId: string;
      quantity: string;
      toBinCode: string;
      materialCode?: string;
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

    await this.confirmReturnDocument({
      sourceType: 'order',
      sourceId: order.id,
      documentId: document.id,
      materialCode: payload.materialCode,
      remarks: `Confirmed return for order ${order.order_number}`,
    });

    return this.getOrder(order.id);
  }

  /**
   * Same create → confirm chain as web Return Against Reservation:
   * POST /reservations/{id}/returns then POST .../returns/{docId}/confirm
   */
  async returnFromReservation(
    reservation: WarehouseReservation,
    payload: {
      lineItemId: string;
      quantity: string;
      toBinCode: string;
      materialCode?: string;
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

    await this.confirmReturnDocument({
      sourceType: 'reservation',
      sourceId: reservation.id,
      documentId: document.id,
      materialCode: payload.materialCode,
      remarks: `Confirmed return for reservation ${reservation.reservation_number}`,
    });

    return this.getReservation(reservation.id);
  }

  async postReturn(
    sourceType: MasterSourceType,
    source: WarehouseOrder | WarehouseReservation,
    payload: {
      lineItemId: string;
      quantity: string;
      toBinCode: string;
      materialCode?: string;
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
