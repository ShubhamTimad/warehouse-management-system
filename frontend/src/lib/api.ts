import { clearSession, getTokens, setTokens } from "./auth";
import type { TokenPair } from "../types/api";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

let refreshPromise: Promise<TokenPair | null> | null = null;

function buildUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${API_BASE_URL}${path}`;
}

async function parseResponse(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
}

function extractMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }

  if (
    detail &&
    typeof detail === "object" &&
    "detail" in detail &&
    typeof (detail as { detail?: unknown }).detail === "string"
  ) {
    return (detail as { detail: string }).detail;
  }

  if (
    detail &&
    typeof detail === "object" &&
    "error" in detail &&
    typeof (detail as { error?: unknown }).error === "string"
  ) {
    return (detail as { error: string }).error;
  }

  return fallback;
}

async function refreshTokens(): Promise<TokenPair | null> {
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

    const tokens = (await response.json()) as TokenPair;
    setTokens(tokens);
    return tokens;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  auth?: boolean;
  retryOnUnauthorized?: boolean;
}

async function requestResponse(path: string, options: RequestOptions = {}): Promise<Response> {
  const { auth = false, retryOnUnauthorized = true, body, headers, ...rest } = options;
  const tokenPair = getTokens();
  const resolvedHeaders = new Headers(headers ?? {});

  if (body !== undefined && !(body instanceof FormData)) {
    resolvedHeaders.set("Content-Type", "application/json");
  }

  if (auth && tokenPair?.access_token) {
    resolvedHeaders.set("Authorization", `Bearer ${tokenPair.access_token}`);
  }

  const response = await fetch(buildUrl(path), {
    ...rest,
    headers: resolvedHeaders,
    body:
      body instanceof FormData || body === undefined
        ? (body as BodyInit | undefined)
        : JSON.stringify(body),
  });

  if (response.status === 401 && auth && retryOnUnauthorized) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      return requestResponse(path, { ...options, retryOnUnauthorized: false });
    }
  }

  return response;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await requestResponse(path, options);

  const payload = await parseResponse(response);

  if (!response.ok) {
    throw new ApiError(
      extractMessage(payload, `Request failed with status ${response.status}`),
      response.status,
      payload,
    );
  }

  return payload as T;
}

export const api = {
  get<T>(path: string, options?: RequestOptions) {
    return request<T>(path, { ...options, method: "GET" });
  },
  async download(path: string, options?: RequestOptions) {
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
  },
  post<T>(path: string, body?: unknown, options?: RequestOptions) {
    return request<T>(path, { ...options, method: "POST", body });
  },
  put<T>(path: string, body?: unknown, options?: RequestOptions) {
    return request<T>(path, { ...options, method: "PUT", body });
  },
  patch<T>(path: string, body?: unknown, options?: RequestOptions) {
    return request<T>(path, { ...options, method: "PATCH", body });
  },
  delete<T>(path: string, options?: RequestOptions) {
    return request<T>(path, { ...options, method: "DELETE" });
  },
};
