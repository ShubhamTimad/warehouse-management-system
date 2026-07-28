import net from "node:net";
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

function parseCandidate(raw) {
  try {
    return new URL(normalizeBaseUrl(raw));
  } catch {
    return null;
  }
}

async function canConnect(url) {
  const port = Number.parseInt(url.port || (url.protocol === "https:" ? "443" : "80"), 10);
  if (!Number.isFinite(port)) {
    return false;
  }

  console.log(`[DEBUG vite.config.js] Testing connection to ${url.href}...`);
  return new Promise((resolve) => {
    const socket = net.createConnection({
      host: url.hostname,
      port,
    });

    const finish = (result) => {
      console.log(`[DEBUG vite.config.js] Connection to ${url.href} -> ${result}`);
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(250);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", (err) => {
      console.log(`[DEBUG vite.config.js] Error connecting to ${url.href}:`, err.message);
      finish(false);
    });
  });
}

async function resolveBackendTarget(mode) {
  console.log(`[DEBUG vite.config.js] Resolving backend target for mode: ${mode}...`);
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
    console.log(`[DEBUG vite.config.js] Found explicit target: ${explicitTarget}`);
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

  console.log(`[DEBUG vite.config.js] Candidates:`, candidates);

  for (const rawCandidate of candidates) {
    const candidate = parseCandidate(rawCandidate);
    if (!candidate) {
      continue;
    }

    if (await canConnect(candidate)) {
      console.log(`[DEBUG vite.config.js] Using candidate: ${candidate.toString()}`);
      return normalizeBaseUrl(candidate.toString());
    }
  }

  console.log(`[DEBUG vite.config.js] Fallback to configured target: ${configuredTarget}`);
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
      host: "127.0.0.1",
      port: 3111,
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
