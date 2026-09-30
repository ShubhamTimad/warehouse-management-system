import type {InventoryQuant} from '../api/binTransferService';
import {parseScannedQrText} from './qr-scan-parser';

function parseQuantity(
  value: string | number | null | undefined,
): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export type MaterialScanMatch = {
  quant: InventoryQuant;
  quantity: number;
};

export function matchMaterialScanToQuant(
  scanValue: string,
  quants: InventoryQuant[],
): MaterialScanMatch | null {
  const normalized = scanValue.trim();
  if (!normalized || !quants.length) {
    return null;
  }

  const upper = normalized.toUpperCase();

  if (normalized.includes('|')) {
    const parts = normalized.split('|');
    if (parts.length >= 4) {
      const materialCode = parts[1]?.trim().toUpperCase() ?? '';
      const scannedQty = parseQuantity(parts[2]);
      const batchCode = parts[4]?.trim().toUpperCase() ?? '';
      const suNo = parts[5]?.trim().toUpperCase() ?? '';

      const candidates = quants.filter(quant => {
        if ((quant.material_code ?? '').toUpperCase() !== materialCode) {
          return false;
        }

        if (
          batchCode &&
          (quant.batch_code ?? '').toUpperCase() !== batchCode
        ) {
          return false;
        }

        if (suNo && (quant.su_no ?? '').toUpperCase() !== suNo) {
          return false;
        }

        return true;
      });

      const quant = candidates[0];
      if (quant) {
        const available = parseQuantity(quant.available_qty);
        const quantity =
          scannedQty > 0
            ? Math.min(scannedQty, available)
            : available;

        return {quant, quantity};
      }
    }
  }

  const parsedMaterial = parseScannedQrText(normalized, 'MATERIAL')?.toUpperCase();
  if (parsedMaterial) {
    const matMatch = quants.find(
      quant => (quant.material_code ?? '').toUpperCase() === parsedMaterial,
    );
    if (matMatch) {
      return {
        quant: matMatch,
        quantity: parseQuantity(matMatch.available_qty),
      };
    }
  }

  const materialMatch = quants.find(
    quant => (quant.material_code ?? '').toUpperCase() === upper,
  );
  if (materialMatch) {
    return {
      quant: materialMatch,
      quantity: parseQuantity(materialMatch.available_qty),
    };
  }

  const suMatch = quants.find(
    quant => (quant.su_no ?? '').toUpperCase() === upper,
  );
  if (suMatch) {
    return {
      quant: suMatch,
      quantity: parseQuantity(suMatch.available_qty),
    };
  }

  const batchMatches = quants.filter(
    quant => (quant.batch_code ?? '').toUpperCase() === upper,
  );
  if (batchMatches.length === 1) {
    return {
      quant: batchMatches[0],
      quantity: parseQuantity(batchMatches[0].available_qty),
    };
  }

  return null;
}
