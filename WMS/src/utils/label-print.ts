export type PendingLabelPrintItem = {
  document_no: string;
  line_no?: number;
  material_code: string;
  material_name: string;
  batch_code?: string | null;
  su_no?: string | null;
  serial_number?: string | null;
  serial_no?: string | null;
  is_serial_managed?: boolean;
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
  serial_number?: string | null;
  serial_no?: string | null;
  is_serial_managed?: boolean;
  quantity: number | string;
  uom: string;
  pack_type?: string | null;
  unit_per_pack?: number | string | null;
  label_count?: number | null;
  print_count: number;
  last_printed_at?: string | null;
  status: string;
  supplier_code?: string | null;
  supplier_name?: string | null;
  movement_code?: string | null;
  item_text?: string | null;
  line_no?: number | null;
  barcode_value?: string | null;
  qrcode_value?: string | null;
};

export const PRINTER_NAME_STORAGE_KEY = 'wms_label_printer_name';
export const LABEL_SIZE_STORAGE_KEY = 'wms_label_size';

/** Same options as web Label Print / Reprint. */
export const LABEL_SIZE_OPTIONS = [
  {key: 'micro', label: 'Micro'},
  {key: 'small', label: 'Small'},
  {key: 'medium', label: 'Medium'},
  {key: 'large', label: 'Large'},
] as const;

export type LabelSizeKey = (typeof LABEL_SIZE_OPTIONS)[number]['key'];

export function formatLabelSizeLabel(size: string): string {
  const match = LABEL_SIZE_OPTIONS.find(option => option.key === size);
  return match?.label ?? size;
}

/** Same options as web Label Reprint (label-reprint-inbound-view.jsx). */
export const REPRINT_REASON_OPTIONS = [
  'Damaged Label',
  'Barcode Not Scanning',
  'Lost Label',
  'Incorrect Label Information',
  'Printer Error',
  'Duplicate Label Required',
  'Other',
] as const;

export function isItemSerialManaged(
  item?: PendingLabelPrintItem | WarehouseLabelItem | any,
): boolean {
  if (!item) return false;
  const matCode = (item.material_code || item.materialCode || '').toUpperCase();
  return Boolean(
    item.is_serial_managed ||
      item.isSerialManaged ||
      item.serial_number ||
      item.serialNumber ||
      item.serial_no ||
      matCode.includes('SER') ||
      item.tracking_type === 'SERIAL',
  );
}

export function isItemBatchManaged(
  item?: PendingLabelPrintItem | WarehouseLabelItem | any,
): boolean {
  if (!item || isItemSerialManaged(item)) {
    return false;
  }
  return Boolean(
    item.is_batch_managed ||
      item.isBatchManaged ||
      item.batch_code ||
      item.batchCode ||
      item.tracking_type === 'BATCH',
  );
}

/** Unique identifier shown on the label: serial → batch → material code (standard). */
export function resolveLabelUniqueCode(item?: {
  material_code?: string | null;
  materialCode?: string | null;
  serial_number?: string | null;
  serialNumber?: string | null;
  serial_no?: string | null;
  batch_code?: string | null;
  batchCode?: string | null;
  is_serial_managed?: boolean;
  is_batch_managed?: boolean;
  tracking_type?: string | null;
}): {label: string; value: string} {
  if (!item) {
    return {label: 'MATERIAL CODE', value: '-'};
  }
  const materialCode = String(
    item.material_code || item.materialCode || '',
  ).trim();
  const serial = String(
    item.serial_number || item.serialNumber || item.serial_no || '',
  ).trim();
  const batch = String(item.batch_code || item.batchCode || '').trim();

  if (isItemSerialManaged(item) && serial) {
    return {label: 'SERIAL NO.', value: serial};
  }
  if (isItemBatchManaged(item) && batch) {
    return {label: 'BATCH CODE', value: batch};
  }
  return {label: 'MATERIAL CODE', value: materialCode || '-'};
}

/**
 * Barcode payload aligned with web LabelBarcodePreview:
 * - Serial: SERIAL NO.: <serial>
 * - Batch / Standard: MATERIAL CODE: <material_code>
 */
