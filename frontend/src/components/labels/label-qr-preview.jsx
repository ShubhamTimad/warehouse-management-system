import { QRCodeSVG } from "qrcode.react";

export function LabelQrPreview({ value, size = 200 }) {
  if (value == null) {
    return null;
  }

  let payload = "";
  if (typeof value === "object") {
    try {
      payload = JSON.stringify(value);
    } catch (e) {
      payload = String(value);
    }
  } else {
    payload = String(value).trim();
  }

  if (!payload) {
    return null;
  }

  return (
    <QRCodeSVG
      value={payload}
      size={size}
      level="M"
      includeMargin={false}
      bgColor="#ffffff"
      fgColor="#101018"
      role="img"
      aria-label="Label QR Code"
    />
  );
}
