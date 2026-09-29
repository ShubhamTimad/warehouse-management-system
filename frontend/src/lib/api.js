import { clearSession, getTokens, setTokens } from "./auth";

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

const DEFAULT_API_BASE =
  typeof window !== "undefined" && window.location.hostname
    ? `http://${window.location.hostname}:9006`
    : "http://127.0.0.1:9006";

const API_BASE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_BASE).replace(/\/$/, "");

let refreshPromise = null;

function buildUrl(path) {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${API_BASE_URL}${path}`;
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
    return detail;
  }

  if (
    detail &&
    typeof detail === "object" &&
    "detail" in detail &&
    typeof detail.detail === "string"
  ) {
    return detail.detail;
  }

  if (
    detail &&
    typeof detail === "object" &&
    "error" in detail &&
    typeof detail.error === "string"
  ) {
    return detail.error;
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

  refreshPromise = (async () => {
    const response = await fetch(buildUrl("/refresh"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: stored.refresh_token }),
    });

    if (!response.ok) {
      clearSession();
      return null;
    }

    const tokens = await response.json();
    setTokens(tokens);
    return tokens;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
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
  }

  return response;
}

async function request(path, options = {}) {
  try {
    const response = await requestResponse(path, options);
    const payload = await parseResponse(response);

    if (!response.ok) {
      throw new ApiError(
        extractMessage(payload, `Request failed with status ${response.status}`),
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
}

export const api = {
  get(path, options) {
    return request(path, { ...options, method: "GET" });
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
