import { useEffect, useState } from "react";
import { CalendarDays, Download, LogOut, Plus, Timer, Trash2, UserRound } from "lucide-react";
import { authErrorMessage, useAuth } from "../state/auth";
import { useActions, useData } from "../state/data";
import { useToast } from "../state/toast";
import { colorVar } from "../lib/colors";
import { dayKey, diffDays, relativeDay } from "../lib/dates";
import type { Exam, Theme } from "../lib/types";
import { Sheet, SheetButton } from "../ui/Sheet";
import { SwipeRow } from "../ui/SwipeRow";
import { useDialog } from "../ui/Dialog";
import { SubjectRow } from "../ui/Pickers";
import { Dot, Group, IconTile, Row, Segmented } from "../ui/kit";
import { TimerSettingsSheet } from "./Focus";

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, signOut, deleteAccount, providers } = useAuth();
  const { name, settings, exams, subjects, isLocal } = useData();
  const actions = useActions();
  const ask = useDialog();
  const toast = useToast();
  const [timerOpen, setTimerOpen] = useState(false);
  const [examSheet, setExamSheet] = useState<{ exam: Exam | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const today = dayKey();

  const sortedExams = [...exams].sort((a, b) => a.date.localeCompare(b.date));

  const rename = async () => {
    const value = await ask({ title: "Your name", confirmLabel: "Save", input: { defaultValue: name, placeholder: "Name" } });
    if (value?.trim()) actions.setName(value);
  };

  const doSignOut = async () => {
    const ok = await ask({ title: "Sign out?", message: "Your data stays safe in your account.", confirmLabel: "Sign Out" });
    if (!ok) return;
    onClose();
    await signOut().catch((e) => toast({ message: authErrorMessage(e), tone: "error" }));
  };

  const doDelete = async () => {
    const ok = await ask({
      title: isLocal ? "Erase all data?" : "Delete account?",
      message: isLocal
        ? "This removes everything stored on this device. It can't be undone."
        : "This permanently deletes your account and all your study data. It can't be undone.",
      confirmLabel: isLocal ? "Erase" : "Delete",
      destructive: true,
    });
    if (!ok) return;
    let password: string | undefined;
    if (!isLocal && providers.includes("password")) {
      const pw = await ask({ title: "Confirm it's you", message: "Enter your password to delete your account.", confirmLabel: "Delete", destructive: true, input: { type: "password", placeholder: "Password" } });
      if (!pw) return;
      password = pw;
    }
    setBusy(true);
    try {
      await deleteAccount(password);
      onClose();
      toast(isLocal ? "All data erased" : "Your account was deleted");
    } catch (e) {
      const msg = authErrorMessage(e);
      if (msg) toast({ message: msg, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Settings" large left={null} right={<SheetButton onClick={onClose}>Done</SheetButton>}>
      <div className="mb-7 flex flex-col items-center pt-2 text-center">
        <div className="flex size-20 items-center justify-center rounded-full bg-gradient-to-br from-[#5ac8fa] to-[#007aff] text-[32px] font-semibold text-white">
          {name ? name.charAt(0).toUpperCase() : <UserRound size={36} />}
        </div>
        <p className="mt-3 text-[22px] font-semibold">{name || "Add your name"}</p>
        <p className="text-[15px] text-label-2">{isLocal ? "Demo mode · saved on this device" : user?.email}</p>
      </div>

      <Group header="Profile">
        <Row icon={<IconTile color="var(--gray)"><UserRound size={17} /></IconTile>} title="Name" detail={name || "Not set"} chevron onClick={rename} />
      </Group>

      <Group header="Appearance">
        <div className="p-3">
          <Segmented<Theme>
            value={settings.theme}
            onChange={(theme) => actions.updateSettings({ theme })}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </div>
      </Group>

      <Group header="Study">
        <Row icon={<IconTile color="var(--orange)"><Timer size={17} /></IconTile>} title="Timer & daily goal" chevron onClick={() => setTimerOpen(true)} />
      </Group>

      <Group header="Exams" footer="Your next exam shows as a countdown on the Today screen.">
        {sortedExams.map((e) => {
          const s = subjects.find((x) => x.id === e.subjectId);
          const d = diffDays(today, e.date);
          return (
            <SwipeRow key={e.id} onDelete={() => actions.deleteExam(e)}>
              <Row
                icon={<IconTile color={s ? colorVar(s.color) : "var(--red)"}><CalendarDays size={17} /></IconTile>}
                title={e.name}
                subtitle={relativeDay(e.date)}
                detail={<span className="text-[15px]">{d < 0 ? "Done" : d === 0 ? "Today" : `${d}d`}</span>}
                onClick={() => setExamSheet({ exam: e })}
              />
            </SwipeRow>
          );
        })}
        <Row icon={<Plus size={22} className="mx-[3.5px] text-blue" />} title="Add Exam" accent onClick={() => setExamSheet({ exam: null })} />
      </Group>

      <Group header="Data" footer="Download everything as a JSON file.">
        <Row icon={<IconTile color="var(--green)"><Download size={17} /></IconTile>} title="Export data" onClick={actions.exportData} />
      </Group>

      <Group header="Account">
        {!isLocal && <Row icon={<IconTile color="var(--blue)"><LogOut size={17} /></IconTile>} title="Sign Out" onClick={doSignOut} />}
        <Row
          icon={<IconTile color="var(--red)"><Trash2 size={17} /></IconTile>}
          title={busy ? "Deleting…" : isLocal ? "Erase All Data" : "Delete Account"}
          destructive
          onClick={busy ? undefined : doDelete}
        />
      </Group>

      <p className="pb-4 text-center text-[13px] text-label-2">MindsetOS 1.0.0</p>

      <TimerSettingsSheet open={timerOpen} onClose={() => setTimerOpen(false)} />
      <ExamSheet state={examSheet} onClose={() => setExamSheet(null)} />
    </Sheet>
  );
}

function ExamSheet({ state, onClose }: { state: { exam: Exam | null } | null; onClose: () => void }) {
  const { subjects } = useData();
  const { addExam, updateExam, deleteExam } = useActions();
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const open = state !== null;
  const exam = state?.exam || null;

  useEffect(() => {
    if (!open) return;
    setName(exam?.name || "");
    setDate(exam?.date || "");
    setSubjectId(exam?.subjectId || null);
  }, [open, exam]);

  const valid = name.trim() && /^\d{4}-\d{2}-\d{2}$/.test(date);

  const save = () => {
    if (!valid) return;
    if (exam) updateExam(exam.id, { name: name.trim(), date, subjectId });
    else addExam(name, date, subjectId);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={exam ? "Edit Exam" : "New Exam"} right={<SheetButton onClick={save} disabled={!valid}>{exam ? "Done" : "Add"}</SheetButton>}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Group>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Exam name, e.g. Physics Paper 1"
            aria-label="Exam name"
            maxLength={80}
            className="row-line w-full border-b border-sep bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
          />
          <label className="row-line flex min-h-[44px] items-center justify-between gap-3 border-b border-sep px-4">
            <span className="text-[17px]">Date</span>
            <input
              type="date"
              value={date}
              min={exam ? undefined : dayKey()}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Exam date"
              className="rounded-[8px] bg-fill px-2.5 py-1 text-[17px] outline-none"
            />
          </label>
          <SubjectRow subjects={subjects} value={subjectId} onChange={setSubjectId} />
        </Group>
        {exam && (
          <Group>
            <Row
              title="Delete Exam"
              destructive
              onClick={() => {
                deleteExam(exam);
                onClose();
              }}
            />
          </Group>
        )}
        {subjectId && (
          <p className="flex items-center justify-center gap-2 text-[13px] text-label-2">
            <Dot color={colorVar(subjects.find((s) => s.id === subjectId)?.color)} size={8} /> Linked to {subjects.find((s) => s.id === subjectId)?.name}
          </p>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
