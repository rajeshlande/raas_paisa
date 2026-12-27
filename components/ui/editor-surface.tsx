"use client";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ArrowLeft } from "lucide-react";
import Brand from "@/components/brand";
import { Button } from "./button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "./dialog";
import "./editor-surface.css";

const ScreenContext = createContext(false);

/** Entry forms use a separate document-flow screen; confirmations stay modal. */
export function EditorSurface({
  open,
  screen,
  busy = false,
  manageHistory = true,
  onOpenChange,
  children,
}: {
  open: boolean;
  screen: boolean;
  busy?: boolean;
  manageHistory?: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <ScreenContext.Provider value={screen}>
      {screen ? (
        open && (
          <EntryScreen
            busy={busy}
            manageHistory={manageHistory}
            onClose={() => onOpenChange(false)}
          >
            {children}
          </EntryScreen>
        )
      ) : (
        <Dialog open={open} onOpenChange={onOpenChange}>
          {children}
        </Dialog>
      )}
    </ScreenContext.Provider>
  );
}

function EntryScreen({
  children,
  busy,
  manageHistory,
  onClose,
}: {
  children: ReactNode;
  busy: boolean;
  manageHistory: boolean;
  onClose: () => void;
}) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const latest = useRef({ busy, onClose });
  latest.current = { busy, onClose };
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const scrollY = window.scrollY;
    const title = document.title;
    const root = document.createElement("div");
    root.dataset.entryScreenHost = "";
    // Keep the workspace mounted (including its draft/write state), but remove
    // its controls and landmarks from both layout and keyboard navigation.
    const siblings = Array.from(document.body.children).filter(
      (node): node is HTMLElement => node instanceof HTMLElement,
    );
    const previous = siblings.map((node) => ({
      node,
      display: node.style.getPropertyValue("display"),
      priority: node.style.getPropertyPriority("display"),
      inert: node.inert,
    }));
    document.body.append(root);
    for (const { node } of previous) {
      node.inert = true;
      node.style.setProperty("display", "none", "important");
    }
    setHost(root);
    const state = history.state;
    const marker = crypto.randomUUID();
    const url = `${location.pathname}${location.search}${location.hash}/entry`;
    if (manageHistory)
      history.pushState({ ...state, raasEntryScreen: marker }, "", url);
    const pop = () => {
      if (!manageHistory || history.state?.raasEntryScreen === marker) return;
      if (latest.current.busy) {
        history.pushState({ ...state, raasEntryScreen: marker }, "", url);
        return;
      }
      latest.current.onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        latest.current.busy
      )
        return;
      event.preventDefault();
      latest.current.onClose();
    };
    const before = (event: BeforeUnloadEvent) => {
      if (
        latest.current.busy ||
        root.querySelector('[data-unsaved-draft="true"]')
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", escape);
    window.addEventListener("beforeunload", before);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("beforeunload", before);
      if (manageHistory && history.state?.raasEntryScreen === marker)
        history.back();
      root.remove();
      for (const { node, display, priority, inert } of previous) {
        node.inert = inert;
        if (display) node.style.setProperty("display", display, priority);
        else node.style.removeProperty("display");
      }
      document.title = title;
      requestAnimationFrame(() => {
        if (opener instanceof HTMLElement && opener.isConnected)
          opener.focus({ preventScroll: true });
        window.scrollTo({ top: scrollY, behavior: "instant" });
      });
    };
  }, [manageHistory]);
  useLayoutEffect(() => {
    if (!host) return;
    const heading = host.querySelector("h1");
    document.title = `${heading?.textContent ?? "Edit"} | raas paisa`;
    heading?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [host]);
  if (!host) return null;
  return createPortal(
    <div className="entry-screen" data-entry-screen>
      <header className="entry-screen-header">
        <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
          <ArrowLeft size={18} aria-hidden="true" /> Back
        </Button>
        <Brand />
      </header>
      <main className="entry-screen-main" aria-labelledby="entry-screen-title">
        {children}
      </main>
    </div>,
    host,
  );
}

export function EditorContent(props: ComponentProps<typeof DialogContent>) {
  const screen = useContext(ScreenContext);
  if (!screen) return <DialogContent {...props} />;
  return (
    <div className={`entry-screen-card ${props.className ?? ""}`}>
      {props.children}
    </div>
  );
}
export function EditorTitle({ children }: { children: ReactNode }) {
  return useContext(ScreenContext) ? (
    <h1 id="entry-screen-title" tabIndex={-1}>
      {children}
    </h1>
  ) : (
    <DialogTitle>{children}</DialogTitle>
  );
}
export function EditorDescription({ children }: { children: ReactNode }) {
  return useContext(ScreenContext) ? (
    <p className="entry-screen-description">{children}</p>
  ) : (
    <DialogDescription>{children}</DialogDescription>
  );
}
