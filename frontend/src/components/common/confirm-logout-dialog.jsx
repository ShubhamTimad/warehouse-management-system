import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function ConfirmLogoutDialog({ open, onOpenChange, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-0 p-0 max-w-[calc(100%-2rem)] sm:max-w-xs">
        <DialogHeader className="!px-5 !py-4 text-center">
          <DialogTitle className="text-base">Confirm Logout</DialogTitle>
        </DialogHeader>

        <DialogDescription className="px-5 py-5 text-center text-sm text-foreground">
          Do you want to sign out?
        </DialogDescription>

        <DialogFooter className="!flex-row !justify-center !gap-3 !px-5 !py-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-w-24"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className="min-w-24"
            onClick={() => {
              onOpenChange(false);
              onConfirm?.();
            }}
          >
            Log Out
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
