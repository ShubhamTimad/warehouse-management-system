import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RootRedirect, RequireAdmin, RequireWorkspace } from "./components/route-guards";
import { AdminLoginPage, LoginChooserPage, WorkspaceLoginPage } from "./pages/login";

const MfaPage = lazy(async () => {
  const module = await import("./pages/mfa");
  return { default: module.MfaPage };
});

const UnauthorizedPage = lazy(async () => {
  const module = await import("./pages/unauthorized");
  return { default: module.UnauthorizedPage };
});

const AdminPortalPage = lazy(async () => {
  const module = await import("./pages/admin-portal");
  return { default: module.AdminPortalPage };
});

const WarehouseWorkspacePage = lazy(async () => {
  const module = await import("./pages/warehouse-workspace");
  return { default: module.WarehouseWorkspacePage };
});

function RouteFallback() {
  return (
    <main className="screen-center">
      <div className="loading-panel">
        <span className="dot-pulse" />
        <p>Loading page...</p>
      </div>
    </main>
  );
}

function LazyRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginChooserPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/workspace/login" element={<WorkspaceLoginPage />} />
      <Route
        path="/mfa"
        element={
          <LazyRoute>
            <MfaPage />
          </LazyRoute>
        }
      />
      <Route
        path="/unauthorized"
        element={
          <LazyRoute>
            <UnauthorizedPage />
          </LazyRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <LazyRoute>
              <AdminPortalPage />
            </LazyRoute>
          </RequireAdmin>
        }
      />
      <Route
        path="/workspace"
        element={
          <RequireWorkspace>
            <LazyRoute>
              <WarehouseWorkspacePage />
            </LazyRoute>
          </RequireWorkspace>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
