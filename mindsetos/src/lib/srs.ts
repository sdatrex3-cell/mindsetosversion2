import type { Card } from "./types";
import { startOfDayPlus } from "./dates";

/** 0 = Again, 1 = Hard, 2 = Good, 3 = Easy */
export type Rating = 0 | 1 | 2 | 3;

export const RATING_LABELS: Record<Rating, string> = { 0: "Again", 1: "Hard", 2: "Good", 3: "Easy" };

type Schedule = Pick<Card, "due" | "interval" | "ease" | "reps" | "lapses">;

const RELEARN_MS = 10 * 60_000;
const MIN_EASE = 1.3;
const MAX_INTERVAL = 365;

/** A light SM-2 variant. Intervals are whole days, due at local midnight. */
export function schedule(card: Pick<Card, "interval" | "ease" | "reps" | "lapses">, rating: Rating, now = Date.now()): Schedule {
  const ease = card.ease || 2.5;
  const prev = Math.max(0, card.interval || 0);

  if (rating === 0) {
    return {
      due: now + RELEARN_MS,
      interval: 0,
      ease: Math.max(MIN_EASE, ease - 0.2),
      reps: 0,
      lapses: (card.lapses || 0) + 1,
    };
  }

  let interval: number;
  let nextEase = ease;

  if (rating === 1) {
    interval = card.reps === 0 ? 1 : Math.max(1, Math.round(prev * 1.2));
    nextEase = Math.max(MIN_EASE, ease - 0.15);
  } else if (rating === 2) {
    interval = card.reps === 0 ? 1 : card.reps === 1 ? 3 : Math.max(prev + 1, Math.round(prev * ease));
  } else {
    interval = card.reps === 0 ? 3 : Math.max(prev + 2, Math.round(prev * ease * 1.3));
    nextEase = ease + 0.15;
  }

  interval = Math.min(MAX_INTERVAL, interval);
  return { due: startOfDayPlus(now, interval), interval, ease: nextEase, reps: (card.reps || 0) + 1, lapses: card.lapses || 0 };
}

export function isDue(card: Pick<Card, "due">, now = Date.now()): boolean {
  return (card.due || 0) <= now;
}

export function newCardSchedule(now = Date.now()): Schedule {
  return { due: now, interval: 0, ease: 2.5, reps: 0, lapses: 0 };
}
