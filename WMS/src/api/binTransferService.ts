import {api} from './config';
import {ENDPOINTS} from './endpoints';

class BinTransferService {
  async executeTransfer(payload: {
    from_bin_code: string;
    to_bin_code: string;
    material_code: string;
    quantity: number;
    uom: string;
    batch_code?: string | null;
    su_no?: string |null;
    movement_code?: string;
    remarks?: string;
  }) {
    const response = await api.post(
      ENDPOINTS.BIN_TRANSFER.EXECUTE,
      {
        from_bin_code: payload.from_bin_code,
        to_bin_code: payload.to_bin_code,
        material_code: payload.material_code,
        quantity: payload.quantity,
        uom: payload.uom,
        batch_code: payload.batch_code ?? null,
        su_no: payload.su_no ?? null,
        movement_code:
          payload.movement_code ?? 'WMSD-311',
        remarks: payload.remarks ?? '',
      },
    );

    return response.data;
  }
}

export default new BinTransferService();