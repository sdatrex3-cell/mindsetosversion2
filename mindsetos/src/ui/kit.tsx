import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { motion } from "motion/react";
import { Check, ChevronRight, Minus, Plus } from "lucide-react";
import { haptic } from "../lib/device";

export const spring = { type: "spring", stiffness: 420, damping: 34, mass: 0.9 } as const;
export const softSpring = { type: "spring", stiffness: 260, damping: 30 } as const;

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

/* ------------------------------------------------------------------ */
/* Grouped list                                                        */
/* ------------------------------------------------------------------ */

export function Group({
  header,
  footer,
  children,
  className,
  action,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={cx("mb-8", className)}>
      {(header || action) && (
        <div className="flex items-end justify-between px-4 pb-1.5">
          <h2 className="text-[13px] font-normal tracking-wide text-label-2 uppercase">{header}</h2>
          {action}
        </div>
      )}
      <div className="overflow-hidden rounded-[12px] bg-card [&>*:last-child_.row-line]:border-b-0">{children}</div>
      {footer && <p className="px-4 pt-1.5 text-[13px] leading-snug text-label-2">{footer}</p>}
    </section>
  );
}

export function IconTile({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span
      className="flex size-[29px] shrink-0 items-center justify-center rounded-[7px] text-white"
      style={{ background: color }}
    >
      {children}
    </span>
  );
}

interface RowProps {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  detail?: ReactNode;
  chevron?: boolean;
  onClick?: () => void;
  destructive?: boolean;
  accent?: boolean;
  children?: ReactNode;
  className?: string;
  ariaLabel?: string;
}

export function Row({ icon, title, subtitle, detail, chevron, onClick, destructive, accent, children, className, ariaLabel }: RowProps) {
  const content = (
    <>
      {icon && <span className="py-2 pl-4">{icon}</span>}
      <div className={cx("row-line flex min-h-[44px] flex-1 items-center gap-3 border-b border-sep py-2.5 pr-4", icon ? "pl-3" : "pl-4")}>
        <div className="min-w-0 flex-1 text-left">
          <div
            className={cx(
              "truncate text-[17px] leading-[22px]",
              destructive ? "text-red" : accent ? "text-blue" : "text-label",
            )}
          >
            {title}
          </div>
          {subtitle && <div className="mt-0.5 truncate text-[13px] text-label-2">{subtitle}</div>}
        </div>
        {detail !== undefined && <span className="shrink-0 text-[17px] text-label-2">{detail}</span>}
        {children}
        {chevron && <ChevronRight size={18} strokeWidth={2.5} className="-mr-1 shrink-0 text-label-3" />}
      </div>
    </>
  );
  if (!onClick) return <div className={cx("flex w-full items-center", className)}>{content}</div>;
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className={cx("flex w-full items-center transition-colors duration-150 active:bg-fill", className)}
    >
      {content}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        haptic();
        onChange(!checked);
      }}
      className={cx(
        "relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200",
        checked ? "bg-green" : "bg-fill-2",
      )}
    >
      <motion.span
        className="absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)]"
        animate={{ x: checked ? 20 : 0 }}
        transition={spring}
      />
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div role="tablist" className={cx("flex rounded-[9px] bg-fill p-[2px]", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => {
              if (!active) haptic(4);
              onChange(o.value);
            }}
            className="relative flex-1 rounded-[7px] px-2 py-[6px] text-[13px] font-medium"
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[7px] bg-white shadow-[0_3px_8px_rgba(0,0,0,0.12),0_3px_1px_rgba(0,0,0,0.04)] dark:bg-[#636366]"
                transition={spring}
              />
            )}
            <span className={cx("relative z-10 transition-opacity", active ? "font-semibold" : "opacity-80")}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  format,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
}) {
  const set = (v: number) => {
    const n = Math.min(max, Math.max(min, v));
    if (n !== value) {
      haptic(4);
      onChange(n);
    }
  };
  return (
    <div className="flex items-center gap-3">
      <span className="tabular min-w-[3.5rem] text-right text-[17px] text-label-2">{format ? format(value) : value}</span>
      <div className="flex h-8 items-center rounded-[8px] bg-fill">
        <button type="button" aria-label="Decrease" disabled={value <= min} onClick={() => set(value - step)} className="flex h-full w-11 items-center justify-center disabled:opacity-30 active:opacity-50">
          <Minus size={18} />
        </button>
        <span className="h-4 w-px bg-sep" />
        <button type="button" aria-label="Increase" disabled={value >= max} onClick={() => set(value + step)} className="flex h-full w-11 items-center justify-center disabled:opacity-30 active:opacity-50">
          <Plus size={18} />
        </button>
      </div>
    </div>
  );
}

