import {api} from './config';
import {ENDPOINTS} from './endpoints';

export async function fillReceiptFields(list: any[]) {
  const documentIds = [
    ...new Set(
      list
        .filter(
          item =>
            (!item?.supplier_code && !item?.supplier_name) ||
            !item?.movement_code,
        )
        .map(item => item?.document_id)
        .filter(Boolean),
    ),
  ];

  if (!documentIds.length) {
    return list;
  }

  const details = new Map<
    string,
    {supplier_code?: string | null; supplier_name?: string | null; lines: any[]}
  >();

  await Promise.all(
    documentIds.map(async documentId => {
      try {
        const [documentResponse, itemsResponse] = await Promise.all([
          api.get(`/api/warehouse/goods-receipts/${documentId}`),
          api.get(`/api/warehouse/goods-receipts/${documentId}/items`),
        ]);
        details.set(documentId, {
          supplier_code: documentResponse.data?.supplier_code,
          supplier_name: documentResponse.data?.supplier_name,
          lines: Array.isArray(itemsResponse.data) ? itemsResponse.data : [],
        });
      } catch {
        details.set(documentId, {lines: []});
      }
    }),
  );

  return list.map(item => {
    const extra = details.get(item.document_id);
    if (!extra) {
      return item;
    }
    const line = extra.lines.find(
      (row: any) =>
        row.id === item.item_id ||
        row.id === item.document_item_id ||
        (item.line_no != null && row.line_no === item.line_no),
    );
    return {
      ...item,
      supplier_code: item.supplier_code || extra.supplier_code || null,
      supplier_name: item.supplier_name || extra.supplier_name || null,
      movement_code: item.movement_code || line?.movement_code || null,
    };
  });
}

class LabelService {
  // ==========================
  // Pending Print List
  // ==========================
  async getPendingPrint(limit: number = 200) {
    const response = await api.get(
      ENDPOINTS.LABEL.PENDING_PRINT,
      {
        params: {limit},
      },
    );

    const list = Array.isArray(response.data) ? response.data : [];
    return fillReceiptFields(list);
  }

  // ==========================
  // Printed Labels List
  // ==========================
  async getLabels(params?: {
    label_no?: string;
    document_no?: string;
    material_code?: string;
    su_no?: string;
    limit?: number;
  }) {
    const response = await api.get(
      ENDPOINTS.LABEL.LIST,
      {
        params,
      },
    );

    return response.data;
  }

  // ==========================
  // Print Labels
  // ==========================
  async print(data: any) {
    const response = await api.post(
      ENDPOINTS.LABEL.PRINT,
      data,
    );

    return response.data;
  }

  // ==========================
  // Reprint Labels
  // ==========================
  async reprint(data: any) {
    const response = await api.post(
      ENDPOINTS.LABEL.REPRINT,
      data,
    );

    return response.data;
  }
}

export default new LabelService();