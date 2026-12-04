import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, MoreHorizontal, Share, SquarePlus, X } from "lucide-react";
import { usePlayer } from "@/lib/player";

// The install bubble: while a visitor is listening, a small pill floats
// above the player — "Download AnaLuci as an app". Tapping it either fires
// the browser's real install prompt (Chrome/Android) or opens a sheet with
// the three home-screen steps (iOS Safari has no install prompt, so the
// steps ARE the install). It never shows inside the installed app, and a
// dismissal snoozes it for 30 days so it never nags.

const COIN_URL =
  "https://pub-6e59983935cf4f11b25dd91baef8a586.r2.dev/icons/apple-touch-icon.png";
const SNOOZE_KEY = "analuci_install_snooze_until";
const INSTALLED_KEY = "analuci_installed";
const LISTEN_SECONDS_BEFORE_SHOW = 45;
const SNOOZE_DAYS = 30;

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function snoozed() {
  try {
    if (localStorage.getItem(INSTALLED_KEY) === "1") return true;
    const until = Number(localStorage.getItem(SNOOZE_KEY) || 0);
    return until > Date.now();
  } catch {
    return false;
  }
}

function snooze() {
  try {
    localStorage.setItem(
      SNOOZE_KEY,
      String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000)
    );
  } catch {
    // Private mode — the bubble just comes back next visit.
  }
}

const UA = typeof navigator !== "undefined" ? navigator.userAgent : "";
const IS_IOS = /iphone|ipad|ipod/i.test(UA);
const IS_ANDROID = /android/i.test(UA);

function Step({ n, icon, children }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-500/15 font-mono text-xs font-semibold text-sky-400">
        {n}
      </span>
      <span className="flex items-center gap-2 text-[15px] text-foreground">
        {icon}
        {children}
      </span>
    </div>
  );
}

export default function InstallPrompt() {
  const { current, playing } = usePlayer();
  const [bubble, setBubble] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [deferred, setDeferred] = useState(null);
  const listenedRef = useRef(0);

  // Capture Chrome/Android's install prompt so the bubble can fire it.
  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setDeferred(e);
    };
    const onInstalled = () => {
      try {
        localStorage.setItem(INSTALLED_KEY, "1");
      } catch {
        // ignore
      }
      setBubble(false);
      setSheet(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Count real listening time; the bubble only appears mid-listen.
  useEffect(() => {
    if (!playing || bubble || sheet) return undefined;
    const id = setInterval(() => {
      listenedRef.current += 1;
      if (listenedRef.current >= LISTEN_SECONDS_BEFORE_SHOW) {
        if (!isStandalone() && !snoozed()) setBubble(true);
        clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [playing, bubble, sheet]);

  const dismiss = () => {
    snooze();
    setBubble(false);
    setSheet(false);
  };

  const tapBubble = async () => {
    if (deferred) {
      const promptEvent = deferred;
      setDeferred(null);
      setBubble(false);
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === "accepted") {
          try {
            localStorage.setItem(INSTALLED_KEY, "1");
          } catch {
            // ignore
          }
          return;
        }
      } catch {
        // Prompt refused — fall through to the steps sheet.
      }
    }
    setSheet(true);
  };

  const bubbleBottom = current
    ? "bottom-[calc(9.75rem+env(safe-area-inset-bottom))] md:bottom-24"
    : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6";

  return (
    <>
      <AnimatePresence>
        {bubble && !sheet && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.22, 0.61, 0.36, 1] }}
            className={`fixed right-4 z-40 flex items-center gap-1 ${bubbleBottom}`}
          >
            <button
              type="button"
              onClick={tapBubble}
              className="flex items-center gap-3 rounded-full border border-amber/30 bg-background/95 py-2 pl-2 pr-4 shadow-[0_10px_36px_rgba(0,0,0,0.55)] backdrop-blur-xl transition-colors hover:border-amber/60"
            >
              <img
                src={COIN_URL}
                alt=""
                className="h-9 w-9 rounded-full"
                loading="lazy"
              />
              <span className="text-left leading-tight">
                <span className="block text-[13px] font-medium text-foreground">
                  Download AnaLuci as an app
                </span>
                <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                  Free · No app store
                </span>
              </span>
              <Download className="h-4 w-4 shrink-0 text-amber" />
            </button>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Not now"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-background/90 text-muted-foreground backdrop-blur-xl transition-colors hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {sheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
            onClick={dismiss}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-t-3xl border border-white/10 bg-[#101014] px-6 pb-8 pt-7 shadow-2xl sm:rounded-3xl"
            >
              <button
                type="button"
                onClick={dismiss}
                aria-label="Close"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-4.5 w-4.5" />
              </button>

              <div className="mb-7 flex flex-col items-center text-center">
                <img
                  src={COIN_URL}
                  alt="AnaLuci coin"
                  className="mb-3 h-16 w-16 rounded-2xl"
                />
                <h2 className="text-lg font-semibold text-foreground">
                  Install AnaLuci as an app
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  The full archive, right from your home screen.
                </p>
              </div>

              {deferred ? (
                <button
                  type="button"
                  onClick={tapBubble}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-amber py-3.5 text-[15px] font-semibold text-black transition-opacity hover:opacity-90"
                >
                  <Download className="h-4.5 w-4.5" />
                  Install the app
                </button>
              ) : IS_IOS ? (
                <div className="space-y-6">
                  <Step n={1} icon={<MoreHorizontal className="h-5 w-5" />}>
                    <span>
                      Tap the <strong>menu</strong> at the bottom
                    </span>
                  </Step>
                  <Step n={2} icon={<Share className="h-5 w-5" />}>
                    <span>
                      Tap <strong>Share</strong>
                    </span>
                  </Step>
                  <Step n={3} icon={<SquarePlus className="h-5 w-5" />}>
                    <span>
                      Tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>
                    </span>
                  </Step>
                </div>
              ) : IS_ANDROID ? (
                <div className="space-y-6">
                  <Step n={1} icon={<MoreHorizontal className="h-5 w-5" />}>
                    <span>
                      Tap the <strong>menu</strong> in your browser
                    </span>
                  </Step>
                  <Step n={2} icon={<Download className="h-5 w-5" />}>
                    <span>
                      Tap <strong>&ldquo;Install app&rdquo;</strong> or
                      &ldquo;Add to Home screen&rdquo;
                    </span>
                  </Step>
                  <Step n={3} icon={<SquarePlus className="h-5 w-5" />}>
                    <span>
                      Tap <strong>Install</strong> — done
                    </span>
                  </Step>
                </div>
              ) : (
                <p className="text-center text-[15px] leading-relaxed text-muted-foreground">
                  Open your browser&rsquo;s menu and choose{" "}
                  <strong className="text-foreground">
                    &ldquo;Install AnaLuci&rdquo;
                  </strong>{" "}
                  or{" "}
                  <strong className="text-foreground">
                    &ldquo;Add to Home screen&rdquo;
                  </strong>{" "}
                  — it lands on your device like any other app.
                </p>
              )}

              <button
                type="button"
                onClick={dismiss}
                className="mt-8 w-full rounded-full bg-white py-3.5 text-[15px] font-semibold text-black transition-opacity hover:opacity-90"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
