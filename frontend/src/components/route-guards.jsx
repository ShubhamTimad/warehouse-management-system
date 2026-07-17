import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/auth-context";
import { getLoginRoute } from "../lib/login-target";

function LoadingGate() {
  return (
    <div className="screen-center">
      <div className="loading-panel">
        <span className="dot-pulse" />
        <p>Preparing workspace...</p>
      </div>
    </div>
  );
}

export function RootRedirect() {
  const auth = useAuth();

  if (auth.status === "loading") {
    return <LoadingGate />;
  }

  if (auth.status === "anonymous" || !auth.user) {
    return <Navigate to={getLoginRoute("workspace")} replace />;
  }

  if (auth.canOpenWorkspace) {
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

  if (auth.status === "loading") {
    return <LoadingGate />;
  }

  if (!auth.user) {
    return <Navigate to={getLoginRoute("admin")} replace />;
  }

  if (!auth.user.is_superuser) {
    return (
      <Navigate
        to={auth.canOpenWorkspace ? "/workspace" : "/unauthorized"}
        replace
      />
    );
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
