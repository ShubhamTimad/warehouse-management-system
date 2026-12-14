import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Predictable search match: case-insensitive substring, multi-token AND,
 * or separator-insensitive substring (no loose subsequence false positives).
 */
export function fuzzyMatch(query, text) {
  if (!query) return true;
  if (!text) return false;
  const q = String(query).toLowerCase().trim();
  if (!q) return true;
  const t = String(text).replace(/\s+/g, " ").toLowerCase();

  if (t.includes(q)) return true;

  const compactT = t.replace(/[-_/\s.,;:()]+/g, "");
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((token) => {
    if (t.includes(token)) return true;
    const compactTok = token.replace(/[-_/\s.,;:()]+/g, "");
    return compactTok.length > 0 && compactT.includes(compactTok);
  });
}

/**
 * Drop-in searchable select with fuzzy filter.
 *
 * options: Array<{ value: string, label: string, searchText?: string }>
 */
export function SearchableSelect({
  value = "",
  options = [],
  onChange,
  disabled = false,
  placeholder = "Select…",
  searchPlaceholder = "Type to Search…",
  emptyMessage = "No Data Found",
  className,
  triggerClassName,
  allowClear = true,
  mono = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [coords, setCoords] = useState(null);

  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  const selected = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return options;
    return options.filter((opt) =>
      fuzzyMatch(
        searchQuery,
        `${opt.searchText || ""} ${opt.label || ""} ${opt.value || ""}`,
      ),
    );
  }, [options, searchQuery]);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < 300 && rect.top > 300;
    const popupWidth = Math.max(rect.width, 280);
    const maxLeft = window.innerWidth - popupWidth - 12;
    const left = Math.max(12, Math.min(rect.left, maxLeft));

    setCoords({
      top: openAbove ? undefined : rect.bottom + 4,
      bottom: openAbove ? window.innerHeight - rect.top + 4 : undefined,
      left,
      width: popupWidth,
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleReposition = () => updatePosition();
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [isOpen]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [filtered]);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event) {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(event.target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setIsOpen(false);
        setSearchQuery("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const scrollHighlightedIntoView = (index) => {
    if (!listRef.current) return;
    const items = listRef.current.children;
    if (items[index]) items[index].scrollIntoView({ block: "nearest" });
  };

  const handleSelect = (nextValue) => {
    onChange?.(nextValue);
    setIsOpen(false);
    setSearchQuery("");
  };

  const handleClear = (event) => {
    event.stopPropagation();
    onChange?.("");
    setSearchQuery("");
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === "ArrowDown" || e.key === " ") {
        e.preventDefault();
        if (!disabled) setIsOpen(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = highlightedIndex < filtered.length - 1 ? highlightedIndex + 1 : 0;
      setHighlightedIndex(next);
      scrollHighlightedIntoView(next);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = highlightedIndex > 0 ? highlightedIndex - 1 : filtered.length - 1;
      setHighlightedIndex(next);
      scrollHighlightedIntoView(next);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[highlightedIndex]) {
        handleSelect(filtered[highlightedIndex].value);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      setSearchQuery("");
    }
  };

  return (
    <div className={cn("relative w-full min-w-0", className)} onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setIsOpen((prev) => !prev);
        }}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 py-1.5 text-left text-sm shadow-xs transition-colors focus:outline-hidden focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          mono && "font-mono text-xs",
          isOpen && "ring-2 ring-ring ring-offset-2",
          triggerClassName,
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          {selected ? (
            <span className="truncate">{selected.label}</span>
          ) : (
            <span data-placeholder-hint="true" className="truncate text-xs">{placeholder}</span>
          )}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {allowClear && selected && !disabled ? (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
              title="Clear"
            >
              <X className="size-3.5" />
            </span>
          ) : null}
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform duration-200",
              isOpen && "rotate-180",
            )}
          />
        </div>
      </button>

      {isOpen &&
        coords &&
        createPortal(
          <div
            ref={dropdownRef}
            onKeyDown={handleKeyDown}
            style={{
              position: "fixed",
              top: coords.top !== undefined ? `${coords.top}px` : "auto",
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : "auto",
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 99999,
            }}
            className="overflow-hidden rounded-xl border border-border bg-card shadow-2xl ring-1 ring-black/10 animate-in fade-in-0 zoom-in-95 duration-150 dark:ring-white/10"
          >
            <div className="flex items-center gap-2 border-b border-border/80 bg-muted/50 px-3 py-2">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="p-0.5 text-black hover:text-black/75 dark:text-white dark:hover:text-white/80"
                >
                  <X className="size-3.5" strokeWidth={1.5} />
                </button>
              ) : null}
            </div>

            <ul
              ref={listRef}
              className="max-h-64 overflow-y-auto overscroll-contain py-1"
              role="listbox"
            >
              {filtered.length === 0 ? (
                <li className="px-3 py-4 text-center text-xs text-muted-foreground">
                  {emptyMessage}
                </li>
              ) : (
                filtered.map((opt, index) => {
                  const isSelected = String(opt.value) === String(value);
                  const isHighlighted = index === highlightedIndex;
                  return (
                    <li key={`${opt.value}-${index}`}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onClick={() => handleSelect(opt.value)}
                        className={cn(
                          "flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors",
                          mono && "font-mono",
                          isHighlighted && "bg-primary text-primary-foreground",
                          !isHighlighted && isSelected && "bg-primary/10 text-foreground",
                          !isHighlighted && !isSelected && "hover:bg-muted/80",
                        )}
                      >
                        <Check
                          className={cn(
                            "size-3.5 shrink-0",
                            isSelected ? "opacity-100" : "opacity-0",
                          )}
                        />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            <div className="border-t border-border/60 bg-muted/30 px-3 py-1.5 text-[10px] text-muted-foreground">
              {filtered.length} / {options.length} shown · ↑↓ navigate · Enter select
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
