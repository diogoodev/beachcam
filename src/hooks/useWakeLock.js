import { useEffect, useRef, useState } from "react";

/**
 * Keeps the screen awake during live matches on court using the Screen Wake Lock API.
 * Automatically re-acquires the lock when returning to the app after screen/tab switch.
 */
export function useWakeLock(active = false) {
  const sentinelRef = useRef(null);
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      return;
    }

    let cancelled = false;

    const acquire = async () => {
      try {
        if (document.visibilityState !== "visible" || cancelled) return;
        const sentinel = await navigator.wakeLock.request("screen");
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setIsLocked(true);
        sentinel.addEventListener("release", () => {
          setIsLocked(false);
        });
      } catch {
        setIsLocked(false);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && active) {
        acquire();
      }
    };

    acquire();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (sentinelRef.current) {
        sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
      setIsLocked(false);
    };
  }, [active]);

  return isLocked;
}
