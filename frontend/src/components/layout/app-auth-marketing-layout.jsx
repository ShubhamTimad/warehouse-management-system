import { AuthBrandMark } from "@/components/auth/auth-brand-mark";
import { cn } from "@/lib/utils";

export function AppAuthMarketingLayout({ children, variant = "workspace" }) {
  const isAdmin = variant === "admin";

  return (
    <div className="relative min-h-svh overflow-hidden bg-[#f8fafc]">
      {/* Background Radial Glow on Right */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_85%_20%,color-mix(in_srgb,var(--primary)_10%,transparent),transparent_60%)]"
        aria-hidden
      />

      <div className="relative flex min-h-svh flex-col lg:flex-row">
        {/* Left Side Blue Brand Panel */}
        <aside
          className={cn(
            "relative flex shrink-0 flex-col items-center justify-between overflow-hidden px-8 py-10 text-white lg:w-[42%] lg:px-12 lg:py-12 xl:w-[47%] xl:px-14",
            isAdmin
              ? "bg-[linear-gradient(155deg,#081a3d_0%,#0f2f6e_42%,#1255d3_100%)]"
              : "bg-[linear-gradient(155deg,#0b1f4a_0%,#123a8c_45%,#1768ff_100%)]",
          )}
        >
          {/* Subtle Grid Pattern Overlay */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.25]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)",
              backgroundSize: "36px 36px",
            }}
            aria-hidden
          />

          {/* Ambient Blur Glows */}
          <div
            className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-primary/30 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-24 size-80 rounded-full bg-blue-400/20 blur-3xl"
            aria-hidden
          />

          {/* Vertically & Horizontally Centered Logo & Heading */}
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center w-full py-12 text-center">
            <AuthBrandMark size="lg" onDark className="hidden lg:flex justify-center" />
            <AuthBrandMark size="md" onDark className="lg:hidden flex justify-center" />
            
            <h1 className="mt-6 text-3xl font-bold tracking-tight text-white xl:text-3xl">
              Warehouse Management System
            </h1>
          </div>

          {/* Footer Text */}
          <p className="relative z-10 text-center text-xs text-white/60 font-medium">
            © {new Date().getFullYear()} TIMAD · All rights reserved.
          </p>
        </aside>

        {/* Right Side Main Form Area */}
        <main className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10 lg:px-14 lg:py-16">
          <div className="w-full max-w-md space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
