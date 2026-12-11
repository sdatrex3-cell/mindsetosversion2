import { useState } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { COLOR_NAMES, colorVar } from "../lib/colors";
import { addDays, dayKey, relativeDay } from "../lib/dates";
import { COLOR_KEYS, type ColorKey, type Subject } from "../lib/types";
import { haptic } from "../lib/device";
import { Sheet } from "./Sheet";
import { Dot, Group, Row, cx, spring } from "./kit";

export function ColorPicker({ value, onChange }: { value: ColorKey; onChange: (c: ColorKey) => void }) {
  return (
    <div className="grid grid-cols-5 gap-3 p-4">
      {COLOR_KEYS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={COLOR_NAMES[c]}
          aria-pressed={value === c}
          onClick={() => {
            haptic(4);
            onChange(c);
          }}
          className="flex items-center justify-center"
        >
          <motion.span
            whileTap={{ scale: 0.85 }}
            className="flex size-11 items-center justify-center rounded-full"
            style={{ background: colorVar(c), boxShadow: value === c ? `0 0 0 3px var(--card), 0 0 0 5px ${colorVar(c)}` : undefined }}
          >
            {value === c && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}>
                <Check size={20} strokeWidth={3} className="text-white" />
              </motion.span>
            )}
          </motion.span>
        </button>
      ))}
    </div>
  );
}

/** A row that opens a sheet to pick a subject (or none). */
export function SubjectRow({
  subjects,
  value,
  onChange,
  label = "Subject",
}: {
  subjects: Subject[];
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = subjects.find((s) => s.id === value);
  return (
    <>
      <Row
        title={label}
        onClick={() => setOpen(true)}
        chevron
        detail={
          current ? (
            <span className="flex items-center gap-2">
              <Dot color={colorVar(current.color)} />
              <span className="max-w-[160px] truncate">{current.name}</span>
            </span>
          ) : (
            "None"
          )
        }
      />
      <Sheet open={open} onClose={() => setOpen(false)} title={label} left={null} right={<button className="text-[17px] font-semibold text-blue" onClick={() => setOpen(false)}>Done</button>}>
        <Group footer={subjects.length === 0 ? "Add subjects in the Study tab." : undefined}>
          <Row title="None" onClick={() => { onChange(null); setOpen(false); }}>
            {!value && <Check size={20} className="text-blue" />}
          </Row>
          {subjects.map((s) => (
            <Row key={s.id} icon={<Dot color={colorVar(s.color)} size={12} />} title={s.name} onClick={() => { onChange(s.id); setOpen(false); }}>
              {value === s.id && <Check size={20} className="text-blue" />}
            </Row>
          ))}
        </Group>
      </Sheet>
    </>
  );
}

/** Quick due-date chips plus a native date input. */
export function DuePicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const today = dayKey();
  const options: { label: string; value: string | null }[] = [
    { label: "Today", value: today },
    { label: "Tomorrow", value: addDays(today, 1) },
    { label: "Next week", value: addDays(today, 7) },
    { label: "No date", value: null },
  ];
  const isCustom = value !== null && !options.some((o) => o.value === value);
  return (
    <div className="row-line border-b border-sep px-4 py-3">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-[17px]">Due</span>
        <span className="text-[15px] text-label-2">{value ? relativeDay(value) : "Someday"}</span>
      </div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.label}
              type="button"
              onClick={() => onChange(o.value)}
              className={cx("h-8 shrink-0 rounded-full px-3.5 text-[15px] font-medium transition-colors", active ? "bg-blue text-white" : "bg-fill text-label")}
            >
              {o.label}
            </button>
          );
        })}
        <label className={cx("relative flex h-8 shrink-0 items-center rounded-full px-3.5 text-[15px] font-medium transition-colors", isCustom ? "bg-blue text-white" : "bg-fill text-label")}>
          {isCustom && value ? relativeDay(value) : "Pick date"}
          <input
            type="date"
            aria-label="Pick a due date"
            value={value || ""}
            onChange={(e) => onChange(e.target.value || null)}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker?.();
              } catch {
                /* older browsers open it natively */
              }
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}
