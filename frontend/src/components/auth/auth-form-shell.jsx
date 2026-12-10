import * as React from "react";
import { ShieldCheck } from "lucide-react";
import { AppBrandMark } from "@/components/layout/app-brand-mark";
import { APP_VERSION } from "@/config/version";
import { cn } from "@/lib/utils";

export function AuthFormShell({
  title = "Welcome Back!",
  description = "Please sign in to your account",
  children,
  footer,
  className,
  titleClassName,
}) {
  const cleanVersion = String(APP_VERSION || "").replace(/^v/i, "");

  return (
    <div
      className={cn(
        "w-full max-w-[400px] rounded-[28px] bg-white px-7 py-10 sm:px-9 sm:py-12 shadow-2xl border border-slate-100/90 text-left flex flex-col justify-between space-y-7 antialiased [font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,sans-serif]",
        className
      )}
    >
      <div className="flex flex-col items-center text-center pt-1">
        <AppBrandMark
          size="lg"
          className={cn("w-auto justify-center", title ? "mb-6" : "mb-0")}
        />
        {title ? (
          <h1
            className={cn(
              "text-2xl sm:text-[27px] font-bold tracking-tight text-slate-950 leading-tight",
              titleClassName
            )}
          >
            {title}
          </h1>
        ) : null}
      </div>

      <div className="space-y-5">{children}</div>

      {footer ? (
        <div className="text-center text-xs text-slate-500 font-medium">
          {footer}
        </div>
      ) : null}

      <div className="pt-6 text-center border-t border-slate-100 space-y-2">
        <p className="text-xs font-medium text-slate-500">
          Version {cleanVersion}
        </p>
        <p className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500">
          <ShieldCheck className="size-4 shrink-0 text-[#1d6bf3]" aria-hidden />
          <span>Powered by TiMAD</span>
        </p>
      </div>
    </div>
  );
}
