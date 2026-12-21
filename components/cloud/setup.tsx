import Link from "next/link";
import { ThemeMenu } from "@/components/appearance-settings";
import Brand from "@/components/brand";
import { PwaControl } from "@/components/pwa-provider";
import { Database, ArrowRight } from "lucide-react";
export function CloudSetup() {
  return (
    <main className="cloud-gate">
      <div className="cloud-gate-header">
        <Brand />
        <ThemeMenu />
        <PwaControl />
      </div>
      <div className="card cloud-auth-card">
        <span className="modal-icon">
          <Database size={25} aria-hidden="true" />
        </span>
        <h1>Cloud accounts aren’t connected yet.</h1>
        <p>
          The Supabase integration is prepared, but no project is configured in
          this environment. Account actions are disabled rather than simulated.
        </p>
        <ol>
          <li>Review and apply the migration to a development project.</li>
          <li>
            Configure the server-only Supabase settings and exact callback URLs.
          </li>
          <li>
            Run the live-project verification checklist in docs/BACKEND.md.
          </li>
        </ol>
        <p>
          Your browser-local demo stays separate. Its entries won’t be uploaded
          automatically.
        </p>
        <Link className="btn btn-primary" href="/login">
          Open the separate demo
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </main>
  );
}
