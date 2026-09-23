import { useState, useMemo, useEffect } from "react";
import { Download, Eye, Search, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { getTodayDateString } from "@/features/goods-receipts/goods-receipt-types";
import {
  REPORT_TYPES,
  getAllFieldsForReport,
  getDefaultSelectedFields,
} from "./report-field-definitions";
import { cn } from "@/lib/utils";

export function SelectFieldsModal({
  open,
  onClose,
  reportTypeKey = "gr",
  selectedFields = [],
  dateFrom: initialDateFrom,
  dateTo: initialDateTo,
  isTodayOnly: initialIsTodayOnly = false,
  piDocuments = [],
  piNo: initialPiNo = "",
  loadingPiDocs = false,
  onApply,
  onPreviewPdf,
  onDownloadPdf,
  isLoading = false,
}) {
  const config = REPORT_TYPES[reportTypeKey] || REPORT_TYPES.gr;
  const categories = config.categories || [];
  const [activeCategoryId, setActiveCategoryId] = useState(() => categories[0]?.id || "header");
  const [searchQuery, setSearchQuery] = useState("");
  const [draftSelection, setDraftSelection] = useState(selectedFields);

  // PI Document selection for Physical Inventory
  const [piNo, setPiNo] = useState(() => initialPiNo || piDocuments[0]?.pi_no || "");

  // Date filters inside the popup
  const [isTodayOnly, setIsTodayOnly] = useState(initialIsTodayOnly);
  const [dateFrom, setDateFrom] = useState(() => {
    if (initialDateFrom) return initialDateFrom;
    const today = getTodayDateString();
    return `${today.slice(0, 8)}01`;
  });
  const [dateTo, setDateTo] = useState(() => initialDateTo || getTodayDateString());

  // Sync draft selection whenever modal opens or props change
  useEffect(() => {
    if (open) {
      setDraftSelection(selectedFields.length > 0 ? selectedFields : getDefaultSelectedFields(reportTypeKey));
      setSearchQuery("");
      setActiveCategoryId(categories[0]?.id || "header");
      setIsTodayOnly(initialIsTodayOnly);
      if (initialPiNo) {
        setPiNo(initialPiNo);
      } else if (piDocuments.length > 0) {
        setPiNo(piDocuments[0].pi_no);
      } else {
        setPiNo("");
      }
      if (initialIsTodayOnly) {
        const today = getTodayDateString();
        setDateFrom(today);
        setDateTo(today);
      } else {
        if (initialDateFrom) setDateFrom(initialDateFrom);
        if (initialDateTo) setDateTo(initialDateTo);
      }
    }
  }, [open, selectedFields, reportTypeKey, categories, initialIsTodayOnly, initialDateFrom, initialDateTo, initialPiNo, piDocuments]);

  function handleTodayToggle(checked) {
    setIsTodayOnly(checked);
    if (checked) {
      const today = getTodayDateString();
      setDateFrom(today);
      setDateTo(today);
    }
  }

  const allFields = useMemo(() => getAllFieldsForReport(reportTypeKey), [reportTypeKey]);

  // Filter fields based on active category and search
  const visibleFields = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      return allFields.filter(
        (f) =>
          f.label.toLowerCase().includes(query) ||
          f.key.toLowerCase().includes(query) ||
          (f.categoryLabel && f.categoryLabel.toLowerCase().includes(query)),
      );
    }
    const cat = categories.find((c) => c.id === activeCategoryId);
    return cat ? cat.fields : [];
  }, [allFields, categories, activeCategoryId, searchQuery]);

  const totalSelectedCount = draftSelection.length;

  const isAllVisibleSelected = useMemo(() => {
    if (visibleFields.length === 0) return false;
    return visibleFields.every((f) => draftSelection.includes(f.key));
  }, [visibleFields, draftSelection]);

  function handleToggleField(fieldKey) {
    setDraftSelection((prev) =>
      prev.includes(fieldKey) ? prev.filter((k) => k !== fieldKey) : [...prev, fieldKey],
    );
  }

  function handleToggleSelectAllVisible() {
    if (isAllVisibleSelected) {
      const visibleKeys = new Set(visibleFields.map((f) => f.key));
      setDraftSelection((prev) => prev.filter((k) => !visibleKeys.has(k)));
    } else {
      const currentKeys = new Set(draftSelection);
      visibleFields.forEach((f) => currentKeys.add(f.key));
      setDraftSelection(Array.from(currentKeys));
    }
  }

  function handleReset() {
    setDraftSelection(getDefaultSelectedFields(reportTypeKey));
    setIsTodayOnly(false);
    const today = getTodayDateString();
    setDateFrom(`${today.slice(0, 8)}01`);
    setDateTo(today);
  }

  function handleAction(callback) {
    if (callback) {
      callback({
        fields: draftSelection,
        dateFrom,
        dateTo,
        isTodayOnly,
        piNo: reportTypeKey === "pi" ? piNo : undefined,
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-[94vw] max-w-4xl sm:max-w-3xl lg:max-w-4xl p-0 gap-0 overflow-hidden rounded-2xl border border-border shadow-2xl bg-card"
      >
        {/* Header */}
        <div className="flex items-start justify-between p-6 pb-4 border-b border-border/60">
          <div>
            <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
              {config.title} Report {reportTypeKey === "pi" ? "Document & Fields" : "Filters & Fields"}
            </DialogTitle>
            <DialogDescription className="mt-1 text-xs text-muted-foreground">
              {reportTypeKey === "pi"
                ? "Select a Physical Inventory count document to generate its report and choose fields to include."
                : `Configure date range and choose the fields to include in the ${config.title} report.`}
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Upper Side: Filter Bar (PI Document list for PI; Date Range for others) */}
        {reportTypeKey === "pi" ? (
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 bg-blue-50/40 dark:bg-blue-950/20 border-b border-border/60">
            <div className="flex flex-wrap items-center gap-3 text-xs flex-1 min-w-[280px]">
              <span className="font-bold text-foreground shrink-0">Select PI Document:</span>
              {loadingPiDocs ? (
                <div className="text-xs text-muted-foreground animate-pulse">Loading PI documents...</div>
              ) : piDocuments.length === 0 ? (
                <div className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                  No PI documents found for this warehouse.
                </div>
              ) : (
                <select
                  value={piNo}
                  onChange={(e) => setPiNo(e.target.value)}
                  className="h-9 w-full max-w-md rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground shadow-2xs focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-pointer"
                >
                  {piDocuments.map((doc) => {
                    const countDateStr = doc.count_due_date || (doc.created_at ? doc.created_at.slice(0, 10) : "");
                    return (
                      <option key={doc.id || doc.pi_no} value={doc.pi_no}>
                        {doc.pi_no} {countDateStr ? `(${countDateStr})` : ""} — {doc.status || "DRAFT"} ({doc.item_count || 0} items)
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            {piNo ? (
              <div className="flex items-center gap-2 rounded-lg bg-blue-100/70 dark:bg-blue-900/40 px-3 py-1.5 text-[11px] font-bold text-blue-800 dark:text-blue-200">
                <span className="text-muted-foreground font-normal">Selected PI:</span>
                <span className="font-mono">{piNo}</span>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-6 px-6 py-4 bg-blue-50/40 dark:bg-blue-950/20 border-b border-border/60">
            {/* Today's Report Toggle */}
            <div className="flex items-center gap-3 rounded-xl border border-blue-200/80 bg-background py-2 px-3.5 shadow-2xs">
              <Switch
                id="modal-today-toggle"
                checked={isTodayOnly}
                onCheckedChange={handleTodayToggle}
                className="data-[state=checked]:bg-blue-600"
              />
              <label
                htmlFor="modal-today-toggle"
                className="cursor-pointer select-none text-xs font-bold text-blue-900 dark:text-blue-200 flex flex-col"
              >
                <span>Today&apos;s Report</span>
                <span className="text-[11px] font-normal text-muted-foreground">
                  {isTodayOnly ? "Locked to today" : "Custom date range"}
                </span>
              </label>
            </div>

            {/* From Date */}
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-foreground">From date:</span>
              <Input
                type="date"
                disabled={isTodayOnly}
                max={getTodayDateString()}
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className={cn(
                  "h-9 rounded-lg text-xs bg-background w-40 shadow-2xs",
                  isTodayOnly && "opacity-60 bg-muted/50 cursor-not-allowed",
                )}
              />
            </div>

            {/* To Date */}
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-foreground">To date:</span>
              <Input
                type="date"
                disabled={isTodayOnly}
                max={getTodayDateString()}
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className={cn(
                  "h-9 rounded-lg text-xs bg-background w-40 shadow-2xs",
                  isTodayOnly && "opacity-60 bg-muted/50 cursor-not-allowed",
                )}
              />
            </div>
          </div>
        )}

        {/* Body: Fields selection */}
        <div className="grid grid-cols-1 md:grid-cols-12 min-h-[340px] max-h-[460px]">
          {/* Left Category Sidebar */}
          <div className="md:col-span-4 border-r border-border/60 bg-muted/20 p-3.5 space-y-1.5 overflow-y-auto">
            {categories.map((cat) => {
              const isActive = activeCategoryId === cat.id && !searchQuery;
              const catFieldKeys = cat.fields.map((f) => f.key);
              const catSelectedCount = catFieldKeys.filter((k) => draftSelection.includes(k)).length;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategoryId(cat.id);
                    setSearchQuery("");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition-all text-left cursor-pointer",
                    isActive
                      ? "bg-blue-50 text-blue-600 font-semibold shadow-xs border-l-4 border-blue-600 rounded-l-none dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <span>{cat.label}</span>
                  {catSelectedCount > 0 ? (
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
                        isActive
                          ? "bg-blue-600 text-white"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {catSelectedCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Right Field Checkboxes Panel */}
          <div className="md:col-span-8 p-5 flex flex-col gap-3.5 overflow-hidden bg-background">
            {/* Search and Select All Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search fields..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs rounded-xl bg-card border-border/70 focus-visible:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-4 text-xs">
                <span className="font-semibold text-muted-foreground">
                  <strong className="text-foreground font-bold">{totalSelectedCount}</strong> selected
                </span>

                <label className="flex items-center gap-2 cursor-pointer select-none font-semibold text-foreground">
                  <Checkbox
                    checked={isAllVisibleSelected}
                    onCheckedChange={handleToggleSelectAllVisible}
                    className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                  />
                  <span>Select All</span>
                </label>
              </div>
            </div>

            {/* Checkbox Grid */}
            <div className="flex-1 overflow-y-auto pr-1">
              {visibleFields.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-center text-muted-foreground text-sm">
                  <p>No fields match your search.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
                  {visibleFields.map((field) => {
                    const isChecked = draftSelection.includes(field.key);
                    return (
                      <label
                        key={field.key}
                        className={cn(
                          "flex items-center gap-3 p-2.5 px-3 rounded-xl border transition-all cursor-pointer select-none",
                          isChecked
                            ? "border-blue-200 bg-blue-50/40 text-foreground shadow-2xs dark:border-blue-900/80 dark:bg-blue-950/40"
                            : "border-border/60 bg-card hover:bg-muted/40 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => handleToggleField(field.key)}
                          className="size-4 rounded border-border/80 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                        />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground leading-tight">
                            {field.label}
                          </span>
                          {searchQuery && field.categoryLabel ? (
                            <span className="text-[10px] text-muted-foreground mt-0.5">
                              {field.categoryLabel}
                            </span>
                          ) : null}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer with Actions */}
        <div className="flex items-center justify-between p-4 px-6 border-t border-border/60 bg-muted/10">
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground rounded-xl h-10 px-4 cursor-pointer"
          >
            Reset
          </Button>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-xs font-semibold rounded-xl px-5 h-10 cursor-pointer"
            >
              Cancel
            </Button>

            {onDownloadPdf ? (
              <Button
                type="button"
                variant="outline"
                disabled={isLoading}
                onClick={() => handleAction(onDownloadPdf)}
                className="gap-2 text-xs font-semibold rounded-xl px-4 h-10 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 cursor-pointer"
              >
                <Download className="size-4 text-blue-600" />
                Download PDF
              </Button>
            ) : null}

            <Button
              type="button"
              disabled={isLoading}
              onClick={() => handleAction(onPreviewPdf || onApply)}
              className="gap-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-5 h-10 shadow-xs cursor-pointer"
            >
              <Eye className="size-4" />
              {isLoading ? "Generating…" : "View Report"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
