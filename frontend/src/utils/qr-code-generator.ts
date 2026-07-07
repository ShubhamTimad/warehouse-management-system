import { api } from "../lib/api";
import type { GeneratedCodePublic, QrCodeGenerateRequest } from "../types/api";

export async function generateQrCode(
  value: string,
  options: Omit<QrCodeGenerateRequest, "value"> = {},
): Promise<GeneratedCodePublic> {
  return api.post<GeneratedCodePublic>(
    "/warehouse/utils/qrcode/generate",
    {
      value,
      ...options,
    },
    { auth: true },
  );
}

export async function generateQrCodeDataUri(
  value: string,
  options: Omit<QrCodeGenerateRequest, "value"> = {},
): Promise<string> {
  const result = await generateQrCode(value, options);
  return result.data_uri;
}
