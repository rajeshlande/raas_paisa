import { notFound, redirect } from "next/navigation";
const accountRoutes: Record<string, string> = {
  login: "/account/login",
  signup: "/account/signup",
  "forgot-password": "/account/forgot-password",
  dashboard: "/account",
};
export function generateStaticParams() {
  return Object.keys(accountRoutes).map((screen) => ({ screen }));
}
export default async function Screen({
  params,
}: {
  params: Promise<{ screen: string }>;
}) {
  const { screen } = await params;
  const destination = Object.hasOwn(accountRoutes, screen)
    ? accountRoutes[screen]
    : null;
  if (!destination) notFound();
  redirect(destination);
}
