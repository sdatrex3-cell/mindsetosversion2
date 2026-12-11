export const COLOR_KEYS = ["blue", "green", "orange", "red", "purple", "pink", "teal", "indigo", "yellow", "gray"] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];

export interface Subject {
  id: string;
  name: string;
  color: ColorKey;
  createdAt: number;
}

export type TopicStatus = "todo" | "learned" | "revised";

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
  status: TopicStatus;
  createdAt: number;
}

export interface Task {
  id: string;
  title: string;
  subjectId: string | null;
  /** Local day key, YYYY-MM-DD, or null for "someday". */
  due: string | null;
  done: boolean;
  doneAt: number | null;
  repeat: "none" | "daily";
  /** For daily tasks: the last day key it was ticked off. */
  lastDone: string | null;
  createdAt: number;
}

export interface Session {
  id: string;
  subjectId: string | null;
  minutes: number;
  startedAt: number;
  endedAt: number;
  /** Local day key the session ended on. */
  day: string;
}

export interface Card {
  id: string;
  subjectId: string;
  front: string;
  back: string;
  /** Epoch ms when the card is next due. */
  due: number;
  /** Days. */
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
  createdAt: number;
}

export interface Exam {
  id: string;
  name: string;
  date: string;
  subjectId: string | null;
  createdAt: number;
}

export type Theme = "system" | "light" | "dark";

export interface Settings {
  theme: Theme;
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  longBreakEvery: number;
  autoStartBreaks: boolean;
  dailyGoalMin: number;
  sound: boolean;
  keepAwake: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
  autoStartBreaks: false,
  dailyGoalMin: 120,
  sound: true,
  keepAwake: true,
};

export interface Profile {
  name?: string;
  createdAt?: number;
  settings?: Partial<Settings>;
  stats?: { totalMinutes?: number; totalSessions?: number };
  streak?: { count?: number; lastDay?: string; best?: number };
}

export interface Collections {
  subjects: Subject;
  topics: Topic;
  tasks: Task;
  sessions: Session;
  cards: Card;
  exams: Exam;
}

export type CollectionName = keyof Collections;
export const COLLECTIONS: CollectionName[] = ["subjects", "topics", "tasks", "sessions", "cards", "exams"];

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  isLocal: boolean;
}
