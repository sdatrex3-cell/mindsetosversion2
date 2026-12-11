import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { db } from "./firebase";
import { COLLECTIONS, type CollectionName, type Collections, type Profile, type Session } from "./types";

type Unsub = () => void;
type WithoutId<T> = Omit<T, "id">;

/** Sessions older than this are not loaded (keeps reads low). Totals live on the profile. */
export const SESSION_WINDOW_DAYS = 120;

export interface Backend {
  readonly kind: "firestore" | "local";
  newId(): string;
  subscribe<K extends CollectionName>(uid: string, name: K, cb: (items: Collections[K][]) => void, onError: (e: unknown) => void): Unsub;
  /** cb receives null while the profile does not exist yet. `confirmed` is false when the answer came from cache only. */
  subscribeProfile(uid: string, cb: (p: Profile | null, confirmed: boolean) => void, onError: (e: unknown) => void): Unsub;
  put<K extends CollectionName>(uid: string, name: K, id: string, data: WithoutId<Collections[K]>): Promise<void>;
  update<K extends CollectionName>(uid: string, name: K, id: string, patch: Partial<WithoutId<Collections[K]>>): Promise<void>;
  remove(uid: string, name: CollectionName, id: string): Promise<void>;
  removeMany(uid: string, items: { name: CollectionName; id: string }[]): Promise<void>;
  /** Deep merge into the profile document. */
  mergeProfile(uid: string, patch: Profile): Promise<void>;
  logSession(uid: string, session: Session, streak: Required<NonNullable<Profile["streak"]>>): Promise<void>;
  deleteSession(uid: string, session: Session): Promise<void>;
  deleteAll(uid: string): Promise<void>;
}

/* ------------------------------------------------------------------ */
/* Firestore                                                           */
/* ------------------------------------------------------------------ */

function stripId<T extends { id?: string }>(data: T): DocumentData {
  const { id: _id, ...rest } = data;
  return rest;
}

function firestoreBackend(fs: Firestore): Backend {
  const userDoc = (uid: string) => doc(fs, "users", uid);
  const col = (uid: string, name: CollectionName) => collection(fs, "users", uid, name);

  return {
    kind: "firestore",
    newId: () => doc(collection(fs, "_ids")).id,

    subscribe(uid, name, cb, onError) {
      const ref =
        name === "sessions"
          ? query(col(uid, name), where("startedAt", ">=", Date.now() - SESSION_WINDOW_DAYS * 86_400_000))
          : col(uid, name);
      return onSnapshot(
        ref,
        (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as Collections[typeof name])),
        onError,
      );
    },

    subscribeProfile(uid, cb, onError) {
      return onSnapshot(
        userDoc(uid),
        { includeMetadataChanges: true },
        (snap) => cb(snap.exists() ? (snap.data() as Profile) : null, !snap.metadata.fromCache),
        onError,
      );
    },

    put: (uid, name, id, data) => setDoc(doc(col(uid, name), id), stripId(data as { id?: string })),
    update: (uid, name, id, patch) => updateDoc(doc(col(uid, name), id), patch as DocumentData),
    remove: (uid, name, id) => deleteDoc(doc(col(uid, name), id)),

    async removeMany(uid, items) {
      for (let i = 0; i < items.length; i += 400) {
        const batch = writeBatch(fs);
        for (const it of items.slice(i, i + 400)) batch.delete(doc(col(uid, it.name), it.id));
        await batch.commit();
      }
    },

    mergeProfile: (uid, patch) => setDoc(userDoc(uid), patch as DocumentData, { merge: true }),

    async logSession(uid, session, streak) {
      const batch = writeBatch(fs);
      batch.set(doc(col(uid, "sessions"), session.id), stripId(session));
      batch.set(
        userDoc(uid),
        { stats: { totalMinutes: increment(session.minutes), totalSessions: increment(1) }, streak },
        { merge: true },
      );
      await batch.commit();
    },

    async deleteSession(uid, session) {
      const batch = writeBatch(fs);
      batch.delete(doc(col(uid, "sessions"), session.id));
      batch.set(
        userDoc(uid),
        { stats: { totalMinutes: increment(-session.minutes), totalSessions: increment(-1) } },
        { merge: true },
      );
      await batch.commit();
    },

    async deleteAll(uid) {
      for (const name of COLLECTIONS) {
        const snap = await getDocs(col(uid, name));
        const refs = snap.docs.map((d) => d.ref);
        for (let i = 0; i < refs.length; i += 400) {
          const batch = writeBatch(fs);
          refs.slice(i, i + 400).forEach((r) => batch.delete(r));
          await batch.commit();
        }
      }
      await deleteDoc(userDoc(uid));
    },
  };
}

