import { api } from "../lib/api";
import type { BarcodeGenerateRequest, GeneratedCodePublic } from "../types/api";

export async function generateBarcode(
  value: string,
  options: Omit<BarcodeGenerateRequest, "value"> = {},
): Promise<GeneratedCodePublic> {
  return api.post<GeneratedCodePublic>(
    "/warehouse/utils/barcode/generate",
    {
      value,
      ...options,
    },
    { auth: true },
  );
}

export async function generateBarcodeDataUri(
  value: string,
  options: Omit<BarcodeGenerateRequest, "value"> = {},
): Promise<string> {
  const result = await generateBarcode(value, options);
  return result.data_uri;
}
