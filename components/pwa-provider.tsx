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
  const prompt = useRef<InstallEvent | null>(null);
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
        const choice = await event.userChoice;
        if (choice.outcome === "accepted") setInstalled(true);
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
        <div className="pwa-update-banner" role="status">
          <span>
            <RefreshCw size={17} />
            <strong>A fresh version is ready.</strong>
          </span>
          <p>Finish or cancel any open form first. Updating reloads the app.</p>
          <div>
            <Button
              size="sm"
              disabled={updateBusy}
              onClick={() => {
                if (!navigator.onLine) {
                  setGuide(true);
                  return;
                }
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
          <DialogTitle>Your money, closer at hand.</DialogTitle>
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
            This remains a local demo: no real authentication, cloud sync or
            backup. Browser storage can still be cleared or evicted.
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
          ? "Offline · local demo"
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
export function OfflineStatus() {
  const { offline } = usePwa();
  return offline ? (
    <div className="offline-status" role="status">
      <WifiOff size={15} />
      <span>
        You’re offline. Demo entries save on this device only — nothing is
        synced.
      </span>
    </div>
  ) : null;
}
export function PwaSettings() {
  const { install, installed, ready, offline } = usePwa();
  return (
    <section className="card settings-card pwa-settings">
      <span className="modal-icon">
        <Smartphone size={25} />
      </span>
      <h2>Small enough to go everywhere.</h2>
      <p className="settings-copy">
        Add raas paisa to your home screen. The public demo shell and your
        browser-local entries can work offline after setup.
      </p>
      <div className="pwa-state-list">
        <span>
          {offline ? <WifiOff size={16} /> : <Wifi size={16} />}{" "}
          {offline ? "Offline" : "Online"}
        </span>
        <span>
          <ShieldCheck size={16} />
          {ready ? "Offline setup ready" : "Offline setup pending"}
        </span>
      </div>
      <p className="settings-copy">
        Installing does not create a backup or a real account. Data belongs to
        this browser profile; private mode, clearing storage or uninstalling may
        remove it.
      </p>
      <Button variant="outline" onClick={install}>
        <Download size={16} />
        {installed ? "Installation information" : "Install raas paisa"}
      </Button>
    </section>
  );
}
