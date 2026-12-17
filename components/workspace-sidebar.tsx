"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
const KEY = "raas_paisa_demo_sidebar_collapsed_v1";
type SidebarContext = {
  state: { collapsed: boolean };
  actions: { toggle: () => void };
};
const Context = createContext<SidebarContext | null>(null);
function useSidebar() {
  const value = useContext(Context);
  if (!value) throw new Error("WorkspaceSidebar requires its provider.");
  return value;
}
function Provider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return (
        typeof window !== "undefined" && localStorage.getItem(KEY) === "true"
      );
    } catch {
      return false;
    }
  });
  function toggle() {
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem(KEY, String(next));
      } catch {
        /* A display preference must never block finance workflows. */
      }
      return next;
    });
  }
  return (
    <Context.Provider value={{ state: { collapsed }, actions: { toggle } }}>
      {children}
    </Context.Provider>
  );
}
function Shell({ children }: { children: ReactNode }) {
  const { state } = useSidebar();
  return (
    <div
      className={`app-shell ${state.collapsed ? "is-sidebar-collapsed" : ""}`}
    >
      {children}
    </div>
  );
}
function Desktop({ children }: { children: ReactNode }) {
  return (
    <aside className="sidebar" id="desktop-workspace-sidebar">
      {children}
    </aside>
  );
}
function Toggle() {
  const { state, actions } = useSidebar();
  return (
    <button
      type="button"
      className="icon-button sidebar-collapse"
      aria-label={state.collapsed ? "Expand sidebar" : "Collapse sidebar"}
      aria-expanded={!state.collapsed}
      aria-controls="desktop-workspace-sidebar"
      onClick={actions.toggle}
    >
      {state.collapsed ? (
        <PanelLeftOpen size={19} aria-hidden="true" />
      ) : (
        <PanelLeftClose size={19} aria-hidden="true" />
      )}
    </button>
  );
}
export const WorkspaceSidebar = { Provider, Shell, Desktop, Toggle };
