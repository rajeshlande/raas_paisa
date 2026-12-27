"use client";
import SettingsWorkspace from "@/components/settings-workspace";
import { PwaSettings } from "@/components/pwa-provider";
import { UserRound, ShieldCheck } from "lucide-react";
import type { Viewer } from "@/lib/viewer";
export default function AccountSettings({
  viewer,
  onConfigure,
}: {
  viewer: Viewer;
  onConfigure: () => void;
}) {
  return (
    <SettingsWorkspace
      account
      onConfigure={onConfigure}
      appData={
        <div className="settings-grid">
          <section className="card settings-card account-settings-card">
            <header className="settings-section-heading">
              <div>
                <h2>Your account workspace</h2>
                <p>Your identity and fixed reporting defaults.</p>
              </div>
              <span className="settings-section-symbol" aria-hidden="true">
                <UserRound size={21} />
              </span>
            </header>
            <div className="account-settings-status">
              <ShieldCheck size={16} aria-hidden="true" />
              Signed in · financial changes require a connection
            </div>
            <dl className="settings-list">
              <div>
                <dt>Name</dt>
                <dd>{viewer.name}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{viewer.email}</dd>
              </div>
              <div>
                <dt>Currency</dt>
                <dd>Indian Rupee · INR (₹)</dd>
              </div>
              <div>
                <dt>Timezone</dt>
                <dd>Asia/Kolkata (IST)</dd>
              </div>
              <div>
                <dt>Storage</dt>
                <dd>Supabase account · online only</dd>
              </div>
            </dl>
            <p className="notice">
              Demo storage is never read or uploaded here. Account writes are
              not queued offline. Browser-local recovery exports and sample
              resets are demo-only—not account backups. Currency and timezone
              are fixed reporting defaults, not editable settings.
            </p>
          </section>
          <PwaSettings account />
        </div>
      }
    />
  );
}
