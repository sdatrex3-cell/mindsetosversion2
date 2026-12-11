import { useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { Trash2 } from "lucide-react";
import { haptic } from "../lib/device";

const ACTION_W = 84;

/** Swipe left to reveal Delete; a long swipe deletes straight away. */
export function SwipeRow({ children, onDelete, label = "Delete" }: { children: ReactNode; onDelete: () => void; label?: string }) {
  const x = useMotionValue(0);
  const [open, setOpen] = useState(false);
  const dragged = useRef(false);
  const actionOpacity = useTransform(x, [-ACTION_W, -20, 0], [1, 0.6, 0]);

  const snap = (to: number) => {
    animate(x, to, { type: "spring", stiffness: 500, damping: 40 });
    setOpen(to !== 0);
  };

  const remove = () => {
    haptic(16);
    animate(x, -window.innerWidth, { duration: 0.2, ease: "easeIn" }).then(onDelete);
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    window.setTimeout(() => (dragged.current = false), 0);
    const current = x.get();
    if (current < -ACTION_W * 2.2 || (info.velocity.x < -900 && current < -ACTION_W)) remove();
    else if (current < -ACTION_W / 2 || info.velocity.x < -400) snap(-ACTION_W);
    else snap(0);
  };

  return (
    <div className="relative overflow-hidden">
      <motion.button
        type="button"
        aria-label={label}
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        onClick={remove}
        style={{ opacity: actionOpacity }}
        className="absolute inset-y-0 right-0 flex w-full items-center justify-end bg-red pr-6 text-white"
      >
        <span className="flex flex-col items-center gap-0.5 text-[13px] font-medium">
          <Trash2 size={18} />
          {label}
        </span>
      </motion.button>
      <motion.div
        className="relative bg-card"
        style={{ x, touchAction: "pan-y" }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -window.innerWidth, right: 0 }}
        dragElastic={{ left: 0.08, right: 0 }}
        dragMomentum={false}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={onDragEnd}
        onClickCapture={(e) => {
          if (dragged.current) {
            e.stopPropagation();
            e.preventDefault();
          } else if (open) {
            e.stopPropagation();
            snap(0);
          }
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}
