const STORAGE_KEY = "wms_workspace_transaction_drafts";
const MAX_DRAFTS = 100;

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readDrafts() {
  const storage = getStorage();
  if (!storage) return [];

  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    storage.removeItem(STORAGE_KEY);
    return [];
  }
}

function writeDrafts(drafts) {
  const storage = getStorage();
  if (!storage) return;
  storage.setItem(STORAGE_KEY, JSON.stringify(drafts.slice(0, MAX_DRAFTS)));
}

function normalizeIdentifier(value) {
  return String(value ?? "").trim().toLowerCase();
}

function makeDraftId(userId, transactionType, referenceNumber) {
  return [normalizeIdentifier(userId), transactionType, normalizeIdentifier(referenceNumber)].join("::");
}

function upsertDraft(nextDraft) {
  const drafts = readDrafts();
  const filtered = drafts.filter((draft) => draft.id !== nextDraft.id);
  filtered.unshift(nextDraft);
  writeDrafts(filtered);
  return nextDraft;
}

export function listWorkspaceDrafts(userId) {
  return readDrafts()
    .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime());
}

export function getWorkspaceDraft(userId, transactionType, referenceNumber) {
  const drafts = readDrafts();
  // 1. Try to find the exact match for this user
  const id = makeDraftId(userId, transactionType, referenceNumber);
  const exact = drafts.find((draft) => draft.id === id);
  if (exact) return exact;

  // 2. Fallback to any user's draft for this transaction type and reference number
  const fallback = drafts.find(
    (draft) =>
      draft.transactionType === transactionType &&
      normalizeIdentifier(draft.referenceNumber) === normalizeIdentifier(referenceNumber)
  );
  return fallback ?? null;
}

export function saveWorkspaceDraft({
  userId,
  transactionType,
  referenceNumber,
  material,
  currentStep,
  status = "Process Saved",
  routePage,
  payload,
}) {
  const timestamp = new Date().toISOString();
  const existing = getWorkspaceDraft(userId, transactionType, referenceNumber);
  const nextDraft = {
    id: makeDraftId(userId, transactionType, referenceNumber),
    userId,
    transactionType,
    referenceNumber,
    material: material ?? existing?.material ?? "—",
    currentStep,
    status,
    routePage,
    payload,
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
  };

  return upsertDraft(nextDraft);
}

export function clearWorkspaceDraft(userId, transactionType, referenceNumber) {
  const id = makeDraftId(userId, transactionType, referenceNumber);
  const drafts = readDrafts();
  const nextDrafts = drafts.filter((draft) => draft.id !== id);
  writeDrafts(nextDrafts);
}
