import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

import { execSync } from "node:child_process";

const frontendRoot = fileURLToPath(new URL(".", import.meta.url));

import { computeVersion, syncVersion } from "./scripts/generate-version.js";

function getGitVersion() {
  try {
    return syncVersion();
  } catch {
    return computeVersion();
  }
}

function normalizeBaseUrl(raw) {
  return raw.trim().replace(/\/$/, "");
}

function resolveBackendTarget(mode) {
  const env = {
    ...loadEnv(mode, frontendRoot, ""),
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
  const appVersion = getGitVersion();

  return {
    appType: "spa",
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      "import.meta.env.VITE_API_URL": JSON.stringify(process.env.VITE_API_URL || "/api"),
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(frontendRoot, "src"),
      },
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-router-dom",
        "lucide-react",
        "clsx",
        "tailwind-merge",
        "class-variance-authority",
        "qrcode.react",
        "html5-qrcode",
        "sonner",
      ],
    },
    server: {
      host: "0.0.0.0",
      port: 3111,
      strictPort: true,
      open: false,
      watch: {
        ignored: ["**/android/**", "**/dist/**", "**/.git/**"],
      },
      proxy: {
        "/api": {
          target: backendTarget,
          changeOrigin: true,
        },
        "/sqladmin": {
          target: backendTarget,
          changeOrigin: true,
        },
      },
    },
    build: {
      chunkSizeWarningLimit: 1500,
      modulePreload: {
        resolveDependencies(filename, deps) {
          // Do not prefetch heavy optional libs on every page load.
          return deps.filter(
            (dep) => !/(^|\/)pdf-|scanner-|xlsx/i.test(dep),
          );
        },
      },
      rollupOptions: {
        maxParallelFileOps: 2,
        output: {
          manualChunks(id) {
            if (id.includes("node_modules")) {
              if (id.includes("pdfjs-dist")) return "pdf";
              if (id.includes("xlsx")) return "xlsx";
              if (
                id.includes("html5-qrcode") ||
                id.includes("jsbarcode") ||
                id.includes("qrcode.react")
              ) {
                return "scanner";
              }
              return "vendor";
            }
          },
        },
      },
    },
    preview: {
      host: "0.0.0.0",
      port: 3111,
      strictPort: true,
      open: false,
      proxy: {
        "/api": {
          target: backendTarget,
          changeOrigin: true,
        },
        "/sqladmin": {
          target: backendTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
