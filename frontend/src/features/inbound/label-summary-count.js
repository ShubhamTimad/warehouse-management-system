// Summary endpoints return receipt rows without a total. Count only lightweight
// summaries, never material/serial detail records, to support the shared footer.
export async function countReceiptSummaries(fetchPage, filters = {}) {
  const limit = 200;
  let total = 0;
  while (true) {
    const rows = await fetchPage({ ...filters, limit, offset: total });
    total += rows.length;
    if (rows.length < limit) return total;
  }
}
