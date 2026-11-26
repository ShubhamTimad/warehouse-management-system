import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, "..");
const versionJsonPath = path.resolve(frontendRoot, "src/config/version.json");
const packageJsonPath = path.resolve(frontendRoot, "package.json");

function hasGit() {
  try {
    if (!fs.existsSync(path.resolve(frontendRoot, "../.git"))) {
      return false;
    }
    execSync("git --version", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export function computeVersion() {
  if (process.env.VITE_APP_VERSION) {
    let v = process.env.VITE_APP_VERSION.trim();
    return /^v/i.test(v) ? "V" + v.slice(1) : "V" + v;
  }

  if (hasGit()) {
    try {
      let baseTag = "V1.0.0";
      try {
        const tags = execSync("git tag -l '[vV]*.*.*' --sort=-creatordate", {
          encoding: "utf8",
          stdio: ["pipe", "pipe", "ignore"],
        })
          .split("\n")
          .map((t) => t.trim())
          .filter((t) => /^[vV]\d+\.\d+\.\d+$/.test(t));
        if (tags.length > 0) {
          baseTag = tags[0].replace(/^v/i, "V");
        }
      } catch {
        // fallback
      }

      let commitCount =
        parseInt(
          execSync(`git rev-list --count ${baseTag}..HEAD`, {
            encoding: "utf8",
            stdio: ["pipe", "pipe", "ignore"],
          }).trim(),
          10
        ) || 0;

      try {
        const statusOutput = execSync("git status --porcelain", {
          encoding: "utf8",
          stdio: ["pipe", "pipe", "ignore"],
        }).trim();
        if (statusOutput.length > 0) {
          commitCount += 1;
        }
      } catch {}

      return `${baseTag}.${commitCount}`;
    } catch {
      // fallback to reading files below
    }
  }

  // If git is not available (e.g. inside Docker), read existing version.json
  try {
    if (fs.existsSync(versionJsonPath)) {
      const data = JSON.parse(fs.readFileSync(versionJsonPath, "utf8"));
      if (data.version) {
        let v = String(data.version).trim();
        return /^v/i.test(v) ? "V" + v.slice(1) : "V" + v;
      }
    }
  } catch {}

  // Or package.json
  try {
    if (fs.existsSync(packageJsonPath)) {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
      if (pkg.version) {
        let v = String(pkg.version).trim();
        return /^v/i.test(v) ? "V" + v.slice(1) : "V" + v;
      }
    }
  } catch {}

  return "V1.0.0.1";
}

export function syncVersion() {
  const version = computeVersion();
  const jsonContent = JSON.stringify({ version }, null, 2) + "\n";
  fs.writeFileSync(versionJsonPath, jsonContent, "utf8");

  try {
    const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
    const rawNum = version.replace(/^V/i, "");
    if (pkg.version !== rawNum) {
      pkg.version = rawNum;
      fs.writeFileSync(packageJsonPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
    }
  } catch {}

  console.log(`[version] Synced app version to ${version}`);
  return version;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  syncVersion();
}
