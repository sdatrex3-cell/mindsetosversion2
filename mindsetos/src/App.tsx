import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "./state/auth";
import { DataProvider, useData } from "./state/data";
import { TimerProvider, useTimer } from "./state/timer";
import { NavContext, TABS, type NavValue, type Tab } from "./state/nav";
import { TabBar } from "./ui/TabBar";
import { AuthScreen } from "./screens/Auth";
import { TodayScreen } from "./screens/Today";
import { TasksScreen } from "./screens/Tasks";
import { FocusScreen } from "./screens/Focus";
import { StudyScreen } from "./screens/Study";
import { InsightsScreen } from "./screens/Insights";
import { SettingsSheet } from "./screens/Settings";
import { ReviewScreen } from "./screens/Review";
import type { AppUser } from "./lib/types";

export default function App() {
  const { user, ready } = useAuth();
  if (!ready) return <Splash />;
  if (!user) return <AuthScreen />;
  return (
    <DataProvider key={user.uid} user={user}>
      <Shell user={user} />
    </DataProvider>
  );
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center" aria-label="Loading">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.15, type: "spring", stiffness: 200, damping: 20 }}
        className="flex flex-col items-center gap-4"
      >
        <img src="/favicon.svg" alt="" className="size-16 rounded-[18px] shadow-lg" />
        <motion.div
          className="h-1 w-16 overflow-hidden rounded-full bg-fill"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        >
          <motion.div
            className="h-full w-1/2 rounded-full bg-blue"
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      </motion.div>
    </div>
  );
}

function Shell({ user }: { user: AppUser }) {
  const { ready } = useData();
  if (!ready) return <Splash />;
  return (
    <TimerProvider uid={user.uid}>
      <Tabs />
    </TimerProvider>
  );
}

const TAB_KEY = "mindsetos:tab";

function Tabs() {
  const [tab, setTabState] = useState<Tab>(() => {
    const saved = sessionStorage.getItem(TAB_KEY) as Tab | null;
    return saved && TABS.includes(saved) ? saved : "today";
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [review, setReview] = useState<{ subjectId: string | null } | null>(null);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const scrollMemory = useRef<Partial<Record<Tab, number>>>({});
  const timer = useTimer();

  const setTab = useCallback(
    (next: Tab) => {
      if (next === tab) {
        // Tapping the active tab scrolls to top (and pops the subject page), like iOS.
        if (next === "study") setSubjectId(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      scrollMemory.current[tab] = window.scrollY;
      sessionStorage.setItem(TAB_KEY, next);
      setTabState(next);
    },
    [tab],
  );

  useLayoutEffect(() => {
    window.scrollTo(0, scrollMemory.current[tab] || 0);
  }, [tab]);

  const nav = useMemo<NavValue>(
    () => ({
      tab,
      setTab,
      openSettings: () => setSettingsOpen(true),
      openReview: (id) => setReview({ subjectId: id }),
      openSubject: (id) => {
        setSubjectId(id);
        setTab("study");
      },
    }),
    [tab, setTab],
  );

  return (
    <NavContext.Provider value={nav}>
      <main style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 96px)" }}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {tab === "today" && <TodayScreen />}
            {tab === "tasks" && <TasksScreen />}
            {tab === "focus" && <FocusScreen />}
            {tab === "study" && <StudyScreen subjectId={subjectId} onOpenSubject={setSubjectId} />}
            {tab === "insights" && <InsightsScreen />}
          </motion.div>
        </AnimatePresence>
      </main>
      <TabBar tab={tab} onChange={setTab} focusActive={timer.state.status === "running"} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <AnimatePresence>
        {review && <ReviewScreen key="review" subjectId={review.subjectId} onClose={() => setReview(null)} />}
      </AnimatePresence>
    </NavContext.Provider>
  );
}
