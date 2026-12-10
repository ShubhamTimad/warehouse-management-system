export function AppAuthMarketingLayout({ children }) {
  return (
    <div className="relative flex min-h-svh w-full overflow-x-hidden bg-slate-950 font-sans">
      {/* Full-Screen Background Warehouse Photo */}
      <div
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/warehouse-bg.jpg')" }}
      >
        <div className="absolute inset-0 bg-slate-950/25" />
      </div>

      {/* Auth Card Container (Right-aligned on desktop, centered on mobile) */}
      <main className="relative z-10 flex min-h-svh w-full flex-col items-center justify-center p-4 sm:p-6 lg:items-end lg:pr-16 xl:pr-24">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}
