import { useEffect } from "react";

let lockCount = 0;

/**
 * Reference-counted body scroll lock so stacked modals/sheets never prematurely
 * unlock scrolling while another overlay is still mounted.
 */
export function useBodyScrollLock(active = true) {
  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    lockCount += 1;
    if (lockCount === 1) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = "";
      }
    };
  }, [active]);
}

/**
 * Closes a modal/sheet when Escape is pressed.
 */
export function useEscapeKey(onClose, active = true) {
  useEffect(() => {
    if (!active || !onClose || typeof window === "undefined") return;
    const handler = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [active, onClose]);
}
