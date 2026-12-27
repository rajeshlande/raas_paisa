"use client";
import "./configuration-workspace.css";
import "./settings-workspace.css";
import { type ReactNode } from "react";
import { useHashPanel } from "./ui/use-hash-panel";
import dynamic from "next/dynamic";
import {
  Palette,
  Settings2,
  Info,
  ShieldCheck,
  ArrowRight,
  ChevronRight,
  LockKeyhole,
} from "lucide-react";
import { AppearanceSettings } from "./appearance-settings";
import { Button } from "./ui/button";
const About = dynamic(() => import("./about-app").then((m) => m.AboutApp), {
  loading: () => <p role="status">Opening app information…</p>,
});
const sections = [
  {
    id: "appearance",
    label: "Appearance",
    hint: "Light, dark or system",
    icon: Palette,
  },
  {
    id: "data",
    label: "App & data",
    hint: "Workspace, install & data safety",
    icon: Settings2,
  },
  { id: "about", label: "About", hint: "Version & release notes", icon: Info },
] as const;
export default function SettingsWorkspace({
  appData,
  account = false,
  onConfigure,
}: {
  appData: ReactNode;
  account?: boolean;
  onConfigure: () => void;
}) {
  const [section, setSection] = useHashPanel(
    account ? "account/settings" : "settings",
    ["appearance", "data", "about"] as const,
    "appearance",
  );
  const current = sections.find((item) => item.id === section)!;
  return (
    <section className="settings-hub" aria-label="App settings">
      <header className="hub-heading settings-heading">
        <div className="settings-title">
          <span className="settings-title-icon" aria-hidden="true">
            <Settings2 size={25} />
          </span>
          <div>
            <p className="eyebrow">YOUR POCKET LEDGER</p>
            <h2>Settings</h2>
            <p>A comfortable space for the way you keep track.</p>
          </div>
        </div>
        <span className="hub-storage">
          <ShieldCheck size={16} aria-hidden="true" />
          {account ? "Account · online saves" : "Demo · this browser only"}
        </span>
      </header>
      <div className="hub-layout settings-shell">
        <aside className="settings-sidebar">
          <p className="settings-nav-label">PREFERENCES</p>
          <nav className="hub-navigation" aria-label="Settings sections">
            {sections.map(({ id, label, hint, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={section === id}
                aria-controls="settings-section-panel"
                onClick={() => setSection(id)}
              >
                <span className="settings-nav-icon">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span className="settings-nav-copy">
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </span>
                <ChevronRight
                  className="settings-nav-arrow"
                  size={16}
                  aria-hidden="true"
                />
              </button>
            ))}
          </nav>
          <div className="settings-config">
            <h3>Your lists, organised.</h3>
            <p>
              Payment methods and categories have their own home in
              Configuration.
            </p>
            <Button variant="outline" onClick={onConfigure}>
              Open app configuration
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </aside>
        <div
          className="hub-content"
          id="settings-section-panel"
          role="region"
          aria-label={`${current.label} settings`}
          key={section}
        >
          {section === "appearance" ? (
            <AppearanceSettings />
          ) : section === "about" ? (
            <About />
          ) : (
            appData
          )}
        </div>
      </div>
      <footer className="hub-fixed-defaults">
        <LockKeyhole size={15} aria-hidden="true" />
        <p>
          Preferences change how the app looks, not your financial records.
          Payment methods and categories are managed separately in
          Configuration.
        </p>
      </footer>
    </section>
  );
}
