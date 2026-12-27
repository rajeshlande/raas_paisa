"use client";
import Brand from "@/components/brand";
import { Button } from "@/components/ui/button";
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="recovery-page">
      <header>
        <Brand />
      </header>
      <main>
        <span className="recovery-code">LET’S TRY THAT AGAIN</span>
        <h1>The workspace couldn’t open.</h1>
        <p>
          A display error interrupted the page. Retrying won’t clear your saved
          entries. An unsaved form may need to be entered again.
        </p>
        <Button onClick={reset}>Try again</Button>
        <div className="recovery-links">
          <a href="/account/login">Back to sign in</a>
        </div>
      </main>
      <footer>No entries have been reset or deleted.</footer>
    </div>
  );
}
