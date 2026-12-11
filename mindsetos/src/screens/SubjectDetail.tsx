import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { Check, ChevronLeft, Layers, Plus } from "lucide-react";
import { useActions, useData } from "../state/data";
import { useNav } from "../state/nav";
import { useToast } from "../state/toast";
import { colorVar } from "../lib/colors";
import { dayKey, formatInterval, formatMinutes, relativeDay } from "../lib/dates";
import { isDue } from "../lib/srs";
import { topicProgress } from "../lib/stats";
import type { Card, Subject, Topic, TopicStatus } from "../lib/types";
import { haptic } from "../lib/device";
import { Page } from "../ui/Page";
import { Sheet, SheetButton } from "../ui/Sheet";
import { SwipeRow } from "../ui/SwipeRow";
import { useDialog } from "../ui/Dialog";
import { Button, Group, Ring, Row, Segmented, cx } from "../ui/kit";
import { SubjectSheet } from "./Study";

const NEXT_STATUS: Record<TopicStatus, TopicStatus> = { todo: "learned", learned: "revised", revised: "todo" };
const STATUS_LABEL: Record<TopicStatus, string> = { todo: "To learn", learned: "Learned", revised: "Revised" };

export function SubjectDetail({ subject, onBack }: { subject: Subject; onBack: () => void }) {
  const { topics, cards, sessions } = useData();
  const { deleteSubject } = useActions();
  const nav = useNav();
  const ask = useDialog();
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  const [tab, setTab] = useState<"topics" | "cards">("topics");
  const [editOpen, setEditOpen] = useState(false);

  const subjectTopics = useMemo(
    () => topics.filter((t) => t.subjectId === subject.id).sort((a, b) => a.createdAt - b.createdAt),
    [topics, subject.id],
  );
  const subjectCards = useMemo(
    () => cards.filter((c) => c.subjectId === subject.id).sort((a, b) => a.due - b.due),
    [cards, subject.id],
  );
  const p = topicProgress(subjectTopics);
  const due = subjectCards.filter((c) => isDue(c)).length;
  const minutes = sessions.filter((s) => s.subjectId === subject.id).reduce((a, s) => a + s.minutes, 0);
  const color = colorVar(subject.color);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 110 || info.velocity.x > 600) onBack();
  };

  const remove = async () => {
    const ok = await ask({
      title: `Delete ${subject.name}?`,
      message: `This also deletes its ${subjectTopics.length} topics and ${subjectCards.length} flashcards. Focus history is kept.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    onBack();
    deleteSubject(subject);
  };

  return (
    <motion.div
      ref={scrollRef}
      className="fixed inset-0 z-[35] overflow-y-auto overscroll-contain bg-bg"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 96px)" }}
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 380, damping: 40, mass: 0.9 }}
      drag="x"
      dragListener={false}
      dragControls={drag}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0, right: 1 }}
      onDragEnd={onDragEnd}
    >
      {/* Edge swipe to go back */}
      <div className="fixed inset-y-0 left-0 z-40 w-5" style={{ touchAction: "none" }} onPointerDown={(e) => drag.start(e)} />

      <Page
        title={subject.name}
        scrollRef={scrollRef}
        left={
          <button type="button" onClick={onBack} className="-ml-2 flex items-center text-[17px] text-blue active:opacity-50">
            <ChevronLeft size={28} strokeWidth={2.4} className="-mr-0.5" />
            Study
          </button>
        }
        right={
          <button type="button" onClick={() => setEditOpen(true)} className="text-[17px] text-blue active:opacity-50">
            Edit
          </button>
        }
      >
        <div className="mb-6 flex items-center gap-5 rounded-[16px] bg-card p-4">
          <Ring value={p.pct / 100} size={92} stroke={10} color={color}>
            <span className="tabular text-[20px] font-bold">{p.pct}%</span>
          </Ring>
          <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
            <Stat label="To learn" value={p.todo} />
            <Stat label="Learned" value={p.learned} color="var(--blue)" />
            <Stat label="Revised" value={p.revised} color="var(--green)" />
            <Stat label="Focus" value={formatMinutes(minutes)} />
          </div>
        </div>

        <Segmented
          className="mb-6"
          value={tab}
          onChange={setTab}
          options={[
            { value: "topics", label: `Topics${subjectTopics.length ? ` (${subjectTopics.length})` : ""}` },
            { value: "cards", label: `Flashcards${subjectCards.length ? ` (${subjectCards.length})` : ""}` },
          ]}
        />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, x: tab === "cards" ? 16 : -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tab === "cards" ? -16 : 16 }}
            transition={{ duration: 0.18 }}
          >
            {tab === "topics" ? (
              <TopicsList subjectId={subject.id} topics={subjectTopics} />
            ) : (
              <CardsList subjectId={subject.id} cards={subjectCards} due={due} onReview={() => nav.openReview(subject.id)} />
            )}
          </motion.div>
        </AnimatePresence>

        <Group>
          <Row title="Delete Subject" destructive onClick={remove} />
        </Group>
      </Page>

      <SubjectSheet open={editOpen} onClose={() => setEditOpen(false)} subject={subject} />
    </motion.div>
  );
}

function Stat({ label, value, color }: { label: string; value: number | string; color?: string }) {
  return (
    <div>
      <p className="text-label-2">{label}</p>
      <p className="tabular text-[17px] font-semibold" style={color ? { color } : undefined}>
        {value}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function StatusIcon({ status }: { status: TopicStatus }) {
  return (
    <motion.span
      className="relative flex size-[24px] items-center justify-center rounded-full border-[1.5px]"
      animate={{
        borderColor: status === "todo" ? "var(--label-3)" : status === "learned" ? "var(--blue)" : "var(--green)",
        backgroundColor: status === "revised" ? "var(--green)" : "rgba(0,0,0,0)",
      }}
      transition={{ duration: 0.2 }}
    >
      <AnimatePresence initial={false}>
        {status === "learned" && (
          <motion.span key="half" className="absolute inset-[3px] overflow-hidden rounded-full" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
            <span className="absolute inset-y-0 left-0 w-1/2 bg-blue" />
          </motion.span>
        )}
        {status === "revised" && (
          <motion.span key="check" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
            <Check size={14} strokeWidth={3.2} className="text-white" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  );
}

function TopicsList({ subjectId, topics }: { subjectId: string; topics: Topic[] }) {
  const { addTopics, setTopicStatus, renameTopic, deleteTopic } = useActions();
  const ask = useDialog();
  const toast = useToast();
  const [draft, setDraft] = useState("");

  const submit = () => {
    if (!draft.trim()) return;
    const n = addTopics(subjectId, draft);
    if (n > 1) toast(`Added ${n} topics`);
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const rename = async (t: Topic) => {
    const name = await ask({ title: "Rename topic", confirmLabel: "Save", input: { defaultValue: t.name } });
    if (name) renameTopic(t, name);
  };

  return (
    <Group
      footer={
        topics.length === 0
          ? "Tip: paste your syllabus, one topic per line, to add them all at once."
          : "Tap the circle to mark a topic as learned, then revised. Swipe left to delete."
      }
    >
      <AnimatePresence initial={false}>
        {topics.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <SwipeRow onDelete={() => deleteTopic(t)}>
              <div className="flex items-center">
                <button
                  type="button"
                  aria-label={`${t.name}: ${STATUS_LABEL[t.status]}. Tap to change.`}
                  onClick={() => {
                    haptic(t.status === "learned" ? 14 : 6);
                    setTopicStatus(t, NEXT_STATUS[t.status]);
                  }}
                  className="py-3 pr-2 pl-4 active:scale-90"
                >
                  <StatusIcon status={t.status} />
                </button>
                <button type="button" onClick={() => rename(t)} className="row-line flex min-h-[48px] min-w-0 flex-1 items-center gap-2 border-b border-sep py-2.5 pr-4 pl-1 text-left">
                  <span className={cx("min-w-0 flex-1 text-[17px] leading-[22px] break-words", t.status === "revised" && "text-label-2")}>{t.name}</span>
                  <span
                    className={cx(
                      "shrink-0 text-[13px]",
                      t.status === "todo" ? "text-label-3" : t.status === "learned" ? "text-blue" : "text-green",
                    )}
                  >
                    {STATUS_LABEL[t.status]}
                  </span>
                </button>
              </div>
            </SwipeRow>
          </motion.div>
        ))}
      </AnimatePresence>
      <div className="flex items-start gap-2 pr-3 pl-4">
        <Plus size={22} className="mt-[11px] shrink-0 text-blue" />
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          rows={draft.includes("\n") ? Math.min(6, draft.split("\n").length) : 1}
          placeholder="Add a topic"
          aria-label="Add a topic"
          enterKeyHint="done"
          className="min-w-0 flex-1 resize-none bg-transparent py-3 text-[17px] leading-[22px] outline-none placeholder:text-label-3"
        />
        {draft.trim() && (
          <button type="button" onClick={submit} className="mt-2 shrink-0 rounded-full bg-blue px-3 py-1 text-[15px] font-semibold text-white">
            Add
          </button>
        )}
      </div>
    </Group>
  );
}

/* ------------------------------------------------------------------ */

function CardsList({ subjectId, cards, due, onReview }: { subjectId: string; cards: Card[]; due: number; onReview: () => void }) {
  const { deleteCard } = useActions();
  const [sheet, setSheet] = useState<{ card: Card | null } | null>(null);
  const now = Date.now();

  return (
    <>
      {cards.length > 0 && (
        <div className="mb-6">
          {due > 0 ? (
            <Button size="lg" full onClick={onReview} className="bg-purple">
              <Layers size={18} /> Review {due} due {due === 1 ? "card" : "cards"}
            </Button>
          ) : (
            <div className="rounded-[12px] bg-card px-4 py-4 text-center text-[15px] text-label-2">
              All caught up. Next review {nextReviewText(cards[0]?.due || now)}.
            </div>
          )}
        </div>
      )}
      <Group footer={cards.length ? "Swipe left on a card to delete it." : "Write a question on the front and the answer on the back. Cards come back just before you'd forget them."}>
        <Row icon={<Plus size={22} className="text-blue" />} title="New Card" accent onClick={() => setSheet({ card: null })} />
        <AnimatePresence initial={false}>
          {cards.map((c) => (
            <motion.div key={c.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
              <SwipeRow onDelete={() => deleteCard(c)}>
                <Row
                  title={c.front}
                  subtitle={c.back}
                  detail={<span className={cx("text-[13px]", isDue(c, now) ? "font-medium text-purple" : "")}>{isDue(c, now) ? "Due" : c.due - now < 86_400_000 && c.interval === 0 ? formatInterval(c.due - now) : relativeDay(dayKey(c.due))}</span>}
                  onClick={() => setSheet({ card: c })}
                />
              </SwipeRow>
            </motion.div>
          ))}
        </AnimatePresence>
      </Group>
      <CardSheet subjectId={subjectId} state={sheet} onClose={() => setSheet(null)} />
    </>
  );
}

function nextReviewText(due: number) {
  const r = relativeDay(dayKey(due));
  return r === "Today" || r === "Tomorrow" ? r.toLowerCase() : `on ${r}`;
}

function CardSheet({ subjectId, state, onClose }: { subjectId: string; state: { card: Card | null } | null; onClose: () => void }) {
  const { addCard, updateCard, deleteCard } = useActions();
  const toast = useToast();
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const frontRef = useRef<HTMLTextAreaElement>(null);
  const open = state !== null;
  const card = state?.card || null;

  useEffect(() => {
    if (!open) return;
    setFront(card?.front || "");
    setBack(card?.back || "");
    if (!card) setTimeout(() => frontRef.current?.focus(), 350);
  }, [open, card]);

  const save = () => {
    if (!front.trim() || !back.trim()) return;
    if (card) {
      updateCard(card, front, back);
      onClose();
    } else if (addCard(subjectId, front, back)) {
      toast({ message: "Card added", tone: "success", duration: 1400 });
      setFront("");
      setBack("");
      frontRef.current?.focus();
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={card ? "Edit Card" : "New Card"}
      left={
        <button type="button" onClick={onClose} className="text-[17px] text-blue active:opacity-50">
          {card ? "Cancel" : "Done"}
        </button>
      }
      right={
        <SheetButton onClick={save} disabled={!front.trim() || !back.trim()}>
          {card ? "Save" : "Add"}
        </SheetButton>
      }
    >
      <Group header="Front">
        <textarea
          ref={frontRef}
          value={front}
          onChange={(e) => setFront(e.target.value)}
          placeholder="Question or term"
          aria-label="Front"
          rows={3}
          maxLength={1000}
          className="block w-full resize-none bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
        />
      </Group>
      <Group header="Back" footer={card ? undefined : "Tap Add to save and write the next card."}>
        <textarea
          value={back}
          onChange={(e) => setBack(e.target.value)}
          placeholder="Answer or definition"
          aria-label="Back"
          rows={4}
          maxLength={2000}
          className="block w-full resize-none bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
        />
      </Group>
      {card && (
        <Group>
          <Row
            title="Delete Card"
            destructive
            onClick={() => {
              deleteCard(card);
              onClose();
            }}
          />
        </Group>
      )}
    </Sheet>
  );
}
