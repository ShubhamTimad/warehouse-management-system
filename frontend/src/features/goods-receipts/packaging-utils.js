/**
 * Packaging Types, UOM configurations and batch label calculation utilities.
 */

export const PACKAGING_TYPES = [
  { value: "PIECE", label: "Piece / Each", defaultUom: "PCS", sampleQty: "1 pc" },
  { value: "CASE", label: "Case / Box / Carton", defaultUom: "PCS", sampleQty: "100 pcs" },
  { value: "BAG", label: "Bag", defaultUom: "PCS", sampleQty: "100 pcs" },
  { value: "CRATE", label: "Crate", defaultUom: "PCS", sampleQty: "500 pcs" },
  { value: "PALLET", label: "Pallet", defaultUom: "CASE", sampleQty: "10 boxes" },
  { value: "DRUM", label: "Drum", defaultUom: "L", sampleQty: "200 L" },
  { value: "BARREL", label: "Barrel", defaultUom: "L", sampleQty: "150 L" },
  { value: "BOTTLE", label: "Bottle", defaultUom: "L", sampleQty: "1 L" },
  { value: "CAN", label: "Can / Jerrycan", defaultUom: "L", sampleQty: "20 L" },
  { value: "BUNDLE", label: "Bundle", defaultUom: "PCS", sampleQty: "10 pcs" },
  { value: "ROLL", label: "Roll / Coil", defaultUom: "M", sampleQty: "500 m" },
  { value: "SACK", label: "Sack", defaultUom: "KG", sampleQty: "50 kg" },
  { value: "TOTE", label: "Tote / Bin / IBC", defaultUom: "PCS", sampleQty: "50 pcs" },
];

export const PACKAGING_OPTIONS = PACKAGING_TYPES.map((pt) => ({
  value: pt.value,
  label: `${pt.label} (${pt.sampleQty})`,
}));

/**
 * Calculates packaging breakdown & label copies for a given total quantity and units-per-pack.
 * @param {number|string} totalQuantity 
 * @param {number|string} unitPerPack 
 * @returns {{
 *   fullPacks: number,
 *   partialQty: number,
 *   totalCopies: number,
 *   packages: Array<{ packNumber: number, totalPacks: number, quantity: number, isPartial: boolean, label: string }>
 * }}
 */
export function calculatePackagingBreakdown(totalQuantity, unitPerPack) {
  const qty = parseFloat(totalQuantity) || 0;
  const packSize = parseFloat(unitPerPack) || 0;

  if (qty <= 0) {
    return {
      fullPacks: 0,
      partialQty: 0,
      totalCopies: 0,
      packages: [],
    };
  }

  if (packSize <= 0) {
    return {
      fullPacks: 1,
      partialQty: 0,
      totalCopies: 1,
      packages: [
        {
          packNumber: 1,
          totalPacks: 1,
          quantity: qty,
          isPartial: false,
          label: `Pack 1 of 1 (${qty})`,
        },
      ],
    };
  }

  const fullPacks = Math.floor(qty / packSize);
  const partialQty = Number((qty - fullPacks * packSize).toFixed(4));
  const hasPartial = partialQty > 0;
  const totalCopies = fullPacks + (hasPartial ? 1 : 0);

  const packages = [];
  for (let i = 1; i <= fullPacks; i++) {
    packages.push({
      packNumber: i,
      totalPacks: totalCopies,
      quantity: packSize,
      isPartial: false,
      label: `Pack ${i} of ${totalCopies} (${packSize})`,
    });
  }
  if (hasPartial) {
    packages.push({
      packNumber: totalCopies,
      totalPacks: totalCopies,
      quantity: partialQty,
      isPartial: true,
      label: `Pack ${totalCopies} of ${totalCopies} (${partialQty} - Partial)`,
    });
  }

  return {
    fullPacks,
    partialQty,
    totalCopies,
    packages,
  };
}
