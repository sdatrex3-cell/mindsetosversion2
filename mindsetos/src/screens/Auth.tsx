import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";
import { authErrorMessage, useAuth } from "../state/auth";
import { useToast } from "../state/toast";
import { useDialog } from "../ui/Dialog";
import { Button, Segmented, softSpring } from "../ui/kit";

type Mode = "signin" | "signup";

export function AuthScreen() {
  const { signIn, signUp, signInWithGoogle, resetPassword, redirectError } = useAuth();
  const toast = useToast();
  const ask = useDialog();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(redirectError);

  useEffect(() => {
    if (redirectError) setError(redirectError);
  }, [redirectError]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError("Please enter your email.");
    if (password.length < 6) return setError("Use at least 6 characters for your password.");
    setBusy("email");
    try {
      if (mode === "signin") await signIn(email, password);
      else await signUp(name, email, password);
    } catch (err) {
      setError(authErrorMessage(err) || null);
      setBusy(null);
    }
  };

  const google = async () => {
    setError(null);
    setBusy("google");
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = authErrorMessage(err);
      if (msg) setError(msg);
      setBusy(null);
    }
  };

  const forgot = async () => {
    const value = await ask({
      title: "Reset password",
      message: "We'll email you a link to set a new password.",
      confirmLabel: "Send",
      input: { placeholder: "Email", type: "email", defaultValue: email },
    });
    if (!value) return;
    try {
      await resetPassword(value);
      toast({ message: "Check your inbox for the reset link.", tone: "success" });
    } catch (err) {
      const code = (err as { code?: string }).code;
      // Don't reveal whether an account exists.
      if (code === "auth/user-not-found") toast({ message: "Check your inbox for the reset link.", tone: "success" });
      else toast({ message: authErrorMessage(err), tone: "error" });
    }
  };

  return (
    <div className="pt-safe pb-safe flex min-h-dvh flex-col items-center justify-center px-5">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={softSpring} className="w-full max-w-[400px] py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <motion.img
            src="/favicon.svg"
            alt=""
            className="mb-5 size-[76px] rounded-[20px] shadow-[0_10px_30px_rgba(0,122,255,0.25)]"
            initial={{ scale: 0.8, rotate: -6 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.05 }}
          />
          <h1 className="text-[32px] font-bold tracking-tight">MindsetOS</h1>
          <p className="mt-1 text-[17px] text-label-2">Plan, focus and remember. Every day.</p>
        </div>

        <Segmented
          className="mb-5"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
          }}
          options={[
            { value: "signin", label: "Sign In" },
            { value: "signup", label: "Create Account" },
          ]}
        />

        <form onSubmit={submit} noValidate>
          <div className="overflow-hidden rounded-[12px] bg-card">
            <AnimatePresence initial={false}>
              {mode === "signup" && (
                <motion.div
                  key="name"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
                  className="overflow-hidden"
                >
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    aria-label="Your name"
                    className="w-full border-b border-sep bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
                  />
                </motion.div>
              )}
            </AnimatePresence>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              placeholder="Email"
              aria-label="Email"
              className="w-full border-b border-sep bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
            />
            <div className="flex items-center">
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type={show ? "text" : "password"}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                placeholder="Password"
                aria-label="Password"
                className="min-w-0 flex-1 bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
              />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="px-4 text-label-2 active:opacity-50">
                {show ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.p
                role="alert"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden px-4 pt-2 text-[14px] text-red"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          <Button type="submit" size="lg" full className="mt-5" disabled={busy !== null}>
            {busy === "email" ? <Spinner /> : mode === "signin" ? "Sign In" : "Create Account"}
          </Button>
        </form>

        {mode === "signin" && (
          <div className="mt-3 text-center">
            <button type="button" onClick={forgot} className="text-[15px] text-blue active:opacity-50">
              Forgot password?
            </button>
          </div>
        )}

        <div className="my-6 flex items-center gap-3 text-[13px] text-label-2">
          <span className="h-px flex-1 bg-sep" />
          or
          <span className="h-px flex-1 bg-sep" />
        </div>

        <Button variant="card" size="lg" full onClick={google} disabled={busy !== null}>
          {busy === "google" ? (
            <Spinner dark />
          ) : (
            <>
              <GoogleIcon />
              Continue with Google
            </>
          )}
        </Button>
      </motion.div>
    </div>
  );
}

function Spinner({ dark }: { dark?: boolean }) {
  return (
    <motion.span
      className={`block size-5 rounded-full border-2 ${dark ? "border-label-3 border-t-label" : "border-white/40 border-t-white"}`}
      animate={{ rotate: 360 }}
      transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
    />
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.24 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.95l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}
