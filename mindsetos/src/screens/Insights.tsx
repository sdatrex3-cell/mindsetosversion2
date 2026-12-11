import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ChartColumn } from "lucide-react";
import { useActions, useData } from "../state/data";
import { colorVar } from "../lib/colors";
import { dayKey, formatMinutes, lastDays, parseDay, relativeDay, weekdayLetter } from "../lib/dates";
import { currentStreak, minutesByDay, minutesBySubject, topicProgress } from "../lib/stats";
import { Page } from "../ui/Page";
import { SwipeRow } from "../ui/SwipeRow";
import { Card, Dot, EmptyState, Group, Row, Segmented, softSpring } from "../ui/kit";

type Range = "week" | "month";

export function InsightsScreen() {
  const { sessions, subjects, topics, profile, settings } = useData();
  const { deleteSession } = useActions();
  const [range, setRange] = useState<Range>("week");
  const [selected, setSelected] = useState<string | null>(null);

  const today = dayKey();
  const days = useMemo(() => lastDays(range === "week" ? 7 : 30, today), [range, today]);
  const byDay = useMemo(() => minutesByDay(sessions), [sessions]);
  const values = days.map((d) => byDay.get(d) || 0);
  const total = values.reduce((a, b) => a + b, 0);
  const activeDays = values.filter((v) => v > 0).length;
  const avg = total / days.length;
  const goal = settings.dailyGoalMin;
  const max = Math.max(goal * 1.25, ...values.map((v) => v * 1.1), 30);

  const bySubject = useMemo(() => {
    const map = minutesBySubject(sessions, days[0]);
    return [...map.entries()]
      .map(([id, mins]) => ({ id, mins, subject: subjects.find((s) => s.id === id) }))
      .sort((a, b) => b.mins - a.mins);
  }, [sessions, subjects, days]);
  const subjectMax = Math.max(1, ...bySubject.map((s) => s.mins));

  const progress = topicProgress(topics);
  const recent = useMemo(() => [...sessions].sort((a, b) => b.endedAt - a.endedAt).slice(0, 8), [sessions]);
  const streak = currentStreak(profile, today);
  const shown = selected ?? days[days.length - 1];
  const shownValue = byDay.get(shown) || 0;

  if (sessions.length === 0 && topics.length === 0) {
    return (
      <Page title="Insights">
        <EmptyState icon={<ChartColumn size={30} />} title="No data yet" message="Finish a focus session and your charts will appear here." />
      </Page>
    );
  }

  return (
    <Page title="Insights">
      <Segmented
        className="mb-5"
        value={range}
        onChange={(r) => {
          setRange(r);
          setSelected(null);
        }}
        options={[
          { value: "week", label: "7 Days" },
          { value: "month", label: "30 Days" },
        ]}
      />

      <Card className="mb-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[13px] font-medium text-label-2 uppercase">{relativeDay(shown)}</p>
            <p className="tabular text-[28px] font-bold">{formatMinutes(shownValue)}</p>
          </div>
          <div className="text-right">
            <p className="text-[13px] font-medium text-label-2 uppercase">Total</p>
            <p className="tabular text-[17px] font-semibold">{formatMinutes(total)}</p>
          </div>
        </div>

        <div className="relative mt-4 h-[168px]">
          <div className="absolute inset-x-0 border-t border-dashed border-green/70" style={{ bottom: `${(goal / max) * 100}%` }}>
            <span className="absolute top-0.5 right-0 text-[11px] font-medium text-green">Goal {formatMinutes(goal)}</span>
          </div>
          <div className="absolute inset-0 flex items-end gap-[3px]">
            {days.map((d, i) => {
              const v = values[i];
              const isSel = d === shown;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelected(d)}
                  aria-label={`${relativeDay(d)}: ${formatMinutes(v)}`}
                  className="flex h-full flex-1 items-end"
                >
                  <motion.span
                    className="block w-full rounded-t-[5px] rounded-b-[2px]"
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(v > 0 ? 3 : 1.5, (v / max) * 100)}%`, opacity: isSel ? 1 : 0.55 }}
                    transition={{ ...softSpring, delay: i * (range === "week" ? 0.03 : 0.008) }}
                    style={{ background: v >= goal ? "var(--green)" : v > 0 ? "var(--blue)" : "var(--fill-2)" }}
                  />
                </button>
              );
            })}
          </div>
        </div>
        <div className="mt-1.5 flex gap-[3px] text-center text-[11px] text-label-2">
          {days.map((d, i) => (
            <span key={d} className="flex-1">
              {range === "week" ? weekdayLetter(d) : i % 5 === 4 || i === 0 ? parseDay(d).getDate() : ""}
            </span>
          ))}
        </div>
      </Card>

      <div className="mb-8 grid grid-cols-2 gap-3">
        <Tile label="Daily average" value={formatMinutes(avg)} />
        <Tile label="Days studied" value={`${activeDays}/${days.length}`} />
        <Tile label="Current streak" value={`${streak} ${streak === 1 ? "day" : "days"}`} />
        <Tile label="Best streak" value={`${profile?.streak?.best || 0} ${(profile?.streak?.best || 0) === 1 ? "day" : "days"}`} />
      </div>

      {bySubject.length > 0 && (
        <Group header="By subject">
          <div className="space-y-3.5 px-4 py-4">
            {bySubject.map(({ id, mins, subject }, i) => (
              <div key={id ?? "none"}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-[15px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <Dot color={colorVar(subject?.color)} />
                    <span className="truncate">{subject?.name || (id ? "Deleted subject" : "No subject")}</span>
                  </span>
                  <span className="tabular shrink-0 text-label-2">{formatMinutes(mins)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-fill">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: colorVar(subject?.color) }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(mins / subjectMax) * 100}%` }}
                    transition={{ ...softSpring, delay: i * 0.04 }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Group>
      )}

      <Group header="All time">
        <Row title="Focus time" detail={formatMinutes(profile?.stats?.totalMinutes || 0)} />
        <Row title="Focus sessions" detail={String(profile?.stats?.totalSessions || 0)} />
        {progress.total > 0 && <Row title="Topics revised" detail={`${progress.revised}/${progress.total}`} />}
      </Group>

      {recent.length > 0 && (
        <Group header="Recent sessions" footer="Swipe left to remove a session logged by mistake.">
          {recent.map((s) => {
            const subject = subjects.find((x) => x.id === s.subjectId);
            const time = new Date(s.endedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
            return (
              <SwipeRow key={s.id} onDelete={() => deleteSession(s)}>
                <Row
                  icon={<Dot color={colorVar(subject?.color)} size={10} />}
                  title={subject?.name || "Focus"}
                  subtitle={`${relativeDay(s.day)}, ${time}`}
                  detail={formatMinutes(s.minutes)}
                />
              </SwipeRow>
            );
          })}
        </Group>
      )}
    </Page>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] bg-card px-4 py-3">
      <p className="text-[13px] text-label-2">{label}</p>
      <p className="tabular mt-0.5 text-[20px] font-bold">{value}</p>
    </div>
  );
}
