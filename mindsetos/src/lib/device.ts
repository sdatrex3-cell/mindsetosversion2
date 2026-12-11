let ctx: AudioContext | null = null;

/** Browsers block sound and vibration until the user has interacted with the page. */
const hasGesture = () => (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true;

function audio(): AudioContext | null {
  if (!hasGesture()) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a user gesture so later chimes are allowed to play. */
export function unlockAudio() {
  audio();
}

/** A soft two-note chime. */
export function chime() {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  [
    [659.25, 0],
    [987.77, 0.18],
  ].forEach(([freq, delay]) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.25, now + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 1.1);
    osc.connect(gain).connect(ac.destination);
    osc.start(now + delay);
    osc.stop(now + delay + 1.2);
  });
}

export function haptic(ms = 8) {
  if (!hasGesture()) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}

export async function askNotificationPermission() {
  try {
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
  } catch {
    /* ignore */
  }
}

export function notify(title: string, body: string) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (document.visibilityState === "visible") return;
    new Notification(title, { body, icon: "/icon-192.png", tag: "mindsetos-timer" });
  } catch {
    /* some mobile browsers only allow notifications from a service worker */
  }
}

type WakeLockLike = { release: () => Promise<void>; released?: boolean };

export function createWakeLock() {
  let lock: WakeLockLike | null = null;
  let wanted = false;

  const acquire = async () => {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<WakeLockLike> } }).wakeLock;
      if (!wl || document.visibilityState !== "visible") return;
      lock = await wl.request("screen");
    } catch {
      lock = null;
    }
  };

  const onVisible = () => {
    if (wanted && document.visibilityState === "visible" && (!lock || lock.released)) void acquire();
  };

  return {
    enable() {
      if (wanted) return;
      wanted = true;
      document.addEventListener("visibilitychange", onVisible);
      void acquire();
    },
    disable() {
      wanted = false;
      document.removeEventListener("visibilitychange", onVisible);
      const l = lock;
      lock = null;
      void l?.release().catch(() => undefined);
    },
  };
}
