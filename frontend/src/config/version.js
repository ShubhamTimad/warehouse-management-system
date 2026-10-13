import versionData from "./version.json";

function formatVersion(v) {
  if (!v) return "V1.0.0.1";
  const str = String(v).trim();
  if (/^v/i.test(str)) {
    return "V" + str.slice(1);
  }
  return "V" + str;
}

// Automatically resolved at build / dev time via Vite define or version.json
export const APP_VERSION = formatVersion(
  (typeof __APP_VERSION__ !== "undefined" && __APP_VERSION__) ||
    versionData?.version ||
    "V1.0.0.1"
);

