import type { ReactNode } from "react";
import { Boxes, Package, Warehouse } from "lucide-react";
import { AuthBrandMark } from "@/components/auth/auth-brand-mark";
import { cn } from "@/lib/utils";

type AppAuthMarketingLayoutProps = {
  children: ReactNode;
  variant?: "workspace" | "admin" | "chooser";
};

const FEATURES = [
  {
    icon: Package,
    title: "Goods receipt to putaway",
    body: "Receive material, print labels, and hand off into putaway tasks.",
  },
  {
    icon: Warehouse,
    title: "Live bin operations",
    body: "Track transfers, issue movements, and inventory counts in one workspace.",
  },
  {
    icon: Boxes,
    title: "Master data control",
    body: "Maintain plants, warehouses, bins, and users from the admin console.",
  },
] as const;

export function AppAuthMarketingLayout({
  children,
  variant = "workspace",
}: AppAuthMarketingLayoutProps) {
  const isAdmin = variant === "admin";

  return (
    <div className="relative min-h-svh overflow-hidden bg-[#f4f6f9]">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_100%_0%,color-mix(in_srgb,var(--primary)_12%,transparent),transparent_55%)]"
        aria-hidden
      />

      <div className="relative flex min-h-svh flex-col lg:flex-row">
        <aside
          className={cn(
            "relative flex shrink-0 flex-col justify-between overflow-hidden px-8 py-10 text-white lg:w-[min(46%,520px)] lg:px-10 lg:py-12 xl:px-14",
            isAdmin
              ? "bg-[linear-gradient(155deg,#081a3d_0%,#0f2f6e_42%,#1255d3_100%)]"
              : "bg-[linear-gradient(155deg,#0b1f4a_0%,#123a8c_42%,#1768ff_100%)]",
          )}
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
            aria-hidden
          />
          <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-primary/25 blur-3xl" aria-hidden />

          <div className="relative z-10">
            <AuthBrandMark size="lg" onDark className="hidden lg:flex" />
            <AuthBrandMark size="md" onDark className="lg:hidden" />

            <div className="mt-10 max-w-md space-y-4">
              <p className="text-xs font-semibold tracking-[0.18em] text-white/70 uppercase">
                {variant === "chooser"
                  ? "Select sign-in"
                  : isAdmin
                    ? "Platform administration"
                    : "Enterprise workspace"}
              </p>
              <h2 className="text-3xl leading-[1.15] font-semibold tracking-tight text-balance xl:text-4xl">
                {variant === "chooser"
                  ? "One platform for warehouse operations and administration."
                  : isAdmin
                    ? "Secure access to the admin console."
                    : "Run warehouse operations with confidence."}
              </h2>
              <p className="max-w-sm text-sm leading-relaxed text-white/70">
                {variant === "chooser"
                  ? "Use the same interface for daily warehouse execution and master-data control."
                  : isAdmin
                    ? "Configure users, plants, warehouses, bins, and security policies."
                    : "Keep GR, putaway, transfer, issue, and inventory count flows on one clean interface."}
              </p>
            </div>
          </div>

          <ul className="relative z-10 mt-10 hidden space-y-4 lg:block">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li
                key={title}
                className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-white">
                  <Icon className="size-4" aria-hidden />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-white">{title}</p>
                  <p className="text-xs leading-relaxed text-white/60">{body}</p>
                </div>
              </li>
            ))}
          </ul>

          <p className="relative z-10 mt-8 hidden text-xs text-white/45 lg:block">
            © {new Date().getFullYear()} TIMAD · Warehouse Management System
          </p>
        </aside>

        <main className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10 lg:px-12 lg:py-16">
          {children}
        </main>
      </div>
    </div>
  );
}
