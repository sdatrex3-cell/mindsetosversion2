import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, ChevronRight, Layers, Plus } from "lucide-react";
import { useActions, useData } from "../state/data";
import { useNav } from "../state/nav";
import { colorVar } from "../lib/colors";
import { addDays, dayKey, formatMinutes } from "../lib/dates";
import { isDue } from "../lib/srs";
import { minutesBySubject, topicProgress } from "../lib/stats";
import { COLOR_KEYS, type ColorKey, type Subject } from "../lib/types";
import { Page, NavButton } from "../ui/Page";
import { Sheet, SheetButton } from "../ui/Sheet";
import { ColorPicker } from "../ui/Pickers";
import { Button, Card, EmptyState, Group, IconTile, ProgressBar, softSpring } from "../ui/kit";
import { SubjectDetail } from "./SubjectDetail";

export function StudyScreen({ subjectId, onOpenSubject }: { subjectId: string | null; onOpenSubject: (id: string | null) => void }) {
  const { subjects, topics, cards, sessions } = useData();
  const nav = useNav();
  const [adding, setAdding] = useState(false);

  const sorted = useMemo(() => [...subjects].sort((a, b) => a.createdAt - b.createdAt), [subjects]);
  const weekStart = addDays(dayKey(), -6);
  const weekMin = useMemo(() => minutesBySubject(sessions, weekStart), [sessions, weekStart]);
  const dueAll = useMemo(() => cards.filter((c) => isDue(c)).length, [cards]);
  const open = subjects.find((s) => s.id === subjectId) || null;

  // Close the detail page if its subject was deleted.
  useEffect(() => {
    if (subjectId && !open) onOpenSubject(null);
  }, [subjectId, open, onOpenSubject]);

  return (
    <>
      <Page
        title="Study"
        right={
          <NavButton label="New subject" onClick={() => setAdding(true)}>
            <Plus size={26} />
          </NavButton>
        }
      >
        {sorted.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={30} />}
            title="Add your first subject"
            message="Break each subject into topics, track what you've learned and revised, and make flashcards."
            action={
              <Button onClick={() => setAdding(true)}>
                <Plus size={18} /> New Subject
              </Button>
            }
          />
        ) : (
          <>
            {dueAll > 0 && (
              <Card onClick={() => nav.openReview(null)} className="mb-6 flex items-center gap-3">
                <IconTile color="var(--purple)">
                  <Layers size={17} />
                </IconTile>
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] font-semibold">Review flashcards</p>
                  <p className="text-[13px] text-label-2">
                    {dueAll} {dueAll === 1 ? "card" : "cards"} due across all subjects
                  </p>
                </div>
                <ChevronRight size={18} className="text-label-3" />
              </Card>
            )}
            <div className="mb-8 grid gap-3 sm:grid-cols-2">
              {sorted.map((s, i) => {
                const p = topicProgress(topics.filter((t) => t.subjectId === s.id));
                const due = cards.filter((c) => c.subjectId === s.id && isDue(c)).length;
                const mins = weekMin.get(s.id) || 0;
                return (
                  <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...softSpring, delay: Math.min(i, 8) * 0.035 }}>
                    <Card onClick={() => onOpenSubject(s.id)} className="relative overflow-hidden">
                      <span className="absolute inset-y-0 left-0 w-1" style={{ background: colorVar(s.color) }} />
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="min-w-0 truncate text-[17px] font-semibold">{s.name}</h3>
                        <span className="tabular shrink-0 text-[15px] font-semibold" style={{ color: colorVar(s.color) }}>
                          {p.pct}%
                        </span>
                      </div>
                      <div className="mt-3">
                        <ProgressBar value={p.pct / 100} color={colorVar(s.color)} />
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-label-2">
                        <span>{p.total ? `${p.revised + p.learned}/${p.total} topics` : "No topics yet"}</span>
                        <span>{formatMinutes(mins)} this week</span>
                        {due > 0 && <span className="font-medium text-purple">{due} cards due</span>}
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
            <p className="-mt-5 mb-8 px-4 text-[13px] leading-snug text-label-2">
              Progress counts a learned topic as half done and a revised topic as fully done.
            </p>
          </>
        )}
      </Page>

      <SubjectSheet open={adding} onClose={() => setAdding(false)} subject={null} onCreated={(id) => onOpenSubject(id)} />

      <AnimatePresence>{open && <SubjectDetail key={open.id} subject={open} onBack={() => onOpenSubject(null)} />}</AnimatePresence>
    </>
  );
}

export function SubjectSheet({
  open,
  onClose,
  subject,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  subject: Subject | null;
  onCreated?: (id: string) => void;
}) {
  const { subjects } = useData();
  const { addSubject, updateSubject } = useActions();
  const [name, setName] = useState("");
  const [color, setColor] = useState<ColorKey>("blue");

  useEffect(() => {
    if (!open) return;
    setName(subject?.name || "");
    // Suggest a colour that isn't used yet.
    const used = new Set(subjects.map((s) => s.color));
    setColor(subject?.color || COLOR_KEYS.find((c) => !used.has(c)) || "blue");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    if (!name.trim()) return;
    if (subject) updateSubject(subject.id, { name, color });
    else {
      const id = addSubject(name, color);
      if (id && onCreated) setTimeout(() => onCreated(id), 250);
    }
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={subject ? "Edit Subject" : "New Subject"}
      right={
        <SheetButton onClick={save} disabled={!name.trim()}>
          {subject ? "Done" : "Add"}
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
          <input
            autoFocus={!subject}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Subject name, e.g. Physics"
            aria-label="Subject name"
            maxLength={60}
            className="w-full bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
          />
        </Group>
        <Group header="Colour">
          <ColorPicker value={color} onChange={setColor} />
        </Group>
      </form>
    </Sheet>
  );
}