type ButtonVariant = "filled" | "tinted" | "gray" | "card" | "plain" | "destructive";

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "md" | "lg" | "sm"; full?: boolean }
>(function Button({ variant = "filled", size = "md", full, className, children, ...rest }, ref) {
  const styles: Record<ButtonVariant, string> = {
    filled: "bg-blue text-white",
    tinted: "bg-blue/15 text-blue",
    gray: "bg-fill text-label",
    card: "bg-card text-label shadow-[0_1px_3px_rgba(0,0,0,0.06)]",
    plain: "text-blue",
    destructive: "bg-red/12 text-red",
  };
  const sizes = { sm: "h-8 px-3.5 text-[15px] rounded-full", md: "h-11 px-5 text-[17px] rounded-[12px]", lg: "h-[52px] px-6 text-[17px] rounded-[14px]" };
  return (
    <motion.button
      ref={ref}
      type="button"
      whileTap={{ scale: 0.97, opacity: 0.85 }}
      transition={{ duration: 0.12 }}
      className={cx(
        "inline-flex items-center justify-center gap-2 font-semibold select-none disabled:opacity-40",
        styles[variant],
        variant !== "plain" && sizes[size],
        variant === "plain" && "text-[17px]",
        full && "w-full",
        className,
      )}
      {...(rest as object)}
    >
      {children}
    </motion.button>
  );
});

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string }>(function TextField(
  { label, className, ...rest },
  ref,
) {
  return (
    <label className="row-line flex min-h-[44px] items-center gap-3 border-b border-sep pr-4 pl-4">
      {label && <span className="w-24 shrink-0 text-[17px]">{label}</span>}
      <input
        ref={ref}
        className={cx("min-w-0 flex-1 bg-transparent py-2.5 text-[17px] outline-none placeholder:text-label-3", className)}
        {...rest}
      />
    </label>
  );
});

/* ------------------------------------------------------------------ */
/* Bits                                                                */
/* ------------------------------------------------------------------ */

export function CheckCircle({
  checked,
  onToggle,
  color = "var(--blue)",
  label,
  size = 24,
}: {
  checked: boolean;
  onToggle: () => void;
  color?: string;
  label: string;
  size?: number;
}) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      whileTap={{ scale: 0.85 }}
      onClick={(e) => {
        e.stopPropagation();
        haptic(checked ? 4 : 12);
        onToggle();
      }}
      className="relative -m-2 flex shrink-0 items-center justify-center p-2"
    >
      <motion.span
        className="flex items-center justify-center rounded-full border-[1.5px]"
        style={{ width: size, height: size }}
        animate={{
          backgroundColor: checked ? color : "rgba(0,0,0,0)",
          borderColor: checked ? color : "var(--label-3)",
          scale: checked ? [1, 1.18, 1] : 1,
        }}
        transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <motion.span initial={false} animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }} transition={spring}>
          <Check size={size * 0.6} strokeWidth={3.2} className="text-white" />
        </motion.span>
      </motion.span>
    </motion.button>
  );
}

export function Ring({
  value,
  size = 120,
  stroke = 12,
  color = "var(--blue)",
  track = "var(--fill)",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: "spring", stiffness: 60, damping: 18 }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>}
    </div>
  );
}

export function ProgressBar({ value, color = "var(--blue)", height = 6 }: { value: number; color?: string; height?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-full bg-fill" style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }}
        transition={softSpring}
      />
    </div>
  );
}

export function EmptyState({ icon, title, message, action }: { icon: ReactNode; title: string; message?: string; action?: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={softSpring}
      className="flex flex-col items-center px-8 py-14 text-center"
    >
      <div className="mb-4 flex size-16 items-center justify-center rounded-[18px] bg-fill text-label-2">{icon}</div>
      <h3 className="text-[20px] font-semibold">{title}</h3>
      {message && <p className="mt-1.5 max-w-xs text-[15px] leading-snug text-label-2">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  if (onClick)
    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.12 }}
        onClick={onClick}
        className={cx("block w-full rounded-[16px] bg-card p-4 text-left", className)}
      >
        {children}
      </motion.button>
    );
  return <div className={cx("rounded-[16px] bg-card p-4", className)}>{children}</div>;
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: color }} />;
}
