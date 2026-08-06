import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const frontendRoot = fileURLToPath(new URL(".", import.meta.url));

function isHtmlNavigation(req) {
  const accept = req.headers.accept ?? "";
  return typeof accept === "string" && accept.includes("text/html");
}

function apiOnlyProxy(target) {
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

function normalizeBaseUrl(raw) {
  return raw.trim().replace(/\/$/, "");
}

function resolveBackendTarget(mode) {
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
  const configuredHost = env.VITE_BACKEND_HOST || env.BACKEND_HOST || "127.0.0.1";
  const configuredPort = env.VITE_BACKEND_PORT || env.BACKEND_PORT || "9006";
  return normalizeBaseUrl(`${configuredProtocol}://${configuredHost}:${configuredPort}`);
}

export default defineConfig(({ mode }) => {
  const backendTarget = resolveBackendTarget(mode);

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(frontendRoot, "src"),
      },
    },
    server: {
      host: true,
      port: 3111,
      open: true,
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

