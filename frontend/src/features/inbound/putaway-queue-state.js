// Keep an open document's other lines during a refresh that moves it out of a list tab.
// Only pageDocumentIds belong in the paginated list; retained rows are for the detail form.
export function mergePutawayQueuePage(currentTasks, currentReceipts, selectedDocumentId, result) {
  const selected = String(selectedDocumentId || "");
  const retainedTasks = selected ? currentTasks.filter(task => String(task.document_id) === selected) : [];
  const retainedReceipts = selected ? currentReceipts.filter(doc => String(doc.id) === selected) : [];
  const tasks = new Map([...retainedTasks, ...result.tasks].map(task => [String(task.id), task]));
  const receipts = new Map([...retainedReceipts, ...result.goods_receipts].map(doc => [String(doc.id), doc]));
  return {
    tasks: [...tasks.values()],
    goodsReceipts: [...receipts.values()],
    pageDocumentIds: result.goods_receipts.map(doc => String(doc.id)),
  };
}
