import { useEffect, useState, useRef, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Clock, LogOut, ShieldAlert } from "lucide-react";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-5">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-foreground">Session Inactivity Warning</h3>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              You have been inactive for nearly {idleTimeoutMinutes} minutes. For security reasons, you will be automatically logged out.
            </p>
          </div>
        </div>

        {/* Countdown Badge */}
        <div className="flex items-center justify-center gap-2 rounded-xl bg-muted/50 border border-border/60 py-3 text-center">
          <Clock className="h-4 w-4 text-primary animate-pulse" />
          <span className="text-sm font-bold text-foreground">
            Auto sign-out in <span className="font-mono text-base text-amber-600 dark:text-amber-400">{countdownSeconds}</span> seconds
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSignOutNow}
            className="text-xs font-semibold gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log Out Now
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleStayLoggedIn}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs"
          >
            Stay Logged In
          </Button>
        </div>
      </div>
    </div>
  );
}
