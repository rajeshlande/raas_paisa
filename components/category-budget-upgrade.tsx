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
  previewBudgetUpgrade,
  upgradeCategoryBudgets,
} from "@/lib/category-budgets";
export default function CategoryBudgetUpgrade({
  onDone,
  onBusy,
}: {
  onDone: () => void;
  onBusy: (value: boolean) => void;
}) {
  const [preview, setPreview] = useState<ReturnType<
      typeof previewBudgetUpgrade
    > | null>(null),
    [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false),
    [resume, setResume] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <section
      className="card budget-progress"
      aria-label="Category budget upgrade"
    >
      <h2>A plan for each category</h2>
      <p>
        Enable optional category allocations and Copy previous month. Existing
        overall caps and their revisions are retained; no allocations are
        invented. Enable optional subcategories first in Configuration →
        Categories using the reviewed compatibility upgrade.
      </p>
      <Button
        variant="outline"
        onClick={() => {
          try {
            setPreview(previewBudgetUpgrade());
            setError("");
            setConfirmed(false);
            setResume(false);
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Upgrade preview unavailable.",
            );
          }
        }}
      >
        Preview category budget upgrade
      </Button>
      <p className="budget-small">
        Close older tabs before upgrading. Retained v1 copies are not a safe
        rollback after new changes. Export recovery copies in Configuration →
        App & data.
      </p>
      {error && !preview && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <Dialog
        open={!!preview}
        onOpenChange={(v) => {
          if (!v && !busy) setPreview(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Enable category budgets?</DialogTitle>
          <DialogDescription>
            {preview?.budgets.length} saved monthly budgets will move to a
            verified v2 store with empty allocation lists. Transactions,
            configuration and net worth are not modified. Keep old tabs closed.
          </DialogDescription>
          <label className="budget-check">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={busy}
            />
            I closed old tabs and understand that later recovery needs reviewed
            copies, not reactivating stale v1 budgets.
          </label>
          <label className="budget-check">
            <input
              type="checkbox"
              checked={resume}
              onChange={(e) => setResume(e.target.checked)}
              disabled={busy}
            />
            Resume an interrupted candidate only if it exactly matches the
            retained source.
          </label>
          {error && (
            <p className="error-banner" role="alert">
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
              disabled={busy || !confirmed}
              onClick={async () => {
                if (!preview) return;
                setBusy(true);
                onBusy(true);
                try {
                  await upgradeCategoryBudgets(preview, resume);
                  setBusy(false);
                  onBusy(false);
                  setPreview(null);
                  onDone();
                  dispatchEvent(new Event("raas-budget-upgraded"));
                } catch (e) {
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Upgrade failed. Retained data was not discarded.",
                  );
                  setBusy(false);
                  onBusy(false);
                }
              }}
            >
              {busy ? "Verifying…" : "Enable category budgets"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
