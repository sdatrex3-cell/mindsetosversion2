import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { chime, createWakeLock, haptic, notify, unlockAudio, askNotificationPermission } from "../lib/device";
import { formatClock } from "../lib/dates";
import type { Settings } from "../lib/types";
import { useActions, useData } from "./data";
import { useToast } from "./toast";

export type TimerMode = "focus" | "short" | "long";
export type TimerStatus = "idle" | "running" | "paused";

export interface TimerState {
  mode: TimerMode;
  status: TimerStatus;
  /** Epoch ms when the running timer ends. */
  endsAt: number | null;
  /** Ms left when idle or paused. */
  remaining: number;
  /** Full length of the current block in ms. */
  duration: number;
  subjectId: string | null;
  /** When the current focus block was first started. */
  startedAt: number | null;
  /** Focus blocks finished since the last long break. */
  cycle: number;
}

export const MODE_LABEL: Record<TimerMode, string> = { focus: "Focus", short: "Short Break", long: "Long Break" };

const minutesFor = (mode: TimerMode, s: Settings) =>
  mode === "focus" ? s.focusMin : mode === "short" ? s.shortBreakMin : s.longBreakMin;

const idle = (mode: TimerMode, s: Settings, keep: Pick<TimerState, "subjectId" | "cycle">): TimerState => {
  const duration = minutesFor(mode, s) * 60_000;
  return { mode, status: "idle", endsAt: null, remaining: duration, duration, startedAt: null, ...keep };
};

export const remainingMs = (t: TimerState, now: number) =>
  t.status === "running" && t.endsAt ? Math.max(0, t.endsAt - now) : t.remaining;

interface TimerValue {
  state: TimerState;
  start(): void;
  pause(): void;
  setMode(mode: TimerMode): void;
  setSubject(id: string | null): void;
  reset(): void;
  /** Save the focus minutes done so far and stop. */
  finishEarly(): void;
  skipBreak(): void;
}

const TimerContext = createContext<TimerValue | null>(null);

export function useTimer() {
  const v = useContext(TimerContext);
  if (!v) throw new Error("useTimer outside TimerProvider");
  return v;
}

/** Re-renders every `ms` while the timer runs. */
export function useNow(active: boolean, ms = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [active, ms]);
  return now;
}

function isValidState(v: unknown): v is TimerState {
  const t = v as TimerState;
  return (
    !!t &&
    ["focus", "short", "long"].includes(t.mode) &&
    ["idle", "running", "paused"].includes(t.status) &&
    typeof t.duration === "number" &&
    typeof t.remaining === "number"
  );
}

