import React, { useState, useCallback, useRef, useEffect } from "react";
import { ToastContext } from "./useToast";

let toastIdCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(timer => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const showToast = useCallback((message, type = "info", duration = 3000) => {
    const id = ++toastIdCounter;
    setToasts(prev => [...prev, { id, message, type }]);

    const timer = setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
      timersRef.current.delete(id);
    }, duration);
    timersRef.current.set(id, timer);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Positioned below header and above all bottom sheets/navbars (z-[300]) */}
      <div
        role="status"
        aria-live="polite"
        className="fixed top-20 left-1/2 -translate-x-1/2 z-[300] flex flex-col items-center gap-2 max-w-[90vw] pointer-events-none"
      >
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`
              px-4 py-2.5 rounded-xl shadow-2xl font-bold text-xs sm:text-sm tracking-wide text-center
              animate-fadeIn backdrop-blur-md
              ${toast.type === "error" ? "bg-red-500/95 border border-red-400/60 text-white" : ""}
              ${toast.type === "success" ? "bg-[var(--neon-green)]/95 border border-[var(--neon-green)] text-[#0f172a]" : ""}
              ${toast.type === "info" ? "bg-black/85 text-white border border-white/20" : ""}
            `}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
