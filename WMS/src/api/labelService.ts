import {api} from './config';
import {ENDPOINTS} from './endpoints';

class LabelService {
  // ==========================
  // Pending Print Summary (GR-level list)
  // ==========================
  async getPendingPrintSummary(
    limit: number = 30,
    offset: number = 0,
    filters?: {
      search?: string;
      material_code?: string;
      supplier_code?: string;
      date_from?: string;
      date_to?: string;
      sort_by?: string;
      sort_order?: string;
    },
  ) {
    const response = await api.get(
      ENDPOINTS.LABEL.PENDING_PRINT_SUMMARY,
      {
        params: {
          limit,
          offset,
          ...filters,
        },
      },
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  // ==========================
  // Pending Print Detail (items for 1 GR)
  // ==========================
  async getPendingPrintByDocument(documentId: string) {
    const response = await api.get(
      ENDPOINTS.LABEL.PENDING_PRINT_BY_DOCUMENT(documentId),
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  // ==========================
  // Pending Print Preview (every label printing this GR will produce, with backend QR text)
  // ==========================
  async getPendingPrintPreview(documentId: string) {
    const response = await api.get(
      ENDPOINTS.LABEL.PENDING_PRINT_PREVIEW(documentId),
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  private barcodeSvgCache = new Map<string, string>();

  async getLabelBarcodeSvg(labelNo: string): Promise<string> {
    const cacheKey = `label:${labelNo}`;
    const cached = this.barcodeSvgCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    const response = await api.get(ENDPOINTS.LABEL.BARCODE_SVG(labelNo), {
      responseType: 'text',
      headers: { Accept: 'image/svg+xml, text/plain, */*' },
    });
    const svg = typeof response.data === 'string' ? response.data : '';
    if (svg) {
      this.barcodeSvgCache.set(cacheKey, svg);
    }
    return svg;
  }

  async getBarcodeSvg(value: string): Promise<string> {
    const cacheKey = `raw:${value}`;
    const cached = this.barcodeSvgCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    const response = await api.get(ENDPOINTS.WAREHOUSE_UTILS.BARCODE_SVG, {
      params: { value, bar_width: 1.5, bar_height: 54, include_human_readable: false },
      responseType: 'text',
      headers: { Accept: 'image/svg+xml, text/plain, */*' },
    });
    const svg = typeof response.data === 'string' ? response.data : '';
    if (svg) {
      this.barcodeSvgCache.set(cacheKey, svg);
    }
    return svg;
  }

  getCachedBarcodeSvg(value: string): string | undefined {
    return this.barcodeSvgCache.get(`raw:${value}`);
  }

  // ==========================
  // Pending Print List
  // ==========================
  async getPendingPrint(
    limit: number = 50,
    offset: number = 0,
    filters?: {
      search?: string;
      material_code?: string;
      supplier_code?: string;
      date_from?: string;
      date_to?: string;
      sort_by?: string;
      sort_order?: string;
    },
  ) {
    const response = await api.get(
      ENDPOINTS.LABEL.PENDING_PRINT,
      {
        params: {
          limit,
          offset,
          ...filters,
        },
      },
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  // ==========================
  // Printed Labels Summary (GR-level list)
  // ==========================
  async getLabelSummary(
    limit: number = 30,
    offset: number = 0,
    filters?: {
      search?: string;
      material_code?: string;
      supplier_code?: string;
      date_from?: string;
      date_to?: string;
      sort_by?: string;
      sort_order?: string;
    },
  ) {
    const response = await api.get(
      ENDPOINTS.LABEL.LIST_SUMMARY,
      {
        params: {
          limit,
          offset,
          ...filters,
        },
      },
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  // ==========================
  // Printed Labels Detail (labels for 1 GR)
  // ==========================
  async getLabelsByDocument(documentId: string) {
    const response = await api.get(
      ENDPOINTS.LABEL.BY_DOCUMENT(documentId),
    );

    return Array.isArray(response.data) ? response.data : [];
  }

  // ==========================
  // Printed Labels List
  // ==========================
  async getLabels(params?: {
    label_no?: string;
    document_no?: string;
    material_code?: string;
    supplier_code?: string;
    su_no?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
    sort_by?: string;
    sort_order?: string;
    offset?: number;
    limit?: number;
  }) {
    const response = await api.get(
      ENDPOINTS.LABEL.LIST,
      {
        params: {
          offset: 0,
          limit: 50,
          ...params,
        },
      },
    );

    return response.data;
  }

  // ==========================
  // Filter Options (Materials & Suppliers)
  // ==========================
  async getMaterials(params?: {
    search?: string;
    offset?: number;
    limit?: number;
  }) {
    const response = await api.get(ENDPOINTS.LABEL.MATERIALS, {
      params: {
        offset: 0,
        limit: 20,
        ...params,
      },
    });
    return Array.isArray(response.data) ? response.data : [];
  }

  async getSuppliers(params?: {
    search?: string;
    offset?: number;
    limit?: number;
  }) {
    const response = await api.get(ENDPOINTS.LABEL.SUPPLIERS, {
      params: {
        offset: 0,
        limit: 20,
        ...params,
      },
    });
    return Array.isArray(response.data) ? response.data : [];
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