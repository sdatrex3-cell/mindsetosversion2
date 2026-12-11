import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getBackend } from "../lib/backend";
import { dayKey } from "../lib/dates";
import { newCardSchedule, schedule, type Rating } from "../lib/srs";
import { nextStreak } from "../lib/stats";
import {
  COLLECTIONS,
  DEFAULT_SETTINGS,
  type AppUser,
  type Card,
  type CollectionName,
  type Collections,
  type ColorKey,
  type Exam,
  type Profile,
  type Session,
  type Settings,
  type Subject,
  type Task,
  type Topic,
  type TopicStatus,
} from "../lib/types";
import { useToast } from "./toast";

type Lists = { [K in CollectionName]: Collections[K][] };

interface DataValue extends Lists {
  ready: boolean;
  profile: Profile | null;
  settings: Settings;
  name: string;
  isLocal: boolean;
}

const emptyLists = (): Lists => ({ subjects: [], topics: [], tasks: [], sessions: [], cards: [], exams: [] });

const DataContext = createContext<DataValue | null>(null);
const ActionsContext = createContext<ReturnType<typeof createActions> | null>(null);

export function useData() {
  const v = useContext(DataContext);
  if (!v) throw new Error("useData outside DataProvider");
  return v;
}

export function useActions() {
  const v = useContext(ActionsContext);
  if (!v) throw new Error("useActions outside DataProvider");
  return v;
}

const THEME_KEY = "mindsetos:theme";

function applyTheme(theme: Settings["theme"]) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#000000" : "#F2F2F7");
}

