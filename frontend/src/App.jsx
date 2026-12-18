import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { PageLoader } from "./components/ui/page-loader";
import { AdminPageLoading } from "./features/admin/components/admin-page-loading";
import {
  RootRedirect,
  RequireAdmin,
  RequireWorkspace,
} from "./components/route-guards";
import {
  AdminLoginPage,
  WorkspaceLoginPage,
} from "./pages/login";

const ForgotPasswordPage = lazy(async () => {
  const module = await import("./pages/forgot-password");
  return { default: module.ForgotPasswordPage };
});

const ResetPasswordPage = lazy(async () => {
  const module = await import("./pages/reset-password");
  return { default: module.ResetPasswordPage };
});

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
  return <PageLoader />;
}

function AdminRouteFallback() {
  return <AdminPageLoading />;
}

function LazyRoute({ children, fallback = <RouteFallback /> }) {
  return <Suspense fallback={fallback}>{children}</Suspense>;
}

function LegacyDashboardRedirect() {
  const location = useLocation();
  const suffix = location.pathname.replace(/^\/dashboard\/?/, "");
  const params = new URLSearchParams(location.search);
  const taskMatch = suffix.match(/^tasks\/(\d+)\/?$/);

  if (taskMatch) {
    params.set("taskId", taskMatch[1]);
  } else if (suffix) {
    params.set("legacyPath", suffix);
  }

  const nextSearch = params.toString();
  return (
    <Navigate
      to={nextSearch ? `/workspace?${nextSearch}` : "/workspace"}
      replace
    />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<WorkspaceLoginPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/workspace/login" element={<WorkspaceLoginPage />} />
      <Route path="/dashboard" element={<LegacyDashboardRedirect />} />
      <Route path="/dashboard/*" element={<LegacyDashboardRedirect />} />
      <Route
        path="/forgot-password"
        element={
          <LazyRoute>
            <ForgotPasswordPage />
          </LazyRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <LazyRoute>
            <ResetPasswordPage />
          </LazyRoute>
        }
      />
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
            <LazyRoute fallback={<AdminRouteFallback />}>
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
