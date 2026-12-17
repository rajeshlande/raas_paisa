"use client";
import { useEffect, type ReactNode } from "react";
import { ThemeProvider as NextThemeProvider, useTheme } from "next-themes";
export const THEME_STORAGE_KEY = "raas_paisa_theme_v1";
function ThemeChrome() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => {
        meta.content = resolvedTheme === "dark" ? "#101a16" : "#f8faf8";
      });
  }, [resolvedTheme]);
  return null;
}
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemeProvider
      attribute="data-theme"
      storageKey={THEME_STORAGE_KEY}
      defaultTheme="system"
      enableSystem
      enableColorScheme
      disableTransitionOnChange
    >
      <ThemeChrome />
      {children}
    </NextThemeProvider>
  );
}
