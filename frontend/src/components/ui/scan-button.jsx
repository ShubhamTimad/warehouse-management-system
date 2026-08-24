import { Camera } from "lucide-react";
import { cn } from "@/lib/utils";

export function ScanPillButton({ onClick, disabled = false, className, label = "Scan", showIcon = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "shrink-0 h-9 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold text-sm px-5 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-400 active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none inline-flex items-center justify-center gap-1.5",
        className
      )}
    >
      {showIcon ? <Camera className="size-4 text-primary" /> : null}
      {label}
    </button>
  );
}
