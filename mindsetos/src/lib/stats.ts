import type { Profile, Session, Task, Topic } from "./types";
import { addDays, dayKey, diffDays } from "./dates";

export function minutesByDay(sessions: Session[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of sessions) map.set(s.day, (map.get(s.day) || 0) + (s.minutes || 0));
  return map;
}

export function minutesOn(sessions: Session[], day: string): number {
  let total = 0;
  for (const s of sessions) if (s.day === day) total += s.minutes || 0;
  return total;
}

export function minutesBySubject(sessions: Session[], fromDay: string): Map<string | null, number> {
  const map = new Map<string | null, number>();
  for (const s of sessions) {
    if (s.day < fromDay) continue;
    map.set(s.subjectId, (map.get(s.subjectId) || 0) + (s.minutes || 0));
  }
  return map;
}

/** Streak shown to the user: alive if last study day is today or yesterday. */
export function currentStreak(profile: Profile | null, today = dayKey()): number {
  const s = profile?.streak;
  if (!s?.lastDay || !s.count) return 0;
  const gap = diffDays(s.lastDay, today);
  return gap <= 1 ? s.count : 0;
}

/** Streak fields after studying on `day`. */
export function nextStreak(profile: Profile | null, day: string): { count: number; lastDay: string; best: number } {
  const s = profile?.streak || {};
  const best = s.best || 0;
  let count: number;
  if (s.lastDay === day) count = s.count || 1;
  else if (s.lastDay && addDays(s.lastDay, 1) === day) count = (s.count || 0) + 1;
  else count = 1;
  return { count, lastDay: day, best: Math.max(best, count) };
}

export function isTaskDoneToday(task: Task, today = dayKey()): boolean {
  return task.repeat === "daily" ? task.lastDone === today : task.done;
}

export interface TaskSections {
  overdue: Task[];
  today: Task[];
  upcoming: Task[];
  someday: Task[];
  daily: Task[];
  completed: Task[];
}

export function groupTasks(tasks: Task[], today = dayKey()): TaskSections {
  const out: TaskSections = { overdue: [], today: [], upcoming: [], someday: [], daily: [], completed: [] };
  for (const t of tasks) {
    if (t.repeat === "daily") out.daily.push(t);
    else if (t.done) out.completed.push(t);
    else if (!t.due) out.someday.push(t);
    else if (t.due < today) out.overdue.push(t);
    else if (t.due === today) out.today.push(t);
    else out.upcoming.push(t);
  }
  const byDue = (a: Task, b: Task) => (a.due || "").localeCompare(b.due || "") || a.createdAt - b.createdAt;
  out.overdue.sort(byDue);
  out.upcoming.sort(byDue);
  out.today.sort((a, b) => a.createdAt - b.createdAt);
  out.someday.sort((a, b) => a.createdAt - b.createdAt);
  out.daily.sort((a, b) => a.createdAt - b.createdAt);
  out.completed.sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  return out;
}

export function topicProgress(topics: Topic[]): { total: number; learned: number; revised: number; todo: number; pct: number } {
  let learned = 0;
  let revised = 0;
  for (const t of topics) {
    if (t.status === "learned") learned++;
    else if (t.status === "revised") revised++;
  }
  const total = topics.length;
  // Learned counts half, revised counts full.
  const pct = total ? Math.round(((learned * 0.5 + revised) / total) * 100) : 0;
  return { total, learned, revised, todo: total - learned - revised, pct };
}
