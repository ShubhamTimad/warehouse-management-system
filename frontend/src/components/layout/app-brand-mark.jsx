import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const DEFAULT_LOGO_SRC = "/timad-logo.png";
const STORAGE_KEY = "wms.brandLogo.version";
const LOGO_EVENT = "wms:brand-logo-updated";
const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

function buildLogoSrc(version) {
  if (!version) return DEFAULT_LOGO_SRC;
  return `${API_BASE}/auth/brand-logo?v=${encodeURIComponent(version)}`;
}

function readStoredVersion() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function notifyBrandLogoUpdated(version) {
  try {
    if (version) sessionStorage.setItem(STORAGE_KEY, version);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(LOGO_EVENT, { detail: { version: version || null } }));
}

export function useBrandLogoSrc() {
  const [version, setVersion] = useState(readStoredVersion);

  useEffect(() => {
    let alive = true;
    api
      .get("/auth/brand-logo/meta")
      .then((meta) => {
        if (!alive) return;
        const next = meta?.configured && meta?.version ? String(meta.version) : null;
        setVersion(next);
        try {
          if (next) sessionStorage.setItem(STORAGE_KEY, next);
          else sessionStorage.removeItem(STORAGE_KEY);
        } catch {
          // ignore
        }
      })
      .catch(() => {});

    const onUpdate = (event) => {
      setVersion(event?.detail?.version || null);
    };
    window.addEventListener(LOGO_EVENT, onUpdate);
    return () => {
      alive = false;
      window.removeEventListener(LOGO_EVENT, onUpdate);
    };
  }, []);

  return {
    src: buildLogoSrc(version),
    isCustom: Boolean(version),
  };
}

const logoHeights = {
  sm: "h-8 max-w-[108px] w-auto shrink-0",
  md: "h-9 max-w-[128px] w-auto shrink-0",
  lg: "h-11 max-w-[156px] w-auto shrink-0",
};

export function AppBrandMark({
  className,
  collapsed = false,
  showSubtitle = false,
  size = "md",
  onDark = false,
}) {
  const { src } = useBrandLogoSrc();
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    setFallback(false);
  }, [src]);

  const logo = (
    <img
      src={fallback ? DEFAULT_LOGO_SRC : src}
      onError={() => setFallback(true)}
      alt="TiMAD — Lets Make IT Simple"
      className={cn(
        "w-auto shrink-0 object-contain object-left pointer-events-none select-none",
        logoHeights[size],
        collapsed && "h-8 max-w-9",
      )}
    />
  );

  const logoFrame = onDark ? (
    <div className="inline-flex shrink-0 items-center rounded-lg bg-white px-2.5 py-1.5 shadow-sm">
      {logo}
    </div>
  ) : (
    logo
  );

  if (collapsed) {
    return <div className={className}>{logoFrame}</div>;
  }

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-3",
        showSubtitle ? "w-full justify-start" : "w-auto justify-center",
        className,
      )}
    >
      {logoFrame}
      {showSubtitle ? (
        <div className="min-w-0 leading-tight">
          <p
            className={cn(
              "truncate text-sm font-semibold",
              onDark ? "text-white" : "text-foreground",
            )}
          >
            Warehouse Management
          </p>
          <p
            className={cn(
              "truncate text-xs",
              onDark ? "text-white/65" : "text-muted-foreground",
            )}
          >
            Enterprise Workspace
          </p>
        </div>
      ) : null}
    </div>
  );
}
