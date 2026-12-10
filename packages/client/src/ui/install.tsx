import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * "Install the app": the game on the home screen or desktop with its own icon, opening without
 * the browser's bars. Chrome, Edge and Android hand us a prompt to show; iPhone and iPad Safari
 * don't, so there we explain Share, then Add to Home Screen.
 */
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// the browser offers the prompt once, early, maybe before React is up: keep it until asked for
let saved: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  saved = e as InstallPrompt;
  changed();
});
window.addEventListener("appinstalled", () => {
  saved = null;
  changed();
});

/** Inside another site's page (itch.io and the like): installing from a frame isn't possible. */
export const embedded = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

/** Already running as the installed app. */
export const runningInstalled = () =>
  matchMedia("(display-mode: standalone)").matches ||
  matchMedia("(display-mode: fullscreen)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iPhone or iPad Safari, where installing is done by hand from the Share menu. */
const appleMobile = () => {
  const ua = navigator.userAgent;
  const ios =
    /iPhone|iPad|iPod/.test(ua) ||
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  // other browsers on iOS can add to the home screen too, from their own share menu, since iOS 16.4
  return ios;
};

export function useInstall() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  const installed = runningInstalled();
  const manual = !installed && !embedded && !saved && appleMobile();
  return {
    /** Something to show: a prompt to open, or Share-menu steps. */
    available: !installed && !embedded && (!!saved || manual),
    manual,
    async install() {
      if (!saved) return;
      const prompt = saved;
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === "accepted") saved = null;
      changed();
    },
  };
}

export function InstallIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 4v11M7 10.500l5 5 5-5M5 19.500h14" />
    </svg>
  );
}

/** The button, and on iPhone/iPad the steps it opens. */
export function InstallButton({
  className = "link-btn install-btn",
}: {
  className?: string;
}) {
  const install = useInstall();
  const [steps, setSteps] = useState(false);
  if (!install.available) return null;
  return (
    <>
      <button
        className={className}
        onClick={() =>
          install.manual ? setSteps(true) : void install.install()
        }
      >
        <InstallIcon size={18} />
        Install the app
      </button>
      {steps &&
        // on the page itself: inside the lobby panel a fixed box would be held to the panel
        createPortal(
          <div className="save-shade" onClick={() => setSteps(false)}>
            <div
              className="panel save-acct install-steps"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="save-x"
                onClick={() => setSteps(false)}
                aria-label="Close"
              >
                ×
              </button>
              <h3>Put Lumerus on your home screen</h3>
              <ol>
                <li>
                  Tap the <strong>Share</strong> button <ShareIcon /> in your
                  browser.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong>. Lumerus opens from its own icon,
                  without the browser bars.
                </li>
              </ol>
              <button className="btn" onClick={() => setSteps(false)}>
                Got it
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-label="Share"
      style={{ verticalAlign: "-3px" }}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" />
    </svg>
  );
}
