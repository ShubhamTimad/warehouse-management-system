export type FlashState = { type: "success" | "error"; text: string } | null;

export interface OccupiedBinSummary {
  key: string;
  binCode: string;
  warehouseCode: string;
  storageTypeCode: string;
  stockPositions: number;
  materialCount: number;
}

export interface LabelPrintTarget {
  documentNo: string;
  itemId: string;
  lineNo: string;
  materialCode: string;
  materialName: string;
  batchCode: string | null;
  suNo: string | null;
  quantity: string;
  uom: string;
  poNumber: string;
  requestedBy: string;
  supplierCode: string;
  supplierName: string;
  grDate: string;
  labelDate: string;
  labelTime: string;
  qrPayload: string;
}
