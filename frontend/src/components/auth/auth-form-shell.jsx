import * as React from "react";
import { AppBrandMark } from "@/components/layout/app-brand-mark";
import { cn } from "@/lib/utils";

export function AuthFormShell({
  title = "Welcome Back!",
  description = "Please sign in to your account",
  children,
  footer,
  className,
}) {
  return (
    <div
      className={cn(
        "w-full max-w-[420px] rounded-[24px] bg-white p-8 sm:p-10 shadow-2xl border border-slate-100/90 text-left space-y-6",
        className
      )}
    >
      <div className="flex flex-col items-center text-center">
        <AppBrandMark size="lg" className="mb-4 justify-center" />
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500">
            {description}
          </p>
        ) : null}
      </div>

      <div className="space-y-4">{children}</div>

      {footer ? (
        <div className="pt-2 text-center text-xs text-slate-500 font-medium">
          {footer}
        </div>
      ) : null}

      <p className="pt-4 text-center text-xs text-slate-400 font-medium border-t border-slate-100">
        © 2024 TIMAD. All rights reserved.
      </p>
    </div>
  );
}
