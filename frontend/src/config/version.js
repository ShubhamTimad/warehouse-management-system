// Automatically resolved at build / dev time via Vite from git tag & commits
export const APP_VERSION =
  typeof __APP_VERSION__ !== "undefined" && __APP_VERSION__
    ? __APP_VERSION__
    : "v1.0.0.1";
