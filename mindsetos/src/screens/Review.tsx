import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PartyPopper, X } from "lucide-react";
import { useActions, useData } from "../state/data";
import { colorVar } from "../lib/colors";
import { formatInterval } from "../lib/dates";
import { RATING_LABELS, isDue, schedule, type Rating } from "../lib/srs";
import { haptic } from "../lib/device";
import type { Card } from "../lib/types";
import { useScrollLock } from "../ui/Sheet";
import { Button, ProgressBar } from "../ui/kit";

const RATING_COLOR: Record<Rating, string> = { 0: "var(--red)", 1: "var(--orange)", 2: "var(--green)", 3: "var(--blue)" };

export function ReviewScreen({ subjectId, onClose }: { subjectId: string | null; onClose: () => void }) {
  const { cards, subjects } = useData();
  const { reviewCard } = useActions();
  useScrollLock(true);

  // Freeze the queue when the session starts so edits elsewhere don't reshuffle it.
  const [queue, setQueue] = useState<string[]>(() =>
    cards
      .filter((c) => isDue(c) && (!subjectId || c.subjectId === subjectId))
      .sort((a, b) => a.due - b.due)
      .map((c) => c.id),
  );
  const [initialCount] = useState(queue.length);
  const [doneCount, setDoneCount] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  // Skip cards deleted mid-session.
  const currentId = queue.find((id) => byId.has(id));
  const card: Card | undefined = currentId ? byId.get(currentId) : undefined;
  const subject = subjects.find((s) => s.id === card?.subjectId);
  const title = subjectId ? subjects.find((s) => s.id === subjectId)?.name || "Review" : "Review";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (!card) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
      if (flipped && ["1", "2", "3", "4"].includes(e.key)) rate((Number(e.key) - 1) as Rating);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const rate = (r: Rating) => {
    if (!card) return;
    haptic(r === 0 ? 20 : 8);
    reviewCard(card, r);
    setFlipped(false);
    setQueue((q) => {
      const rest = q.filter((id) => id !== card.id);
      // "Again" brings the card back at the end of this session.
      return r === 0 ? [...rest, card.id] : rest;
    });
    if (r !== 0) setDoneCount((n) => n + 1);
  };

  const progress = initialCount ? doneCount / initialCount : 1;

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex flex-col bg-bg"
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", stiffness: 360, damping: 38 }}
      role="dialog"
      aria-modal="true"
      aria-label="Flashcard review"
    >
      <div className="pt-safe mx-auto w-full max-w-[640px] px-4">
        <div className="flex h-12 items-center gap-3">
          <button type="button" onClick={onClose} aria-label="Close review" className="-ml-1 flex size-9 items-center justify-center rounded-full bg-fill active:opacity-60">
            <X size={20} />
          </button>
          <div className="flex-1">
            <ProgressBar value={progress} color="var(--green)" height={6} />
          </div>
          <span className="tabular min-w-[3rem] text-right text-[15px] text-label-2">
            {Math.min(doneCount, initialCount)}/{initialCount}
          </span>
        </div>
        <p className="mt-1 text-center text-[13px] font-medium tracking-wide text-label-2 uppercase">{title}</p>
      </div>

      <div className="pb-safe mx-auto flex w-full max-w-[640px] flex-1 flex-col px-4">
        <AnimatePresence mode="wait">
          {card ? (
            <motion.div
              key={card.id + queue.length}
              initial={{ opacity: 0, x: 40, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -40, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 36 }}
              className="flex flex-1 flex-col justify-center"
            >
              <button
                type="button"
                onClick={() => {
                  haptic(4);
                  setFlipped((f) => !f);
                }}
                className="relative my-5 max-h-[480px] min-h-[260px] flex-1 [perspective:1400px]"
                aria-label={flipped ? "Show question" : "Show answer"}
              >
                <motion.div
                  className="preserve-3d absolute inset-0"
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ type: "spring", stiffness: 260, damping: 26 }}
                >
                  <Face label="Question" text={card.front} color={colorVar(subject?.color)} subject={subject?.name} hint="Tap to reveal" />
                  <Face label="Answer" text={card.back} color={colorVar(subject?.color)} subject={subject?.name} back />
                </motion.div>
              </button>

              <div className="mb-4 h-[76px]">
                <AnimatePresence mode="wait">
                  {flipped ? (
                    <motion.div key="rate" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="grid grid-cols-4 gap-2">
                      {([0, 1, 2, 3] as Rating[]).map((r) => {
                        const next = schedule(card, r);
                        return (
                          <motion.button
                            key={r}
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => rate(r)}
                            className="flex h-[64px] flex-col items-center justify-center rounded-[14px] font-semibold"
                            style={{ background: `color-mix(in srgb, ${RATING_COLOR[r]} 16%, transparent)`, color: RATING_COLOR[r] }}
                          >
                            <span className="text-[16px]">{RATING_LABELS[r]}</span>
                            <span className="text-[12px] font-medium opacity-80">{r === 0 ? formatInterval(next.due - Date.now()) : `${next.interval}d`}</span>
                          </motion.button>
                        );
                      })}
                    </motion.div>
                  ) : (
                    <motion.div key="show" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                      <Button size="lg" full onClick={() => setFlipped(true)}>
                        Show Answer
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          ) : (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} className="flex flex-1 flex-col items-center justify-center text-center">
              <motion.div
                initial={{ rotate: -20, scale: 0 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 12, delay: 0.1 }}
                className="mb-5 flex size-20 items-center justify-center rounded-full bg-green/15 text-green"
              >
                <PartyPopper size={38} />
              </motion.div>
              <h2 className="text-[28px] font-bold">{initialCount ? "All caught up" : "Nothing to review"}</h2>
              <p className="mt-2 max-w-xs text-[17px] text-label-2">
                {initialCount ? `You reviewed ${doneCount} ${doneCount === 1 ? "card" : "cards"}. Come back later for more.` : "No cards are due right now."}
              </p>
              <Button size="lg" className="mt-8 min-w-[200px]" onClick={onClose}>
                Done
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function Face({ label, text, color, subject, back, hint }: { label: string; text: string; color: string; subject?: string; back?: boolean; hint?: string }) {
  return (
    <div
      className="backface-hidden absolute inset-0 flex flex-col rounded-[22px] bg-card p-6 shadow-[0_10px_40px_rgba(0,0,0,0.08)]"
      style={back ? { transform: "rotateY(180deg)" } : undefined}
    >
      <div className="flex items-center justify-between text-[13px] font-medium">
        <span style={{ color: back ? "var(--green)" : color }}>{label}</span>
        {subject && <span className="truncate pl-3 text-label-2">{subject}</span>}
      </div>
      <div className="no-scrollbar flex flex-1 items-center justify-center overflow-y-auto py-4">
        <p className="text-center text-[24px] leading-snug font-semibold break-words whitespace-pre-wrap">{text}</p>
      </div>
      {hint && <p className="text-center text-[13px] text-label-3">{hint}</p>}
    </div>
  );
}
