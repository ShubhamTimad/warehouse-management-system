import { Navigate, useLocation } from "react-router-dom";
import { PageLoader } from "./ui/page-loader";
import { useAuth } from "../context/auth-context";
import { getLoginRoute } from "../lib/login-target";
import { getUserRoleType } from "../lib/permissions";

function LoadingGate() {
  return <PageLoader fullScreen />;
}

export function RootRedirect() {
  const auth = useAuth();

  if (auth.status === "loading") {
    return <LoadingGate />;
  }

  if (auth.status === "anonymous" || !auth.user) {
    return <Navigate to={getLoginRoute("workspace")} replace />;
  }

  const roleType = getUserRoleType(auth.user);
  if (roleType === "SUPERADMIN" || auth.canOpenWorkspace) {
    return <Navigate to="/workspace" replace />;
  }

  if (auth.canOpenAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return <Navigate to="/unauthorized" replace />;
}

export function RequireAuth({ children }) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === "loading") {
    return <LoadingGate />;
  }

  if (auth.status === "anonymous" || !auth.user) {
    return (
      <Navigate
        to={getLoginRoute("workspace")}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return children;
}

export function RequireAdmin({ children }) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === "loading") {
    return <LoadingGate />;
  }

  if (!auth.user) {
    return <Navigate to={getLoginRoute("admin")} replace />;
  }

  const roleType = getUserRoleType(auth.user);
  const isAdminAllowed = roleType === "ADMIN" || roleType === "SUPERADMIN";
  if (!auth.canOpenAdmin || !isAdminAllowed) {
    return (
      <Navigate
        to={auth.canOpenWorkspace ? "/workspace" : "/unauthorized"}
        replace
      />
    );
  }

  if (roleType === "SUPERADMIN") {
    const params = new URLSearchParams(location.search);
    const tab = params.get("tab");
    const targetPage = tab ? `admin-${tab}` : "overview";
    return <Navigate to={`/workspace?page=${targetPage}`} replace />;
  }

  return children;
}

export function RequireWorkspace({ children }) {
  const auth = useAuth();

  if (auth.status === "loading") {
    return <LoadingGate />;
  }

  if (!auth.user) {
    return <Navigate to={getLoginRoute("workspace")} replace />;
  }

  if (!auth.canOpenWorkspace) {
    return (
      <Navigate to={auth.canOpenAdmin ? "/admin" : "/unauthorized"} replace />
    );
  }

  return children;
}
