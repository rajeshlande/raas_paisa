"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
export type Command = {
  id: string;
  label: string;
  keywords: string;
  group: "Navigation" | "Actions";
  run: () => void;
};
export default function CommandPalette({ commands }: { commands: Command[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<Command | null>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !e.altKey
      ) {
        if (
          document.querySelector(
            '[role="dialog"], [data-transaction-screen], [data-entry-screen]',
          )
        )
          return;
        e.preventDefault();
        setQuery("");
        setActive(0);
        setOpen(true);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (text: string) => {
      let i = 0;
      for (const char of text.toLowerCase()) if (char === q[i]) i++;
      return i === q.length;
    };
    return commands
      .filter((c) => !q || match(c.label + " " + c.keywords))
      .sort(
        (a, b) =>
          Number(b.label.toLowerCase().startsWith(q)) -
            Number(a.label.toLowerCase().startsWith(q)) ||
          (recent.includes(b.id) ? 5 - recent.indexOf(b.id) : 0) -
            (recent.includes(a.id) ? 5 - recent.indexOf(a.id) : 0),
      );
  }, [commands, query, recent]);
  useEffect(() => {
    if (!open) return;
    const id = results[Math.min(active, Math.max(0, results.length - 1))]?.id;
    if (id)
      document
        .getElementById(`command-${id}`)
        ?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [active, query, open, results]);
  function choose(command: Command) {
    setRecent((ids) =>
      [command.id, ...ids.filter((id) => id !== command.id)].slice(0, 5),
    );
    pending.current = command;
    setOpen(false);
  }
  return (
    <>
      <button
        ref={trigger}
        className="command-trigger"
        onClick={() => {
          setQuery("");
          setActive(0);
          setOpen(true);
        }}
        aria-label="Search pages and actions"
        aria-keyshortcuts="Control+k Meta+k"
      >
        <Search size={17} />
        <span>Jump to…</span>
        <kbd>⌘ / Ctrl K</kbd>
      </button>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (v) {
            setQuery("");
            setActive(0);
          }
        }}
      >
        <DialogContent
          className="command-dialog"
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            trigger.current?.focus();
            const selected = pending.current;
            pending.current = null;
            if (selected) requestAnimationFrame(() => selected.run());
          }}
        >
          <DialogTitle>Where would you like to go?</DialogTitle>
          <DialogDescription>
            Find a page or action. Use arrow keys and Enter to choose.
          </DialogDescription>
          <div className="command-search">
            <Search size={20} />
            <input
              autoFocus
              role="combobox"
              aria-label="Search pages and actions"
              aria-expanded="true"
              aria-controls="command-results"
              aria-autocomplete="list"
              aria-activedescendant={
                results.length
                  ? `command-${results[Math.min(active, results.length - 1)].id}`
                  : undefined
              }
              value={query}
              placeholder="Try transactions, categories, or add…"
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((i) =>
                    results.length
                      ? (i +
                          (e.key === "ArrowDown" ? 1 : -1) +
                          results.length) %
                        results.length
                      : 0,
                  );
                }
                if (e.key === "Enter" && results.length) {
                  e.preventDefault();
                  choose(results[Math.min(active, results.length - 1)]);
                }
              }}
            />
          </div>
          <p className="sr-only" role="status">
            {results.length} results
          </p>
          <div
            id="command-results"
            role="listbox"
            aria-label="Pages and actions"
          >
            {results.map((c, i) => (
              <div
                key={c.id}
                id={`command-${c.id}`}
                role="option"
                aria-selected={i === active}
                className={`command-option ${i === active ? "is-active" : ""}`}
                onPointerMove={() => setActive(i)}
                onClick={() => choose(c)}
              >
                <span>
                  <small>
                    {!query && recent.includes(c.id) ? "Recent" : c.group}
                  </small>
                  <strong>{c.label}</strong>
                </span>
                <ArrowRight size={17} />
              </div>
            ))}
          </div>
          {!results.length && (
            <p className="command-no-results">
              No matching actions. Try “income”, “settings” or “add”.
            </p>
          )}
          <div className="command-hints">
            <span>↑ ↓ move · Enter choose</span>
            <span>Esc close</span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
