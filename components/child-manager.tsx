"use client";
import {
  EditorSurface,
  EditorContent,
  EditorTitle,
  EditorDescription,
} from "@/components/ui/editor-surface";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";

import type { ConfigEntry } from "@/lib/configuration";
import type { Transaction } from "@/lib/data";
import type { ChildChange } from "@/lib/taxonomy";
export default function ChildManager({
  parent,
  archived,
  transactions,
  busy,
  unavailable,
  onBegin,
  onChange,
  validateChange,
  getUsage,
}: {
  getUsage?: (id: string) => number;
  parent: ConfigEntry;
  archived: boolean;
  transactions: Transaction[];
  busy: boolean;
  unavailable: boolean;
  onBegin: () => void;
  onChange: (change: ChildChange) => Promise<void>;
  validateChange: (change: ChildChange) => Promise<void>;
}) {
  const [editor, setEditor] = useState<{
    action: ChildChange["action"];
    child: ConfigEntry | null;
    id: string;
  } | null>(null);
  const [name, setName] = useState(""),
    [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  useEffect(() => {
    if (!editor) {
      setChecking(false);
      setValidationError(null);
      return;
    }
    let active = true;
    setChecking(true);
    void validateChange({
      parentId: parent.id,
      action: editor.action,
      id: editor.id,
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
            e instanceof Error ? e.message : "Invalid child change.",
          );
        }
      },
    );
    return () => {
      active = false;
    };
  }, [editor, name, parent, validateChange]);
  const children = parent.subcategories ?? [];
  const activeCount = children.filter((child) => child.active).length;
  const visibleChildren = children.filter((child) => archived || child.active);
  const open = (action: ChildChange["action"], child: ConfigEntry | null) => {
    onBegin();
    setEditor({ action, child, id: child?.id ?? crypto.randomUUID() });
    setName(child?.name ?? "");
    setError("");
  };
  const submit = async () => {
    if (!editor || checking || validationError) return;
    try {
      await onChange({
        parentId: parent.id,
        action: editor.action,
        id: editor.id,
        name,
      });
      setEditor(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save subcategory.");
    }
  };
  const rename = editor?.action === "rename",
    add = editor?.action === "add";
  return (
    <details className="subcategory-manager">
      <summary>
        Subcategories for {parent.name}{" "}
        <span>
          ({activeCount} active
          {children.length > activeCount
            ? ` · ${children.length - activeCount} archived`
            : ""}
          )
        </span>
      </summary>
      {!parent.active && (
        <p>
          Parent archived. Its children keep their own status but cannot be
          selected for new expenses.
        </p>
      )}
      <p className="subcategory-help">
        Optional detail within {parent.name}. “No subcategory” is always
        available.
      </p>
      {!visibleChildren.length && (
        <p>
          {children.length
            ? "All subcategories are archived. Turn on Show archived options to restore one."
            : "No subcategories yet. Add one only if you need more detail."}
        </p>
      )}
      <ul>
        {visibleChildren.map((c) => {
          const uses = getUsage
            ? getUsage(c.id)
            : transactions.filter((t) => t.subcategoryId === c.id).length;
          return (
            <li key={c.id} data-child-name={c.name}>
              <div>
                <strong>{c.name}</strong>
                <small>
                  {c.active ? "Active" : "Archived"} · {uses} recorded{" "}
                  {uses === 1 ? "transaction" : "transactions"}
                  {c.previousNames.length ? " · Has historical labels" : ""}
                </small>
              </div>
              <div className="taxonomy-actions">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || unavailable}
                  onClick={() => open("rename", c)}
                  aria-label={`Rename subcategory ${c.name}`}
                >
                  Rename
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || unavailable}
                  onClick={() => open(c.active ? "archive" : "restore", c)}
                  aria-label={`${c.active ? "Archive" : "Restore"} subcategory ${c.name}`}
                >
                  {c.active ? "Archive" : "Restore"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || unavailable || uses > 0}
                  onClick={() => open("delete", c)}
                  aria-label={`Delete subcategory ${c.name}`}
                >
                  Delete
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <Button
        variant="outline"
        size="sm"
        disabled={busy || unavailable || !parent.active}
        onClick={() => open("add", null)}
        aria-label={`Add subcategory to ${parent.name}`}
      >
        Add subcategory
      </Button>
      <EditorSurface
        screen={add || rename}
        busy={busy}
        open={!!editor}
        onOpenChange={(v) => {
          if (!v && !busy) setEditor(null);
        }}
      >
        <EditorContent className="hub-editor">
          <EditorTitle>
            {add
              ? "Add"
              : rename
                ? "Rename"
                : editor?.action === "archive"
                  ? "Archive"
                  : editor?.action === "restore"
                    ? "Restore"
                    : "Delete"}{" "}
            subcategory{editor?.child ? ` “${editor.child.name}”` : ""}
          </EditorTitle>
          <EditorDescription>
            {editor?.action === "delete"
              ? "Permanently remove this unused child. Used children must be archived instead."
              : "Changes apply within this expense parent. Renames and archives never rewrite recorded transaction labels."}
          </EditorDescription>
          <form
            data-protect-draft
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {(add || rename) && (
              <label className="field-label">
                Subcategory name
                <input
                  aria-label="Subcategory name"
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={busy}
                />
              </label>
            )}
            {validationError && !!name.trim() && (
              <p role="alert" className="config-form-error">
                {validationError}
              </p>
            )}
            {error && (
              <p role="alert" className="config-form-error">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setEditor(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={editor?.action === "delete" ? "danger" : "default"}
                disabled={busy || checking || !!validationError}
              >
                {busy
                  ? "Saving…"
                  : add
                    ? "Add subcategory"
                    : rename
                      ? "Save subcategory name"
                      : editor?.action === "archive"
                        ? "Archive subcategory"
                        : editor?.action === "restore"
                          ? "Restore subcategory"
                          : "Delete subcategory"}
              </Button>
            </div>
          </form>
        </EditorContent>
      </EditorSurface>
    </details>
  );
}
