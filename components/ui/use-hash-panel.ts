"use client";
import { useRef, useSyncExternalStore } from "react";
const hash = () => location.hash;
const serverHash = () => "";
function subscribe(changed: () => void) {
  addEventListener("hashchange", changed);
  addEventListener("popstate", changed);
  return () => {
    removeEventListener("hashchange", changed);
    removeEventListener("popstate", changed);
  };
}
/** Allowlisted UI destinations only; URL is the single source of panel state. */
export function useHashPanel<T extends string>(
  base: string,
  allowed: readonly T[],
  fallback: T,
) {
  const current = useSyncExternalStore(subscribe, hash, serverHash);
  const lastPanel = useRef(fallback);
  const value = current.split("/")[base.split("/").length] ?? "";
  let panel =
    current.startsWith(`#${base}/`) && allowed.includes(value as T)
      ? (value as T)
      : fallback;
  // Financial screens retain ownership of their private, in-memory draft routes.
  if (base === "account") {
    if (/^#account-wealth(?:\/|$)/.test(current)) panel = "wealth" as T;
    if (/^#account-budgets(?:\/|$)/.test(current)) panel = "budgets" as T;
    if (/^#account-loans(?:\/|$)/.test(current)) panel = "loans" as T;
    if (/^#(?:add|edit)-transaction$/.test(current)) panel = lastPanel.current;
  }
  lastPanel.current = panel;
  const navigate = (next: T) => {
    if (!allowed.includes(next)) return;
    const destination = `#${base}/${next}`;
    if (location.hash === destination) return;
    // Native same-document history avoids competing framework canonical-URL writes.
    // It emits real popstate/hashchange events and stores no financial state.
    location.hash = destination;
  };
  return [panel, navigate] as const;
}
