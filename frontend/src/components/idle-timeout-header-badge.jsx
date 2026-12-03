import { useEffect, useState, useRef } from "react";
import { useAuth } from "@/context/auth-context";
import { api } from "@/lib/api";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export function IdleTimeoutHeaderBadge({ className }) {
  const { status } = useAuth();
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(10);
  const [remainingSeconds, setRemainingSeconds] = useState(600);

  const lastActiveRef = useRef(Date.now());
  const lastPingRef = useRef(Date.now());

  // Reset timestamps and fetch session idle policy on login / status change
  useEffect(() => {
    lastActiveRef.current = Date.now();
    lastPingRef.current = Date.now();

    if (status !== "authenticated") {
      setRemainingSeconds(idleTimeoutMinutes * 60);
      return;
    }

    let isMounted = true;
    api
      .get("/auth/session-policy")
      .then((data) => {
        if (isMounted && data?.idle_timeout_minutes) {
          const mins = Number(data.idle_timeout_minutes);
          setIdleTimeoutMinutes(mins);
          setRemainingSeconds(mins * 60);
        }
      })
      .catch(() => {
        if (isMounted) {
          setIdleTimeoutMinutes(10);
          setRemainingSeconds(600);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [status]);

  // Track user activity
  useEffect(() => {
    if (status !== "authenticated") return;

    const events = ["mousedown", "keydown", "scroll", "touchstart", "mousemove", "click"];
    let throttleTimer = null;

    const onEvent = () => {
      if (!throttleTimer) {
        throttleTimer = setTimeout(() => {
          const now = Date.now();
          lastActiveRef.current = now;

          // Ping server every 2 minutes of active use to touch server-side session
          if (now - lastPingRef.current > 2 * 60 * 1000) {
            lastPingRef.current = now;
            api.get("/me", { auth: true }).catch(() => {});
          }
          throttleTimer = null;
        }, 1000);
      }
    };

    events.forEach((evt) => window.addEventListener(evt, onEvent, { passive: true }));

    return () => {
      if (throttleTimer) clearTimeout(throttleTimer);
      events.forEach((evt) => window.removeEventListener(evt, onEvent));
    };
  }, [status]);

  // Countdown timer tick every 1 second
  useEffect(() => {
    if (status !== "authenticated") return;

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsedSeconds = (now - lastActiveRef.current) / 1000;
      const totalTimeoutSeconds = idleTimeoutMinutes * 60;
      const remaining = Math.max(0, Math.ceil(totalTimeoutSeconds - elapsedSeconds));

      setRemainingSeconds(remaining);
    }, 1000);

    return () => clearInterval(interval);
  }, [status, idleTimeoutMinutes]);

  if (status !== "authenticated") return null;

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  const isCritical = remainingSeconds <= 60;
  const isWarning = remainingSeconds <= 180 && !isCritical;

  return (
    <div
      title="Session idle timeout"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-mono select-none shadow-2xs",
        isCritical
          ? "bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/40 animate-pulse font-bold"
          : isWarning
          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-bold"
          : "bg-muted/80 text-muted-foreground border border-border/70 font-medium",
        className
      )}
    >
      <Clock
        className={cn(
          "size-3.5 shrink-0",
          isCritical ? "text-red-600 dark:text-red-400" : isWarning ? "text-amber-600 dark:text-amber-400" : "text-primary"
        )}
      />
      <span className="tabular-nums font-semibold tracking-tight">{formattedTime}</span>
    </div>
  );
}
