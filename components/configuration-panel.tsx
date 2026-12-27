"use client";
import {
  EditorSurface,
  EditorContent,
  EditorTitle,
  EditorDescription,
} from "@/components/ui/editor-surface";
import { useEffect, useRef, useState } from "react";
import {
  CreditCard,
  Pencil,
  Plus,
  Archive,
  RotateCcw,
  Trash2,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  type Configuration,
  type ConfigChange,
  type ConfigEntry,
  type ConfigKind,
  type TransactionType,
  usageCount,
} from "@/lib/configuration";
import type { Transaction } from "@/lib/data";
import {
  paymentSetupPreview,
  paymentMethodsFingerprint,
} from "@/lib/payment-methods";

type Action = {
  kind: "add" | "rename" | "archive" | "restore" | "delete";
  entry: ConfigEntry | null;
};
export default function ConfigurationPanel({
  config,
  transactions,
  onChange,
  busy,
  unavailable,
  storageNotice = "Saved in this browser for the offline demo. No bank accounts or payment services are connected.",
  getUsage,
  onBegin,
  validateChange,
}: {
  config: Configuration;
  transactions: Transaction[];
  onChange: (change: ConfigChange) => Promise<void>;
  busy: boolean;
  unavailable: boolean;
  storageNotice?: string;
  getUsage?: (
    entry: ConfigEntry,
    type: TransactionType,
    kind: ConfigKind,
  ) => number;
  onBegin?: () => void;
  validateChange?: (change: ConfigChange) => Promise<void>;
}) {
  const [type, setType] = useState<TransactionType>("expense");
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [editor, setEditor] = useState<Action | null>(null);
  const [name, setName] = useState("");
  const [review, setReview] = useState(false);
  const [reviewEntries, setReviewEntries] = useState<ConfigEntry[] | null>(
    null,
  );
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false);
  const [checking, setChecking] = useState(false);
  const [validationError, setValidationError] = useState("");
  const inFlight = useRef(false);
  const entries = config[type].methods;
  const reviewed = reviewEntries ?? entries;
  const preview = paymentSetupPreview(reviewed);
  const missing = preview.filter((item) => item.add).length;
  const active = entries.filter((entry) => entry.active).length;
  const query = search.trim().toLocaleLowerCase("en-IN");
  const shown = entries.filter(
    (entry) =>
      (archived || entry.active) &&
      (!query ||
        [entry.name, ...entry.previousNames].some((value) =>
          value.toLocaleLowerCase("en-IN").includes(query),
        )),
  );
  const locked = busy || unavailable || working;
  useEffect(() => {
    if (
      !editor ||
      !["add", "rename"].includes(editor.kind) ||
      !validateChange
    ) {
      setChecking(false);
      setValidationError("");
      return;
    }
    let current = true;
    setChecking(true);
    void validateChange({
      type,
      kind: "methods",
      action: editor.kind,
      id: editor.entry?.id,
      name,
    }).then(
      () => {
        if (current) {
          setChecking(false);
          setValidationError("");
        }
      },
      (e: unknown) => {
        if (current) {
          setChecking(false);
          setValidationError(
            e instanceof Error ? e.message : "Invalid payment method.",
          );
        }
      },
    );
    return () => {
      current = false;
    };
  }, [editor, name, type, config, validateChange]);
  function begin(action: Action) {
    onBegin?.();
    setName(action.entry?.name ?? "");
    setEditor(action);
    setError("");
    setNotice("");
  }
  async function save(change: ConfigChange, success: string) {
    if (locked || inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      await validateChange?.(change);
      await onChange(change);
      setEditor(null);
      setReview(false);
      setNotice(success);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not save payment methods. Your draft has been kept.",
      );
    } finally {
      inFlight.current = false;
      setWorking(false);
    }
  }
  function usage(entry: ConfigEntry) {
    return getUsage
      ? getUsage(entry, type, "methods")
      : usageCount(entry, type, "methods", transactions);
  }
  return (
    <section
      className="configuration-screen payment-methods-screen"
      aria-label="Payment methods configuration"
    >
      <header className="payment-intro">
        <span className="soft-icon">
          <CreditCard size={22} aria-hidden="true" />
        </span>
        <div>
          <h2>Payment Methods List</h2>
          <p>
            Choose how you record a payment. Add your own methods, edit names or
            remove unused options.
          </p>
        </div>
      </header>
      <div className="configuration-topline">
        <div
          className="config-type-tabs"
          role="group"
          aria-label="Configure transaction type"
        >
          {(["expense", "income"] as const).map((value) => (
            <button
              key={value}
              className={type === value ? "selected" : ""}
              aria-pressed={type === value}
              disabled={working}
              onClick={() => {
                setType(value);
                setSearch("");
                setError("");
                setNotice("");
              }}
            >
              {value === "expense" ? "Expense" : "Income"}
            </button>
          ))}
        </div>
        <p>
          Active saved list: {active} active · {entries.length - active}{" "}
          archived · {entries.length}/100 retained
        </p>
      </div>
      <div className="payment-setup card">
        <div>
          <h3>Start with 21 Indian payment methods</h3>
          <p>
            UPI, cards, bank transfers, cash and more. Review before adding
            missing names to your {type} list. Previewing does not save them.
            Your existing methods stay intact; only confirmed active names
            appear in Add transaction.
          </p>
        </div>
        <Button
          variant="outline"
          disabled={locked}
          onClick={() => {
            onBegin?.();
            setError("");
            setNotice("");
            setReviewEntries(structuredClone(entries));
            setReview(true);
          }}
        >
          Review 21-method setup
        </Button>
      </div>
      {unavailable && (
        <p className="error-banner" role="alert">
          Saved configuration or transaction data is unavailable, or editing is
          read-only. Changes are disabled; no saved data has been replaced.
        </p>
      )}
      {error && !editor && !review && (
        <p className="config-form-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="payment-notice" role="status">
          {notice}
        </p>
      )}
      <div className="payment-toolbar">
        <label className="payment-search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search payment methods</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search payment methods"
          />
        </label>
        <label className="archive-toggle">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          Show archived methods
        </label>
        <Button
          disabled={locked}
          onClick={() => begin({ kind: "add", entry: null })}
        >
          <Plus size={16} aria-hidden="true" />
          Add payment method
        </Button>
      </div>
      <div className="card payment-list">
        <p className="config-match-count" role="status">
          {shown.length} payment methods shown ·{" "}
          {type === "expense" ? "Expense" : "Income"} only
        </p>
        {!shown.length && (
          <div className="config-empty-state">
            <p>
              No payment methods match. Clear the search or show archived
              methods.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setArchived(false);
              }}
            >
              Clear method search
            </Button>
          </div>
        )}
        <ul className="payment-rows">
          {shown.map((entry) => {
            const uses = usage(entry),
              last = entry.active && active === 1;
            return (
              <li
                key={entry.id}
                data-config-name={entry.name}
                className={entry.active ? "" : "config-archived"}
              >
                <div className="payment-name">
                  <strong>{entry.name}</strong>
                  <span>
                    {entry.active ? "Active" : "Archived"} ·{" "}
                    {uses
                      ? `${uses} recorded transaction${uses === 1 ? "" : "s"}`
                      : "Not used yet"}
                    {entry.previousNames.length
                      ? " · Has historical labels"
                      : ""}
                  </span>
                  {uses > 0 && (
                    <small>Used methods can be archived, not deleted.</small>
                  )}
                  {last && (
                    <small>Keep at least one active payment method.</small>
                  )}
                </div>
                <div className="payment-actions">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={locked}
                    aria-label={`Edit payment method ${entry.name}`}
                    onClick={() => begin({ kind: "rename", entry })}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={locked || last}
                    aria-label={`${entry.active ? "Archive" : "Restore"} payment method ${entry.name}`}
                    onClick={() =>
                      begin({
                        kind: entry.active ? "archive" : "restore",
                        entry,
                      })
                    }
                  >
                    {entry.active ? (
                      <Archive size={14} aria-hidden="true" />
                    ) : (
                      <RotateCcw size={14} aria-hidden="true" />
                    )}
                    {entry.active ? "Archive" : "Restore"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={locked || uses > 0 || last}
                    aria-label={`Delete payment method ${entry.name}`}
                    onClick={() => begin({ kind: "delete", entry })}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <footer className="payment-footnote">
        <p>{storageNotice}</p>
        <p>
          Method names are labels only—not payment processing, credit, EMI/BNPL
          accounting or Aadhaar services. Income and Expense lists are
          independent. Manage categories and optional subcategories in the
          Categories section. Recorded transaction labels stay unchanged.
        </p>
      </footer>
      <Dialog
        open={review}
        onOpenChange={(value) => {
          if (!working && !busy) {
            setReview(value);
            setError("");
          }
        }}
      >
        <DialogContent className="payment-review">
          <DialogTitle>Review Indian payment methods</DialogTitle>
          <DialogDescription>
            Add missing names to the {type} list in one save. Existing, archived
            and historical names stay unchanged; categories and transactions are
            not modified.
          </DialogDescription>
          <p>
            {missing} to add · {21 - missing} already kept or reserved ·{" "}
            {reviewed.length + missing}/100 retained after setup
          </p>
          <ol
            className="payment-preset-list"
            tabIndex={0}
            aria-label="Indian payment methods to review"
          >
            {preview.map((item) => (
              <li key={item.name}>
                <strong>{item.name}</strong>
                <span>{item.status}</span>
              </li>
            ))}
          </ol>
          {reviewed.length + missing > 100 && (
            <p className="config-form-error" role="alert">
              Setup would exceed 100 retained methods. Nothing will be added.
            </p>
          )}
          {error && (
            <p className="config-form-error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <Button
              variant="outline"
              disabled={working || busy}
              onClick={() => {
                setReview(false);
                setError("");
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={locked || !missing || reviewed.length + missing > 100}
              onClick={() =>
                void save(
                  {
                    type,
                    kind: "methods",
                    action: "merge_payment_defaults",
                    expectedMethods: paymentMethodsFingerprint(reviewed),
                  },
                  `Added ${missing} missing payment methods to the ${type} list.`,
                )
              }
            >
              {working ? "Saving…" : `Add ${missing} missing methods`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <EditorSurface
        screen={editor?.kind === "add" || editor?.kind === "rename"}
        busy={working || busy}
        open={!!editor}
        onOpenChange={(value) => {
          if (!value && !working && !busy) {
            setEditor(null);
            setError("");
          }
        }}
      >
        <EditorContent className="payment-editor">
          <EditorTitle>
            {editor?.kind === "add"
              ? "Add payment method"
              : editor?.kind === "rename"
                ? "Edit payment method"
                : `${editor?.kind === "delete" ? "Delete" : editor?.kind === "archive" ? "Archive" : "Restore"} payment method`}
          </EditorTitle>
          <EditorDescription>
            {editor?.kind === "delete"
              ? `Permanently delete unused method “${editor.entry?.name}”? Used methods must be archived instead.`
              : editor?.kind === "archive"
                ? `Hide “${editor.entry?.name}” from new ${type} entries. Recorded transactions stay unchanged.`
                : editor?.kind === "restore"
                  ? `Make “${editor.entry?.name}” available for future ${type} entries.`
                  : `For ${type} entries only. Renames change future choices, not recorded labels.`}
          </EditorDescription>
          <form
            data-protect-draft
            onSubmit={(e) => {
              e.preventDefault();
              if (!editor || checking || validationError) return;
              void save(
                {
                  type,
                  kind: "methods",
                  action: editor.kind,
                  id: editor.entry?.id,
                  name,
                },
                editor.kind === "add"
                  ? "Payment method added."
                  : editor.kind === "rename"
                    ? "Payment method updated."
                    : `Payment method ${editor.kind === "delete" ? "deleted" : editor.kind === "archive" ? "archived" : "restored"}.`,
              );
            }}
          >
            {(editor?.kind === "add" || editor?.kind === "rename") && (
              <label className="field-label">
                Payment method name
                <input
                  maxLength={50}
                  value={name}
                  disabled={locked}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            {validationError && name.trim() && (
              <p className="config-form-error" role="alert">
                {validationError}
              </p>
            )}
            {error && (
              <p className="config-form-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <Button
                type="button"
                variant="outline"
                disabled={busy || working}
                onClick={() => {
                  setEditor(null);
                  setError("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={editor?.kind === "delete" ? "danger" : "default"}
                disabled={locked || checking || !!validationError}
              >
                {working
                  ? "Saving…"
                  : editor?.kind === "add"
                    ? "Add method"
                    : editor?.kind === "rename"
                      ? "Save method name"
                      : editor?.kind === "delete"
                        ? "Delete method"
                        : editor?.kind === "archive"
                          ? "Archive method"
                          : "Restore method"}
              </Button>
            </div>
          </form>
        </EditorContent>
      </EditorSurface>
    </section>
  );
}
