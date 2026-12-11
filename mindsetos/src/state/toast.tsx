import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, CircleCheck } from "lucide-react";

interface ToastInput {
  message: string;
  tone?: "default" | "error" | "success";
  action?: { label: string; onClick: () => void };
  duration?: number;
}
interface ToastItem extends ToastInput {
  id: number;
}

const ToastContext = createContext<(t: ToastInput | string) => void>(() => undefined);

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const counter = useRef(0);

  const show = useCallback((t: ToastInput | string) => {
    const input = typeof t === "string" ? { message: t } : t;
    counter.current += 1;
    setToast({ ...input, id: counter.current });
  }, []);

  useEffect(() => {
    if (!toast) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), toast.duration ?? (toast.action ? 4500 : 2600));
    return () => window.clearTimeout(timer.current);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 z-[80] flex justify-center px-4"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)" }}
        aria-live="polite"
      >
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.18 } }}
              transition={{ type: "spring", stiffness: 500, damping: 36 }}
              className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-2xl bg-[#1c1c1e]/95 py-3 pr-3 pl-4 text-[15px] text-white shadow-[0_8px_30px_rgba(0,0,0,0.25)] backdrop-blur-xl dark:bg-[#3a3a3c]/95"
            >
              {toast.tone === "error" && <CircleAlert size={18} className="shrink-0 text-[#ff453a]" />}
              {toast.tone === "success" && <CircleCheck size={18} className="shrink-0 text-[#30d158]" />}
              <span className="leading-snug">{toast.message}</span>
              {toast.action && (
                <button
                  className="ml-1 shrink-0 rounded-lg px-2 py-1 font-semibold text-[#0a84ff] active:opacity-60"
                  onClick={() => {
                    toast.action?.onClick();
                    setToast(null);
                  }}
                >
                  {toast.action.label}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
