"use client";
import SettingsWorkspace from "@/components/settings-workspace";
import { PwaSettings } from "@/components/pwa-provider";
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
          <section className="card settings-card">
            <h2>Your account workspace</h2>
            <p>
              Signed-in account settings and reporting defaults. Financial
              changes require a connection.
            </p>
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
          <PwaSettings />
        </div>
      }
    />
  );
}
