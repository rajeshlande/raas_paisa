import Link from "next/link";
import Brand from "@/components/brand";
export default function NotFound() {
  return (
    <div className="recovery-page">
      <header>
        <Link href="/login" aria-label="raas paisa home">
          <Brand />
        </Link>
        <nav aria-label="Recovery">
          <Link href="/login">Demo login</Link>
          <Link href="/dashboard">Dashboard</Link>
        </nav>
      </header>
      <main>
        <span className="recovery-code">404 · A SMALL DETOUR</span>
        <h1>We can’t find that page.</h1>
        <p>
          The link may have moved or the address may be incomplete. Your saved
          demo entries haven’t been changed.
        </p>
        <div className="recovery-links">
          <Link href="/dashboard">Go to dashboard</Link>
          <Link href="/login">Back to demo login</Link>
          <Link href="/signup">Create a demo workspace</Link>
        </div>
      </main>
      <footer>
        <span>© 2026 raas paisa</span>
        <span>Browser-local demo · no bank connection</span>
      </footer>
    </div>
  );
}
