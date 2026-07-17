import { api } from "../lib/api";

export async function generateBarcode(value, options = {}) {
  return api.post(
    "/warehouse/utils/barcode/generate",
    {
      value,
      ...options,
    },
    { auth: true },
  );
}

export async function generateBarcodeDataUri(value, options = {}) {
  const result = await generateBarcode(value, options);
  return result.data_uri;
}
