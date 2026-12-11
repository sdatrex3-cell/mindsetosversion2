import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useActions, useData } from "../state/data";
import { MODE_LABEL, remainingMs, useNow, useTimer, type TimerMode, type TimerState } from "../state/timer";
import { colorVar } from "../lib/colors";
import { dayKey, formatClock, formatMinutes } from "../lib/dates";
import { minutesOn } from "../lib/stats";
import { Page, NavButton } from "../ui/Page";
import { Sheet, SheetButton } from "../ui/Sheet";
import { useDialog } from "../ui/Dialog";
import { Dot, Group, Row, Segmented, Stepper, Toggle, cx } from "../ui/kit";
import { Check } from "lucide-react";

const MODE_COLOR: Record<TimerMode, string> = { focus: "var(--orange)", short: "var(--green)", long: "var(--teal)" };

export function FocusScreen() {
  const timer = useTimer();
  const { state } = timer;
  const { subjects, sessions, settings } = useData();
  const ask = useDialog();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const now = useNow(state.status === "running", 250);
  const left = remainingMs(state, now);
  const subject = subjects.find((s) => s.id === state.subjectId);
  const todayMin = minutesOn(sessions, dayKey());
  const color = MODE_COLOR[state.mode];
  const elapsedMin = Math.floor((state.duration - left) / 60_000);

  const switchMode = async (m: TimerMode) => {
    if (m === state.mode) return;
    if (state.status !== "idle") {
      const ok = await ask({ title: "Switch timer?", message: "The current timer will be reset.", confirmLabel: "Switch", destructive: true });
      if (!ok) return;
    }
    timer.setMode(m);
  };

  const reset = async () => {
    if (state.mode === "focus" && state.status !== "idle" && elapsedMin >= 1) {
      const ok = await ask({
        title: "Reset timer?",
        message: `You've focused for ${elapsedMin} min. Use "Finish & save" to keep it.`,
        confirmLabel: "Reset",
        destructive: true,
      });
      if (!ok) return;
    }
    timer.reset();
  };

  return (
    <Page
      title="Focus"
      right={
        <NavButton label="Timer settings" onClick={() => setSettingsOpen(true)}>
          <SlidersHorizontal size={22} />
        </NavButton>
      }
    >
      <Segmented
        value={state.mode}
        onChange={switchMode}
        options={[
          { value: "focus", label: "Focus" },
          { value: "short", label: "Short Break" },
          { value: "long", label: "Long Break" },
        ]}
      />

      <div className="flex flex-col items-center pt-8">
        <SmoothRing state={state} color={color}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={state.mode}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="text-[15px] font-medium text-label-2"
            >
              {MODE_LABEL[state.mode]}
            </motion.span>
          </AnimatePresence>
          <motion.span
            className="tabular mt-1 text-[68px] leading-none font-light tracking-tight"
            animate={{ opacity: state.status === "paused" ? [1, 0.35, 1] : 1 }}
            transition={state.status === "paused" ? { duration: 1.6, repeat: Infinity } : { duration: 0.2 }}
          >
            {formatClock(left)}
          </motion.span>
          <CycleDots total={settings.longBreakEvery} done={state.cycle % Math.max(1, settings.longBreakEvery)} color={color} />
        </SmoothRing>

        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="mt-7 flex h-9 max-w-full items-center gap-2 rounded-full bg-card px-4 text-[15px] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:opacity-60"
        >
          {subject ? <Dot color={colorVar(subject.color)} /> : null}
          <span className="truncate">{subject ? subject.name : "Choose a subject"}</span>
          <ChevronDown size={16} className="text-label-2" />
        </button>

        <div className="mt-8 flex w-full max-w-[340px] items-center justify-between">
          <CircleButton label="Reset" onClick={reset} disabled={state.status === "idle"} bg="var(--fill-2)" fg="var(--label)" />
          {state.status === "running" ? (
            <CircleButton label="Pause" onClick={timer.pause} bg="color-mix(in srgb, var(--orange) 22%, transparent)" fg="var(--orange)" />
          ) : (
            <CircleButton
              label={state.status === "paused" ? "Resume" : "Start"}
              onClick={timer.start}
              bg="color-mix(in srgb, var(--green) 22%, transparent)"
              fg="var(--green)"
            />
          )}
        </div>

        <div className="mt-6 h-6">
          <AnimatePresence mode="wait">
            {state.mode === "focus" && state.status !== "idle" && (
              <motion.button
                key="finish"
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={timer.finishEarly}
                className="text-[15px] font-medium text-blue active:opacity-50"
              >
                Finish & save {elapsedMin >= 1 ? `${elapsedMin} min` : ""}
              </motion.button>
            )}
            {state.mode !== "focus" && (
              <motion.button
                key="skip"
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={timer.skipBreak}
                className="text-[15px] font-medium text-blue active:opacity-50"
              >
                Skip break
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Group className="mt-8">
        <Row title="Focused today" detail={formatMinutes(todayMin)} />
        <Row title="Daily goal" detail={formatMinutes(settings.dailyGoalMin)} chevron onClick={() => setSettingsOpen(true)} />
      </Group>

      <TimerSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <Sheet open={pickerOpen} onClose={() => setPickerOpen(false)} title="Subject" left={null} right={<SheetButton onClick={() => setPickerOpen(false)}>Done</SheetButton>}>
        <Group footer={subjects.length === 0 ? "Add subjects in the Study tab to track time per subject." : "Focus time is added to this subject."}>
          <Row title="No subject" onClick={() => { timer.setSubject(null); setPickerOpen(false); }}>
            {!state.subjectId && <Check size={20} className="text-blue" />}
          </Row>
          {subjects.map((s) => (
            <Row key={s.id} icon={<Dot color={colorVar(s.color)} size={12} />} title={s.name} onClick={() => { timer.setSubject(s.id); setPickerOpen(false); }}>
              {state.subjectId === s.id && <Check size={20} className="text-blue" />}
            </Row>
          ))}
        </Group>
      </Sheet>
    </Page>
  );
}

/** Ring that animates at the display's frame rate without re-rendering React. */
function SmoothRing({ state, color, children }: { state: TimerState; color: string; children: React.ReactNode }) {
  const size = 290;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ref = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const paint = () => {
      const left = remainingMs(state, Date.now());
      const frac = state.duration > 0 ? left / state.duration : 1;
      el.style.strokeDashoffset = String(c * (1 - frac));
    };
    paint();
    if (state.status !== "running") return;
    let raf = 0;
    const loop = () => {
      paint();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [state, c]);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill)" strokeWidth={stroke} />
        <circle
          ref={ref}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          style={{ transition: state.status === "running" ? "stroke 0.3s" : "stroke 0.3s, stroke-dashoffset 0.5s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

function CycleDots({ total, done, color }: { total: number; done: number; color: string }) {
  return (
    <div className="mt-4 flex gap-1.5" aria-label={`${done} of ${total} sessions before a long break`}>
      {Array.from({ length: total }, (_, i) => (
        <motion.span
          key={i}
          className="size-2 rounded-full"
          animate={{ backgroundColor: i < done ? color : "var(--fill-2)", scale: i < done ? 1 : 0.85 }}
          transition={{ duration: 0.3 }}
        />
      ))}
    </div>
  );
}

function CircleButton({ label, onClick, bg, fg, disabled }: { label: string; onClick: () => void; bg: string; fg: string; disabled?: boolean }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.92 }}
      transition={{ duration: 0.12 }}
      className={cx("flex size-[84px] items-center justify-center rounded-full p-[3px] transition-opacity", disabled && "opacity-40")}
      style={{ boxShadow: `0 0 0 2px var(--bg), 0 0 0 4px ${bg}` }}
    >
      <span className="flex size-full items-center justify-center rounded-full text-[16px] font-medium" style={{ background: bg, color: fg }}>
        {label}
      </span>
    </motion.button>
  );
}

export function TimerSettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings } = useData();
  const { updateSettings } = useActions();
  return (
    <Sheet open={open} onClose={onClose} title="Timer" left={null} right={<SheetButton onClick={onClose}>Done</SheetButton>}>
      <Group header="Durations">
        <Row title="Focus">
          <Stepper value={settings.focusMin} min={5} max={120} step={5} onChange={(v) => updateSettings({ focusMin: v })} format={(v) => `${v} min`} />
        </Row>
        <Row title="Short break">
          <Stepper value={settings.shortBreakMin} min={1} max={30} onChange={(v) => updateSettings({ shortBreakMin: v })} format={(v) => `${v} min`} />
        </Row>
        <Row title="Long break">
          <Stepper value={settings.longBreakMin} min={5} max={60} step={5} onChange={(v) => updateSettings({ longBreakMin: v })} format={(v) => `${v} min`} />
        </Row>
        <Row title="Long break after">
          <Stepper value={settings.longBreakEvery} min={2} max={8} onChange={(v) => updateSettings({ longBreakEvery: v })} format={(v) => `${v} focus`} />
        </Row>
      </Group>
      <Group header="Goal" footer="How much focus time you aim for each day.">
        <Row title="Daily goal">
          <Stepper value={settings.dailyGoalMin} min={15} max={720} step={15} onChange={(v) => updateSettings({ dailyGoalMin: v })} format={formatMinutes} />
        </Row>
      </Group>
      <Group footer="Keeping the screen on works in most modern browsers while the app is open.">
        <Row title="Auto-start breaks">
          <Toggle checked={settings.autoStartBreaks} onChange={(v) => updateSettings({ autoStartBreaks: v })} label="Auto-start breaks" />
        </Row>
        <Row title="Sound">
          <Toggle checked={settings.sound} onChange={(v) => updateSettings({ sound: v })} label="Sound" />
        </Row>
        <Row title="Keep screen on">
          <Toggle checked={settings.keepAwake} onChange={(v) => updateSettings({ keepAwake: v })} label="Keep screen on" />
        </Row>
      </Group>
    </Sheet>
  );
}
