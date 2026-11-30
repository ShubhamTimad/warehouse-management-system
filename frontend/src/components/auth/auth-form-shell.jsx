import * as React from "react";
import { AppBrandMark } from "@/components/layout/app-brand-mark";
import { cn } from "@/lib/utils";

export function AuthFormShell({
  title = "Welcome Back!",
  description = "Please sign in to your account",
  children,
  footer,
  className,
  titleClassName,
}) {
  return (
    <div
      className={cn(
        "w-full max-w-[380px] rounded-[24px] bg-white p-6 sm:p-7 shadow-2xl border border-slate-100/90 text-left space-y-4",
        className
      )}
    >
      <div className="flex flex-col items-center text-center">
        <AppBrandMark
          size="lg"
          className={cn("justify-center", title ? "mb-3" : "mb-0")}
        />
        {title ? (
          <h1
            className={cn(
              "text-lg sm:text-xl font-bold tracking-tight text-slate-900",
              titleClassName
            )}
          >
            {title}
          </h1>
        ) : null}
      </div>

      <div className="space-y-4">{children}</div>

      {footer ? (
        <div className="text-center text-xs text-slate-500 font-medium">
          {footer}
        </div>
      ) : null}

      <p className="pt-3 text-center text-xs text-slate-400 font-medium border-t border-slate-100">
        © 2026 TiMAD. All rights reserved.
      </p>
    </div>
  );
}
