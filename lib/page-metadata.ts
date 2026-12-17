import type { Metadata } from "next";
const pages: Record<string, { title: string; description: string }> = {
  login: {
    title: "Demo login | raas paisa",
    description:
      "Explore the raas paisa income and expense demo. Try a calmer way to track INR entries, manage categories and see your monthly picture in one place.",
  },
  signup: {
    title: "Create a demo workspace | raas paisa",
    description:
      "Start a browser-local raas paisa demo workspace. Explore income, expenses and categories with fictional details. No real account or bank connection is created.",
  },
  "forgot-password": {
    title: "Password reset preview | raas paisa",
    description:
      "Preview the raas paisa password reset experience. This is simulated authentication: no reset emails are sent and no real account passwords are changed.",
  },
  dashboard: {
    title: "Overview | raas paisa",
    description:
      "View your raas paisa demo income, expenses and monthly summaries. Add fictional entries, configure categories and export a copy from this browser-local workspace.",
  },
};
export function pageMetadata(screen: string): Metadata {
  const page = pages[screen];
  if (!page) return {};
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  let base: URL | undefined;
  try {
    if (origin && new URL(origin).protocol === "https:") base = new URL(origin);
  } catch {}
  return {
    ...page,
    robots: { index: false, follow: false },
    ...(base
      ? {
          metadataBase: base,
          alternates: { canonical: `/${screen}` },
          openGraph: {
            ...page,
            type: "website",
            siteName: "raas paisa",
            url: `/${screen}`,
            images: [
              {
                url: "/og-image.png",
                width: 1200,
                height: 630,
                alt: "raas paisa — your money, a little clearer. Browser-local demo.",
              },
            ],
          },
          twitter: {
            card: "summary_large_image",
            ...page,
            images: ["/og-image.png"],
          },
        }
      : {}),
  };
}
