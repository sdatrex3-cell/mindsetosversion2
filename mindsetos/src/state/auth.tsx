import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "../lib/firebase";
import { getBackend } from "../lib/backend";
import type { AppUser } from "../lib/types";

const LOCAL_USER: AppUser = { uid: "local", email: null, displayName: null, isLocal: true };

interface AuthValue {
  user: AppUser | null;
  ready: boolean;
  /** Error from a Google redirect sign-in, shown on the sign-in screen. */
  redirectError: string | null;
  providers: string[];
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(password?: string): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth() {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}

const toAppUser = (u: User): AppUser => ({ uid: u.uid, email: u.email, displayName: u.displayName, isLocal: false });

export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code || "";
  const map: Record<string, string> = {
    "auth/invalid-email": "That email address doesn't look right.",
    "auth/missing-email": "Please enter your email.",
    "auth/missing-password": "Please enter your password.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/user-not-found": "No account found with that email.",
    "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
    "auth/weak-password": "Use at least 6 characters for your password.",
    "auth/too-many-requests": "Too many attempts. Please wait a minute and try again.",
    "auth/network-request-failed": "You're offline. Check your connection and try again.",
    "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.",
    "auth/popup-closed-by-user": "",
    "auth/cancelled-popup-request": "",
    "auth/user-cancelled": "",
    "auth/unauthorized-domain": "This website isn't allowed in Firebase yet. Add it under Authentication → Settings → Authorized domains.",
    "auth/operation-not-allowed": "This sign-in method is turned off in Firebase. Enable it under Authentication → Sign-in method.",
    "auth/requires-recent-login": "For your security, please confirm it's you and try again.",
    "auth/account-exists-with-different-credential": "This email is already used with a different sign-in method.",
  };
  if (code in map) return map[code];
  return (e as Error)?.message || "Something went wrong. Please try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(isFirebaseConfigured ? null : LOCAL_USER);
  const [providers, setProviders] = useState<string[]>([]);
  const [ready, setReady] = useState(!isFirebaseConfigured);
  const [redirectError, setRedirectError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) return;
    getRedirectResult(auth).catch((e) => {
      const msg = authErrorMessage(e);
      if (msg) setRedirectError(msg);
    });
    return onAuthStateChanged(auth, (u) => {
      setUser(u ? toAppUser(u) : null);
      setProviders(u ? u.providerData.map((p) => p.providerId) : []);
      setReady(true);
    });
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      ready,
      redirectError,
      providers,

      async signIn(email, password) {
        if (!auth) return;
        await signInWithEmailAndPassword(auth, email.trim(), password);
      },

      async signUp(name, email, password) {
        if (!auth) return;
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const clean = name.trim();
        if (clean) {
          await updateProfile(cred.user, { displayName: clean }).catch(() => undefined);
          setUser(toAppUser(cred.user));
          await getBackend().mergeProfile(cred.user.uid, { name: clean }).catch(() => undefined);
        }
        sendEmailVerification(cred.user).catch(() => undefined);
      },

      async signInWithGoogle() {
        if (!auth) return;
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        try {
          await signInWithPopup(auth, provider);
        } catch (e) {
          const code = (e as { code?: string }).code;
          if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
            await signInWithRedirect(auth, provider);
            return;
          }
          throw e;
        }
      },

      async resetPassword(email) {
        if (!auth) return;
        await sendPasswordResetEmail(auth, email.trim());
      },

      async signOut() {
        if (!auth) return;
        await fbSignOut(auth);
      },

      async deleteAccount(password) {
        const backend = getBackend();
        if (!auth) {
          await backend.deleteAll(LOCAL_USER.uid);
          return;
        }
        const current = auth.currentUser;
        if (!current) return;
        // Confirm identity first so deleting the account can't fail after the data is gone.
        if (current.providerData.some((p) => p.providerId === "password") && current.email) {
          if (!password) throw Object.assign(new Error("Enter your password to continue."), { code: "app/password-needed" });
          await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, password));
        } else if (current.providerData.some((p) => p.providerId === "google.com")) {
          await reauthenticateWithPopup(current, new GoogleAuthProvider());
        }
        await backend.deleteAll(current.uid);
        await deleteUser(current);
      },
    }),
    [user, ready, redirectError, providers],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
