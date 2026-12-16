/** Only request data needed by the current label screen. */
export async function loadLabelQueueData({ labelService, goodsReceiptService }, {
  includePending = true,
  includeReceipts = true,
  includeHistory = true,
  includeMaterials = true,
  warehouseCode,
  search,
} = {}) {
  const [labels, pendingItems, receipts, materials] = await Promise.all([
    includeHistory ? labelService.getLabelHistory({ limit: 300, warehouse_code: warehouseCode, ...(search ? { search } : {}) }) : undefined,
    includePending ? labelService.getPendingLabels(search ? { limit: 100, search } : 100) : undefined,
    includeReceipts ? goodsReceiptService.getGoodsReceipts({ limit: 100 }) : undefined,
    includeReceipts && includeMaterials ? goodsReceiptService.getMaterials().catch(() => []) : undefined,
  ]);
  return { labels, pendingItems, receipts, materials };
}
