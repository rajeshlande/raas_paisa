"use client";
import "./configuration-workspace.css";
import { type ReactNode } from "react";
import { useHashPanel } from "./ui/use-hash-panel";
import dynamic from "next/dynamic";
import {
  Palette,
  Settings2,
  Info,
  ShieldCheck,
  ArrowRight,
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
      <header className="hub-heading">
        <div>
          <p className="eyebrow">MAKE IT YOURS</p>
          <h2>Your app, your preferences.</h2>
          <p>
            Choose your appearance, manage app and data settings, or check
            version and release information.
          </p>
        </div>
        <span className="hub-storage">
          <ShieldCheck size={16} aria-hidden="true" />
          {account ? "Account · online saves" : "Demo · this browser only"}
        </span>
        <Button variant="outline" onClick={onConfigure}>
          Open app configuration
          <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </header>
      <div className="hub-layout">
        <nav className="hub-navigation" aria-label="Settings sections">
          {sections.map(({ id, label, hint, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={section === id}
              onClick={() => setSection(id)}
            >
              <Icon size={20} aria-hidden="true" />
              <span>
                <strong>{label}</strong>
                <small>{hint}</small>
              </span>
            </button>
          ))}
        </nav>
        <div
          className="hub-content"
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
        <p>
          Payment methods and categories are managed separately in
          Configuration.
        </p>
      </footer>
    </section>
  );
}
