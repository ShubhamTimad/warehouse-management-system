import { api } from "../lib/api";

export async function generateQrCode(value, options = {}) {
  return api.post(
    "/warehouse/utils/qrcode/generate",
    {
      value,
      ...options,
    },
    { auth: true },
  );
}

export async function generateQrCodeDataUri(value, options = {}) {
  const result = await generateQrCode(value, options);
  return result.data_uri;
}
