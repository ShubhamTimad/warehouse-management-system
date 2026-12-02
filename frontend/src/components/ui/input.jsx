import * as React from "react";
import { Calendar } from "lucide-react";

import { cn } from "@/lib/utils";

const baseInputClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-slate-300 focus-visible:border-primary/50 focus-visible:ring-3 focus-visible:ring-primary/15 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted/40 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40";

function isoToDisplay(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").slice(0, 10));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

function parseDisplayToIso(display) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(display || "").trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function formatDateDigits(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function DateInput({
  className,
  value,
  defaultValue,
  onChange,
  onBlur,
  min,
  max,
  disabled,
  readOnly,
  placeholder,
  ...props
}) {
  const pickerRef = React.useRef(null);
  const isoValue =
    typeof value === "string" ? value.slice(0, 10) : "";
  const [draft, setDraft] = React.useState(() =>
    isoToDisplay(
      isoValue || (typeof defaultValue === "string" ? defaultValue.slice(0, 10) : ""),
    ),
  );

  React.useEffect(() => {
    setDraft(isoToDisplay(isoValue));
  }, [isoValue]);

  const hasExplicitWidth = /\bw-(?:\[[^\]]+\]|\d+|auto|fit)\b/.test(className || "");
  const isTiny = /\bh-[67]\b/.test(className || "");
  const iconButtonWidth = isTiny ? "w-5" : "w-8";
  const rightPadClass = isTiny ? "pr-5" : "pr-8";

  function emitIso(nextIso) {
    onChange?.({
      target: {
        value: nextIso,
        name: props.name,
        id: props.id,
      },
      currentTarget: {
        value: nextIso,
        name: props.name,
        id: props.id,
      },
    });
  }

  function handleTextChange(e) {
    const formatted = formatDateDigits(e.target.value);
    setDraft(formatted);
    if (!formatted) {
      if (isoValue) emitIso("");
      return;
    }
    if (formatted.length === 10) {
      const parsed = parseDisplayToIso(formatted);
      if (parsed && parsed !== isoValue) {
        emitIso(parsed);
      }
    }
  }

  function handleTextBlur(e) {
    if (!draft) {
      if (isoValue) emitIso("");
    } else {
      const parsed = parseDisplayToIso(draft);
      if (!parsed) {
        setDraft(isoToDisplay(isoValue));
      } else if (parsed !== isoValue) {
        emitIso(parsed);
      }
    }
    onBlur?.(e);
  }

  function handlePickerChange(e) {
    const nextIso = String(e.target.value || "").slice(0, 10);
    setDraft(isoToDisplay(nextIso));
    emitIso(nextIso);
  }

  function openNativePicker() {
    if (disabled || readOnly) return;
    try {
      pickerRef.current?.showPicker?.();
    } catch {
      pickerRef.current?.click?.();
    }
  }

  return (
    <div
      className={cn(
        "relative inline-flex min-w-0 items-center",
        hasExplicitWidth ? "w-fit" : "w-full",
      )}
    >
      <input
        type="text"
        inputMode="numeric"
        maxLength={10}
        data-slot="input"
        value={draft}
        disabled={disabled}
        readOnly={readOnly}
        placeholder={placeholder || "dd/mm/yyyy"}
        onChange={handleTextChange}
        onBlur={handleTextBlur}
        className={cn(
          baseInputClass,
          "tabular-nums placeholder:text-slate-400 dark:placeholder:text-muted-foreground",
          className,
          rightPadClass,
        )}
        {...props}
      />
      <div
        className={cn(
          "absolute inset-y-0 right-0 flex items-center justify-center",
          iconButtonWidth,
          disabled || readOnly ? "pointer-events-none opacity-50" : "cursor-pointer",
        )}
        onClick={openNativePicker}
        title="Open calendar"
      >
        <Calendar
          className={cn(
            "pointer-events-none text-slate-600 dark:text-slate-300",
            isTiny ? "size-3" : "size-4",
          )}
        />
        <input
          ref={pickerRef}
          type="date"
          value={isoValue}
          min={min}
          max={max}
          disabled={disabled || readOnly}
          onChange={handlePickerChange}
          tabIndex={-1}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}

function Input({ className, type, ...props }) {
  if (type === "date") {
    return <DateInput className={className} {...props} />;
  }
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(baseInputClass, className)}
      {...props}
    />
  );
}

export { Input };
