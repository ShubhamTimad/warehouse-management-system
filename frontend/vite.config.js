import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";

import { execSync } from "node:child_process";

const frontendRoot = fileURLToPath(new URL(".", import.meta.url));

function getGitVersion() {
  try {
    // 1. Find the latest 3-part base tag (e.g. v1.0.0)
    let baseTag = "v1.0.0";
    try {
      const tags = execSync("git tag -l 'v*.*.*' --sort=-creatordate", { encoding: "utf8" })
        .split("\n")
        .map((t) => t.trim())
        .filter((t) => /^v\d+\.\d+\.\d+$/.test(t));
      if (tags.length > 0) {
        baseTag = tags[0];
      }
    } catch {
      // fallback
    }

    // 2. Automatically compute 4th digit from commit count since base tag
    const commitCount = parseInt(
      execSync(`git rev-list --count ${baseTag}..HEAD`, { encoding: "utf8" }).trim(),
      10,
    ) || 0;

    return `${baseTag}.${commitCount}`;
  } catch {
    return "v1.0.0.1";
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
