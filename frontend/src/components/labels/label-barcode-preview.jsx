import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

export function LabelBarcodePreview({
  value,
  target,
  width = 1.4,
  height = 55,
  fontSize = 12,
  displayValue = true,
  className = "",
}) {
  const svgRef = useRef(null);

  // Barcode encodes only:
  // - Serial-managed items: "SERIAL NO.: <serial_number>"
  // - Batch-managed / Standard items: "MATERIAL CODE: <material_code>"
  const barcodeValue = (() => {
    // 1. If explicit serial number exists
    const serial =
      target?.serialNumber ||
      (typeof value === "object" ? value?.serialNumber || value?.serial_no : null);
    if (serial) {
      return `SERIAL NO.: ${String(serial).trim()}`;
    }

    // 2. If target contains material code
    if (target?.materialCode) {
      return `MATERIAL CODE: ${String(target.materialCode).trim()}`;
    }

    // 3. If multiline or formatted string was passed in value
    if (typeof value === "string") {
      const str = value.trim();
      const lines = str.split("\n");
      const serialLine = lines.find(
        (l) => l.startsWith("SERIAL NO.:") || l.startsWith("SERIAL:"),
      );
      if (serialLine) {
        const sn = serialLine.replace(/^(SERIAL NO\.:|SERIAL:)/, "").trim();
        return `SERIAL NO.: ${sn}`;
      }

      const matLine = lines.find((l) => l.startsWith("MATERIAL CODE:"));
      if (matLine) {
        const mat = matLine.replace("MATERIAL CODE:", "").trim();
        return `MATERIAL CODE: ${mat}`;
      }

      return str;
    }

    return "";
  })();

  useEffect(() => {
    if (!svgRef.current || !barcodeValue) return;

    try {
      JsBarcode(svgRef.current, barcodeValue, {
        format: "CODE128",
        width,
        height,
        displayValue,
        fontSize,
        textMargin: 4,
        margin: 4,
        background: "#ffffff",
        lineColor: "#101018",
        font: "monospace",
        fontOptions: "bold",
      });
    } catch (err) {
      console.warn("JsBarcode render error:", err);
    }
  }, [barcodeValue, width, height, fontSize, displayValue]);

  if (!barcodeValue) {
    return (
      <div className="flex h-12 w-full items-center justify-center rounded border border-dashed border-gray-300 text-[10px] text-gray-400">
        No barcode data
      </div>
    );
  }

  return (
    <svg
      ref={svgRef}
      className={`max-w-full h-auto ${className}`}
      role="img"
      aria-label={`Barcode: ${barcodeValue}`}
    />
  );
}
