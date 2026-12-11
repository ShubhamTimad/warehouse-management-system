import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Syncs a detail view's selected record ID with a URL query parameter (?detail=<id>)
 * so browser reload keeps the user on the detail page instead of redirecting to the list.
 */
export function useDetailUrlParam(paramName = "detail") {
  const [searchParams, setSearchParams] = useSearchParams();
  const detailId = searchParams.get(paramName) || "";

  const setDetailId = useCallback(
    (id: string | number | null | undefined) => {
      const value = id == null ? "" : String(id).trim();
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) {
            if (next.get(paramName) === value) return prev;
            next.set(paramName, value);
          } else {
            if (!next.has(paramName)) return prev;
            next.delete(paramName);
          }
          return next;
        },
        { replace: !value },
      );
    },
    [paramName, setSearchParams],
  );

  const clearDetailId = useCallback(() => setDetailId(null), [setDetailId]);

  return { detailId, setDetailId, clearDetailId };
}
