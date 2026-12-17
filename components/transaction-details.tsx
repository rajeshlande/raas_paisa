"use client";
import { useRef } from "react";
import { FileText, Pencil, Trash2, ShieldCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { dateLabel, money, type Transaction } from "@/lib/data";
export function TransactionDetails({
  entry,
  onClose,
  onEdit,
  onDelete,
  description = "Review this saved demo entry before making changes.",
  storageNotice = "Saved in this browser. Not synced or backed up.",
}: {
  description?: string;
  storageNotice?: string;
  entry: Transaction | null;
  onClose: () => void;
  onEdit: (entry: Transaction, returnTo: HTMLElement | null) => void;
  onDelete: (entry: Transaction, returnTo: HTMLElement | null) => void;
}) {
  const opener = useRef<HTMLElement | null>(null);
  const pending = useRef<(() => void) | null>(null);
  function continueWith(action: () => void) {
    pending.current = action;
    onClose();
  }
  return (
    <Dialog
      open={!!entry}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="entry-details"
        onOpenAutoFocus={() => {
          opener.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
        }}
        onCloseAutoFocus={(event) => {
          if (pending.current) {
            event.preventDefault();
            const action = pending.current;
            pending.current = null;
            requestAnimationFrame(() => {
              if (opener.current?.isConnected) opener.current.focus();
              action();
            });
          }
        }}
      >
        <span className="modal-icon">
          <FileText size={24} aria-hidden="true" />
        </span>
        <DialogTitle>{entry?.title || "Transaction details"}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {entry && (
          <>
            <div
              className={`entry-details-amount ${entry.type === "income" ? "is-income" : ""}`}
            >
              <span>{entry.type === "income" ? "Income" : "Expense"}</span>
              <strong>
                {entry.type === "income" ? "+" : "−"}
                {money(entry.amount, true)}
              </strong>
            </div>
            <dl className="entry-details-fields">
              <div>
                <dt>Date</dt>
                <dd>
                  <time dateTime={entry.date}>{dateLabel(entry.date)}</time>
                </dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{entry.category}</dd>
              </div>
              {entry.type === "expense" && "subcategoryId" in entry && (
                <div>
                  <dt>Subcategory</dt>
                  <dd>{entry.subcategoryLabel ?? "No subcategory"}</dd>
                </div>
              )}
              <div>
                <dt>Payment method</dt>
                <dd>{entry.method}</dd>
              </div>
              <div className="entry-details-note">
                <dt>Note</dt>
                <dd>{entry.note || "No note added."}</dd>
              </div>
            </dl>
            <p className="entry-local-status">
              <ShieldCheck size={15} aria-hidden="true" />
              {storageNotice}
            </p>
            <div className="entry-detail-actions">
              <Button
                variant="outline"
                onClick={() =>
                  continueWith(() => onEdit(entry, opener.current))
                }
              >
                <Pencil size={16} aria-hidden="true" />
                Edit transaction
              </Button>
              <Button
                variant="danger"
                onClick={() =>
                  continueWith(() => onDelete(entry, opener.current))
                }
              >
                <Trash2 size={16} aria-hidden="true" />
                Delete transaction
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
