const ACCESS_TOKEN_KEY = "wms_access_token";
const REFRESH_TOKEN_KEY = "wms_refresh_token";
const USER_KEY = "wms_user_profile";

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getTokens() {
  const storage = getStorage();
  if (!storage) {
    return null;
  }

  const access = storage.getItem(ACCESS_TOKEN_KEY);
  const refresh = storage.getItem(REFRESH_TOKEN_KEY);

  if (!access || !refresh) {
    return null;
  }

  return {
    access_token: access,
    refresh_token: refresh,
    token_type: "bearer",
  };
}

export function setTokens(tokens) {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  storage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
  storage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
}

export function clearTokens() {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  storage.removeItem(ACCESS_TOKEN_KEY);
  storage.removeItem(REFRESH_TOKEN_KEY);
}

export function getStoredUser() {
  const storage = getStorage();
  if (!storage) {
    return null;
  }

  const raw = storage.getItem(USER_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    storage.removeItem(USER_KEY);
    return null;
  }
}

export function setStoredUser(user) {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  storage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredUser() {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  storage.removeItem(USER_KEY);
}

export function clearSession() {
  clearTokens();
  clearStoredUser();
}

/** Decode JWT `exp` (ms since epoch). Returns null if the token cannot be parsed. */
export function parseJwtExpiryMs(token) {
  if (!token || typeof token !== "string") {
    return null;
  }

  try {
    const part = token.split(".")[1];
    if (!part) {
      return null;
    }
    const padded = part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4);
    const json = globalThis.atob(padded);
    const payload = JSON.parse(json);
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}
