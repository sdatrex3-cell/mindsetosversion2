import { useState, type ReactNode, type RefObject } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { cx } from "./kit";

interface PageProps {
  title: string;
  /** Small line above the large title (e.g. today's date). */
  eyebrow?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  /** Scroll container when the page lives inside an overlay instead of the window. */
  scrollRef?: RefObject<HTMLElement | null>;
  /** Shorter title for the compact bar. */
  compactTitle?: string;
}

/** iOS large-title page: the big title collapses into a blurred bar on scroll. */
export function Page({ title, eyebrow, left, right, children, scrollRef, compactTitle }: PageProps) {
  const { scrollY } = useScroll(scrollRef ? { container: scrollRef } : undefined);
  const [compact, setCompact] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => setCompact(v > (eyebrow ? 58 : 38)));

  return (
    <div>
      <header className="pt-safe sticky top-0 z-30">
        <div
          className={cx(
            "absolute inset-0 border-b transition-[opacity,border-color] duration-200",
            compact ? "blur-bar border-sep opacity-100" : "border-transparent opacity-0",
          )}
        />
        <div className="relative mx-auto flex h-11 max-w-[640px] items-center justify-between px-4">
          <div className="z-10 flex min-w-[44px] items-center">{left}</div>
          <motion.div
            className="pointer-events-none absolute inset-x-24 truncate text-center text-[17px] font-semibold"
            initial={false}
            animate={{ opacity: compact ? 1 : 0, y: compact ? 0 : 6 }}
            transition={{ duration: 0.2 }}
          >
            {compactTitle || title}
          </motion.div>
          <div className="z-10 flex min-w-[44px] items-center justify-end gap-1">{right}</div>
        </div>
      </header>
      <div className="mx-auto max-w-[640px] px-4">
        {eyebrow && <p className="mt-1 text-[13px] font-semibold tracking-wide text-label-2 uppercase">{eyebrow}</p>}
        <h1 className="mb-5 text-[34px] leading-[41px] font-bold tracking-[0.01em] break-words">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function NavButton({ children, onClick, label }: { children: ReactNode; onClick: () => void; label: string }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      whileTap={{ scale: 0.88, opacity: 0.6 }}
      onClick={onClick}
      className="flex h-9 min-w-9 items-center justify-center rounded-full text-blue"
    >
      {children}
    </motion.button>
  );
}
