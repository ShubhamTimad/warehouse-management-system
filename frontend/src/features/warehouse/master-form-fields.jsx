import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  formatUomDisplay,
  normalizeUomForForm,
} from "@/pages/workspace/workspace-shared";
import { Search, ChevronDown, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const WAREHOUSE_PROCESS_TYPE_OPTIONS = [
  { value: "ISSUE", label: "Issue" },
  { value: "RETURN", label: "Return" },
];

export function formatWarehouseProcessType(value) {
  return value === "ISSUE" ? "Issue" : "Return";
}

export function buildMaterialMap(materials) {
  return new Map(
    (materials || []).map((material) => [
      material.material_code.trim().toUpperCase(),
      material,
    ]),
  );
}

export function findMasterMaterial(materialCode, materials) {
  const normalizedCode = (materialCode || "").trim().toUpperCase();
  if (!normalizedCode) {
    return undefined;
  }
  return buildMaterialMap(materials).get(normalizedCode);
}

export function applyMasterMaterialSelection(materialCode, materials) {
  const material = findMasterMaterial(materialCode, materials);
  if (!material) {
    return { material_code: "", material_name: "", uom: "" };
  }
  return {
    material_code: material.material_code,
    material_name: material.material_name,
    uom: normalizeUomForForm(material.base_uom),
  };
}

export function formatMasterLineUom(uom, materialCode) {
  if (!materialCode || !materialCode.trim() || !uom || !uom.trim()) {
    return "";
  }
  return formatUomDisplay(uom);
}

/**
 * Fuzzy search matching:
 * 1. Exact substring
 * 2. Token/word matching (all words in search exist in target)
 * 3. Subsequence matching (characters appear in order)
 */
function fuzzyMatch(query, text) {
  if (!query) return true;
  if (!text) return false;
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();

  // 1. Direct substring
  if (t.includes(q)) return true;

  // 2. All tokens present
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((token) => t.includes(token))) {
    return true;
  }

  // 3. Subsequence
  let qIdx = 0;
  for (let i = 0; i < t.length && qIdx < q.length; i++) {
    if (t[i] === q[qIdx]) {
      qIdx++;
    }
  }
  return qIdx === q.length;
}

const selectClassName =
  "flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm";

export function MasterMaterialSelect({
  value,
  materials = [],
  onChange,
  disabled = false,
  placeholder = "Select material",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [coords, setCoords] = useState(null);

  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  const selectedMaterial = useMemo(() => {
    if (!value) return null;
    return findMasterMaterial(value, materials);
  }, [value, materials]);

  const filteredMaterials = useMemo(() => {
    if (!searchQuery.trim()) return materials;
    return materials.filter((item) => {
      const combined = `${item.material_code || ""} ${item.material_name || ""} ${item.material_description || ""}`;
      return fuzzyMatch(searchQuery, combined);
    });
  }, [materials, searchQuery]);

  // Update popup coordinates based on trigger position
  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < 290 && rect.top > 290;

    const popupWidth = Math.max(rect.width, 360);
    const maxLeft = window.innerWidth - popupWidth - 12;
    const left = Math.max(12, Math.min(rect.left, maxLeft));

    setCoords({
      top: openAbove ? undefined : rect.bottom + 4,
      bottom: openAbove ? window.innerHeight - rect.top + 4 : undefined,
      left,
      width: popupWidth,
    });
  };

  // Recalculate position when open or on scroll/resize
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

  // Reset highlighted index when filter changes
  useEffect(() => {
    setHighlightedIndex(0);
  }, [filteredMaterials]);

  // Click outside to close (checking both trigger and portal dropdown)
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

  // Focus search input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === "ArrowDown" || e.key === " ") {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < filteredMaterials.length - 1 ? prev + 1 : 0
      );
      scrollHighlightedIntoView(highlightedIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredMaterials.length - 1
      );
      scrollHighlightedIntoView(highlightedIndex - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredMaterials[highlightedIndex]) {
        handleSelect(filteredMaterials[highlightedIndex].material_code);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      setSearchQuery("");
    }
  };

  const scrollHighlightedIntoView = (index) => {
    if (!listRef.current) return;
    const items = listRef.current.children;
    if (items[index]) {
      items[index].scrollIntoView({ block: "nearest" });
    }
  };

  const handleSelect = (materialCode) => {
    onChange(materialCode);
    setIsOpen(false);
    setSearchQuery("");
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange("");
    setSearchQuery("");
  };

  return (
    <div className="relative w-full" onKeyDown={handleKeyDown}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || materials.length === 0}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 py-1.5 text-left text-sm shadow-2xs transition-colors focus:outline-hidden focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          isOpen && "ring-2 ring-ring ring-offset-2"
        )}
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          {selectedMaterial ? (
            <span className="truncate">
              <strong className="font-mono text-xs font-semibold text-foreground mr-1.5">
                {selectedMaterial.material_code}
              </strong>
              <span className="text-muted-foreground">
                — {selectedMaterial.material_name}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground text-xs font-normal">
              {materials.length ? placeholder : "Loading materials..."}
            </span>
          )}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {selectedMaterial && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground transition-colors"
              title="Clear selection"
            >
              <X className="size-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
              isOpen && "rotate-180"
            )}
          />
        </div>
      </button>

      {/* Fuzzy Search Dropdown Menu - Rendered via Portal to avoid any container clipping */}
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
            className="rounded-xl border border-border bg-card shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150 overflow-hidden ring-1 ring-black/10 dark:ring-white/10 backdrop-blur-md"
          >
            {/* Search Bar */}
            <div className="flex items-center gap-2 border-b border-border/80 px-3 py-2 bg-muted/50">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Fuzzy search code, name..."
                className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-muted-foreground hover:text-foreground p-0.5"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Filtered Material Options */}
            <div
              ref={listRef}
              className="max-h-60 overflow-y-auto p-1.5 space-y-0.5 text-xs"
            >
              {filteredMaterials.length === 0 ? (
                <div className="py-4 text-center text-xs text-muted-foreground">
                  No materials match "{searchQuery}"
                </div>
              ) : (
                filteredMaterials.map((material, idx) => {
                  const isSelected =
                    value?.toUpperCase() === material.material_code?.toUpperCase();
                  const isHighlighted = idx === highlightedIndex;

                  return (
                    <button
                      key={material.material_code}
                      type="button"
                      onClick={() => handleSelect(material.material_code)}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={cn(
                        "flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer",
                        isSelected
                          ? "bg-primary/10 text-primary font-medium"
                          : isHighlighted
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-accent/50 text-foreground"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs">
                            {material.material_code}
                          </span>
                          {material.base_uom && (
                            <span className="rounded-md bg-muted px-1.5 py-0.2 text-[10px] font-medium text-muted-foreground uppercase">
                              {material.base_uom}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-muted-foreground text-[11px] mt-0.5">
                          {material.material_name}
                        </p>
                      </div>

                      {isSelected && (
                        <Check className="size-4 shrink-0 text-primary mt-0.5" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer showing count */}
            <div className="border-t border-border/60 bg-muted/30 px-3 py-1.5 text-[10px] text-muted-foreground flex justify-between items-center">
              <span>{filteredMaterials.length} materials</span>
              <span className="hidden sm:inline">Use ↑↓ and Enter to select</span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export function MasterProcessTypeSelect({ value, onChange }) {
  return (
    <select
      className={selectClassName}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {WAREHOUSE_PROCESS_TYPE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
