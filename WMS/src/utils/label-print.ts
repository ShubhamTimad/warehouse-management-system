export type PendingLabelPrintItem = {
  document_no: string;
  line_no?: number;
  material_code: string;
  material_name: string;
  batch_code?: string | null;
  su_no?: string | null;
  quantity: number | string;
  open_quantity?: number | string | null;
  uom: string;
};

export type WarehouseLabelItem = {
  id: string;
  label_no: string;
  document_id?: string | null;
  document_no?: string | null;
  document_item_id?: string | null;
  material_code: string;
  material_name: string;
  batch_code?: string | null;
  su_no?: string | null;
  quantity: number | string;
  uom: string;
  print_count: number;
  last_printed_at?: string | null;
  status: string;
  qrcode_value?: string | null;
};

export const PRINTER_NAME_STORAGE_KEY = 'wms_label_printer_name';

export function formatLabelQuantity(
  quantity: number | string | null | undefined,
  uom: string,
): string {
  const value =
    quantity === null || quantity === undefined || quantity === ''
      ? '-'
      : String(quantity);
  return uom ? `${value} ${uom}` : value;
}

export function formatLabelDate(value: string | null | undefined): string {
  if (!value) {
    return '-';
  }

  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [y, m, d] = value.trim().split('-');
    return `${d}/${m}/${y}`;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  return `${day}/${month}/${year}`;
}

export function buildLabelQrPayload(item: PendingLabelPrintItem): string {
  const quantity = item.open_quantity ?? item.quantity;

  return [
    item.document_no,
    item.material_code,
    quantity,
    item.uom,
    item.batch_code ?? '',
    item.su_no ?? '',
  ].join('|');
}

export function buildLabelQrPayloadFromLabel(label: WarehouseLabelItem): string {
  if (label.qrcode_value?.trim()) {
    return label.qrcode_value.trim();
  }

  return [
    label.document_no ?? '',
    label.material_code,
    label.quantity,
    label.uom,
    label.batch_code ?? '',
    label.su_no ?? '',
  ].join('|');
}

export function matchesLabelSearch(
  label: WarehouseLabelItem,
  query: string,
): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  return [
    label.label_no,
    label.document_no ?? '',
    label.material_code,
    label.material_name,
    label.batch_code ?? '',
    label.su_no ?? '',
  ]
    .join(' ')
    .toLowerCase()
    .includes(normalized);
}
