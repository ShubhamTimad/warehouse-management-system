import { useState } from "react";
import { Link } from "react-router-dom";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { AppAuthMarketingLayout } from "@/components/layout/app-auth-marketing-layout";
import { ConfirmLogoutDialog } from "@/components/common/confirm-logout-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";

export function UnauthorizedPage() {
  const auth = useAuth();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  return (
    <AppAuthMarketingLayout variant="workspace">
      <AuthFormShell title="No Application Permissions Assigned">
        <Alert>
          <AlertDescription>
            Your account authenticated successfully, but it does not currently
            have access to the Admin Portal or the Warehouse Workspace. Ask an
            administrator to assign roles with either admin permissions or
            warehouse_ops.* permissions.
          </AlertDescription>
        </Alert>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-10">
            <Link to="/login">Warehouse Sign-In</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-10"
            onClick={() => setShowLogoutConfirm(true)}
          >
            Log Out
          </Button>
        </div>
      </AuthFormShell>

      <ConfirmLogoutDialog
        open={showLogoutConfirm}
        onOpenChange={setShowLogoutConfirm}
        onConfirm={() => auth.logout()}
      />
    </AppAuthMarketingLayout>
  );
}
