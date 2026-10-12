import { Boxes, ClipboardCheck, BarChart3 } from "lucide-react";
import { APP_VERSION } from "@/config/version";
import { cn } from "@/lib/utils";

export function AppAuthMarketingLayout({ children }) {
  return (
    <div className="relative flex min-h-svh w-full overflow-x-hidden bg-[#f4f7fa] font-sans">
      {/* Background Warehouse Photo Across Full Right Screen */}
      <div
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-40 lg:opacity-100"
        style={{ backgroundImage: "url('/warehouse-bg.jpg')" }}
      >
        <div className="absolute inset-0 bg-white/20" />
      </div>

      {/* Main Split Layout Container */}
      <div className="relative z-10 flex min-h-svh w-full flex-col lg:flex-row">
        {/* Left Side: Soft Light Blue Section with Curved Wave Edge (Desktop >= 1024px) */}
        <div className="relative hidden lg:flex flex-col justify-between p-8 text-slate-900 lg:w-[55%] xl:w-[58%] lg:p-14 min-h-svh">
          {/* Soft Light Blue SVG Curved Wave Partition Cut */}
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
            <svg
              className="h-full w-full fill-[#edf4ff]"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {/* Organic Curved Wave Partition Cut from Top-Right to Bottom-Right */}
              <path d="M 0,0 L 78,0 C 96,26 62,62 86,100 L 0,100 Z" />
            </svg>

            <div className="pointer-events-none absolute -top-32 -left-32 size-96 rounded-full bg-blue-200/30 blur-3xl" />
          </div>

          <div />

          {/* Center Hero Heading & Features */}
          <div className="relative z-10 my-auto py-10">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] xl:text-[46px] leading-[1.15]">
              <span className="whitespace-nowrap">
                Warehouse{" "}
                <span className="bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 bg-clip-text text-transparent">
                  Management
                </span>
              </span>
              <br />
              System
            </h1>

            

            {/* Horizontal Accent Divider */}
            <div className="my-8 h-px w-full max-w-sm bg-gradient-to-r from-blue-400/40 via-blue-300/20 to-transparent" />

            {/* 3 Feature Pillars */}
            {/* <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-xl">
              <div className="space-y-1.5">
                <div className="flex size-10 items-center justify-center rounded-xl bg-white text-blue-600 border border-blue-200/80 shadow-2xs">
                  <Boxes className="size-5" />
                </div>
                <h2 className="text-xs font-bold text-slate-900">Inventory Control</h2>
                <p className="text-[11px] text-slate-500 font-normal leading-relaxed">
                  Track and manage stock in real time
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex size-10 items-center justify-center rounded-xl bg-white text-blue-600 border border-blue-200/80 shadow-2xs">
                  <ClipboardCheck className="size-5" />
                </div>
                <h2 className="text-xs font-bold text-slate-900">Order Management</h2>
                <p className="text-[11px] text-slate-500 font-normal leading-relaxed">
                  Process and fulfill orders efficiently
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex size-10 items-center justify-center rounded-xl bg-white text-blue-600 border border-blue-200/80 shadow-2xs">
                  <BarChart3 className="size-5" />
                </div>
                <h2 className="text-xs font-bold text-slate-900">Reports & Analytics</h2>
                <p className="text-[11px] text-slate-500 font-normal leading-relaxed">
                  Get insights with detailed reports
                </p>
              </div>
            </div> */}
          </div>

          {/* Footer Copyright & Version */}
          <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 font-medium">
            <p>
              © {new Date().getFullYear()} TIMAD. All rights reserved.
            </p>
            <span className="rounded bg-white/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 border border-blue-100 shadow-2xs">
              {APP_VERSION}
            </span>
          </div>
        </div>

        {/* Right Side: Sign-In Card Container - Fully Centered & Responsive */}
        <main className="relative flex flex-1 flex-col items-center justify-center p-4 sm:p-6 lg:p-12 xl:p-16 min-h-svh w-full">
          <div className="w-full max-w-[380px]">{children}</div>
          <p className="mt-4 text-center font-mono text-xs text-slate-400 lg:hidden">
            {APP_VERSION}
          </p>
        </main>
      </div>
    </div>
  );
}
