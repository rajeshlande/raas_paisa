"use client";
import { useId, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon, Monitor } from "lucide-react";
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
  const { theme: savedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const theme = mounted ? savedTheme : "system";
  const id = useId();
  return (
    <section className="card settings-card appearance-settings">
      <h2>Appearance</h2>
      <p>Choose a comfortable view. This preference is saved on this device.</p>
      <fieldset>
        <legend>Color theme</legend>
        <div className="theme-options">
          {OPTIONS.map(({ value, label, icon: Icon }) => (
            <label key={value}>
              <input
                name={`theme-${id}`}
                type="radio"
                value={value}
                checked={(theme || "system") === value}
                onChange={() => setTheme(value)}
              />
              <span>
                <Icon size={19} aria-hidden="true" />
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="appearance-hint">
        System follows your device’s light or dark appearance. Your entries
        aren’t changed.
      </p>
    </section>
  );
}
