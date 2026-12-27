"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  Download,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type PwaState = {
  offline: boolean;
  installed: boolean;
  ready: boolean;
  install: () => void;
};
const Context = createContext<PwaState>({
  offline: false,
  installed: false,
  ready: false,
  install: () => {},
});
export const usePwa = () => useContext(Context);
export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [offline, setOffline] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ready, setReady] = useState(false);
  const [guide, setGuide] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [updateError, setUpdateError] = useState("");
  const prompt = useRef<InstallEvent | null>(null);
  const banner = useRef<HTMLDivElement | null>(null);
  // Only transient edit markers: never copy field values into storage or caches.
  useEffect(() => {
    const mark = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        event.type === "click" &&
        !target.closest('[role="option"], .type-picker button')
      )
        return;
      target
        .closest("form[data-protect-draft]")
        ?.setAttribute("data-unsaved-draft", "true");
    };
    document.addEventListener("input", mark, true);
    document.addEventListener("change", mark, true);
    document.addEventListener("click", mark, true);
    return () => {
      document.removeEventListener("input", mark, true);
      document.removeEventListener("change", mark, true);
      document.removeEventListener("click", mark, true);
    };
  }, []);
  const hasEditedForm = () =>
    !!document.querySelector('form[data-unsaved-draft="true"]');

  useEffect(() => {
    if (!waiting || dismissed || !banner.current) return;
    const element = banner.current;
    const root = document.documentElement;
    const measure = () =>
      root.style.setProperty(
        "--pwa-update-clearance",
        `${element.getBoundingClientRect().height + 12}px`,
      );
    measure();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null;
    observer?.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty("--pwa-update-clearance");
    };
  }, [waiting, dismissed]);
  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const check = () =>
      setInstalled(
        media.matches ||
          !!(navigator as Navigator & { standalone?: boolean }).standalone,
      );
    const network = () => setOffline(!navigator.onLine);
    check();
    network();
    media.addEventListener("change", check);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    const before = (event: Event) => {
      event.preventDefault();
      prompt.current = event as InstallEvent;
    };
    const complete = () => {
      setInstalled(true);
      prompt.current = null;
    };
    window.addEventListener("beforeinstallprompt", before);
    window.addEventListener("appinstalled", complete);
    let disposed = false;
    let reloading = false;
    const controller = () => {
      if (reloading) return;
      if (updateBusyRef.current) {
        if (hasEditedForm()) {
          updateBusyRef.current = false;
          setUpdateBusy(false);
          setUpdateError(
            "Save or cancel your edited form before updating. Your inputs are kept.",
          );
          return;
        }
        reloading = true;
        window.location.reload();
      }
    };
    navigator.serviceWorker?.addEventListener("controllerchange", controller);
    if (
      process.env.NODE_ENV === "production" &&
      "serviceWorker" in navigator &&
      window.isSecureContext
    ) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          if (disposed) return;
          if (reg.waiting) setWaiting(reg.waiting);
          reg.addEventListener("updatefound", () => {
            const worker = reg.installing;
            worker?.addEventListener("statechange", () => {
              if (
                !disposed &&
                worker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setWaiting(worker);
                setDismissed(false);
              }
            });
          });
          navigator.serviceWorker.ready.then(() => {
            if (!disposed) setReady(true);
          });
        })
        .catch(() => {
          if (!disposed) setReady(false);
        });
    }
    return () => {
      disposed = true;
      media.removeEventListener("change", check);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      window.removeEventListener("beforeinstallprompt", before);
      window.removeEventListener("appinstalled", complete);
      navigator.serviceWorker?.removeEventListener(
        "controllerchange",
        controller,
      );
    };
  }, []);
  const updateBusyRef = useRef(false);
  async function install() {
    if (prompt.current) {
      const event = prompt.current;
      prompt.current = null;
      try {
        await event.prompt();
        await event.userChoice;
        // Acceptance is not proof of installation. appinstalled or standalone
        // detection is authoritative; a dismissed prompt can use menu help.
      } catch {
        setGuide(true);
      }
    } else setGuide(true);
  }
  return (
    <Context.Provider
      value={{
        offline,
        installed,
        ready,
        install: () => {
          void install();
        },
      }}
    >
      {children}
      {waiting && !dismissed && (
        <div ref={banner} className="pwa-update-banner" role="status">
          <span>
            <RefreshCw size={17} />
            <strong>A fresh version is ready.</strong>
          </span>
          <p>Finish or cancel any open form first. Updating reloads the app.</p>
          {updateError && <p role="alert">{updateError}</p>}
          <div>
            <Button
              size="sm"
              disabled={updateBusy}
              onClick={() => {
                if (!navigator.onLine) {
                  setUpdateError(
                    "Reconnect to update. Your current version stays open.",
                  );
                  return;
                }
                if (hasEditedForm()) {
                  setUpdateError(
                    "Save or cancel your edited form before updating. Your inputs are kept.",
                  );
                  return;
                }
                if (waiting.state === "activated") {
                  window.location.reload();
                  return;
                }
                setUpdateError("");
                setUpdateBusy(true);
                updateBusyRef.current = true;
                waiting.postMessage({ type: "ACTIVATE_UPDATE" });
              }}
            >
              {updateBusy ? "Updating…" : "Update app"}
            </Button>
            <button
              className="icon-button"
              aria-label="Dismiss update"
              onClick={() => setDismissed(true)}
            >
              <X size={17} />
            </button>
          </div>
        </div>
      )}
      <Dialog open={guide} onOpenChange={setGuide}>
        <DialogContent>
          <span className="modal-icon">
            <Smartphone size={25} />
          </span>
          <DialogTitle>Install your pocket ledger</DialogTitle>
          <DialogDescription>
            Install raas paisa for an app-like window and home-screen access.
          </DialogDescription>
          <ol className="help-list">
            <li>
              <strong>Android · Chrome or Edge</strong>Open the browser menu and
              choose “Install app” or “Add to Home screen”.
            </li>
            <li>
              <strong>iPhone · Safari</strong>Tap Share, then “Add to Home
              Screen”, and turn on “Open as Web App” if offered.
            </li>
            <li>
              <strong>Desktop · Chrome or Edge</strong>Use the install icon in
              the address bar or your browser’s install menu.
            </li>
          </ol>
          <div className="notice">
            {ready
              ? "Offline setup is ready for this browser."
              : "Open the app online and allow its offline setup to finish first."}{" "}
            If viewing inside an embedded preview, open it in its own browser
            tab. Installation support depends on your browser and requires HTTPS
            (or localhost).
          </div>
          <p className="settings-copy">
            The account workspace requires internet access. Signing in and
            saving changes need a connection. Existing browser-local entries are
            not imported automatically. Account pages and financial responses
            are never stored in the offline cache.
          </p>
          <Button className="full-width" onClick={() => setGuide(false)}>
            Got it
          </Button>
        </DialogContent>
      </Dialog>
    </Context.Provider>
  );
}
export function PwaControl() {
  const { install, installed, offline } = usePwa();
  return (
    <button
      className={`pwa-install-control ${offline ? "is-offline" : ""}`}
      onClick={install}
      aria-label={
        installed ? "App installation information" : "Install raas paisa"
      }
      title={
        offline
          ? "Offline · account connection unavailable"
          : installed
            ? "Installed app"
            : "Install app"
      }
    >
      {offline ? <WifiOff size={17} /> : <Download size={17} />}
      <span>
        {offline ? "Offline" : installed ? "Installed" : "Install app"}
      </span>
    </button>
  );
}
export function OfflineStatus({ account = false }: { account?: boolean }) {
  const { offline } = usePwa();
  return offline ? (
    <div className="offline-status" role="status">
      <WifiOff size={15} />
      <span>
        {account
          ? "You’re offline. Account data needs a connection. Changes are not queued for sync."
          : "You’re offline. Demo entries save on this device only — nothing is synced."}
      </span>
    </div>
  ) : null;
}
export function PwaSettings({ account = false }: { account?: boolean }) {
  const { install, installed, ready, offline } = usePwa();
  return (
    <section className="card settings-card pwa-settings">
      <span className="modal-icon">
        <Smartphone size={25} />
      </span>
      <h2>Your ledger, on your home screen</h2>
      <p className="settings-copy">
        {account
          ? "Keep raas paisa close with a home-screen shortcut. Account data stays online; opening and changing financial records requires a connection."
          : "Add raas paisa to your home screen. The public demo shell and your browser-local entries can work offline after setup."}
      </p>
      <div className="pwa-state-list">
        <span>
          {offline ? <WifiOff size={16} /> : <Wifi size={16} />}{" "}
          {offline ? "Offline" : "Online"}
        </span>
        <span>
          <ShieldCheck size={16} />
          {account
            ? "Account data stays online"
            : ready
              ? "Offline setup ready"
              : "Offline setup pending"}
        </span>
      </div>
      <p className="settings-copy">
        {account
          ? "Installing does not create an account backup or enable offline financial access. Account writes are never queued offline. Browser-local recovery exports and sample resets do not back up your account."
          : "Installing does not create a backup or a real account. Data belongs to this browser profile; private mode, clearing storage or uninstalling may remove it."}
      </p>
      <Button variant="outline" onClick={install}>
        <Download size={16} />
        {installed ? "Installation information" : "Install raas paisa"}
      </Button>
    </section>
  );
}
