import {api} from './config';
import {ENDPOINTS} from './endpoints';

class StorageLocationTransferService {
  async loadStock(binCode: string) {
    const response = await api.get(
      ENDPOINTS.STORAGE_LOCATION_TRANSFER.STOCK,
      {
        params: {
          bin_code: binCode,
          only_positive: true,
          limit: 200,
        },
      },
    );

    return response.data;
  }

  async createTransfer(payload: any) {
    const response = await api.post(
      ENDPOINTS.STORAGE_LOCATION_TRANSFER.CREATE,
      payload,
    );

    return response.data;
  }

  async confirmTransfer(
    documentId: string,
    remarks?: string,
  ) {
    const response = await api.post(
      ENDPOINTS.STORAGE_LOCATION_TRANSFER.CONFIRM(
        documentId,
      ),
      {
        item_ids: [],
        remarks:
          remarks ??
          'Storage Location Transfer completed via Mobile',
      },
    );

    return response.data;
  }

  async executeTransfer(payload: any) {
    // Step 1 - Create Transfer
    const createdDocument =
      await this.createTransfer(payload);

    // Step 2 - Confirm Transfer
    await this.confirmTransfer(
      createdDocument.id,
      payload.remarks,
    );

    return createdDocument;
  }
}

export default new StorageLocationTransferService();