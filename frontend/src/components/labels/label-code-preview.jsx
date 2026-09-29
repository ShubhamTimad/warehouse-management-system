import { LabelQrPreview } from "./label-qr-preview";
import { LabelBarcodePreview } from "./label-barcode-preview";

export function LabelCodePreview({
  codeType = "qr",
  value,
  target,
  qrSize = 120,
  barcodeWidth = 1.6,
  barcodeHeight = 48,
  barcodeFontSize = 11,
  className = "",
}) {
  if (codeType === "barcode" || codeType === "rfid") {
    return (
      <LabelBarcodePreview
        value={value}
        target={target}
        width={barcodeWidth}
        height={barcodeHeight}
        fontSize={barcodeFontSize}
        className={className}
      />
    );
  }

  return <LabelQrPreview value={value} size={qrSize} className={className} />;
}
