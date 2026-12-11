import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, ListChecks, Plus } from "lucide-react";
import { useActions, useData } from "../state/data";
import { groupTasks } from "../lib/stats";
import type { Task } from "../lib/types";
import { Page, NavButton } from "../ui/Page";
import { Button, EmptyState, Group } from "../ui/kit";
import { TaskRow, TaskSheet } from "./tasks-shared";

export function TasksScreen() {
  const { tasks } = useData();
  const { clearCompleted } = useActions();
  const [editing, setEditing] = useState<Task | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const groups = useMemo(() => groupTasks(tasks), [tasks]);

  const open = (t: Task | null) => {
    setEditing(t);
    setSheetOpen(true);
  };

  const active = groups.overdue.length + groups.today.length + groups.upcoming.length + groups.someday.length + groups.daily.length;

  return (
    <Page
      title="Tasks"
      right={
        <NavButton label="New task" onClick={() => open(null)}>
          <Plus size={26} />
        </NavButton>
      }
    >
      {active === 0 && groups.completed.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={30} />}
          title="No tasks yet"
          message="Add homework, revision and daily habits. Swipe left on a task to delete it."
          action={
            <Button onClick={() => open(null)}>
              <Plus size={18} /> New Task
            </Button>
          }
        />
      ) : (
        <>
          {active === 0 && (
            <div className="mb-8 rounded-[12px] bg-card px-4 py-6 text-center text-[15px] text-label-2">All done. Enjoy the free time.</div>
          )}
          <Section title="Overdue" tasks={groups.overdue} onOpen={open} accent="text-red" />
          <Section title="Today" tasks={groups.today} onOpen={open} />
          <Section title="Daily" tasks={groups.daily} onOpen={open} />
          <Section title="Upcoming" tasks={groups.upcoming} onOpen={open} />
          <Section title="Someday" tasks={groups.someday} onOpen={open} />

          {groups.completed.length > 0 && (
            <Group
              header={
                <button type="button" onClick={() => setShowDone((s) => !s)} className="flex items-center gap-1 uppercase active:opacity-50">
                  Completed ({groups.completed.length})
                  <motion.span animate={{ rotate: showDone ? 90 : 0 }} transition={{ duration: 0.2 }}>
                    <ChevronRight size={14} />
                  </motion.span>
                </button>
              }
              action={
                showDone ? (
                  <button type="button" onClick={clearCompleted} className="text-[15px] text-blue active:opacity-50">
                    Clear
                  </button>
                ) : undefined
              }
            >
              <AnimatePresence initial={false}>
                {showDone &&
                  groups.completed.map((t) => (
                    <Item key={t.id}>
                      <TaskRow task={t} onOpen={open} />
                    </Item>
                  ))}
              </AnimatePresence>
            </Group>
          )}
        </>
      )}
      <TaskSheet open={sheetOpen} task={editing} onClose={() => setSheetOpen(false)} />
    </Page>
  );
}

function Item({ children }: { children: ReactNode }) {
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
      className="overflow-hidden"
    >
      {children}
    </motion.div>
  );
}

function Section({ title, tasks, onOpen, accent }: { title: string; tasks: Task[]; onOpen: (t: Task) => void; accent?: string }) {
  if (!tasks.length) return null;
  return (
    <Group header={<span className={accent}>{title}</span>}>
      <AnimatePresence initial={false}>
        {tasks.map((t) => (
          <Item key={t.id}>
            <TaskRow task={t} onOpen={onOpen} />
          </Item>
        ))}
      </AnimatePresence>
    </Group>
  );
}
