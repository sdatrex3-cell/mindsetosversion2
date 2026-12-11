import { describe, expect, it } from "vitest";
import { addDays, dayKey, diffDays, formatClock, formatInterval, formatMinutes, lastDays, relativeDay } from "./dates";
import { schedule, isDue } from "./srs";
import { currentStreak, groupTasks, nextStreak, topicProgress } from "./stats";
import { deepMerge } from "./backend";
import type { Task, Topic } from "./types";

describe("dates", () => {
  it("adds and diffs days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(diffDays("2026-12-30", "2027-01-02")).toBe(3);
    expect(diffDays("2026-03-28", "2026-04-02")).toBe(5); // across DST in many zones
  });
  it("builds day ranges oldest first", () => {
    expect(lastDays(3, "2026-01-01")).toEqual(["2025-12-30", "2025-12-31", "2026-01-01"]);
  });
  it("formats", () => {
    expect(formatMinutes(0)).toBe("0m");
    expect(formatMinutes(59)).toBe("59m");
    expect(formatMinutes(60)).toBe("1h");
    expect(formatMinutes(135)).toBe("2h 15m");
    expect(formatClock(25 * 60_000)).toBe("25:00");
    expect(formatClock(61_001)).toBe("01:02");
    expect(formatClock(-5)).toBe("00:00");
    expect(formatInterval(10 * 60_000)).toBe("10m");
    expect(formatInterval(3 * 86_400_000)).toBe("3d");
    const today = dayKey();
    expect(relativeDay(today)).toBe("Today");
    expect(relativeDay(addDays(today, 1))).toBe("Tomorrow");
    expect(relativeDay(addDays(today, -1))).toBe("Yesterday");
  });
});

describe("spaced repetition", () => {
  const fresh = { interval: 0, ease: 2.5, reps: 0, lapses: 0 };
  const now = new Date(2026, 5, 10, 15, 0).getTime();

  it("again relearns in 10 minutes and lowers ease", () => {
    const s = schedule(fresh, 0, now);
    expect(s.due - now).toBe(10 * 60_000);
    expect(s.ease).toBeCloseTo(2.3);
    expect(s.lapses).toBe(1);
    expect(s.reps).toBe(0);
  });
  it("good grows 1 → 3 → ~8 days and is due at midnight", () => {
    const a = schedule(fresh, 2, now);
    expect(a.interval).toBe(1);
    expect(new Date(a.due).getHours()).toBe(0);
    const b = schedule(a, 2, now);
    expect(b.interval).toBe(3);
    const c = schedule(b, 2, now);
    expect(c.interval).toBe(8);
  });
  it("easy beats good, hard is shorter", () => {
    const base = { interval: 10, ease: 2.5, reps: 3, lapses: 0 };
    expect(schedule(base, 3, now).interval).toBeGreaterThan(schedule(base, 2, now).interval);
    expect(schedule(base, 1, now).interval).toBeLessThan(schedule(base, 2, now).interval);
    expect(schedule({ ...base, ease: 1.3 }, 1, now).ease).toBe(1.3);
  });
  it("caps at a year", () => {
    expect(schedule({ interval: 300, ease: 3, reps: 9, lapses: 0 }, 3, now).interval).toBe(365);
  });
  it("isDue", () => {
    expect(isDue({ due: now - 1 }, now)).toBe(true);
    expect(isDue({ due: now + 1 }, now)).toBe(false);
  });
});

describe("streaks", () => {
  it("continues, repeats and resets", () => {
    expect(nextStreak(null, "2026-01-10")).toEqual({ count: 1, lastDay: "2026-01-10", best: 1 });
    const p = { streak: { count: 4, lastDay: "2026-01-09", best: 6 } };
    expect(nextStreak(p, "2026-01-10")).toEqual({ count: 5, lastDay: "2026-01-10", best: 6 });
    expect(nextStreak(p, "2026-01-09")).toEqual({ count: 4, lastDay: "2026-01-09", best: 6 });
    expect(nextStreak(p, "2026-01-12")).toEqual({ count: 1, lastDay: "2026-01-12", best: 6 });
    expect(nextStreak({ streak: { count: 6, lastDay: "2026-01-09", best: 6 } }, "2026-01-10").best).toBe(7);
  });
  it("shows a streak only if studied today or yesterday", () => {
    const p = { streak: { count: 3, lastDay: "2026-01-09" } };
    expect(currentStreak(p, "2026-01-09")).toBe(3);
    expect(currentStreak(p, "2026-01-10")).toBe(3);
    expect(currentStreak(p, "2026-01-11")).toBe(0);
    expect(currentStreak(null, "2026-01-11")).toBe(0);
  });
});

describe("tasks", () => {
  const base: Task = { id: "", title: "", subjectId: null, due: null, done: false, doneAt: null, repeat: "none", lastDone: null, createdAt: 0 };
  const t = (p: Partial<Task>): Task => ({ ...base, ...p });
  it("groups by due date", () => {
    const g = groupTasks(
      [
        t({ id: "o", due: "2026-01-01" }),
        t({ id: "t", due: "2026-01-05" }),
        t({ id: "u", due: "2026-01-09" }),
        t({ id: "s" }),
        t({ id: "d", repeat: "daily" }),
        t({ id: "c", due: "2026-01-01", done: true, doneAt: 5 }),
      ],
      "2026-01-05",
    );
    expect(g.overdue.map((x) => x.id)).toEqual(["o"]);
    expect(g.today.map((x) => x.id)).toEqual(["t"]);
    expect(g.upcoming.map((x) => x.id)).toEqual(["u"]);
    expect(g.someday.map((x) => x.id)).toEqual(["s"]);
    expect(g.daily.map((x) => x.id)).toEqual(["d"]);
    expect(g.completed.map((x) => x.id)).toEqual(["c"]);
  });
});

describe("topics", () => {
  it("counts learned as half", () => {
    const tp = (status: Topic["status"]): Topic => ({ id: "", subjectId: "", name: "", status, createdAt: 0 });
    expect(topicProgress([tp("todo"), tp("learned"), tp("revised"), tp("revised")])).toEqual({ total: 4, learned: 1, revised: 2, todo: 1, pct: 63 });
    expect(topicProgress([]).pct).toBe(0);
  });
});

describe("deepMerge", () => {
  it("merges nested settings without dropping siblings", () => {
    const merged = deepMerge({ name: "A", settings: { focusMin: 25, sound: true } }, { settings: { focusMin: 30 } });
    expect(merged).toEqual({ name: "A", settings: { focusMin: 30, sound: true } });
  });
});
