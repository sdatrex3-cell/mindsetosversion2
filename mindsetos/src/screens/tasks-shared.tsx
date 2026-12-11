import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Repeat } from "lucide-react";
import { useActions, useData } from "../state/data";
import { colorVar } from "../lib/colors";
import { dayKey, relativeDay } from "../lib/dates";
import { isTaskDoneToday } from "../lib/stats";
import type { Task } from "../lib/types";
import { Sheet, SheetButton } from "../ui/Sheet";
import { SwipeRow } from "../ui/SwipeRow";
import { DuePicker, SubjectRow } from "../ui/Pickers";
import { CheckCircle, Dot, Group, Row, Toggle, cx } from "../ui/kit";

export function TaskRow({ task, onOpen }: { task: Task; onOpen: (t: Task) => void }) {
  const { subjects } = useData();
  const { toggleTask, deleteTask } = useActions();
  const subject = subjects.find((s) => s.id === task.subjectId);
  const actualDone = isTaskDoneToday(task);
  // Let the tick animation play before a finished task moves to "Completed".
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  useEffect(() => setOptimistic(null), [actualDone]);
  const done = optimistic ?? actualDone;
  const onToggle = () => {
    if (task.repeat === "none" && !actualDone) {
      if (optimistic) return;
      setOptimistic(true);
      window.setTimeout(() => toggleTask(task), 600);
    } else toggleTask(task);
  };
  const today = dayKey();
  const overdue = !done && task.repeat === "none" && task.due !== null && task.due < today;

  const meta: React.ReactNode[] = [];
  if (subject)
    meta.push(
      <span key="s" className="flex items-center gap-1.5">
        <Dot color={colorVar(subject.color)} size={8} />
        <span className="truncate">{subject.name}</span>
      </span>,
    );
  if (task.repeat === "daily")
    meta.push(
      <span key="r" className="flex items-center gap-1">
        <Repeat size={12} /> Daily
      </span>,
    );
  else if (task.due && task.due !== today)
    meta.push(
      <span key="d" className={overdue ? "text-red" : undefined}>
        {relativeDay(task.due)}
      </span>,
    );

  return (
    <SwipeRow onDelete={() => deleteTask(task)}>
      <div className="flex w-full items-center">
        <span className="py-3 pr-1 pl-4">
          <CheckCircle checked={done} onToggle={onToggle} color={subject ? colorVar(subject.color) : undefined} label={`Complete ${task.title}`} />
        </span>
        <button type="button" onClick={() => onOpen(task)} className="row-line flex min-h-[52px] min-w-0 flex-1 items-center border-b border-sep py-2.5 pr-4 pl-2 text-left active:opacity-60">
          <div className="min-w-0 flex-1">
            <motion.p
              animate={{ opacity: done ? 0.45 : 1 }}
              className={cx("text-[17px] leading-[22px] break-words", done && "line-through decoration-label-3")}
            >
              {task.title}
            </motion.p>
            {meta.length > 0 && <div className="mt-0.5 flex min-w-0 items-center gap-3 text-[13px] text-label-2">{meta}</div>}
          </div>
        </button>
      </div>
    </SwipeRow>
  );
}

export function TaskSheet({
  open,
  task,
  onClose,
  defaults,
}: {
  open: boolean;
  task: Task | null;
  onClose: () => void;
  defaults?: { due?: string | null; subjectId?: string | null };
}) {
  const { subjects } = useData();
  const { addTask, updateTask, deleteTask } = useActions();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState<string | null>(dayKey());
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [daily, setDaily] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title || "");
    setDue(task ? task.due : defaults?.due !== undefined ? defaults.due : dayKey());
    setSubjectId(task ? task.subjectId : defaults?.subjectId || null);
    setDaily(task?.repeat === "daily");
    if (!task) setTimeout(() => inputRef.current?.focus(), 350);
  }, [open, task]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    if (!title.trim()) return;
    const repeat = daily ? "daily" : "none";
    if (task) updateTask(task.id, { title, due: daily ? null : due, subjectId, repeat });
    else addTask({ title, due: daily ? null : due, subjectId, repeat });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={task ? "Edit Task" : "New Task"}
      right={
        <SheetButton onClick={save} disabled={!title.trim()}>
          {task ? "Done" : "Add"}
        </SheetButton>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Group>
          <div className="row-line border-b border-sep">
            <input
              ref={inputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What do you need to do?"
              aria-label="Task title"
              maxLength={200}
              enterKeyHint="done"
              className="w-full bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
            />
          </div>
        </Group>
        <Group>
          <Row title="Repeat daily" subtitle="For habits like revision or reading">
            <Toggle checked={daily} onChange={setDaily} label="Repeat daily" />
          </Row>
          {!daily && <DuePicker value={due} onChange={setDue} />}
          <SubjectRow subjects={subjects} value={subjectId} onChange={setSubjectId} />
        </Group>
        {task && (
          <Group>
            <Row
              title="Delete Task"
              destructive
              onClick={() => {
                deleteTask(task);
                onClose();
              }}
            />
          </Group>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
