import { QRCodeSVG } from "qrcode.react";

interface LabelQrPreviewProps {
  value: string;
  size?: number;
}

export function LabelQrPreview({ value, size = 200 }: LabelQrPreviewProps) {
  const payload = value.trim();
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
      aria-label="Label QR code"
    />
  );
}
