import { useEffect, useState, useRef, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export function IdleSessionTracker() {
  const { status, logout, refreshProfile } = useAuth();
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(10);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState(60);

  const lastActiveRef = useRef(Date.now());
  const lastPingRef = useRef(Date.now());
  const showWarningModalRef = useRef(false);

  // Keep ref synchronized with state
  const setWarningModal = (isOpen) => {
    showWarningModalRef.current = isOpen;
    setShowWarningModal(isOpen);
  };

  // Reset timestamps whenever authentication status changes or user logs in
  useEffect(() => {
    lastActiveRef.current = Date.now();
    lastPingRef.current = Date.now();
    setWarningModal(false);

    if (status !== "authenticated") return;

    let isMounted = true;
    api
      .get("/auth/session-policy")
      .then((data) => {
        if (isMounted && data?.idle_timeout_minutes) {
          setIdleTimeoutMinutes(Number(data.idle_timeout_minutes));
        }
      })
      .catch(() => {
        if (isMounted) setIdleTimeoutMinutes(10);
      });

    return () => {
      isMounted = false;
    };
  }, [status]);

  // Record user interaction (only if warning modal is NOT active)
  const handleUserActivity = useCallback(() => {
    // If the warning modal is currently showing, ignore passive mouse/keyboard movements
    // so moving cursor or hovering on buttons does NOT dismiss the modal
    if (showWarningModalRef.current) {
      return;
    }

    const now = Date.now();
    lastActiveRef.current = now;

    if (status === "authenticated" && now - lastPingRef.current > 2 * 60 * 1000) {
      lastPingRef.current = now;
      api.get("/me", { auth: true }).catch(() => {});
    }
  }, [status]);

  // Set up event listeners for user activity
  useEffect(() => {
    const events = ["mousedown", "keydown", "scroll", "touchstart", "mousemove", "click"];
    let throttleTimer = null;

    const onEvent = () => {
      if (!throttleTimer) {
        throttleTimer = setTimeout(() => {
          handleUserActivity();
          throttleTimer = null;
        }, 1000);
      }
    };

    events.forEach((evt) => window.addEventListener(evt, onEvent, { passive: true }));

    return () => {
      if (throttleTimer) clearTimeout(throttleTimer);
      events.forEach((evt) => window.removeEventListener(evt, onEvent));
    };
  }, [handleUserActivity]);

  // Check idle interval every 1 second
  useEffect(() => {
    if (status !== "authenticated") {
      lastActiveRef.current = Date.now();
      lastPingRef.current = Date.now();
      setWarningModal(false);
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsedSeconds = (now - lastActiveRef.current) / 1000;
      const totalTimeoutSeconds = idleTimeoutMinutes * 60;
      const warningThresholdSeconds = Math.max(30, totalTimeoutSeconds - 60);

      if (elapsedSeconds >= totalTimeoutSeconds) {
        setWarningModal(false);
        lastActiveRef.current = Date.now();
        toast.error(`You have been logged out due to ${idleTimeoutMinutes} minutes of inactivity.`);
        logout();
      } else if (elapsedSeconds >= warningThresholdSeconds) {
        const remaining = Math.max(0, Math.ceil(totalTimeoutSeconds - elapsedSeconds));
        setCountdownSeconds(remaining);
        setWarningModal(true);
      } else {
        setWarningModal(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [status, idleTimeoutMinutes, logout]);

  const handleStayLoggedIn = async () => {
    lastActiveRef.current = Date.now();
    lastPingRef.current = Date.now();
    setWarningModal(false);
    try {
      await refreshProfile();
      toast.success("Session renewed successfully.");
    } catch {
      logout();
    }
  };

  const handleSignOutNow = () => {
    setWarningModal(false);
    logout();
  };

  if (status !== "authenticated" || !showWarningModal) {
    return null;
  }

  return (
    <Dialog
      open={showWarningModal}
      onOpenChange={(open) => {
        if (!open) handleStayLoggedIn();
      }}
    >
      <DialogContent
        showCloseButton={false}
        overlayClassName="backdrop-blur-none"
        className="max-w-[380px] rounded-2xl p-6 text-center sm:max-w-[420px] sm:p-7"
      >
        <DialogHeader className="space-y-2 text-center">
          <DialogTitle className="text-center text-lg font-bold text-blue-600 dark:text-blue-500 sm:text-xl">
            Session Timeout
          </DialogTitle>
          <DialogDescription className="text-center text-sm font-medium !text-black dark:!text-white">
            You will be logged out in {countdownSeconds} seconds due to inactivity.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-6 grid grid-cols-2 gap-3 sm:space-x-0">
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full rounded-lg border-slate-300 bg-white text-base font-semibold !text-black shadow-2xs hover:bg-slate-100 hover:!text-black dark:border-slate-600 dark:bg-slate-800 dark:!text-white sm:h-11 cursor-pointer"
            onClick={handleSignOutNow}
          >
            Log Out
          </Button>
          <Button
            type="button"
            className="h-10 w-full rounded-lg bg-blue-600 text-base font-semibold text-white shadow-2xs hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 sm:h-11 cursor-pointer"
            onClick={handleStayLoggedIn}
          >
            Stay Logged In
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
