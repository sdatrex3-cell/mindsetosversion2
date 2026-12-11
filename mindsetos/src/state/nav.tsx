import { createContext, useContext } from "react";

export type Tab = "today" | "tasks" | "focus" | "study" | "insights";
export const TABS: Tab[] = ["today", "tasks", "focus", "study", "insights"];

export interface NavValue {
  tab: Tab;
  setTab(tab: Tab): void;
  openSettings(): void;
  /** Start a flashcard review: one subject, or all subjects when null. */
  openReview(subjectId: string | null): void;
  /** Open a subject's page in the Study tab. */
  openSubject(id: string): void;
}

export const NavContext = createContext<NavValue | null>(null);

export function useNav() {
  const v = useContext(NavContext);
  if (!v) throw new Error("useNav outside NavContext");
  return v;
}