export function TimerProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const { settings, subjects } = useData();
  const actions = useActions();
  const toast = useToast();
  const key = `mindsetos:timer:${uid}`;

  const load = useCallback((): TimerState | null => {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : null;
      return isValidState(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }, [key]);

  const [state, setStateRaw] = useState<TimerState>(() => load() || idle("focus", settings, { subjectId: null, cycle: 0 }));
  const stateRef = useRef(state);
  stateRef.current = state;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const setState = useCallback(
    (next: TimerState) => {
      stateRef.current = next;
      setStateRaw(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [key],
  );

  // Follow other tabs.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      const next = load();
      if (next) setStateRaw(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key, load]);

  // Keep idle duration in sync with settings.
  useEffect(() => {
    const s = stateRef.current;
    if (s.status !== "idle") return;
    const duration = minutesFor(s.mode, settings) * 60_000;
    if (duration !== s.duration || s.remaining !== duration) setState({ ...s, duration, remaining: duration });
  }, [settings.focusMin, settings.shortBreakMin, settings.longBreakMin, setState]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drop a subject that was deleted.
  useEffect(() => {
    const s = stateRef.current;
    if (s.subjectId && !subjects.some((x) => x.id === s.subjectId)) setState({ ...s, subjectId: null });
  }, [subjects, setState]);

  const complete = useCallback(() => {
    const s = stateRef.current;
    if (s.status !== "running" || !s.endsAt) return;
    // Another tab may have finished this block already.
    const stored = load();
    if (stored && stored.startedAt === s.startedAt && stored.mode === s.mode && stored.status !== "running") {
      setStateRaw(stored);
      return;
    }
    const cfg = settingsRef.current;
    if (s.mode === "focus") {
      const cycle = s.cycle + 1;
      const nextMode: TimerMode = cycle % Math.max(1, cfg.longBreakEvery) === 0 ? "long" : "short";
      let next = idle(nextMode, cfg, { subjectId: s.subjectId, cycle });
      if (cfg.autoStartBreaks) next = { ...next, status: "running", endsAt: Date.now() + next.duration };
      setState(next);
      actions.logSession({
        id: `f${s.startedAt ?? s.endsAt - s.duration}`,
        subjectId: s.subjectId,
        minutes: s.duration / 60_000,
        startedAt: s.startedAt ?? s.endsAt - s.duration,
        endedAt: s.endsAt,
      });
      if (cfg.sound) chime();
      haptic(30);
      notify("Focus complete", "Nice work. Time for a break.");
      toast({ message: `Focus complete. ${Math.round(s.duration / 60_000)} min logged.`, tone: "success" });
    } else {
      setState(idle("focus", cfg, { subjectId: s.subjectId, cycle: s.mode === "long" ? 0 : s.cycle }));
      if (cfg.sound) chime();
      haptic(30);
      notify("Break's over", "Ready for the next focus session?");
      toast("Break's over. Ready when you are.");
    }
  }, [actions, load, setState, toast]);

  // Watch for the end of a running block (also catches blocks that ended while the app was closed).
  useEffect(() => {
    if (state.status !== "running" || !state.endsAt) return;
    const check = () => {
      if (stateRef.current.endsAt && Date.now() >= stateRef.current.endsAt) complete();
    };
    check();
    const id = window.setInterval(check, 500);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [state.status, state.endsAt, complete]);

  // Keep the screen on while focusing.
  const wakeLock = useRef(createWakeLock());
  useEffect(() => {
    const wl = wakeLock.current;
    if (state.status === "running" && settings.keepAwake) wl.enable();
    else wl.disable();
    return () => wl.disable();
  }, [state.status, settings.keepAwake]);

  // Countdown in the tab title.
  const now = useNow(state.status === "running", 1000);
  useEffect(() => {
    if (state.status === "idle") {
      document.title = "MindsetOS";
      return;
    }
    const prefix = state.status === "paused" ? "Paused" : MODE_LABEL[state.mode];
    document.title = `${formatClock(remainingMs(state, now))} · ${prefix}`;
  }, [state, now]);
  useEffect(() => () => void (document.title = "MindsetOS"), []);

  const value = useMemo<TimerValue>(
    () => ({
      state,
      start() {
        const s = stateRef.current;
        if (s.status === "running") return;
        unlockAudio();
        void askNotificationPermission();
        haptic();
        const startedAt = s.status === "idle" && s.mode === "focus" ? Date.now() : s.startedAt;
        setState({ ...s, status: "running", endsAt: Date.now() + s.remaining, startedAt });
      },
      pause() {
        const s = stateRef.current;
        if (s.status !== "running" || !s.endsAt) return;
        haptic();
        setState({ ...s, status: "paused", remaining: Math.max(0, s.endsAt - Date.now()), endsAt: null });
      },
      setMode(mode) {
        const s = stateRef.current;
        if (s.mode === mode && s.status === "idle") return;
        setState(idle(mode, settingsRef.current, { subjectId: s.subjectId, cycle: s.cycle }));
      },
      setSubject(id) {
        setState({ ...stateRef.current, subjectId: id });
      },
      reset() {
        const s = stateRef.current;
        setState(idle(s.mode, settingsRef.current, { subjectId: s.subjectId, cycle: s.cycle }));
      },
      finishEarly() {
        const s = stateRef.current;
        if (s.mode !== "focus" || s.status === "idle") return;
        const left = remainingMs(s, Date.now());
        const minutes = Math.floor((s.duration - left) / 60_000);
        const endedAt = Date.now();
        setState(idle("focus", settingsRef.current, { subjectId: s.subjectId, cycle: s.cycle }));
        if (minutes >= 1) {
          actions.logSession({
            id: `f${s.startedAt ?? endedAt}`,
            subjectId: s.subjectId,
            minutes,
            startedAt: s.startedAt ?? endedAt - minutes * 60_000,
            endedAt,
          });
          toast({ message: `Saved ${minutes} min of focus.`, tone: "success" });
        } else {
          toast("Session discarded (under a minute).");
        }
      },
      skipBreak() {
        const s = stateRef.current;
        if (s.mode === "focus") return;
        setState(idle("focus", settingsRef.current, { subjectId: s.subjectId, cycle: s.mode === "long" ? 0 : s.cycle }));
      },
    }),
    [state, setState, actions, toast],
  );

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}
