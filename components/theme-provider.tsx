"use client";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { ThemeProvider as NextThemeProvider, useTheme } from "next-themes";
import {
  applyColour,
  COLOUR_BOOTSTRAP,
  COLOUR_STORAGE_KEY,
  MODE_STORAGE_KEY,
  normaliseColour,
  type ColourTheme,
} from "@/lib/colour-themes";
export const THEME_STORAGE_KEY = MODE_STORAGE_KEY;
const COLOUR_EVENT = "raas-paisa-colour-change";
const ColourContext = createContext({
  colour: "green" as ColourTheme,
  setColour: (_colour: ColourTheme) => {},
  saveError: false,
});
export const useColourTheme = () => useContext(ColourContext);
const serverColour = () => "green" as ColourTheme;
const currentColour = () =>
  normaliseColour(document.documentElement.dataset.colour);
function subscribeColour(listener: () => void) {
  // Another tab may have saved after bootstrap but before hydration attached
  // this listener. Reconcile once on subscription without writing storage.
  try {
    applyColour(
      normaliseColour(localStorage.getItem(COLOUR_STORAGE_KEY)),
      document.documentElement.dataset.theme === "dark",
    );
  } catch {
    /* Keep the bootstrapped/in-memory colour when reads are denied. */
  }
  const storage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== COLOUR_STORAGE_KEY) return;
    try {
      if (event.storageArea && event.storageArea !== window.localStorage)
        return;
    } catch {
      return;
    }
    applyColour(
      normaliseColour(event.newValue),
      document.documentElement.dataset.theme === "dark",
    );
    listener();
  };
  window.addEventListener(COLOUR_EVENT, listener);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(COLOUR_EVENT, listener);
    window.removeEventListener("storage", storage);
  };
}
function ColourProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  const colour = useSyncExternalStore(
    subscribeColour,
    currentColour,
    serverColour,
  );
  const [saveError, setSaveError] = useState(false);
  useLayoutEffect(() => {
    // The hydration snapshot is Green on the server. Read the bootstrapped
    // root here so its saved colour is not overwritten before subscription.
    if (resolvedTheme) applyColour(currentColour(), resolvedTheme === "dark");
  }, [colour, resolvedTheme]);
  function setColour(value: ColourTheme) {
    const next = normaliseColour(value);
    applyColour(next, document.documentElement.dataset.theme === "dark");
    try {
      localStorage.setItem(COLOUR_STORAGE_KEY, next);
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
    window.dispatchEvent(new Event(COLOUR_EVENT));
  }
  return (
    <ColourContext.Provider value={{ colour, setColour, saveError }}>
      {children}
    </ColourContext.Provider>
  );
}
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: COLOUR_BOOTSTRAP }} />
      <NextThemeProvider
        attribute="data-theme"
        storageKey={THEME_STORAGE_KEY}
        defaultTheme="system"
        enableSystem
        enableColorScheme
        disableTransitionOnChange
      >
        <ColourProvider>{children}</ColourProvider>
      </NextThemeProvider>
    </>
  );
}
