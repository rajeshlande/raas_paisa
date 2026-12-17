"use client";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Toaster, toast } from "sonner";
import Brand from "@/components/brand";
import { WorkspaceLoading } from "@/components/ui/feedback";
import Auth from "@/components/auth-screen";
import type { Viewer } from "@/lib/viewer";
const Dashboard = dynamic(() => import("@/components/dashboard"), {
  loading: () => <WorkspaceLoading />,
});
export default function FinanceApp() {
  const { resolvedTheme } = useTheme();
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = matchMedia("(max-width: 700px)");
    const change = () => setMobile(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  return (
    <>
      <App />
      <Toaster
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        position={mobile ? "top-center" : "bottom-right"}
        duration={5000}
        visibleToasts={3}
        mobileOffset={{
          top: "calc(76px + env(safe-area-inset-top))",
          left: "16px",
          right: "16px",
        }}
        richColors
        closeButton
      />
    </>
  );
}
function App() {
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem("raas_paisa_demo_session");
      if (stored) {
        const value = JSON.parse(stored);
        if (typeof value.name === "string" && typeof value.email === "string")
          setViewer(value);
      }
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    if (!viewer && pathname === "/dashboard") router.replace("/login");
    if (pathname === "/") router.replace(viewer ? "/dashboard" : "/login");
  }, [ready, viewer, pathname, router]);
  function login(next: Viewer) {
    try {
      sessionStorage.setItem("raas_paisa_demo_session", JSON.stringify(next));
    } catch {
      toast.info(
        "Session storage unavailable. This preview lasts until reload.",
      );
    }
    setViewer(next);
    router.push("/dashboard");
  }
  function logout() {
    try {
      sessionStorage.removeItem("raas_paisa_demo_session");
    } catch {}
    setViewer(null);
    router.push("/login");
  }
  if (!ready && (pathname === "/dashboard" || pathname === "/"))
    return (
      <div className="loading-screen">
        <Brand />
        <span className="loading-line" />
      </div>
    );
  return viewer && pathname === "/dashboard" ? (
    <Dashboard viewer={viewer} logout={logout} />
  ) : (
    <Auth
      mode={
        pathname === "/signup"
          ? "signup"
          : pathname === "/forgot-password"
            ? "forgot"
            : "login"
      }
      login={login}
    />
  );
}
