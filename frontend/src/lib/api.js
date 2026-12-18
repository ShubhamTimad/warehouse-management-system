import { clearSession, getTokens, parseJwtExpiryMs, setTokens } from "./auth";
import { createPendingReads } from "./pending-reads";

const pendingReads = createPendingReads();

export class ApiError extends Error {
  status;
  detail;

  constructor(message, status, detail) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

const DEFAULT_API_BASE = "/api";

const API_BASE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_BASE).replace(/\/$/, "");

let refreshPromise = null;
let onSessionExpired = null;
let sessionExpiredNotified = false;

/** Called once when the session is truly dead (refresh failed). AuthProvider should logout. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

export function resetSessionExpiredGuard() {
  sessionExpiredNotified = false;
}

function notifySessionExpired() {
  if (sessionExpiredNotified) {
    return;
  }
  sessionExpiredNotified = true;
  try {
    onSessionExpired?.();
  } catch {
    // Auth layer must not break API callers.
  }
}

function buildUrl(path) {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  const cleanBase = API_BASE_URL.replace(/\/$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (cleanBase.endsWith("/api") && cleanPath.startsWith("/api/")) {
    return cleanPath;
  }

  return `${cleanBase}${cleanPath}`;
}

async function parseResponse(response) {
  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  return response.text();
}

function extractMessage(detail, fallback) {
  if (typeof detail === "string" && detail.trim()) {
    const trimmed = detail.trim();
    // Check if the response is an HTML page (e.g. from Nginx, Apache, or reverse proxy)
    if (
      trimmed.startsWith("<") ||
      trimmed.includes("<html") ||
      trimmed.includes("<!DOCTYPE") ||
      trimmed.includes("<body") ||
      trimmed.includes("<title>")
    ) {
      if (
        trimmed.includes("413 Request Entity Too Large") ||
        trimmed.includes("413")
      ) {
        return "The uploaded file is too large. Please upload an image or attachment under 10MB.";
      }
      if (trimmed.includes("502 Bad Gateway")) {
        return "The server is temporarily unavailable (Bad Gateway). Please try again shortly.";
      }
      if (trimmed.includes("504 Gateway Time-out")) {
        return "The request timed out. Please try again.";
      }
      return fallback || "Server error occurred. Please try again.";
    }
    return trimmed;
  }

  if (
    detail &&
    typeof detail === "object" &&
    "detail" in detail &&
    typeof detail.detail === "string"
  ) {
    return extractMessage(detail.detail, fallback);
  }

  if (
    detail &&
    typeof detail === "object" &&
    "message" in detail &&
    typeof detail.message === "string"
  ) {
    return extractMessage(detail.message, fallback);
  }

  if (
    detail &&
    typeof detail === "object" &&
    "error" in detail &&
    typeof detail.error === "string"
  ) {
    return extractMessage(detail.error, fallback);
  }

  return fallback;
}

async function refreshTokens() {
  if (refreshPromise) {
    return refreshPromise;
  }

  const stored = getTokens();
  if (!stored) {
    return null;
  }

  const attemptedRefresh = stored.refresh_token;

  refreshPromise = (async () => {
    const response = await fetch(buildUrl("/refresh"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: attemptedRefresh }),
    });

    if (!response.ok) {
      // Another tab may have rotated the refresh token already.
      const latest = getTokens();
      if (latest?.refresh_token && latest.refresh_token !== attemptedRefresh) {
        sessionExpiredNotified = false;
        return latest;
      }
      clearSession();
      notifySessionExpired();
      return null;
    }

    const tokens = await response.json();
    setTokens(tokens);
    sessionExpiredNotified = false;
    return tokens;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

/**
 * Refresh the access token when it is expired or within `skewMs` of expiry.
 * Used by the idle tracker so active users never hit a hard JWT wall.
 */
export async function ensureFreshAccessToken(skewMs = 60_000) {
  const tokens = getTokens();
  if (!tokens?.access_token) {
    return null;
  }

  const expiresAt = parseJwtExpiryMs(tokens.access_token);
  if (expiresAt == null) {
    return tokens;
  }

  if (expiresAt - Date.now() > skewMs) {
    return tokens;
  }

  return refreshTokens();
}

