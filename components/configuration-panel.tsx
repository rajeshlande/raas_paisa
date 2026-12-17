"use client";
import { useState, useEffect } from "react";
import {
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CreditCard,
  FolderOpen,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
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
import { type Transaction } from "@/lib/data";

type Editor = { kind: ConfigKind; entry: ConfigEntry | null };
export default function ConfigurationPanel({
  config,
  transactions,
  onChange,
  busy,
  unavailable,
  storageNotice = "Local demo configuration is saved in this browser and shared across demo logins, just like your transactions.",
  getUsage,
  onBegin,
  renderChildren,
  validateChange,
}: {
  storageNotice?: string;
  onBegin?: () => void;
  validateChange?: (change: ConfigChange) => Promise<void>;
  renderChildren?: (
    entry: ConfigEntry,
    archived: boolean,
  ) => import("react").ReactNode;
  getUsage?: (
    entry: ConfigEntry,
    type: TransactionType,
    kind: ConfigKind,
  ) => number;
  config: Configuration;
  transactions: Transaction[];
  onChange: (change: ConfigChange) => Promise<void>;
  busy: boolean;
  unavailable: boolean;
}) {
  const [type, setType] = useState<TransactionType>("expense");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [archived, setArchived] = useState(false);
  const [confirm, setConfirm] = useState<{
    kind: ConfigKind;
    entry: ConfigEntry;
    action: "archive" | "delete";
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  useEffect(() => {
    if (!editor || !validateChange) {
      setChecking(false);
      setValidationError(null);
      return;
    }
    let active = true;
    setChecking(true);
    void validateChange({
      type,
      kind: editor.kind,
      action: editor.entry ? "rename" : "add",
      id: editor.entry?.id,
      name,
    }).then(
      () => {
        if (active) {
          setChecking(false);
          setValidationError(null);
        }
      },
      (e: unknown) => {
        if (active) {
          setChecking(false);
          setValidationError(
            e instanceof Error ? e.message : "Invalid configuration change.",
          );
        }
      },
    );
    return () => {
      active = false;
    };
  }, [editor, type, name, validateChange, config]);
  function open(kind: ConfigKind, entry: ConfigEntry | null) {
    onBegin?.();
    setName(entry?.name || "");
    setError("");
    setEditor({ kind, entry });
  }
  async function run(change: ConfigChange) {
    try {
      await onChange(change);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this option.");
      return false;
    }
  }
  return (
    <div className="configuration-screen">
      <div className="configuration-topline">
        <div
          className="config-type-tabs"
          role="group"
          aria-label="Configure transaction type"
        >
          {(["expense", "income"] as const).map((value) => (
            <button
              key={value}
              aria-pressed={type === value}
              className={type === value ? "selected" : ""}
              onClick={() => {
                setType(value);
                setError("");
              }}
            >
              {value === "income" ? (
                <ArrowDownLeft size={16} />
              ) : (
                <ArrowUpRight size={16} />
              )}{" "}
              {value === "income" ? "Income" : "Expense"}
            </button>
          ))}
        </div>
        <label className="archive-toggle">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          Show archived options
        </label>
      </div>
      <div className="configuration-callout">
        <span className="soft-icon">
          <SlidersHorizontal size={18} />
        </span>
        <div>
          <strong>A setup that fits your everyday.</strong>
          <p>
            Manage {type} categories and payment methods independently. Changes
            appear in transaction forms right away.
          </p>
        </div>
      </div>
      {unavailable && (
        <div className="error-banner" role="alert">
          Configuration or transaction data is unavailable. Changes are disabled
          to protect your existing entries. No saved data has been replaced.
        </div>
      )}
      {error && !editor && !confirm && (
        <div className="config-form-error" role="alert">
          {error}
        </div>
      )}
      <div className="configuration-grid">
        {(["categories", "methods"] as const).map((kind) => {
          const entries = config[type][kind];
          const shown = entries.filter((e) => archived || e.active);
          const active = entries.filter((e) => e.active).length;
          return (
            <section
              className="card configuration-card"
              key={kind}
              aria-label={`${type} ${kind === "categories" ? "categories" : "payment methods"}`}
            >
              <div className="config-card-header">
                <div className="config-card-title">
                  <span className="config-section-icon">
                    {kind === "categories" ? (
                      <FolderOpen size={20} />
                    ) : (
                      <CreditCard size={20} />
                    )}
                  </span>
                  <div>
                    <h2>
                      {kind === "categories" ? "Categories" : "Payment methods"}
                      <span className="count-tag">{active}</span>
                    </h2>
                    <p>
                      {kind === "categories"
                        ? "Give every entry a little context."
                        : "Keep track of how your money moves."}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={unavailable || busy}
                  onClick={() => open(kind, null)}
                  aria-label={
                    kind === "categories"
                      ? "Add category"
                      : "Add payment method"
                  }
                >
                  <Plus size={15} />
                  Add
                </Button>
              </div>
              <div className="config-list-heading">
                <span>NAME</span>
                <span>STATUS & ACTIONS</span>
              </div>
              <div className="config-list">
                {shown.map((entry) => {
                  const uses = getUsage
                    ? getUsage(entry, type, kind)
                    : usageCount(entry, type, kind, transactions);
                  const last = entry.active && active === 1;
                  return (
                    <div
                      className={`config-option ${entry.active ? "" : "config-archived"}`}
                      key={entry.id}
                      data-config-name={entry.name}
                    >
                      <div className="config-option-name">
                        <span className="config-option-dot" />
                        <span>
                          <strong>{entry.name}</strong>
                          <small>
                            {uses
                              ? `${uses} recorded transaction${uses === 1 ? "" : "s"}`
                              : "Not used yet"}
                            {entry.previousNames.length > 0 &&
                              " · Has historical labels"}
                          </small>
                        </span>
                      </div>
                      <div className="config-option-actions">
                        <span
                          className={`config-status ${entry.active ? "" : "is-archived"}`}
                        >
                          {entry.active ? "Active" : "Archived"}
                        </span>
                        <button
                          className="icon-button"
                          title="Rename option"
                          aria-label={`Rename ${entry.name}`}
                          disabled={busy || unavailable}
                          onClick={() => open(kind, entry)}
                        >
                          <Pencil size={14} />
                        </button>
                        {entry.active ? (
                          <button
                            className="icon-button"
                            title={
                              last
                                ? "Keep at least one active option"
                                : "Archive for future entries"
                            }
                            aria-label={`Archive ${entry.name}`}
                            disabled={busy || unavailable || last}
                            onClick={() => {
                              onBegin?.();
                              setError("");
                              setConfirm({ kind, entry, action: "archive" });
                            }}
                          >
                            <Archive size={15} />
                          </button>
                        ) : (
                          <button
                            className="icon-button"
                            title="Restore option"
                            aria-label={`Restore ${entry.name}`}
                            disabled={busy || unavailable}
                            onClick={() => {
                              onBegin?.();
                              setError("");
                              void run({
                                type,
                                kind,
                                id: entry.id,
                                action: "restore",
                              });
                            }}
                          >
                            <RotateCcw size={15} />
                          </button>
                        )}
                        <button
                          className="icon-button config-delete"
                          title={
                            uses
                              ? "Used by recorded transactions; archive instead"
                              : last
                                ? "Keep at least one active option"
                                : "Delete unused option"
                          }
                          aria-label={`Delete ${entry.name}`}
                          disabled={
                            busy ||
                            unavailable ||
                            uses > 0 ||
                            last ||
                            !!entry.subcategories?.length
                          }
                          onClick={() => {
                            onBegin?.();
                            setError("");
                            setConfirm({ kind, entry, action: "delete" });
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {type === "expense" &&
                        kind === "categories" &&
                        renderChildren?.(entry, archived)}
                    </div>
                  );
                })}
              </div>
              <div className="config-card-footer">
                <span>
                  <Check size={12} /> {active} active ·{" "}
                  {entries.length - active} archived
                </span>
                <span>{type === "income" ? "Income" : "Expense"} only</span>
              </div>
            </section>
          );
        })}
      </div>
      <div className="configuration-history-note">
        <ShieldCheck size={19} />
        <div>
          <strong>Your history stays your history.</strong>
          <p>
            Renaming an option updates future choices, not old transaction
            labels. Archive used options to hide them from new entries; you can
            still keep their original labels when editing existing records. Only
            unused options can be deleted. At least one active option is
            required per list.
          </p>
          <small>{storageNotice}</small>
        </div>
      </div>
      <Dialog
        open={!!editor}
        onOpenChange={(value) => {
          if (!value && !busy) {
            setEditor(null);
            setError("");
          }
        }}
      >
        <DialogContent>
          <span className="modal-icon">
            {editor?.kind === "categories" ? (
              <FolderOpen size={24} />
            ) : (
              <CreditCard size={24} />
            )}
          </span>
          <DialogTitle>
            {editor?.entry ? "Rename" : "Add"} {type}{" "}
            {editor?.kind === "categories" ? "category" : "payment method"}
          </DialogTitle>
          <DialogDescription>
            {editor?.entry
              ? "New transactions will use the new name. Recorded labels are kept unchanged."
              : "Create an option for this transaction type. You can rename or archive it later."}
          </DialogDescription>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editor || checking || validationError) return;
              const ok = await run({
                type,
                kind: editor.kind,
                action: editor.entry ? "rename" : "add",
                id: editor.entry?.id,
                name,
              });
              if (ok) {
                setEditor(null);
                setError("");
              }
            }}
          >
            <label className="field-label">
              Name
              <input
                aria-label="Option name"
                maxLength={50}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                autoFocus
                placeholder={
                  editor?.kind === "categories"
                    ? "e.g. Education"
                    : "e.g. Digital wallet"
                }
              />
            </label>
            {error && (
              <p className="config-form-error" role="alert">
                {error}
              </p>
            )}
            {!!name.trim() && validationError && (
              <p role="alert" className="config-form-error">
                {validationError}
              </p>
            )}
            <div className="config-form-hint">
              Names must be unique within this {type} list. Historical names
              stay reserved.
            </div>
            <div className="modal-actions">
              <Button
                variant="outline"
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditor(null);
                  setError("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy || checking || !!validationError}
              >
                {busy ? "Saving…" : editor?.entry ? "Save name" : "Add option"}
                <Check size={15} />
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!confirm}
        onOpenChange={(value) => {
          if (!value && !busy) {
            setConfirm(null);
            setError("");
          }
        }}
      >
        <DialogContent>
          <span className="modal-icon">
            {confirm?.action === "archive" ? (
              <Archive size={23} />
            ) : (
              <Trash2 size={23} />
            )}
          </span>
          <DialogTitle>
            {confirm?.action === "archive" ? "Archive" : "Delete"} “
            {confirm?.entry.name}”?
          </DialogTitle>
          <DialogDescription>
            {confirm?.action === "archive"
              ? "This option will be hidden from new transactions. Existing records keep their label, and you can restore the option any time."
              : "This unused option will be permanently removed from this list. Existing transactions will not be changed."}
          </DialogDescription>
          {error && (
            <p className="config-form-error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setConfirm(null);
                setError("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant={confirm?.action === "delete" ? "danger" : "default"}
              disabled={busy}
              onClick={async () => {
                if (!confirm) return;
                const ok = await run({
                  type,
                  kind: confirm.kind,
                  action: confirm.action,
                  id: confirm.entry.id,
                });
                if (ok) {
                  setConfirm(null);
                  setError("");
                }
              }}
            >
              {confirm?.action === "archive"
                ? "Archive option"
                : "Delete option"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
