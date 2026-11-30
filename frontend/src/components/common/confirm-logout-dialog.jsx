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

/**
 * Common Confirm Logout Dialog popup matching app theme
 */
export function ConfirmLogoutDialog({ open, onOpenChange, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[320px] rounded-2xl p-5 text-center sm:max-w-[340px] sm:p-6"
      >
        <DialogHeader className="space-y-1.5 text-center">
          <DialogTitle className="text-center text-base font-bold text-blue-600 dark:text-blue-500 sm:text-lg">
            Confirm Logout
          </DialogTitle>
          <DialogDescription className="text-center text-xs font-normal text-slate-500 dark:text-slate-400 sm:text-sm">
            Are you sure you want to log out?
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-5 grid grid-cols-2 gap-2.5 sm:space-x-0">
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full rounded-lg border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:h-10 sm:text-sm cursor-pointer"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 w-full rounded-lg bg-blue-600 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 sm:h-10 sm:text-sm cursor-pointer"
            onClick={() => {
              onOpenChange(false);
              onConfirm?.();
            }}
          >
            Logout
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
