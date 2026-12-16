import { useEffect, useState, useRef, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import { api, ensureFreshAccessToken } from "@/lib/api";
import { getTokens } from "@/lib/auth";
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

const KEEPALIVE_MS = 2 * 60 * 1000;
const REFRESH_CHECK_MS = 15 * 1000;

export function IdleSessionTracker() {
  const { status, logout, refreshProfile } = useAuth();
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(10);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState(60);

  const lastActiveRef = useRef(Date.now());
  const lastPingRef = useRef(Date.now());
  const lastRefreshCheckRef = useRef(0);
  const showWarningModalRef = useRef(false);
  const logoutRef = useRef(logout);

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  // Keep ref synchronized with state
  const setWarningModal = (isOpen) => {
    showWarningModalRef.current = isOpen;
    setShowWarningModal(isOpen);
  };

  // Reset timestamps whenever authentication status changes or user logs in
  useEffect(() => {
    lastActiveRef.current = Date.now();
    lastPingRef.current = Date.now();
    lastRefreshCheckRef.current = 0;
    setWarningModal(false);

    if (status !== "authenticated") return;

    let isMounted = true;
    api
      .get("/auth/session-policy", { auth: false })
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

    if (status === "authenticated" && now - lastPingRef.current > KEEPALIVE_MS) {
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

  // Idle timeout + proactive token refresh + server keepalive while active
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

      // Keep access JWT fresh and touch server idle while the operator is active.
      if (elapsedSeconds < totalTimeoutSeconds) {
        if (now - lastRefreshCheckRef.current >= REFRESH_CHECK_MS) {
          lastRefreshCheckRef.current = now;
          void ensureFreshAccessToken().then((tokens) => {
            if (!tokens && !getTokens()) {
              // Session-expired handler in AuthProvider performs logout.
            }
          });
        }

        if (elapsedSeconds < 60 && now - lastPingRef.current > KEEPALIVE_MS) {
          lastPingRef.current = now;
          api.get("/me", { auth: true }).catch(() => {});
        }
      }

      if (elapsedSeconds >= totalTimeoutSeconds) {
        setWarningModal(false);
        lastActiveRef.current = Date.now();
        toast.error(`You Have Been Logged Out Due to ${idleTimeoutMinutes} Minute of Inactivity.`);
        logoutRef.current();
      } else if (elapsedSeconds >= warningThresholdSeconds) {
        const remaining = Math.max(0, Math.ceil(totalTimeoutSeconds - elapsedSeconds));
        setCountdownSeconds(remaining);
        setWarningModal(true);
      } else {
        setWarningModal(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [status, idleTimeoutMinutes]);

  const handleStayLoggedIn = async () => {
    lastActiveRef.current = Date.now();
    lastPingRef.current = Date.now();
    setWarningModal(false);
    try {
      await ensureFreshAccessToken(0);
      await refreshProfile();
      toast.success("Session Renewed Successfully.");
    } catch {
      logoutRef.current({ reason: "expired" });
    }
  };

  const handleSignOutNow = () => {
    setWarningModal(false);
    logoutRef.current();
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
      <DialogContent showCloseButton={false} className="gap-0 p-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Session Timeout</DialogTitle>
          <DialogDescription>
            You will be logged out in {countdownSeconds} second due to inactivity.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleSignOutNow}
          >
            Log Out
          </Button>
          <Button
            type="button"
            onClick={handleStayLoggedIn}
          >
            Stay Logged In
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
