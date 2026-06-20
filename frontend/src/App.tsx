import { Navigate, Route, Routes } from "react-router-dom";
import { RootRedirect, RequireAdmin, RequireWorkspace } from "./components/route-guards";
import { AdminLoginPage, LoginChooserPage, WorkspaceLoginPage } from "./pages/login";
import { MfaPage } from "./pages/mfa";
import { AdminPortalPage } from "./pages/admin-portal";
import { WarehouseWorkspacePage } from "./pages/warehouse-workspace";
import { UnauthorizedPage } from "./pages/unauthorized";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginChooserPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/workspace/login" element={<WorkspaceLoginPage />} />
      <Route path="/mfa" element={<MfaPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminPortalPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/workspace"
        element={
          <RequireWorkspace>
            <WarehouseWorkspacePage />
          </RequireWorkspace>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
