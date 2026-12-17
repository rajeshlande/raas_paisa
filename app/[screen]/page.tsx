import { pageMetadata } from "@/lib/page-metadata";
import { notFound } from "next/navigation";
import FinanceApp from "@/components/finance-app";
export function generateStaticParams() {
  return ["login", "signup", "forgot-password", "dashboard"].map((screen) => ({
    screen,
  }));
}
export default async function Screen({
  params,
}: {
  params: Promise<{ screen: string }>;
}) {
  const { screen } = await params;
  if (!["login", "signup", "forgot-password", "dashboard"].includes(screen))
    notFound();
  return <FinanceApp />;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ screen: string }>;
}) {
  return pageMetadata((await params).screen);
}
