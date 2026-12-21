import { ThemeProvider } from "@/components/theme-provider";
import { PwaProvider } from "@/components/pwa-provider";
import type { Metadata, Viewport } from "next";
import "./design-tokens.css";
import "./globals.css";
import "./mobile-first.css";
import "./ledger-system.css";
export const metadata: Metadata = {
  title: "raas paisa — a clearer picture of your money",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  applicationName: "raas paisa",
  appleWebApp: {
    capable: true,
    title: "raas paisa",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  description:
    "A simple, thoughtful income and expense tracker. Interactive local demo.",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#176b52",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <PwaProvider>{children}</PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