async function requestResponse(path, options = {}) {
  const {
    auth = true,
    retryOnUnauthorized = true,
    body,
    headers,
    ...rest
  } = options;
  const tokenPair = getTokens();
  const resolvedHeaders = new Headers(headers ?? {});

  if (body !== undefined && !(body instanceof FormData)) {
    resolvedHeaders.set("Content-Type", "application/json");
  }

  // Always send the login token when one is stored, unless the caller opts out.
  // A missing header is what makes the API reply "Not authenticated" mid-work.
  if (auth !== false && tokenPair?.access_token) {
    resolvedHeaders.set("Authorization", `Bearer ${tokenPair.access_token}`);
  }

  const response = await fetch(buildUrl(path), {
    ...rest,
    headers: resolvedHeaders,
    cache: "no-cache",
    body:
      body instanceof FormData || body === undefined
        ? body
        : JSON.stringify(body),
  });

  if (response.status === 401 && auth !== false && retryOnUnauthorized && getTokens()?.refresh_token) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      return requestResponse(path, { ...options, auth: true, retryOnUnauthorized: false });
    }
    // refreshTokens already notified session expired + cleared storage
  }

  return response;
}

async function request(path, options = {}) {
  try {
    const response = await requestResponse(path, options);
    const payload = await parseResponse(response);

    if (!response.ok) {
      let defaultFallback = `Request failed with status ${response.status}`;
      if (response.status === 413) {
        defaultFallback = "The uploaded file is too large. Please upload an image or attachment under 10MB.";
      }
      throw new ApiError(
        extractMessage(payload, defaultFallback),
        response.status,
        payload,
      );
    }

    if (["POST", "PUT", "PATCH", "DELETE"].includes(options.method)) pendingReads.clear();
    return payload;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (
      err?.name === "TypeError" &&
      (err?.message === "Failed to fetch" ||
        err?.message?.includes("fetch") ||
        err?.message?.includes("NetworkError") ||
        err?.message?.includes("Load failed"))
    ) {
      throw new ApiError(
        "No internet connection. Please check your network and try again.",
        0,
        null,
      );
    }
    throw err;
  }
}

export const api = {
  get(path, options) {
    const { dedupe = false, ...rest } = options ?? {};
    const load = () => request(path, { ...rest, method: "GET" });
    // Opt-in only. Custom headers and cancellation retain their own request.
    if (!dedupe || rest.headers || rest.signal || rest.body) return load();
    const session = rest.auth === false ? "public" : getTokens()?.access_token ?? "anonymous";
    return pendingReads.read(`${session}:${path}`, load);
  },
  /** GET that also returns pagination headers (X-Total-Count / X-Page / X-Page-Size). */
  async getPage(path, options = {}) {
    try {
      const response = await requestResponse(path, { ...options, method: "GET" });
      const payload = await parseResponse(response);
      if (!response.ok) {
        throw new ApiError(
          extractMessage(payload, `Request failed with status ${response.status}`),
          response.status,
          payload,
        );
      }
      const totalHeader = response.headers.get("X-Total-Count");
      const pageHeader = response.headers.get("X-Page");
      const pageSizeHeader = response.headers.get("X-Page-Size");
      const items = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.items)
          ? payload.items
          : [];
      return {
        items,
        total: totalHeader != null && totalHeader !== "" ? Number(totalHeader) : items.length,
        page: pageHeader != null && pageHeader !== "" ? Number(pageHeader) : 1,
        pageSize: pageSizeHeader != null && pageSizeHeader !== "" ? Number(pageSizeHeader) : items.length,
      };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (
        err?.name === "TypeError" &&
        (err?.message === "Failed to fetch" ||
          err?.message?.includes("fetch") ||
          err?.message?.includes("NetworkError") ||
          err?.message?.includes("Load failed"))
      ) {
        throw new ApiError(
          "No internet connection. Please check your network and try again.",
          0,
          null,
        );
      }
      throw err;
    }
  },

  async download(path, options) {
    try {
      const response = await requestResponse(path, { ...options, method: "GET" });
      const payload = await response.blob();

      if (!response.ok) {
        throw new ApiError(
          `Request failed with status ${response.status}`,
          response.status,
          payload,
        );
      }

      return payload;
    } catch (err) {
      if (err instanceof ApiError) {
        throw err;
      }
      if (
        err?.name === "TypeError" &&
        (err?.message === "Failed to fetch" ||
          err?.message?.includes("fetch") ||
          err?.message?.includes("NetworkError") ||
          err?.message?.includes("Load failed"))
      ) {
        throw new ApiError(
          "No internet connection. Please check your network and try again.",
          0,
          null,
        );
      }
      throw err;
    }
  },
  post(path, body, options) {
    return request(path, { ...options, method: "POST", body });
  },
  put(path, body, options) {
    return request(path, { ...options, method: "PUT", body });
  },
  patch(path, body, options) {
    return request(path, { ...options, method: "PATCH", body });
  },
  delete(path, options) {
    return request(path, { ...options, method: "DELETE" });
  },
};
