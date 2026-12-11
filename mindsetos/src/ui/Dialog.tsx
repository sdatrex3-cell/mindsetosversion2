import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { cx } from "./kit";

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Show a text input; the promise resolves with its value. */
  input?: { placeholder?: string; type?: string; defaultValue?: string };
}

type Ask = {
  (o: ConfirmOptions & { input: NonNullable<ConfirmOptions["input"]> }): Promise<string | null>;
  (o: ConfirmOptions): Promise<boolean>;
};

const DialogContext = createContext<Ask | null>(null);

export function useDialog(): Ask {
  const v = useContext(DialogContext);
  if (!v) throw new Error("useDialog outside DialogProvider");
  return v;
}

interface Pending extends ConfirmOptions {
  resolve: (v: boolean | string | null) => void;
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const ask = useCallback(
    ((o: ConfirmOptions) =>
      new Promise((resolve) => {
        setText(o.input?.defaultValue || "");
        setPending({ ...o, resolve: resolve as Pending["resolve"] });
      })) as Ask,
    [],
  );

  const close = (ok: boolean) => {
    if (!pending) return;
    pending.resolve(pending.input ? (ok ? text : null) : ok);
    setPending(null);
  };

  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    if (pending.input) setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <DialogContext.Provider value={ask}>
      {children}
      {createPortal(
        <AnimatePresence>
          {pending && (
            <div className="fixed inset-0 z-[90] flex items-center justify-center p-8" role="alertdialog" aria-modal="true">
              <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
              <motion.form
                onSubmit={(e) => {
                  e.preventDefault();
                  close(true);
                }}
                className="relative w-full max-w-[270px] overflow-hidden rounded-[14px] bg-[#f2f2f2]/90 text-center backdrop-blur-2xl dark:bg-[#252525]/90"
                initial={{ opacity: 0, scale: 1.12 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                transition={{ type: "spring", stiffness: 500, damping: 34 }}
              >
                <div className="px-4 pt-5 pb-4">
                  <h3 className="text-[17px] font-semibold">{pending.title}</h3>
                  {pending.message && <p className="mt-1 text-[13px] leading-snug">{pending.message}</p>}
                  {pending.input && (
                    <input
                      ref={inputRef}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      type={pending.input.type || "text"}
                      placeholder={pending.input.placeholder}
                      className="mt-3 w-full rounded-[7px] border border-sep bg-card px-2 py-1.5 text-[15px] outline-none"
                    />
                  )}
                </div>
                <div className="flex border-t border-sep">
                  <button type="button" onClick={() => close(false)} className="h-11 flex-1 text-[17px] text-blue active:bg-fill">
                    {pending.cancelLabel || "Cancel"}
                  </button>
                  <span className="w-px bg-sep" />
                  <button type="submit" className={cx("h-11 flex-1 text-[17px] font-semibold active:bg-fill", pending.destructive ? "text-red" : "text-blue")}>
                    {pending.confirmLabel || "OK"}
                  </button>
                </div>
              </motion.form>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </DialogContext.Provider>
  );
}
