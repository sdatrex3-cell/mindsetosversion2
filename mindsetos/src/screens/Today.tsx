import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { BookOpen, CalendarDays, Flame, Layers, ListChecks, Play, Plus, Timer, UserRound } from "lucide-react";
import { useData } from "../state/data";
import { useNav } from "../state/nav";
import { useTimer, MODE_LABEL } from "../state/timer";
import { colorVar } from "../lib/colors";
import { dayKey, diffDays, formatLongDate, formatMinutes, greeting, relativeDay } from "../lib/dates";
import { isDue } from "../lib/srs";
import { currentStreak, groupTasks, minutesOn } from "../lib/stats";
import type { Task } from "../lib/types";
import { Page } from "../ui/Page";
import { Button, Card, Group, IconTile, Ring, Row, softSpring } from "../ui/kit";
import { TaskRow, TaskSheet } from "./tasks-shared";

export function TodayScreen() {
  const data = useData();
  const nav = useNav();
  const timer = useTimer();
  const { tasks, sessions, cards, exams, subjects, settings, profile, name, isLocal } = data;
  const [editing, setEditing] = useState<Task | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const today = dayKey();
  const todayMin = minutesOn(sessions, today);
  const todaySessions = sessions.filter((s) => s.day === today).length;
  const streak = currentStreak(profile, today);
  const goal = Math.max(1, settings.dailyGoalMin);
  const dueCards = useMemo(() => cards.filter((c) => isDue(c)).length, [cards]);

  const groups = useMemo(() => groupTasks(tasks, today), [tasks, today]);
  const todayTasks = [...groups.overdue, ...groups.today, ...groups.daily];
  const shown = todayTasks.slice(0, 6);

  const nextExam = useMemo(
    () => exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0],
    [exams, today],
  );

  const firstName = name.split(" ")[0];
  const isNew = subjects.length === 0 && tasks.length === 0 && sessions.length === 0;
  const running = timer.state.status !== "idle";

  const openTask = (t: Task | null) => {
    setEditing(t);
    setSheetOpen(true);
  };

  return (
    <Page
      title={firstName ? `${greeting()}, ${firstName}` : greeting()}
      compactTitle="Today"
      eyebrow={formatLongDate()}
      right={
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={nav.openSettings}
          aria-label="Settings"
          className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-[#5ac8fa] to-[#007aff] text-[15px] font-semibold text-white"
        >
          {firstName ? firstName.charAt(0).toUpperCase() : <UserRound size={20} />}
        </motion.button>
      }
    >
      {isLocal && (
        <div className="mb-4 rounded-[12px] bg-orange/12 px-4 py-3 text-[14px] leading-snug text-label">
          <strong className="font-semibold">Demo mode.</strong> Your data is saved on this device only. Add your Firebase keys to enable accounts and sync.
        </div>
      )}

      {/* Daily focus */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={softSpring}>
        <Card className="mb-4">
          <div className="flex items-center gap-5">
            <Ring value={todayMin / goal} size={112} stroke={11} color={todayMin >= goal ? "var(--green)" : "var(--blue)"}>
              <span className="tabular text-[22px] font-bold">{formatMinutes(todayMin)}</span>
              <span className="text-[12px] text-label-2">of {formatMinutes(goal)}</span>
            </Ring>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Flame size={20} className={streak > 0 ? "text-orange" : "text-label-3"} fill={streak > 0 ? "currentColor" : "none"} />
                <span className="tabular text-[22px] font-bold">{streak}</span>
                <span className="text-[15px] text-label-2">day streak</span>
              </div>
              <p className="mt-1 text-[14px] text-label-2">
                {todaySessions === 0 ? "No focus sessions yet today." : `${todaySessions} focus ${todaySessions === 1 ? "session" : "sessions"} today.`}
              </p>
              <Button size="sm" className="mt-3" onClick={() => nav.setTab("focus")}>
                {running ? <Timer size={15} /> : <Play size={14} fill="currentColor" />}
                {running ? `${MODE_LABEL[timer.state.mode]} in progress` : "Start Focus"}
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>

      {(nextExam || dueCards > 0) && (
        <div className="mb-8 grid grid-cols-2 gap-3">
          {nextExam && <ExamTile name={nextExam.name} date={nextExam.date} color={colorVar(subjects.find((s) => s.id === nextExam.subjectId)?.color)} wide={dueCards === 0} />}
          {dueCards > 0 && (
            <Card onClick={() => nav.openReview(null)} className={nextExam ? "" : "col-span-2"}>
              <IconTile color="var(--purple)">
                <Layers size={17} />
              </IconTile>
              <p className="mt-3 text-[13px] text-label-2">Flashcards</p>
              <p className="text-[20px] font-bold">{dueCards} due</p>
              <p className="mt-0.5 text-[13px] font-medium text-blue">Review now</p>
            </Card>
          )}
        </div>
      )}

      {isNew ? (
        <Group header="Get started" footer="Tip: add this app to your home screen for a full-screen experience.">
          <Row icon={<IconTile color="var(--indigo)"><BookOpen size={17} /></IconTile>} title="Add your subjects" subtitle="Track topics and flashcards" chevron onClick={() => nav.setTab("study")} />
          <Row icon={<IconTile color="var(--blue)"><ListChecks size={17} /></IconTile>} title="Plan today's tasks" subtitle="Homework, revision, habits" chevron onClick={() => openTask(null)} />
          <Row icon={<IconTile color="var(--orange)"><Timer size={17} /></IconTile>} title="Start a focus session" subtitle={`${settings.focusMin} minutes, no distractions`} chevron onClick={() => nav.setTab("focus")} />
        </Group>
      ) : (
        <Group
          header="Today's tasks"
          action={
            <button type="button" onClick={() => openTask(null)} aria-label="Add task for today" className="-my-1 flex items-center gap-1 text-[15px] text-blue active:opacity-50">
              <Plus size={18} /> Add
            </button>
          }
        >
          {shown.length === 0 ? (
            <div className="px-4 py-5 text-center text-[15px] text-label-2">Nothing due today.</div>
          ) : (
            shown.map((t) => <TaskRow key={t.id} task={t} onOpen={openTask} />)
          )}
          {todayTasks.length > shown.length && (
            <Row title={`Show all ${todayTasks.length} tasks`} accent chevron onClick={() => nav.setTab("tasks")} />
          )}
        </Group>
      )}

      <TaskSheet open={sheetOpen} task={editing} onClose={() => setSheetOpen(false)} defaults={{ due: today }} />
    </Page>
  );
}

function ExamTile({ name, date, color, wide }: { name: string; date: string; color: string; wide?: boolean }) {
  const days = diffDays(dayKey(), date);
  return (
    <Card className={wide ? "col-span-2" : ""}>
      <IconTile color={color === "var(--gray)" ? "var(--red)" : color}>
        <CalendarDays size={17} />
      </IconTile>
      <p className="mt-3 truncate text-[13px] text-label-2">{name}</p>
      <p className="text-[20px] font-bold">{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`}</p>
      <p className="mt-0.5 text-[13px] text-label-2">{days <= 1 ? "Good luck!" : relativeDay(date)}</p>
    </Card>
  );
}