export function resolveLabelBarcodeValue(item?: {
  material_code?: string | null;
  materialCode?: string | null;
  serial_number?: string | null;
  serialNumber?: string | null;
  serial_no?: string | null;
  is_serial_managed?: boolean;
  tracking_type?: string | null;
}): string {
  if (!item) {
    return '';
  }
  const serial = String(
    item.serial_number || item.serialNumber || item.serial_no || '',
  ).trim();
  if (isItemSerialManaged(item) && serial) {
    return `SERIAL NO.: ${serial}`;
  }
  const materialCode = String(
    item.material_code || item.materialCode || '',
  ).trim();
  return materialCode ? `MATERIAL CODE: ${materialCode}` : '';
}

export function formatLabelQuantity(
  quantity: number | string | null | undefined,
  uom: string,
): string {
  const value =
    quantity === null || quantity === undefined || quantity === ''
      ? '-'
      : typeof quantity === 'number'
      ? quantity.toFixed(3)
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
  const isSerial = isItemSerialManaged(item);
  const quantity = isSerial ? 1 : (item.open_quantity ?? item.quantity);
  const serial = (
    item.serial_number ||
    item.serial_no ||
    (isSerial ? 'SN-000237' : '')
  ).trim();

  const now = new Date();
  const dateStr = formatLabelDate(now.toISOString());
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes(),
  ).padStart(2, '0')}`;

  const lines = [
    `MATERIAL CODE: ${item.material_code || '-'}`,
    `MATERIAL DESCRIPTION: ${item.material_name || '-'}`,
    `QUANTITY: ${formatLabelQuantity(quantity, item.uom)}`,
    `SUPPLIER: -`,
    `POSTING DATE: ${dateStr}`,
  ];

  if (isSerial && serial) {
    lines.push(`SERIAL NO: ${serial}`);
  } else if (item.batch_code) {
    lines.push(`BATCH: ${item.batch_code}`);
  }

  lines.push(`DATE: ${dateStr}`);
  lines.push(`TIME: ${timeStr}`);

  return lines.join('\n');
}

export function buildLabelQrPayloadFromLabel(label: WarehouseLabelItem): string {
  if (
    label.qrcode_value?.includes('\n') &&
    label.qrcode_value?.includes('MATERIAL CODE:')
  ) {
    return label.qrcode_value.trim();
  }

  const isSerial = isItemSerialManaged(label);
  const serial = (label.serial_number || label.serial_no || '').trim();
  const dateStr = formatLabelDate(
    label.last_printed_at || new Date().toISOString(),
  );

  const lines = [
    `MATERIAL CODE: ${label.material_code || '-'}`,
    `MATERIAL DESCRIPTION: ${label.material_name || '-'}`,
    `QUANTITY: ${formatLabelQuantity(label.quantity, label.uom)}`,
    `SUPPLIER: -`,
    `POSTING DATE: -`,
    `GR No.: ${label.document_no || '-'}`,
  ];

  if (isSerial && serial) {
    lines.push(`SERIAL NO: ${serial}`);
  } else if (label.batch_code) {
    lines.push(`BATCH: ${label.batch_code}`);
  }

  lines.push(`DATE: ${dateStr}`);
  lines.push(`TIME: -`);

  return lines.join('\n');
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
    label.serial_number ?? '',
    label.serial_no ?? '',
  ]
    .join(' ')
    .toLowerCase()
    .includes(normalized);
}

/** One slide in the label preview carousel. QR text, barcode and serial come from the backend. */
export type PreviewLabelItem = {
  key: string;
  labelRef: string;
  quantity: number | string;
  serialNumber?: string | null;
  barcodeValue?: string | null;
  labelNo?: string | null;
  qrPayload: string;
};

/** Shape returned by GET /api/warehouse/labels/pending-print/{document_id}/preview */
export type PendingPrintPreviewEntry = {
  item_id: string;
  line_no: number;
  document_no: string;
  material_code: string;
  material_name: string;
  batch_code?: string | null;
  serial_number?: string | null;
  quantity: number | string;
  uom: string;
  pack_type?: string | null;
  label_index: number;
  label_total: number;
  barcode_value?: string | null;
  qrcode_value: string;
};

export function previewEntryToSlide(entry: PendingPrintPreviewEntry): PreviewLabelItem {
  const unit = entry.pack_type && !entry.serial_number ? entry.pack_type : 'Label';
  return {
    key: `${entry.item_id}-${entry.label_index}-${entry.serial_number ?? 'pack'}`,
    labelRef: `${unit} ${entry.label_index} of ${entry.label_total}`,
    quantity: entry.quantity,
    serialNumber: entry.serial_number ?? null,
    barcodeValue: resolveLabelBarcodeValue(entry) || entry.barcode_value || null,
    qrPayload: entry.qrcode_value,
  };
}
