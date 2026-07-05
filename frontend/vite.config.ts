import type { IncomingMessage } from "node:http";
import { defineConfig, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";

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

const backendTarget = "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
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
});