/* ------------------------------------------------------------------ */
/* Local (demo mode): localStorage with live listeners                  */
/* ------------------------------------------------------------------ */

type Store = Record<string, Record<string, unknown>>;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function deepMerge<T extends Record<string, unknown>>(base: T, patch: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    out[k] = isPlainObject(v) && isPlainObject(out[k]) ? deepMerge(out[k] as Record<string, unknown>, v) : v;
  }
  return out as T;
}

function localBackend(): Backend {
  const key = (uid: string, name: string) => `mindsetos:data:${uid}:${name}`;
  const listeners = new Map<string, Set<() => void>>();

  const read = (uid: string, name: string): Store[string] => {
    try {
      const raw = localStorage.getItem(key(uid, name));
      const parsed = raw ? JSON.parse(raw) : {};
      return isPlainObject(parsed) ? parsed : {};
    } catch {
      return {};
    }
  };

  const write = (uid: string, name: string, value: unknown) => {
    try {
      if (value === null) localStorage.removeItem(key(uid, name));
      else localStorage.setItem(key(uid, name), JSON.stringify(value));
    } catch {
      throw new Error("Storage is full or unavailable.");
    }
    emit(uid, name);
  };

  const emit = (uid: string, name: string) => {
    const set = listeners.get(key(uid, name));
    if (set) queueMicrotask(() => set.forEach((fn) => fn()));
  };

  const listen = (uid: string, name: string, fn: () => void): Unsub => {
    const k = key(uid, name);
    if (!listeners.has(k)) listeners.set(k, new Set());
    listeners.get(k)!.add(fn);
    queueMicrotask(fn);
    return () => listeners.get(k)?.delete(fn);
  };

  // Keep other tabs in sync.
  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (!e.key) return;
      listeners.get(e.key)?.forEach((fn) => fn());
    });
  }

  const readProfile = (uid: string): Profile | null => {
    try {
      const raw = localStorage.getItem(key(uid, "_profile"));
      return raw ? (JSON.parse(raw) as Profile) : null;
    } catch {
      return null;
    }
  };

  const api: Backend = {
    kind: "local",
    newId: () =>
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 20)
        : Math.random().toString(36).slice(2) + Date.now().toString(36),

    subscribe(uid, name, cb) {
      return listen(uid, name, () => {
        const store = read(uid, name);
        cb(Object.entries(store).map(([id, v]) => ({ ...(v as object), id }) as Collections[typeof name]));
      });
    },

    subscribeProfile(uid, cb) {
      return listen(uid, "_profile", () => cb(readProfile(uid), true));
    },

    async put(uid, name, id, data) {
      const store = read(uid, name);
      store[id] = stripId(data as { id?: string });
      write(uid, name, store);
    },

    async update(uid, name, id, patch) {
      const store = read(uid, name);
      if (!store[id]) return;
      store[id] = { ...(store[id] as object), ...(patch as object) };
      write(uid, name, store);
    },

    async remove(uid, name, id) {
      const store = read(uid, name);
      delete store[id];
      write(uid, name, store);
    },

    async removeMany(uid, items) {
      const byName = new Map<string, string[]>();
      items.forEach((it) => byName.set(it.name, [...(byName.get(it.name) || []), it.id]));
      byName.forEach((ids, name) => {
        const store = read(uid, name);
        ids.forEach((id) => delete store[id]);
        write(uid, name, store);
      });
    },

    async mergeProfile(uid, patch) {
      write(uid, "_profile", deepMerge((readProfile(uid) || {}) as Record<string, unknown>, patch as Record<string, unknown>));
    },

    async logSession(uid, session, streak) {
      const store = read(uid, "sessions");
      if (store[session.id]) return; // idempotent
      store[session.id] = stripId(session);
      write(uid, "sessions", store);
      const p = readProfile(uid) || {};
      await api.mergeProfile(uid, {
        stats: {
          totalMinutes: (p.stats?.totalMinutes || 0) + session.minutes,
          totalSessions: (p.stats?.totalSessions || 0) + 1,
        },
        streak,
      });
    },

    async deleteSession(uid, session) {
      const store = read(uid, "sessions");
      if (!store[session.id]) return;
      delete store[session.id];
      write(uid, "sessions", store);
      const p = readProfile(uid) || {};
      await api.mergeProfile(uid, {
        stats: {
          totalMinutes: Math.max(0, (p.stats?.totalMinutes || 0) - session.minutes),
          totalSessions: Math.max(0, (p.stats?.totalSessions || 0) - 1),
        },
      });
    },

    async deleteAll(uid) {
      for (const name of [...COLLECTIONS, "_profile"]) write(uid, name, null);
    },
  };
  return api;
}

let cached: Backend | null = null;

export function getBackend(): Backend {
  if (!cached) cached = db ? firestoreBackend(db) : localBackend();
  return cached;
}
