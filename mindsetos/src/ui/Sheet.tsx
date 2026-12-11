import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { cx } from "./kit";

let openCount = 0;
function lockScroll() {
  openCount += 1;
  if (openCount === 1) document.documentElement.style.overflow = "hidden";
}
function unlockScroll() {
  openCount = Math.max(0, openCount - 1);
  if (openCount === 0) document.documentElement.style.overflow = "";
}

export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    lockScroll();
    return unlockScroll;
  }, [active]);
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  /** Left header button, defaults to "Cancel". Pass null to hide. */
  left?: ReactNode | null;
  right?: ReactNode;
  children: ReactNode;
  /** Fill most of the screen (like iOS large sheets). */
  large?: boolean;
  className?: string;
}

/** iOS-style bottom sheet with drag-to-dismiss from the header. */
export function Sheet({ open, onClose, title, left, right, children, large, className }: SheetProps) {
  const controls = useDragControls();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true">
          <motion.div
            className="absolute inset-0 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.div
            className={cx(
              "sheet-surface absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-[640px] flex-col rounded-t-[14px] bg-bg shadow-[0_-10px_40px_rgba(0,0,0,0.18)] dark:bg-[#1c1c1e]",
              large ? "h-[92dvh]" : "max-h-[92dvh]",
              className,
            )}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 38, mass: 0.9 }}
            drag="y"
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.9 }}
            onDragEnd={onDragEnd}
          >
            <div className="shrink-0 touch-none select-none" onPointerDown={(e) => controls.start(e)}>
              <div className="flex justify-center pt-[6px] pb-[2px]">
                <span className="h-[5px] w-9 rounded-full bg-label-3" />
              </div>
              {(title || left !== null || right) && (
                <div className="relative flex h-11 items-center justify-between px-4">
                  <div className="z-10 min-w-[64px]">
                    {left === undefined ? (
                      <button type="button" onClick={onClose} className="text-[17px] text-blue active:opacity-50">
                        Cancel
                      </button>
                    ) : (
                      left
                    )}
                  </div>
                  <div className="pointer-events-none absolute inset-x-20 truncate text-center text-[17px] font-semibold">{title}</div>
                  <div className="z-10 flex min-w-[64px] justify-end">{right}</div>
                </div>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }}>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function SheetButton({ children, onClick, disabled, bold = true }: { children: ReactNode; onClick: () => void; disabled?: boolean; bold?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cx("text-[17px] text-blue active:opacity-50 disabled:opacity-30", bold && "font-semibold")}
    >
      {children}
    </button>
  );
}
