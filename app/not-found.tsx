import Link from "next/link";
import Brand from "@/components/brand";
export default function NotFound() {
  return (
    <div className="recovery-page">
      <header>
        <Link href="/account/login" aria-label="raas paisa home">
          <Brand />
        </Link>
        <nav aria-label="Recovery">
          <Link href="/account/login">Sign in</Link>
          <Link href="/account">Dashboard</Link>
        </nav>
      </header>
      <main>
        <span className="recovery-code">404 · A SMALL DETOUR</span>
        <h1>We can’t find that page.</h1>
        <p>
          The link may have moved or the address may be incomplete. Your saved
          entries haven’t been changed.
        </p>
        <div className="recovery-links">
          <Link href="/account">Go to account</Link>
          <Link href="/account/login">Back to sign in</Link>
          <Link href="/account/signup">Create an account</Link>
        </div>
      </main>
      <footer>
        <span>© 2026 raas paisa</span>
        <span>Online account · no bank connection</span>
      </footer>
    </div>
  );
}
