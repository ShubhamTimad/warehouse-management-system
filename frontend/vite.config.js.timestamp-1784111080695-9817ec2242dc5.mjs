// vite.config.js
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "file:///Users/shubhambharambe/Desktop/INV-3/warehouse-management-system/frontend/node_modules/@tailwindcss/vite/dist/index.mjs";
import { defineConfig, loadEnv } from "file:///Users/shubhambharambe/Desktop/INV-3/warehouse-management-system/frontend/node_modules/vite/dist/node/index.js";
import react from "file:///Users/shubhambharambe/Desktop/INV-3/warehouse-management-system/frontend/node_modules/@vitejs/plugin-react/dist/index.js";
var __vite_injected_original_import_meta_url = "file:///Users/shubhambharambe/Desktop/INV-3/warehouse-management-system/frontend/vite.config.js";
var frontendRoot = fileURLToPath(new URL(".", __vite_injected_original_import_meta_url));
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
      return void 0;
    }
  };
}
var repoRoot = fileURLToPath(new URL("..", __vite_injected_original_import_meta_url));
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
      port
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
    ...process.env
  };
  const explicitTarget = env.VITE_DEV_PROXY_TARGET || env.VITE_PROXY_TARGET || env.BACKEND_TARGET || env.VITE_API_PROXY_TARGET;
  if (explicitTarget) {
    console.log(`[DEBUG vite.config.js] Found explicit target: ${explicitTarget}`);
    return normalizeBaseUrl(explicitTarget);
  }
  const configuredProtocol = env.VITE_BACKEND_PROTOCOL === "https" ? "https" : "http";
  const configuredHost = env.VITE_BACKEND_HOST || env.BACKEND_HOST || "localhost";
  const configuredPort = env.VITE_BACKEND_PORT || env.BACKEND_PORT || "8000";
  const configuredTarget = `${configuredProtocol}://${configuredHost}:${configuredPort}`;
  const candidates = Array.from(
    /* @__PURE__ */ new Set([
      configuredTarget,
      "http://localhost:8000",
      "http://127.0.0.1:8000",
      "http://localhost:9006",
      "http://127.0.0.1:9006"
    ])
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
var vite_config_default = defineConfig(async ({ mode }) => {
  const backendTarget = await resolveBackendTarget(mode);
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(frontendRoot, "src")
      }
    },
    server: {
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
        "/reset-password": apiOnlyProxy(backendTarget)
      }
    }
  };
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcuanMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCIvVXNlcnMvc2h1YmhhbWJoYXJhbWJlL0Rlc2t0b3AvSU5WLTMvd2FyZWhvdXNlLW1hbmFnZW1lbnQtc3lzdGVtL2Zyb250ZW5kXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCIvVXNlcnMvc2h1YmhhbWJoYXJhbWJlL0Rlc2t0b3AvSU5WLTMvd2FyZWhvdXNlLW1hbmFnZW1lbnQtc3lzdGVtL2Zyb250ZW5kL3ZpdGUuY29uZmlnLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9Vc2Vycy9zaHViaGFtYmhhcmFtYmUvRGVza3RvcC9JTlYtMy93YXJlaG91c2UtbWFuYWdlbWVudC1zeXN0ZW0vZnJvbnRlbmQvdml0ZS5jb25maWcuanNcIjtpbXBvcnQgbmV0IGZyb20gXCJub2RlOm5ldFwiO1xuaW1wb3J0IHBhdGggZnJvbSBcIm5vZGU6cGF0aFwiO1xuaW1wb3J0IHsgZmlsZVVSTFRvUGF0aCB9IGZyb20gXCJub2RlOnVybFwiO1xuaW1wb3J0IHRhaWx3aW5kY3NzIGZyb20gXCJAdGFpbHdpbmRjc3Mvdml0ZVwiO1xuaW1wb3J0IHsgZGVmaW5lQ29uZmlnLCBsb2FkRW52IH0gZnJvbSBcInZpdGVcIjtcbmltcG9ydCByZWFjdCBmcm9tIFwiQHZpdGVqcy9wbHVnaW4tcmVhY3RcIjtcblxuY29uc3QgZnJvbnRlbmRSb290ID0gZmlsZVVSTFRvUGF0aChuZXcgVVJMKFwiLlwiLCBpbXBvcnQubWV0YS51cmwpKTtcblxuZnVuY3Rpb24gaXNIdG1sTmF2aWdhdGlvbihyZXEpIHtcbiAgY29uc3QgYWNjZXB0ID0gcmVxLmhlYWRlcnMuYWNjZXB0ID8/IFwiXCI7XG4gIHJldHVybiB0eXBlb2YgYWNjZXB0ID09PSBcInN0cmluZ1wiICYmIGFjY2VwdC5pbmNsdWRlcyhcInRleHQvaHRtbFwiKTtcbn1cblxuZnVuY3Rpb24gYXBpT25seVByb3h5KHRhcmdldCkge1xuICByZXR1cm4ge1xuICAgIHRhcmdldCxcbiAgICBjaGFuZ2VPcmlnaW46IHRydWUsXG4gICAgYnlwYXNzKHJlcSkge1xuICAgICAgaWYgKGlzSHRtbE5hdmlnYXRpb24ocmVxKSkge1xuICAgICAgICByZXR1cm4gcmVxLnVybDtcbiAgICAgIH1cbiAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgfSxcbiAgfTtcbn1cblxuY29uc3QgcmVwb1Jvb3QgPSBmaWxlVVJMVG9QYXRoKG5ldyBVUkwoXCIuLlwiLCBpbXBvcnQubWV0YS51cmwpKTtcblxuZnVuY3Rpb24gbm9ybWFsaXplQmFzZVVybChyYXcpIHtcbiAgcmV0dXJuIHJhdy50cmltKCkucmVwbGFjZSgvXFwvJC8sIFwiXCIpO1xufVxuXG5mdW5jdGlvbiBwYXJzZUNhbmRpZGF0ZShyYXcpIHtcbiAgdHJ5IHtcbiAgICByZXR1cm4gbmV3IFVSTChub3JtYWxpemVCYXNlVXJsKHJhdykpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBjYW5Db25uZWN0KHVybCkge1xuICBjb25zdCBwb3J0ID0gTnVtYmVyLnBhcnNlSW50KHVybC5wb3J0IHx8ICh1cmwucHJvdG9jb2wgPT09IFwiaHR0cHM6XCIgPyBcIjQ0M1wiIDogXCI4MFwiKSwgMTApO1xuICBpZiAoIU51bWJlci5pc0Zpbml0ZShwb3J0KSkge1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxuXG4gIGNvbnNvbGUubG9nKGBbREVCVUcgdml0ZS5jb25maWcuanNdIFRlc3RpbmcgY29ubmVjdGlvbiB0byAke3VybC5ocmVmfS4uLmApO1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcbiAgICBjb25zdCBzb2NrZXQgPSBuZXQuY3JlYXRlQ29ubmVjdGlvbih7XG4gICAgICBob3N0OiB1cmwuaG9zdG5hbWUsXG4gICAgICBwb3J0LFxuICAgIH0pO1xuXG4gICAgY29uc3QgZmluaXNoID0gKHJlc3VsdCkgPT4ge1xuICAgICAgY29uc29sZS5sb2coYFtERUJVRyB2aXRlLmNvbmZpZy5qc10gQ29ubmVjdGlvbiB0byAke3VybC5ocmVmfSAtPiAke3Jlc3VsdH1gKTtcbiAgICAgIHNvY2tldC5yZW1vdmVBbGxMaXN0ZW5lcnMoKTtcbiAgICAgIHNvY2tldC5kZXN0cm95KCk7XG4gICAgICByZXNvbHZlKHJlc3VsdCk7XG4gICAgfTtcblxuICAgIHNvY2tldC5zZXRUaW1lb3V0KDI1MCk7XG4gICAgc29ja2V0Lm9uY2UoXCJjb25uZWN0XCIsICgpID0+IGZpbmlzaCh0cnVlKSk7XG4gICAgc29ja2V0Lm9uY2UoXCJ0aW1lb3V0XCIsICgpID0+IGZpbmlzaChmYWxzZSkpO1xuICAgIHNvY2tldC5vbmNlKFwiZXJyb3JcIiwgKGVycikgPT4ge1xuICAgICAgY29uc29sZS5sb2coYFtERUJVRyB2aXRlLmNvbmZpZy5qc10gRXJyb3IgY29ubmVjdGluZyB0byAke3VybC5ocmVmfTpgLCBlcnIubWVzc2FnZSk7XG4gICAgICBmaW5pc2goZmFsc2UpO1xuICAgIH0pO1xuICB9KTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJhY2tlbmRUYXJnZXQobW9kZSkge1xuICBjb25zb2xlLmxvZyhgW0RFQlVHIHZpdGUuY29uZmlnLmpzXSBSZXNvbHZpbmcgYmFja2VuZCB0YXJnZXQgZm9yIG1vZGU6ICR7bW9kZX0uLi5gKTtcbiAgY29uc3QgcmVwb0VudiA9IGxvYWRFbnYobW9kZSwgcmVwb1Jvb3QsIFwiXCIpO1xuICBjb25zdCBmcm9udGVuZEVudiA9IGxvYWRFbnYobW9kZSwgcHJvY2Vzcy5jd2QoKSwgXCJcIik7XG4gIGNvbnN0IGVudiA9IHtcbiAgICAuLi5yZXBvRW52LFxuICAgIC4uLmZyb250ZW5kRW52LFxuICAgIC4uLnByb2Nlc3MuZW52LFxuICB9O1xuXG4gIGNvbnN0IGV4cGxpY2l0VGFyZ2V0ID1cbiAgICBlbnYuVklURV9ERVZfUFJPWFlfVEFSR0VUIHx8IGVudi5WSVRFX1BST1hZX1RBUkdFVCB8fCBlbnYuQkFDS0VORF9UQVJHRVQgfHwgZW52LlZJVEVfQVBJX1BST1hZX1RBUkdFVDtcbiAgaWYgKGV4cGxpY2l0VGFyZ2V0KSB7XG4gICAgY29uc29sZS5sb2coYFtERUJVRyB2aXRlLmNvbmZpZy5qc10gRm91bmQgZXhwbGljaXQgdGFyZ2V0OiAke2V4cGxpY2l0VGFyZ2V0fWApO1xuICAgIHJldHVybiBub3JtYWxpemVCYXNlVXJsKGV4cGxpY2l0VGFyZ2V0KTtcbiAgfVxuXG4gIGNvbnN0IGNvbmZpZ3VyZWRQcm90b2NvbCA9IGVudi5WSVRFX0JBQ0tFTkRfUFJPVE9DT0wgPT09IFwiaHR0cHNcIiA/IFwiaHR0cHNcIiA6IFwiaHR0cFwiO1xuICBjb25zdCBjb25maWd1cmVkSG9zdCA9IGVudi5WSVRFX0JBQ0tFTkRfSE9TVCB8fCBlbnYuQkFDS0VORF9IT1NUIHx8IFwibG9jYWxob3N0XCI7XG4gIGNvbnN0IGNvbmZpZ3VyZWRQb3J0ID0gZW52LlZJVEVfQkFDS0VORF9QT1JUIHx8IGVudi5CQUNLRU5EX1BPUlQgfHwgXCI4MDAwXCI7XG4gIGNvbnN0IGNvbmZpZ3VyZWRUYXJnZXQgPSBgJHtjb25maWd1cmVkUHJvdG9jb2x9Oi8vJHtjb25maWd1cmVkSG9zdH06JHtjb25maWd1cmVkUG9ydH1gO1xuXG4gIGNvbnN0IGNhbmRpZGF0ZXMgPSBBcnJheS5mcm9tKFxuICAgIG5ldyBTZXQoW1xuICAgICAgY29uZmlndXJlZFRhcmdldCxcbiAgICAgIFwiaHR0cDovL2xvY2FsaG9zdDo4MDAwXCIsXG4gICAgICBcImh0dHA6Ly8xMjcuMC4wLjE6ODAwMFwiLFxuICAgICAgXCJodHRwOi8vbG9jYWxob3N0OjkwMDZcIixcbiAgICAgIFwiaHR0cDovLzEyNy4wLjAuMTo5MDA2XCIsXG4gICAgXSksXG4gICk7XG5cbiAgY29uc29sZS5sb2coYFtERUJVRyB2aXRlLmNvbmZpZy5qc10gQ2FuZGlkYXRlczpgLCBjYW5kaWRhdGVzKTtcblxuICBmb3IgKGNvbnN0IHJhd0NhbmRpZGF0ZSBvZiBjYW5kaWRhdGVzKSB7XG4gICAgY29uc3QgY2FuZGlkYXRlID0gcGFyc2VDYW5kaWRhdGUocmF3Q2FuZGlkYXRlKTtcbiAgICBpZiAoIWNhbmRpZGF0ZSkge1xuICAgICAgY29udGludWU7XG4gICAgfVxuXG4gICAgaWYgKGF3YWl0IGNhbkNvbm5lY3QoY2FuZGlkYXRlKSkge1xuICAgICAgY29uc29sZS5sb2coYFtERUJVRyB2aXRlLmNvbmZpZy5qc10gVXNpbmcgY2FuZGlkYXRlOiAke2NhbmRpZGF0ZS50b1N0cmluZygpfWApO1xuICAgICAgcmV0dXJuIG5vcm1hbGl6ZUJhc2VVcmwoY2FuZGlkYXRlLnRvU3RyaW5nKCkpO1xuICAgIH1cbiAgfVxuXG4gIGNvbnNvbGUubG9nKGBbREVCVUcgdml0ZS5jb25maWcuanNdIEZhbGxiYWNrIHRvIGNvbmZpZ3VyZWQgdGFyZ2V0OiAke2NvbmZpZ3VyZWRUYXJnZXR9YCk7XG4gIHJldHVybiBub3JtYWxpemVCYXNlVXJsKGNvbmZpZ3VyZWRUYXJnZXQpO1xufVxuXG5leHBvcnQgZGVmYXVsdCBkZWZpbmVDb25maWcoYXN5bmMgKHsgbW9kZSB9KSA9PiB7XG4gIGNvbnN0IGJhY2tlbmRUYXJnZXQgPSBhd2FpdCByZXNvbHZlQmFja2VuZFRhcmdldChtb2RlKTtcblxuICByZXR1cm4ge1xuICAgIHBsdWdpbnM6IFtyZWFjdCgpLCB0YWlsd2luZGNzcygpXSxcbiAgICByZXNvbHZlOiB7XG4gICAgICBhbGlhczoge1xuICAgICAgICBcIkBcIjogcGF0aC5yZXNvbHZlKGZyb250ZW5kUm9vdCwgXCJzcmNcIiksXG4gICAgICB9LFxuICAgIH0sXG4gICAgc2VydmVyOiB7XG4gICAgICBwb3J0OiAzMTExLFxuICAgICAgcHJveHk6IHtcbiAgICAgICAgXCIvbG9naW5cIjogYXBpT25seVByb3h5KGJhY2tlbmRUYXJnZXQpLFxuICAgICAgICBcIi9yZWZyZXNoXCI6IGFwaU9ubHlQcm94eShiYWNrZW5kVGFyZ2V0KSxcbiAgICAgICAgXCIvbWVcIjogYXBpT25seVByb3h5KGJhY2tlbmRUYXJnZXQpLFxuICAgICAgICBcIi9hdXRoXCI6IGFwaU9ubHlQcm94eShiYWNrZW5kVGFyZ2V0KSxcbiAgICAgICAgXCIvZGFzaGJvYXJkXCI6IGFwaU9ubHlQcm94eShiYWNrZW5kVGFyZ2V0KSxcbiAgICAgICAgXCIvd2FyZWhvdXNlXCI6IGFwaU9ubHlQcm94eShiYWNrZW5kVGFyZ2V0KSxcbiAgICAgICAgXCIvYWRtaW5cIjogYXBpT25seVByb3h5KGJhY2tlbmRUYXJnZXQpLFxuICAgICAgICBcIi9mb3Jnb3QtcGFzc3dvcmRcIjogYXBpT25seVByb3h5KGJhY2tlbmRUYXJnZXQpLFxuICAgICAgICBcIi9yZXNldC1wYXNzd29yZFwiOiBhcGlPbmx5UHJveHkoYmFja2VuZFRhcmdldCksXG4gICAgICB9LFxuICAgIH0sXG4gIH07XG59KTtcbiJdLAogICJtYXBwaW5ncyI6ICI7QUFBNlksT0FBTyxTQUFTO0FBQzdaLE9BQU8sVUFBVTtBQUNqQixTQUFTLHFCQUFxQjtBQUM5QixPQUFPLGlCQUFpQjtBQUN4QixTQUFTLGNBQWMsZUFBZTtBQUN0QyxPQUFPLFdBQVc7QUFMd08sSUFBTSwyQ0FBMkM7QUFPM1MsSUFBTSxlQUFlLGNBQWMsSUFBSSxJQUFJLEtBQUssd0NBQWUsQ0FBQztBQUVoRSxTQUFTLGlCQUFpQixLQUFLO0FBQzdCLFFBQU0sU0FBUyxJQUFJLFFBQVEsVUFBVTtBQUNyQyxTQUFPLE9BQU8sV0FBVyxZQUFZLE9BQU8sU0FBUyxXQUFXO0FBQ2xFO0FBRUEsU0FBUyxhQUFhLFFBQVE7QUFDNUIsU0FBTztBQUFBLElBQ0w7QUFBQSxJQUNBLGNBQWM7QUFBQSxJQUNkLE9BQU8sS0FBSztBQUNWLFVBQUksaUJBQWlCLEdBQUcsR0FBRztBQUN6QixlQUFPLElBQUk7QUFBQSxNQUNiO0FBQ0EsYUFBTztBQUFBLElBQ1Q7QUFBQSxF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
