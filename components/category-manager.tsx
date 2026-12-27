"use client";
import {
  EditorSurface,
  EditorContent,
  EditorTitle,
  EditorDescription,
} from "@/components/ui/editor-surface";
import { useState, useRef, type ComponentProps } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";

import {
  usageCount,
  type ConfigEntry,
  type ConfigChange,
  type TransactionType,
} from "@/lib/configuration";
import type ConfigurationPanel from "./configuration-panel";
import ChildManager from "./child-manager";
const Catalogue = dynamic(() => import("./indian-category-catalogue"), {
  loading: () => <p role="status">Opening category library…</p>,
  ssr: false,
});
export type CategoryManagerProps = ComponentProps<typeof ConfigurationPanel> & {
  taxonomy: boolean;
  childrenTools?: React.ReactNode;
  onChildChange?: ComponentProps<typeof ChildManager>["onChange"];
  validateChildChange?: ComponentProps<typeof ChildManager>["validateChange"];
  getChildUsage?: (id: string) => number;
};
export default function CategoryManager({
  config,
  transactions,
  onChange,
  onBegin,
  validateChange,
  busy,
  unavailable,
  getUsage,
  taxonomy,
  childrenTools,
  onChildChange,
  validateChildChange,
  getChildUsage,
}: CategoryManagerProps) {
  const [type, setType] = useState<TransactionType>("expense"),
    [search, setSearch] = useState(""),
    [archived, setArchived] = useState(false),
    [library, setLibrary] = useState(false);
  const [editor, setEditor] = useState<{
      action: ConfigChange["action"];
      entry: ConfigEntry | null;
    } | null>(null),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [working, setWorking] = useState(false);
  const inFlight = useRef(false),
    entries = config[type].categories,
    active = entries.filter((e) => e.active).length,
    locked = busy || unavailable || working;
  const query = search.trim().toLocaleLowerCase("en-IN");
  const shown = entries.filter(
    (e) =>
      (archived || e.active) &&
      (!query ||
        [
          e.name,
          ...e.previousNames,
          ...(e.subcategories ?? [])
            .filter((c) => archived || c.active)
            .flatMap((c) => [c.name, ...c.previousNames]),
        ].some((n) => n.toLocaleLowerCase("en-IN").includes(query))),
  );
  const uses = (entry: ConfigEntry) =>
    getUsage
      ? getUsage(entry, type, "categories")
      : usageCount(entry, type, "categories", transactions);
  function begin(action: ConfigChange["action"], entry: ConfigEntry | null) {
    onBegin?.();
    setEditor({ action, entry });
    setName(entry?.name ?? "");
    setError("");
    setNotice("");
  }
  async function submit() {
    if (!editor || locked || inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    setError("");
    try {
      const change: ConfigChange = {
        type,
        kind: "categories",
        action: editor.action,
        id: editor.entry?.id,
        name,
      };
      await validateChange?.(change);
      await onChange(change);
      setEditor(null);
      setNotice("Category saved. Recorded transaction labels are unchanged.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not save category. Your draft is kept.",
      );
    } finally {
      inFlight.current = false;
      setWorking(false);
    }
  }
  return (
    <section
      className="category-configuration"
      aria-label="Category configuration"
    >
      <header>
        <h2>Categories & subcategories</h2>
        <p>
          Organise income and expenses your way. Expense categories can have one
          optional level of subcategories. Renames apply to future choices, not
          recorded labels.
        </p>
      </header>
      <div className="configuration-topline">
        <div
          className="config-type-tabs"
          role="group"
          aria-label="Category transaction type"
        >
          {(["expense", "income"] as const).map((t) => (
            <button
              key={t}
              aria-pressed={type === t}
              className={type === t ? "selected" : ""}
              disabled={locked}
              onClick={() => {
                setType(t);
                setSearch("");
                setNotice("");
              }}
            >
              {t === "expense" ? "Expense" : "Income"}
            </button>
          ))}
        </div>
        <p>
          {active} active · {entries.length - active} archived ·{" "}
          {entries.length}/100 retained
        </p>
      </div>
      {unavailable && (
        <p className="error-banner" role="alert">
          Saved data is unavailable or editing is read-only. No data has been
          replaced.
        </p>
      )}
      {notice && (
        <p role="status" className="payment-notice">
          {notice}
        </p>
      )}
      <div className="payment-toolbar">
        <label className="field-label hub-category-search">
          Search categories
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or subcategory"
          />
        </label>
        <label className="archive-toggle">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          Show archived options
        </label>
        <Button disabled={locked} onClick={() => begin("add", null)}>
          Add category
        </Button>
      </div>
      <p role="status">
        {shown.length} categories shown ·{" "}
        {type === "expense" ? "Expense" : "Income"} only
      </p>
      {!shown.length && (
        <div className="card config-empty-state">
          <p>No categories match your search.</p>
          <Button
            variant="outline"
            onClick={() => {
              setSearch("");
              setArchived(true);
            }}
          >
            Clear category search
          </Button>
        </div>
      )}
      <ul className="hub-category-list">
        {shown.map((entry) => {
          const count = uses(entry),
            last = entry.active && active === 1;
          return (
            <li
              key={entry.id}
              className="card hub-category-row"
              data-category-name={entry.name}
            >
              <div className="hub-category-main">
                <div>
                  <h3>{entry.name}</h3>
                  <p>
                    {entry.active ? "Active" : "Archived"} · {count} recorded{" "}
                    {count === 1 ? "transaction" : "transactions"}
                  </p>
                  {count > 0 && (
                    <small>Used categories can be archived, not deleted.</small>
                  )}
                  {last && <small>Keep at least one active category.</small>}
                </div>
                <div className="payment-actions">
                  <Button
                    variant="outline"
                    disabled={locked}
                    aria-label={`Rename category ${entry.name}`}
                    onClick={() => begin("rename", entry)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    disabled={locked || last}
                    aria-label={`${entry.active ? "Archive" : "Restore"} category ${entry.name}`}
                    onClick={() =>
                      begin(entry.active ? "archive" : "restore", entry)
                    }
                  >
                    {entry.active ? "Archive" : "Restore"}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={
                      locked ||
                      last ||
                      count > 0 ||
                      !!entry.subcategories?.length
                    }
                    aria-label={`Delete category ${entry.name}`}
                    onClick={() => begin("delete", entry)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
              {type === "expense" &&
                taxonomy &&
                onChildChange &&
                validateChildChange && (
                  <ChildManager
                    parent={entry}
                    archived={archived}
                    transactions={transactions}
                    busy={locked}
                    unavailable={unavailable}
                    onBegin={() => onBegin?.()}
                    onChange={onChildChange}
                    validateChange={validateChildChange}
                    getUsage={getChildUsage}
                  />
                )}
            </li>
          );
        })}
      </ul>
      {type === "expense" && childrenTools}
      {type === "income" && (
        <p className="payment-notice">
          Income uses categories only. Optional subcategories are for expenses.
        </p>
      )}
      <details
        className="card hub-library"
        onToggle={(e) => setLibrary(e.currentTarget.open)}
      >
        <summary>Indian category library</summary>
        <p>
          Reference names and supported individual choices. Nothing is imported
          automatically.
        </p>
        {library && (
          <Catalogue
            config={config}
            busy={locked}
            unavailable={unavailable}
            onBegin={onBegin}
            onChange={onChange}
            validateChange={validateChange}
          />
        )}
      </details>
      <EditorSurface
        screen={editor?.action === "add" || editor?.action === "rename"}
        busy={working || busy}
        open={!!editor}
        onOpenChange={(value) => {
          if (!value && !working && !busy) setEditor(null);
        }}
      >
        <EditorContent className="hub-editor">
          <EditorTitle>
            {editor?.action === "add"
              ? "Add category"
              : editor?.action === "rename"
                ? "Edit category"
                : `${editor?.action === "archive" ? "Archive" : editor?.action === "restore" ? "Restore" : "Delete"} category`}
          </EditorTitle>
          <EditorDescription>
            {editor?.action === "delete"
              ? "Permanently remove this unused category. Categories with history, children or budget allocations must be archived instead."
              : "Change future transaction choices. Existing transaction labels and totals stay recorded."}
          </EditorDescription>
          <form
            data-protect-draft
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {editor?.action === "add" || editor?.action === "rename" ? (
              <label className="field-label">
                Category name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={50}
                  disabled={locked}
                />
              </label>
            ) : (
              <p>{editor?.entry?.name}</p>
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
                disabled={working || busy}
                onClick={() => setEditor(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={editor?.action === "delete" ? "danger" : "default"}
                disabled={locked}
              >
                {working
                  ? "Saving…"
                  : editor?.action === "add"
                    ? "Add category"
                    : editor?.action === "rename"
                      ? "Save category name"
                      : editor?.action === "archive"
                        ? "Archive category"
                        : editor?.action === "restore"
                          ? "Restore category"
                          : "Delete category"}
              </Button>
            </div>
          </form>
        </EditorContent>
      </EditorSurface>
    </section>
  );
}
