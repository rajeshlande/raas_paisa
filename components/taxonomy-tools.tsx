"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  migrateWorkspace,
  previewMigration,
  recoveryBundle,
} from "@/lib/demo-workspace";
export default function TaxonomyTools({
  active,
  unavailable,
  onUpgraded,
}: {
  active: boolean;
  unavailable: boolean;
  onUpgraded: () => void;
}) {
  const [preview, setPreview] = useState<ReturnType<
    typeof previewMigration
  > | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [resume, setResume] = useState(false),
    [confirmed, setConfirmed] = useState(false);
  function download() {
    try {
      const url = URL.createObjectURL(
        new Blob([recoveryBundle()], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "raas-paisa-demo-recovery.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recovery export failed.");
    }
  }
  return (
    <section
      className="card taxonomy-tools"
      aria-label="Demo subcategory compatibility"
    >
      <div>
        <h2>
          {active
            ? "Optional subcategories are enabled"
            : "A little more detail, when you need it"}
        </h2>
        <p>
          {active
            ? "This browser uses workspace v2. Old labels stay recorded. Do not reopen older app tabs or reactivate the retained v1 snapshot after new writes."
            : "Enable optional expense subcategories with a deliberate browser-local upgrade. No starter children are added. Account data is not affected."}
        </p>
      </div>
      <div className="taxonomy-actions">
        {!active && (
          <Button
            variant="outline"
            disabled={busy || unavailable}
            onClick={() => {
              try {
                setPreview(previewMigration());
                setError("");
                setConfirmed(false);
                setResume(false);
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Upgrade preview failed.",
                );
              }
            }}
          >
            Preview subcategory upgrade
          </Button>
        )}
        <Button variant="outline" onClick={download}>
          Export recovery copies
        </Button>
      </div>
      <small>
        Recovery copies contain financial data in plain text. Store them
        privately outside this browser. Local retained keys are not an
        eviction-proof backup.
      </small>
      {error && !preview && (
        <p role="alert" className="config-form-error">
          {error}
        </p>
      )}
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open && !busy) setPreview(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Enable optional subcategories?</DialogTitle>
          <DialogDescription>
            Close other raas paisa tabs and finish unsaved forms first.
            Transactions and configuration will move together into one versioned
            workspace. Legacy keys remain untouched.
          </DialogDescription>
          <p>
            {preview?.transactions.length} transactions · {preview?.unmapped}{" "}
            unmapped expenses
          </p>
          <p>
            Unmapped categories keep their original labels, null identity and
            all totals. Editing a note or amount will not guess a parent.
          </p>
          <label className="archive-toggle">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I closed old tabs and understand that rolling back after new writes
            needs reviewed recovery, not an old snapshot.
          </label>
          <label className="archive-toggle">
            <input
              type="checkbox"
              checked={resume}
              disabled={busy}
              onChange={(e) => setResume(e.target.checked)}
            />
            Resume a retained interrupted candidate only if it exactly matches
            this source.
          </label>
          {error && (
            <p role="alert" className="config-form-error">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setPreview(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={!confirmed || busy}
              onClick={async () => {
                if (!preview) return;
                setBusy(true);
                try {
                  await migrateWorkspace(preview.fingerprints, resume);
                  setPreview(null);
                  setBusy(false);
                  onUpgraded();
                } catch (e) {
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Upgrade failed; legacy keys remain retained.",
                  );
                  setBusy(false);
                }
              }}
            >
              {busy ? "Verifying upgrade…" : "Enable subcategories"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
