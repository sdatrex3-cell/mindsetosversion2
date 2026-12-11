import { motion } from "motion/react";
import { BookOpen, ChartColumn, ListChecks, Sun, Timer } from "lucide-react";
import type { Tab } from "../state/nav";
import { haptic } from "../lib/device";
import { cx } from "./kit";

const ITEMS: { id: Tab; label: string; Icon: typeof Sun }[] = [
  { id: "today", label: "Today", Icon: Sun },
  { id: "tasks", label: "Tasks", Icon: ListChecks },
  { id: "focus", label: "Focus", Icon: Timer },
  { id: "study", label: "Study", Icon: BookOpen },
  { id: "insights", label: "Insights", Icon: ChartColumn },
];

export function TabBar({ tab, onChange, focusActive }: { tab: Tab; onChange: (t: Tab) => void; focusActive: boolean }) {
  return (
    <nav className="blur-bar pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-sep" aria-label="Main">
      <div className="mx-auto flex h-[50px] max-w-[640px] items-stretch">
        {ITEMS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                if (!active) haptic(4);
                onChange(id);
              }}
              className={cx("relative flex flex-1 flex-col items-center justify-center gap-[3px] pt-1", active ? "text-blue" : "text-gray")}
            >
              <motion.span
                className="relative"
                animate={{ scale: active ? 1 : 0.94 }}
                whileTap={{ scale: 0.8 }}
                transition={{ type: "spring", stiffness: 500, damping: 28 }}
              >
                <Icon size={25} strokeWidth={active ? 2.3 : 1.9} />
                {id === "focus" && focusActive && (
                  <motion.span
                    className="absolute -top-0.5 -right-1 size-2.5 rounded-full border-2 border-bg bg-orange"
                    initial={{ scale: 0 }}
                    animate={{ scale: [1, 1.15, 1] }}
                    transition={{ duration: 1.6, repeat: Infinity }}
                  />
                )}
              </motion.span>
              <span className="text-[10px] font-medium tracking-[0.01em]">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
