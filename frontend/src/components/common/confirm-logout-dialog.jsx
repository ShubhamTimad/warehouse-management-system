import * as React from "react";
import { LogOut } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/**
 * Common Confirm Logout Dialog popup
 * Displays:
 * Confirm Logout?
 * Yes.  No.
 */
export function ConfirmLogoutDialog({ open, onOpenChange, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[360px] p-6 text-center sm:max-w-[380px]">
        <div className="flex flex-col items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive dark:bg-destructive/20">
            <LogOut className="size-6" aria-hidden="true" />
          </div>
          <DialogHeader className="space-y-1.5 text-center">
            <DialogTitle className="text-center text-lg font-bold text-foreground">
              Confirm Logout?
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              Are you sure you want to log out?
            </DialogDescription>
          </DialogHeader>
        </div>

        <DialogFooter className="mt-5 grid grid-cols-2 gap-3 sm:space-x-0">
          <Button
            type="button"
            variant="outline"
            className="w-full font-semibold"
            onClick={() => onOpenChange(false)}
          >
            No
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="w-full font-semibold"
            onClick={() => {
              onOpenChange(false);
              onConfirm?.();
            }}
          >
            Yes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