export function DataProvider({ user, children }: { user: AppUser; children: ReactNode }) {
  const backend = getBackend();
  const toast = useToast();
  const [lists, setLists] = useState<Lists>(emptyLists);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  const createdProfile = useRef(false);

  useEffect(() => {
    setLists(emptyLists());
    setProfile(null);
    setLoaded(new Set());
    createdProfile.current = false;

    const markLoaded = (k: string) =>
      setLoaded((prev) => {
        if (prev.has(k)) return prev;
        const next = new Set(prev);
        next.add(k);
        return next;
      });

    const onError = (k: string) => (e: unknown) => {
      console.error(`[MindsetOS] ${k} listener`, e);
      markLoaded(k);
      const code = (e as { code?: string })?.code;
      toast({
        message:
          code === "permission-denied"
            ? "Can't read your data. Check your Firestore security rules."
            : "Couldn't load your data. Check your connection.",
        tone: "error",
      });
    };

    const unsubs = COLLECTIONS.map((name) =>
      backend.subscribe(
        user.uid,
        name,
        (items) => {
          setLists((prev) => ({ ...prev, [name]: items }));
          markLoaded(name);
        },
        onError(name),
      ),
    );

    unsubs.push(
      backend.subscribeProfile(
        user.uid,
        (p, confirmed) => {
          setProfile(p);
          if (p) createdProfile.current = false;
          if (p || confirmed) markLoaded("profile");
          // Create the profile once, only when the server confirms it doesn't exist.
          if (!p && confirmed && !createdProfile.current) {
            createdProfile.current = true;
            backend
              .mergeProfile(user.uid, {
                createdAt: Date.now(),
                settings: { ...DEFAULT_SETTINGS, theme: (localStorage.getItem(THEME_KEY) as Settings["theme"]) || "system" },
              })
              .catch(onError("profile"));
          }
        },
        onError("profile"),
      ),
    );

    // Never leave the user stuck on the loading screen (e.g. first load while offline).
    const fallback = window.setTimeout(() => setLoaded(new Set([...COLLECTIONS, "profile"])), 6000);

    return () => {
      window.clearTimeout(fallback);
      unsubs.forEach((u) => u());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.uid]);

  const settings = useMemo<Settings>(() => {
    let savedTheme: Settings["theme"] = DEFAULT_SETTINGS.theme;
    try {
      const t = localStorage.getItem(THEME_KEY);
      if (t === "light" || t === "dark" || t === "system") savedTheme = t;
    } catch {
      /* ignore */
    }
    return { ...DEFAULT_SETTINGS, theme: savedTheme, ...(profile?.settings || {}) };
  }, [profile?.settings]);

  // Theme follows settings and the OS.
  useEffect(() => {
    applyTheme(settings.theme);
    if (settings.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const fn = () => applyTheme("system");
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, [settings.theme]);

  const ready = COLLECTIONS.every((c) => loaded.has(c)) && loaded.has("profile");
  const name = profile?.name || user.displayName || (user.email ? user.email.split("@")[0] : "");

  const data = useMemo<DataValue>(
    () => ({ ...lists, ready, profile, settings, name, isLocal: user.isLocal }),
    [lists, ready, profile, settings, name, user.isLocal],
  );

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const listsRef = useRef(lists);
  listsRef.current = lists;

  const getProfile = useCallback(() => profileRef.current, []);
  const getLists = useCallback(() => listsRef.current, []);

  const actions = useMemo(
    () => createActions(user.uid, backend, toast, getProfile, getLists),
    [user.uid, backend, toast, getProfile, getLists],
  );

  return (
    <DataContext.Provider value={data}>
      <ActionsContext.Provider value={actions}>{children}</ActionsContext.Provider>
    </DataContext.Provider>
  );
}

/* ------------------------------------------------------------------ */

const clampText = (s: string, max: number) => s.trim().replace(/\s+/g, " ").slice(0, max);

function createActions(
  uid: string,
  backend: ReturnType<typeof getBackend>,
  toast: ReturnType<typeof useToast>,
  getProfile: () => Profile | null,
  getLists: () => Lists,
) {
  /** Fire and forget: writes apply locally right away and sync in the background. */
  const run = (p: Promise<unknown>) => {
    p.catch((e) => {
      console.error("[MindsetOS] write failed", e);
      const code = (e as { code?: string })?.code;
      toast({
        message: code === "permission-denied" ? "Not allowed to save. Check your Firestore security rules." : "Couldn't save that change.",
        tone: "error",
      });
    });
  };

  const undoable = <K extends CollectionName>(name: K, item: Collections[K], message: string) => {
    toast({
      message,
      action: {
        label: "Undo",
        onClick: () => {
          const { id, ...rest } = item;
          run(backend.put(uid, name, id, rest as Omit<Collections[K], "id">));
        },
      },
    });
  };

  return {
    /* Tasks */
    addTask(input: { title: string; subjectId: string | null; due: string | null; repeat: Task["repeat"] }) {
      const title = clampText(input.title, 200);
      if (!title) return;
      const task: Omit<Task, "id"> = {
        title,
        subjectId: input.subjectId,
        due: input.repeat === "daily" ? null : input.due,
        repeat: input.repeat,
        done: false,
        doneAt: null,
        lastDone: null,
        createdAt: Date.now(),
      };
      run(backend.put(uid, "tasks", backend.newId(), task));
    },
    updateTask(id: string, patch: Partial<Omit<Task, "id">>) {
      const p = { ...patch };
      if (p.title !== undefined) p.title = clampText(p.title, 200);
      if (p.repeat === "daily") p.due = null;
      run(backend.update(uid, "tasks", id, p));
    },
    toggleTask(task: Task) {
      const today = dayKey();
      if (task.repeat === "daily") {
        run(backend.update(uid, "tasks", task.id, { lastDone: task.lastDone === today ? null : today }));
      } else {
        run(backend.update(uid, "tasks", task.id, { done: !task.done, doneAt: task.done ? null : Date.now() }));
      }
    },
    deleteTask(task: Task) {
      run(backend.remove(uid, "tasks", task.id));
      undoable("tasks", task, "Task deleted");
    },
    clearCompleted() {
      const done = getLists().tasks.filter((t) => t.repeat !== "daily" && t.done);
      if (!done.length) return;
      run(backend.removeMany(uid, done.map((t) => ({ name: "tasks" as const, id: t.id }))));
      toast(`Cleared ${done.length} completed ${done.length === 1 ? "task" : "tasks"}`);
    },

    /* Subjects */
    addSubject(name: string, color: ColorKey): string | null {
      const clean = clampText(name, 60);
      if (!clean) return null;
      const id = backend.newId();
      run(backend.put(uid, "subjects", id, { name: clean, color, createdAt: Date.now() }));
      return id;
    },
    updateSubject(id: string, patch: Partial<Omit<Subject, "id">>) {
      const p = { ...patch };
      if (p.name !== undefined) {
        p.name = clampText(p.name, 60);
        if (!p.name) return;
      }
      run(backend.update(uid, "subjects", id, p));
    },
    deleteSubject(subject: Subject) {
      const { topics, cards } = getLists();
      run(
        backend.removeMany(uid, [
          { name: "subjects", id: subject.id },
          ...topics.filter((t) => t.subjectId === subject.id).map((t) => ({ name: "topics" as const, id: t.id })),
          ...cards.filter((c) => c.subjectId === subject.id).map((c) => ({ name: "cards" as const, id: c.id })),
        ]),
      );
      toast(`Deleted ${subject.name}`);
    },

    /* Topics */
    addTopics(subjectId: string, raw: string) {
      const names = raw
        .split(/\r?\n/)
        .map((s) => clampText(s.replace(/^[-*•\d.)\s]+/, ""), 120))
        .filter(Boolean)
        .slice(0, 100);
      const now = Date.now();
      names.forEach((name, i) =>
        run(backend.put(uid, "topics", backend.newId(), { subjectId, name, status: "todo", createdAt: now + i })),
      );
      return names.length;
    },
    setTopicStatus(topic: Topic, status: TopicStatus) {
      run(backend.update(uid, "topics", topic.id, { status }));
    },
    renameTopic(topic: Topic, name: string) {
      const clean = clampText(name, 120);
      if (clean) run(backend.update(uid, "topics", topic.id, { name: clean }));
    },
    deleteTopic(topic: Topic) {
      run(backend.remove(uid, "topics", topic.id));
      undoable("topics", topic, "Topic deleted");
    },

    /* Flashcards */
    addCard(subjectId: string, front: string, back: string) {
      const f = front.trim().slice(0, 1000);
      const b = back.trim().slice(0, 2000);
      if (!f || !b) return false;
      run(backend.put(uid, "cards", backend.newId(), { subjectId, front: f, back: b, createdAt: Date.now(), ...newCardSchedule() }));
      return true;
    },
    updateCard(card: Card, front: string, back: string) {
      const f = front.trim().slice(0, 1000);
      const b = back.trim().slice(0, 2000);
      if (f && b) run(backend.update(uid, "cards", card.id, { front: f, back: b }));
    },
    reviewCard(card: Card, rating: Rating) {
      run(backend.update(uid, "cards", card.id, schedule(card, rating)));
    },
    deleteCard(card: Card) {
      run(backend.remove(uid, "cards", card.id));
      undoable("cards", card, "Card deleted");
    },

    /* Exams */
    addExam(name: string, date: string, subjectId: string | null) {
      const clean = clampText(name, 80);
      if (!clean || !date) return;
      run(backend.put(uid, "exams", backend.newId(), { name: clean, date, subjectId, createdAt: Date.now() }));
    },
    updateExam(id: string, patch: Partial<Omit<Exam, "id">>) {
      run(backend.update(uid, "exams", id, patch));
    },
    deleteExam(exam: Exam) {
      run(backend.remove(uid, "exams", exam.id));
      undoable("exams", exam, "Exam deleted");
    },

    /* Focus sessions */
    logSession(input: { id: string; subjectId: string | null; minutes: number; startedAt: number; endedAt: number }) {
      const minutes = Math.round(input.minutes);
      if (minutes < 1) return;
      const day = dayKey(input.endedAt);
      const session: Session = { ...input, minutes, day };
      run(backend.logSession(uid, session, nextStreak(getProfile(), day)));
    },
    deleteSession(session: Session) {
      run(backend.deleteSession(uid, session));
      toast("Session removed");
    },

    /* Profile */
    updateSettings(patch: Partial<Settings>) {
      if (patch.theme) applyTheme(patch.theme);
      run(backend.mergeProfile(uid, { settings: patch }));
    },
    setName(name: string) {
      const clean = clampText(name, 40);
      if (clean) run(backend.mergeProfile(uid, { name: clean }));
    },

    exportData() {
      const payload = { app: "MindsetOS", exportedAt: new Date().toISOString(), profile: getProfile(), ...getLists() };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mindsetos-export-${dayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  };
}
