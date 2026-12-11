import { AppSelect } from "@/components/ui/select";
import { useState, useMemo, useEffect } from "react";
import { Download, Eye, FileSpreadsheet, Search, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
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
  onDownloadExcel,
  isLoading = false,
}) {
  const config = REPORT_TYPES[reportTypeKey] || REPORT_TYPES.gr;
  const categories = config.categories || [];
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
      setDraftSelection(
        selectedFields.length > 0 ? selectedFields : getDefaultSelectedFields(reportTypeKey),
      );
      setSearchQuery("");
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
  }, [
    open,
    selectedFields,
    reportTypeKey,
    initialIsTodayOnly,
    initialDateFrom,
    initialDateTo,
    initialPiNo,
    piDocuments,
  ]);

  function handleTodayToggle(checked) {
    setIsTodayOnly(checked);
    if (checked) {
      const today = getTodayDateString();
      setDateFrom(today);
      setDateTo(today);
    }
  }

  const allFields = useMemo(() => getAllFieldsForReport(reportTypeKey), [reportTypeKey]);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return categories;
    return categories
      .map((cat) => ({
        ...cat,
        fields: cat.fields.filter(
          (f) =>
            f.label.toLowerCase().includes(query) ||
            f.key.toLowerCase().includes(query) ||
            cat.label.toLowerCase().includes(query),
        ),
      }))
      .filter((cat) => cat.fields.length > 0);
  }, [categories, searchQuery]);

  const visibleKeys = useMemo(() => {
    const keys = [];
    for (const cat of filteredCategories) {
      for (const f of cat.fields) {
        keys.push(f.key);
      }
    }
    return keys;
  }, [filteredCategories]);

  function handleToggleField(fieldKey) {
    setDraftSelection((prev) =>
      prev.includes(fieldKey) ? prev.filter((k) => k !== fieldKey) : [...prev, fieldKey],
    );
  }

  function handleSelectAll() {
    if (searchQuery.trim()) {
      const merged = new Set(draftSelection);
      visibleKeys.forEach((k) => merged.add(k));
      setDraftSelection(Array.from(merged));
    } else {
      setDraftSelection(allFields.map((f) => f.key));
    }
  }

  function handleClearAll() {
    if (searchQuery.trim()) {
      const visibleSet = new Set(visibleKeys);
      setDraftSelection((prev) => prev.filter((k) => !visibleSet.has(k)));
    } else {
      setDraftSelection([]);
    }
  }

  function handleReset() {
    setDraftSelection(getDefaultSelectedFields(reportTypeKey));
    setSearchQuery("");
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
        className="w-[94vw] max-w-2xl sm:max-w-2xl max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border border-border/80 shadow-2xl bg-card"
      >
        {/* Header with subtle blue theme tint */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-border/60 bg-gradient-to-b from-blue-50/70 to-transparent dark:from-blue-950/30 shrink-0">
          <div>
            <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
              {config.title} Report
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-muted-foreground">
              {reportTypeKey === "pi"
                ? "Select a Physical Inventory document and columns to export."
                : `Configure date range and choose columns to include in the ${config.title} report.`}
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-5 bg-background">
          {/* Top Filters Section */}
          {reportTypeKey === "pi" ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">
                PI Document
              </label>
              {loadingPiDocs ? (
                <div className="text-xs text-muted-foreground animate-pulse py-2">
                  Loading PI documents...
                </div>
              ) : piDocuments.length === 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/20 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 font-medium">
                  No PI documents found for this warehouse.
                </div>
              ) : (
                <AppSelect
                  value={piNo}
                  onChange={(e) => setPiNo(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground shadow-2xs focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-pointer"
                >
                  {piDocuments.map((doc) => {
                    const countDateStr =
                      doc.count_due_date || (doc.created_at ? doc.created_at.slice(0, 10) : "");
                    return (
                      <option key={doc.id || doc.pi_no} value={doc.pi_no}>
                        {doc.pi_no} {countDateStr ? `(${countDateStr})` : ""} — {doc.status || "DRAFT"} (
                        {doc.item_count || 0} Item)
                      </option>
                    );
                  })}
                </AppSelect>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    From Date
                  </label>
                  <Input
                    type="date"
                    disabled={isTodayOnly}
                    max={getTodayDateString()}
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className={cn(
                      "h-10 rounded-xl text-xs bg-card border-border/80 shadow-2xs focus-visible:ring-blue-600",
                      isTodayOnly && "opacity-60 bg-muted/50 cursor-not-allowed",
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    To Date
                  </label>
                  <Input
                    type="date"
                    disabled={isTodayOnly}
                    max={getTodayDateString()}
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className={cn(
                      "h-10 rounded-xl text-xs bg-card border-border/80 shadow-2xs focus-visible:ring-blue-600",
                      isTodayOnly && "opacity-60 bg-muted/50 cursor-not-allowed",
                    )}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-blue-200/70 bg-blue-50/40 dark:border-blue-900/60 dark:bg-blue-950/20 px-3.5 py-2">
                <label
                  htmlFor="modal-today-toggle"
                  className="cursor-pointer select-none text-xs font-semibold text-blue-900 dark:text-blue-200"
                >
                  Today&apos;s Report{" "}
                  <span className="font-normal text-muted-foreground ml-1">
                    ({isTodayOnly ? "Locked to today" : "Custom date range"})
                  </span>
                </label>
                <Switch
                  id="modal-today-toggle"
                  checked={isTodayOnly}
                  onCheckedChange={handleTodayToggle}
                  className="data-[state=checked]:bg-blue-600"
                />
              </div>
            </div>
          )}

          {/* Column to Include Header + Select All / Clear */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-foreground">
                  Column to Include
                </h3>
                <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  {draftSelection.length} selected
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSelectAll}
                  className="h-7 px-3 text-xs font-semibold rounded-lg border-border/80 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 cursor-pointer"
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearAll}
                  className="h-7 px-3 text-xs font-semibold rounded-lg border-border/80 hover:bg-muted cursor-pointer"
                >
                  Clear
                </Button>
              </div>
            </div>

            {/* Search bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search Column..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8.5 h-8.5 text-xs rounded-xl bg-card border-border/70 focus-visible:ring-blue-600"
              />
            </div>

            {/* Category Cards Stacked Vertically (2-column checkboxes inside each card) */}
            {filteredCategories.length === 0 ? (
              <div className="flex items-center justify-center rounded-xl border border-dashed border-border py-10 text-xs text-muted-foreground">
                No fields match your search.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs"
                  >
                    <h4 className="text-xs font-bold text-foreground mb-3">
                      {cat.label}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                      {cat.fields.map((field) => {
                        const isChecked = draftSelection.includes(field.key);
                        return (
                          <label
                            key={field.key}
                            className="flex items-center gap-2.5 cursor-pointer select-none group"
                          >
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={() => handleToggleField(field.key)}
                              className="size-4 rounded-[4px] border-slate-300 dark:border-slate-600 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                            />
                            <span
                              className={cn(
                                "text-xs leading-tight transition-colors",
                                isChecked
                                  ? "font-semibold text-foreground"
                                  : "font-medium text-muted-foreground group-hover:text-foreground",
                              )}
                            >
                              {field.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer with Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 border-t border-border/60 bg-muted/15 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground rounded-xl h-9 px-3.5 cursor-pointer"
          >
            Reset
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-xs font-semibold rounded-xl px-4 h-9 cursor-pointer"
            >
              Cancel
            </Button>

            {onDownloadExcel ? (
              <Button
                type="button"
                disabled={isLoading}
                onClick={() => handleAction(onDownloadExcel)}
                className="gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 h-9 shadow-xs cursor-pointer"
              >
                <FileSpreadsheet className="size-3.5" />
                Download Excel
              </Button>
            ) : null}

            {onDownloadPdf ? (
              <Button
                type="button"
                variant="outline"
                disabled={isLoading}
                onClick={() => handleAction(onDownloadPdf)}
                className="gap-1.5 text-xs font-semibold rounded-xl px-3.5 h-9 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 cursor-pointer"
              >
                <Download className="size-3.5 text-blue-600" />
                PDF
              </Button>
            ) : null}

            <Button
              type="button"
              disabled={isLoading}
              onClick={() => handleAction(onPreviewPdf || onApply)}
              className="gap-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 h-9 shadow-xs cursor-pointer"
            >
              <Eye className="size-3.5" />
              {isLoading ? "Generating…" : "View"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
