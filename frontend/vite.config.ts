import net from "node:net";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";

const frontendRoot = fileURLToPath(new URL(".", import.meta.url));

function isHtmlNavigation(req: IncomingMessage): boolean {
  const accept = req.headers.accept ?? "";
  return typeof accept === "string" && accept.includes("text/html");
}

function apiOnlyProxy(target: string): ProxyOptions {
  return {
    target,
    changeOrigin: true,
    bypass(req) {
      if (isHtmlNavigation(req)) {
        return req.url;
      }
      return undefined;
    },
  };
}

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/$/, "");
}

function parseCandidate(raw: string): URL | null {
  try {
    return new URL(normalizeBaseUrl(raw));
  } catch {
    return null;
  }
}

async function canConnect(url: URL): Promise<boolean> {
  const port = Number.parseInt(url.port || (url.protocol === "https:" ? "443" : "80"), 10);
  if (!Number.isFinite(port)) {
    return false;
  }

  return new Promise((resolve) => {
    const socket = net.createConnection({
      host: url.hostname,
      port,
    });

    const finish = (result: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(250);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

async function resolveBackendTarget(mode: string): Promise<string> {
  const repoEnv = loadEnv(mode, repoRoot, "");
  const frontendEnv = loadEnv(mode, process.cwd(), "");
  const env = {
    ...repoEnv,
    ...frontendEnv,
    ...process.env,
  };

  const explicitTarget =
    env.VITE_DEV_PROXY_TARGET || env.VITE_PROXY_TARGET || env.BACKEND_TARGET || env.VITE_API_PROXY_TARGET;
  if (explicitTarget) {
    return normalizeBaseUrl(explicitTarget);
  }

  const configuredProtocol = env.VITE_BACKEND_PROTOCOL === "https" ? "https" : "http";
  const configuredHost = env.VITE_BACKEND_HOST || env.BACKEND_HOST || "localhost";
  const configuredPort = env.VITE_BACKEND_PORT || env.BACKEND_PORT || "8000";
  const configuredTarget = `${configuredProtocol}://${configuredHost}:${configuredPort}`;

  const candidates = Array.from(
    new Set([
      configuredTarget,
      "http://localhost:8000",
      "http://127.0.0.1:8000",
      "http://localhost:9006",
      "http://127.0.0.1:9006",
    ]),
  );

  for (const rawCandidate of candidates) {
    const candidate = parseCandidate(rawCandidate);
    if (!candidate) {
      continue;
    }

    if (await canConnect(candidate)) {
      return normalizeBaseUrl(candidate.toString());
    }
  }

  return normalizeBaseUrl(configuredTarget);
}

export default defineConfig(async ({ mode }) => {
  const backendTarget = await resolveBackendTarget(mode);

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(frontendRoot, "src"),
      },
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      proxy: {
        "/login": apiOnlyProxy(backendTarget),
        "/refresh": apiOnlyProxy(backendTarget),
        "/me": apiOnlyProxy(backendTarget),
        "/auth": apiOnlyProxy(backendTarget),
        "/dashboard": apiOnlyProxy(backendTarget),
        "/warehouse": apiOnlyProxy(backendTarget),
        "/admin": apiOnlyProxy(backendTarget),
        "/forgot-password": apiOnlyProxy(backendTarget),
        "/reset-password": apiOnlyProxy(backendTarget),
      },
    },
  };
});
