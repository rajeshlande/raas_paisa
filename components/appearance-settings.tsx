"use client";
import { useId, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import {
  Sun,
  Moon,
  Monitor,
  Check,
  Eye,
  Sprout,
  ArrowDownLeft,
  Palette,
} from "lucide-react";
import { COLOUR_OPTIONS } from "@/lib/colour-themes";
import { useColourTheme } from "@/components/theme-provider";
const subscribe = () => () => {};
function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;
export function ThemeMenu() {
  const { theme: savedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const theme = mounted ? savedTheme : "system";
  const Icon =
    OPTIONS.find((option) => option.value === theme)?.icon || Monitor;
  return (
    <label className="theme-menu" title={`Color theme: ${theme || "system"}`}>
      <Icon size={18} aria-hidden="true" />
      <select
        aria-label="Color theme"
        value={theme || "system"}
        onChange={(event) => setTheme(event.target.value)}
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
    </label>
  );
}
export function AppearanceSettings() {
  const { colour, setColour, saveError } = useColourTheme();
  const { theme: savedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const theme = mounted ? savedTheme : "system";
  const id = useId();
  const colourName =
    COLOUR_OPTIONS.find((option) => option.value === colour)?.label ?? "Green";
  const modeName =
    OPTIONS.find((option) => option.value === theme)?.label ?? "System";
  return (
    <section className="card settings-card appearance-settings">
      <header className="settings-section-heading">
        <div>
          <h2>Appearance</h2>
          <p>A familiar ledger. A look that feels like you.</p>
        </div>
        <span className="settings-section-symbol" aria-hidden="true">
          <Palette size={21} />
        </span>
      </header>
      <div className="appearance-layout">
        <div className="appearance-controls">
          <fieldset>
            <legend>Light &amp; dark</legend>
            <p className="setting-description">
              Choose a display mode that feels easy on your eyes.
            </p>
            <div className="theme-options mode-options">
              {OPTIONS.map(({ value, label, icon: Icon }) => (
                <label key={value}>
                  <input
                    name={`theme-${id}`}
                    type="radio"
                    aria-label={label}
                    value={value}
                    checked={(theme || "system") === value}
                    onChange={() => setTheme(value)}
                  />
                  <span className="mode-card">
                    <i
                      className={`mode-thumbnail mode-${value}`}
                      aria-hidden="true"
                    >
                      <i className="mode-mini-sidebar" />
                      <i className="mode-mini-main">
                        <i />
                        <i />
                        <i />
                      </i>
                    </i>
                    <b>
                      <Icon size={16} aria-hidden="true" />
                      {label}
                      <Check
                        className="mode-selected"
                        size={14}
                        aria-hidden="true"
                      />
                    </b>
                    <small>
                      {value === "system"
                        ? "Follow device"
                        : value === "dark"
                          ? "Soft after hours"
                          : "Bright & clear"}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="appearance-hint">
            System follows your device’s light or dark appearance. Your entries
            aren’t changed.
          </p>
          <fieldset className="palette-fieldset">
            <legend>Colour palette</legend>
            <p className="setting-description">
              A little colour, carried through your workspace.
            </p>
            <div className="theme-options colour-options">
              {COLOUR_OPTIONS.map(({ value, label, swatch }) => (
                <label key={value}>
                  <input
                    name={`colour-${id}`}
                    type="radio"
                    aria-label={label}
                    value={value}
                    checked={colour === value}
                    onChange={() => setColour(value)}
                  />
                  <span>
                    <i
                      className="colour-swatch"
                      style={{ background: swatch }}
                      aria-hidden="true"
                    />
                    {label}
                    <Check
                      className="colour-selected"
                      size={15}
                      aria-hidden="true"
                    />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="appearance-hint">
            Green is the original palette. Your choice works with Light, Dark
            and System, and is shared by demo and account screens on this
            device.
          </p>
        </div>
        <aside
          className="appearance-preview"
          aria-label="Appearance example preview"
        >
          <p className="preview-label">
            <Eye size={15} aria-hidden="true" />
            Example preview
          </p>
          <div className="preview-window" aria-hidden="true">
            <div className="preview-brand">
              <Sprout size={17} />
              raas paisa
              <i />
            </div>
            <p>A little clarity, every day.</p>
            <div className="preview-balance">
              <small>Recorded balance</small>
              <strong>
                ₹12,450<span>.00</span>
              </strong>
              <i>All in one place</i>
            </div>
            <div className="preview-entry">
              <i>
                <ArrowDownLeft size={15} />
              </i>
              <div>
                <b>A little saved</b>
                <small>Your everyday progress</small>
              </div>
              <strong>+ ₹500</strong>
            </div>
            <div className="preview-lines">
              <i />
              <i />
            </div>
          </div>
          <strong className="preview-current">
            {colourName} · {modeName}
          </strong>
          <p className="preview-disclaimer">
            Illustration only. Your financial data isn’t used.
          </p>
        </aside>
      </div>
      <footer className="appearance-footer">
        <Check size={15} aria-hidden="true" />
        Applies immediately. No financial records are changed.
      </footer>
      {saveError && (
        <p className="appearance-hint" role="status">
          Your browser blocked saving this preference. The colour is applied for
          now, but may reset when you reload.
        </p>
      )}
    </section>
  );
}
