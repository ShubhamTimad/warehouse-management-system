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
        overlayClassName="backdrop-blur-none"
        className="max-w-[360px] rounded-2xl p-6 text-center sm:max-w-[390px] sm:p-7"
      >
        <DialogHeader className="space-y-2 text-center">
          <DialogTitle className="text-center text-lg font-bold text-blue-600 dark:text-blue-500 sm:text-xl">
            Confirm Logout
          </DialogTitle>
          <DialogDescription className="text-center text-sm font-medium !text-black dark:!text-white">
            Are you sure you want to log out?
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-6 grid grid-cols-2 gap-3 sm:space-x-0">
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full rounded-lg border-slate-300 bg-white text-base font-semibold !text-black shadow-2xs hover:bg-slate-100 hover:!text-black dark:border-slate-600 dark:bg-slate-800 dark:!text-white sm:h-11 cursor-pointer"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-10 w-full rounded-lg bg-blue-600 text-base font-semibold text-white shadow-2xs hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 sm:h-11 cursor-pointer"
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
