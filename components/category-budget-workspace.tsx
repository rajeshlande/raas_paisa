"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { money, monthLabel } from "@/lib/data";
import {
  budgetWritesAvailable,
  kolkataMonth,
  validBudgetMonth,
  parseBudgetLimit,
} from "@/lib/budgets";
import {
  readCategoryBudgetSnapshot,
  writeCategoryBudgetCommand,
  categoryBudgetSummary,
  copyBudgetPreview,
  previousBudgetMonth,
  parseAllocation,
  type CategoryBudgetSnapshot,
  type CategoryBudgetCommand,
} from "@/lib/category-budgets";
import { toast } from "sonner";
import "./budget-workspace.css";
const message = (e: unknown) =>
  e instanceof Error
    ? e.message
    : "Browser storage is unavailable; your input is kept.";
type Route = { month: string; mode: "view" | "edit" | "copy" };
function route(): Route | null {
  const m = location.hash.match(/^#budgets\/(\d{4}-\d{2})(?:\/(edit|copy))?$/);
  return m && validBudgetMonth(m[1])
    ? { month: m[1], mode: (m[2] ?? "view") as Route["mode"] }
    : null;
}
function go(month: string, mode: Route["mode"] = "view", replace = false) {
  history[replace ? "replaceState" : "pushState"](
    { ...history.state, raasCategoryBudgetForm: mode !== "view" },
    "",
    `#budgets/${month}${mode === "view" ? "" : `/${mode}`}`,
  );
  dispatchEvent(new HashChangeEvent("hashchange"));
}
export default function CategoryBudgetWorkspace({
  onBusy,
}: {
  onBusy: (value: boolean) => void;
}) {
  const [current, setCurrent] = useState<CategoryBudgetSnapshot | null>(null),
    [error, setError] = useState(""),
    [locationRoute, setRoute] = useState<Route | null>(null),
    [loaded, setLoaded] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null),
    wasForm = useRef(false),
    editButton = useRef<HTMLButtonElement>(null);
  const reload = useCallback(() => {
    try {
      setCurrent(readCategoryBudgetSnapshot());
      setError("");
    } catch (e) {
      setError(message(e));
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    const sync = () => setRoute(route());
    const changed = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith("raas_paisa_demo_")) reload();
    };
    sync();
    reload();
    addEventListener("hashchange", sync);
    addEventListener("popstate", sync);
    addEventListener("storage", changed);
    addEventListener("focus", reload);
    return () => {
      removeEventListener("hashchange", sync);
      removeEventListener("popstate", sync);
      removeEventListener("storage", changed);
      removeEventListener("focus", reload);
    };
  }, [reload]);
  const month = locationRoute?.month ?? kolkataMonth(),
    mode = locationRoute?.mode ?? "view";
  useEffect(() => {
    document.title = `${mode === "copy" ? "Copy previous month" : mode === "edit" ? "Edit monthly budget" : "Monthly budget"} | raas paisa`;
    const returning = wasForm.current && mode === "view";
    wasForm.current = mode !== "view";
    requestAnimationFrame(() => {
      if (returning) editButton.current?.focus();
      else if (mode === "view") heading.current?.focus();
    });
  }, [mode, month]);
  const budget = current?.store.budgets.find((b) => b.month === month) ?? null;
  let summary: ReturnType<typeof categoryBudgetSummary> | null = null,
    aggregateError = "";
  if (current)
    try {
      summary = categoryBudgetSummary(current.workspace, month, budget);
    } catch (e) {
      aggregateError = message(e);
    }
  const available = budgetWritesAvailable() && !error && !aggregateError;
  const cancel = () => {
    if (history.state?.raasCategoryBudgetForm) history.back();
    else go(month, "view", true);
  };
  const commit = async (command: CategoryBudgetCommand) => {
    onBusy(true);
    try {
      const next = await writeCategoryBudgetCommand(command);
      setCurrent(next);
      setError("");
      onBusy(false);
      if (history.state?.raasCategoryBudgetForm) history.back();
      else go(month, "view", true);
      toast.success(
        command.kind === "delete"
          ? "Monthly budget deleted. Transactions are unchanged."
          : command.kind === "copy"
            ? "Monthly plan copied. Spending was not copied."
            : "Monthly budget saved",
        {
          style: {
            color: "var(--text-strong)",
            background: "var(--surface, #fff)",
            borderColor: "var(--line)",
          },
        },
      );
    } finally {
      onBusy(false);
    }
  };
  return (
    <div
      className="budget-workspace"
      data-budget-screen
      data-category-budget-screen
    >
      <div className="page-heading">
        <div>
          <div className="eyebrow">A LITTLE PLAN. MORE PEACE OF MIND.</div>
          <h1 id="workspace-heading" ref={heading} tabIndex={-1}>
            {mode === "copy"
              ? "Copy previous month"
              : mode === "edit"
                ? budget
                  ? "Edit monthly budget"
                  : "Create monthly budget"
                : "Monthly budget"}
            <span>.</span>
          </h1>
          <p>One monthly cap. Optional category allocations. No rollover.</p>
        </div>
        {mode === "view" && (
          <label className="budget-month">
            Budget month
            <input
              aria-label="Budget month"
              type="month"
              min="1900-01"
              max="2100-12"
              value={month}
              onChange={(e) => {
                if (validBudgetMonth(e.target.value)) go(e.target.value);
              }}
            />
          </label>
        )}
      </div>
      <p className="budget-notice">
        Offline demo · Plans stay in this browser, shared across demo logins. No
        account or bank is connected.
      </p>
      {!loaded ? (
        <p role="status">Loading monthly budget…</p>
      ) : !locationRoute ? (
        <p role="alert" className="error-banner">
          Invalid budget link.{" "}
          <Button onClick={() => go(kolkataMonth(), "view", true)}>
            Open current month
          </Button>
        </p>
      ) : (
        <>
          {(error || aggregateError) && (
            <div role="alert" className="error-banner">
              {error || aggregateError}
              <Button variant="outline" onClick={reload}>
                Reload saved data
              </Button>
              <p>
                Preserve recovery copies in Configuration. No automatic rollback
                or merge is offered.
              </p>
            </div>
          )}
          {!budgetWritesAvailable() && (
            <p role="status" className="budget-notice">
              Read-only: editing requires a secure browser with Web Locks.
            </p>
          )}
          {current && mode !== "view" ? (
            <CategoryBudgetForm
              key={`${month}/${mode}`}
              snapshot={current}
              month={month}
              mode={mode}
              available={available}
              reload={reload}
              cancel={cancel}
              commit={commit}
            />
          ) : (
            current && (
              <>
                <div className="budget-heading">
                  <h2>{monthLabel(month)}</h2>
                  <div className="budget-actions">
                    <button
                      className="btn btn-primary"
                      ref={editButton}
                      disabled={!available}
                      onClick={() => go(month, "edit")}
                    >
                      {budget ? "Edit budget" : "Create budget"}
                    </button>
                    <Button
                      variant="outline"
                      disabled={
                        !available ||
                        !previousBudgetMonth(month) ||
                        !current.store.budgets.some(
                          (b) => b.month === previousBudgetMonth(month),
                        )
                      }
                      onClick={() => go(month, "copy")}
                    >
                      Copy previous month
                    </Button>
                  </div>
                </div>
                <div
                  className="budget-stats"
                  aria-label="Monthly budget totals"
                >
                  <div className="card">
                    <span>Monthly limit</span>
                    <strong>
                      {error
                        ? "Unavailable"
                        : budget
                          ? money(budget.limitPaise, true)
                          : "Not set"}
                    </strong>
                  </div>
                  <div className="card">
                    <span>Spent this month</span>
                    <strong>
                      {error
                        ? "Unavailable"
                        : summary
                          ? money(summary.spentPaise, true)
                          : "Unavailable"}
                    </strong>
                  </div>
                  <div className="card">
                    <span>Remaining</span>
                    <strong>
                      {error || !summary || summary.remainingPaise === null
                        ? "—"
                        : money(summary.remainingPaise, true)}
                    </strong>
                  </div>
                </div>
                {!budget && (
                  <section className="card budget-progress">
                    <h2>No budget set</h2>
                    <p>
                      There is no overall limit or category allocation for this
                      month. Spending remains visible; no zero budget is
                      assumed.
                    </p>
                  </section>
                )}
                {budget && summary && !error && (
                  <section className="card budget-progress">
                    <h2>{summary.status}</h2>
                    <p>
                      {money(summary.allocatedPaise, true)} allocated ·{" "}
                      <strong>
                        {money(summary.unallocatedPaise!, true)} Unallocated
                      </strong>
                    </p>
                    <p>
                      Unallocated is the cap not assigned to categories, not the
                      amount left to spend.
                    </p>
                    <p className="budget-small">
                      Revision {budget.revision} · Updated{" "}
                      {new Date(budget.updatedAt).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}{" "}
                      IST
                    </p>
                  </section>
                )}
                {summary && !error && (
                  <section
                    className="card budget-progress"
                    aria-label="Category budget reconciliation"
                  >
                    <h2>Category plan & spending</h2>
                    <p>
                      All expenses in this month, including every child and No
                      subcategory, count once. Filters and pagination never
                      limit these totals.
                    </p>
                    <div className="allocation-report">
                      {summary.rows.map((row) => (
                        <article
                          key={row.categoryId}
                          aria-label={`${row.name} budget`}
                        >
                          <div>
                            <h3>
                              {row.name}
                              {!row.active ? " · Archived" : ""}
                            </h3>
                            {row.recordedLabel &&
                              row.recordedLabel !== row.name && (
                                <small>
                                  Recorded allocation: {row.recordedLabel}
                                </small>
                              )}
                            <strong className="allocation-status">
                              {row.status}
                            </strong>
                          </div>
                          <dl>
                            <div>
                              <dt>Allocation</dt>
                              <dd>
                                {row.limitPaise === null
                                  ? "Not budgeted"
                                  : money(row.limitPaise, true)}
                              </dd>
                            </div>
                            <div>
                              <dt>Spent</dt>
                              <dd>{money(row.spentPaise, true)}</dd>
                            </div>
                            <div>
                              <dt>Remaining</dt>
                              <dd>
                                {row.remainingPaise === null
                                  ? "—"
                                  : money(row.remainingPaise, true)}
                              </dd>
                            </div>
                          </dl>
                        </article>
                      ))}
                      <article aria-label="Unmapped spending">
                        <h3>Unmapped</h3>
                        <p>
                          {money(summary.unmappedPaise, true)} spent · Not
                          budgeted
                        </p>
                        <small>
                          Legacy null identities stay here until explicitly
                          reclassified. Included in overall spending.
                        </small>
                      </article>
                    </div>
                  </section>
                )}
                <p className="budget-small">
                  Copy previous month is available only when the preceding month
                  has a saved budget. It previews all changes and never copies
                  spending. Deleting a plan never deletes transactions. Recovery
                  copies are available in Configuration.
                </p>
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
function CategoryBudgetForm({
  snapshot,
  month,
  mode,
  available,
  reload,
  cancel,
  commit,
}: {
  snapshot: CategoryBudgetSnapshot;
  month: string;
  mode: "edit" | "copy";
  available: boolean;
  reload: () => void;
  cancel: () => void;
  commit: (command: CategoryBudgetCommand) => Promise<void>;
}) {
  const capture = (s: CategoryBudgetSnapshot) => ({
    snapshot: s,
    budget: s.store.budgets.find((b) => b.month === month) ?? null,
    id:
      s.store.budgets.find((b) => b.month === month)?.id ??
      globalThis.crypto?.randomUUID?.() ??
      "",
  });
  const [base, setBase] = useState(() => capture(snapshot));
  const [limit, setLimit] = useState(() =>
    base.budget ? (base.budget.limitPaise / 100).toFixed(2) : "",
  );
  const [rows, setRows] = useState(
    () =>
      base.budget?.allocations.map((a) => ({
        categoryId: a.categoryId,
        limit: (a.limitPaise / 100).toFixed(2),
      })) ?? [],
  );
  const [picked, setPicked] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [overwrite, setOverwrite] = useState(false),
    [skipped, setSkipped] = useState(false),
    [deleting, setDeleting] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null),
    busyRef = useRef(false),
    errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    formRef.current
      ?.querySelector<HTMLInputElement>("input:not([type=checkbox])")
      ?.focus();
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !busyRef.current) {
        e.preventDefault();
        cancel();
      }
    };
    addEventListener("keydown", escape);
    return () => removeEventListener("keydown", escape);
  }, []); // Form captures the saved snapshot; refreshed props never reset draft input.
  const past = month < kolkataMonth(),
    stale =
      base.snapshot.store.revision !== snapshot.store.revision ||
      base.snapshot.workspace.revision !== snapshot.workspace.revision;
  let preview: ReturnType<typeof copyBudgetPreview> | null = null,
    previewError = "";
  if (mode === "copy")
    try {
      preview = copyBudgetPreview(base.snapshot, month);
    } catch (e) {
      previewError = message(e);
    }
  const clearConfirm = () => {
    setConfirmed(false);
    setOverwrite(false);
    setSkipped(false);
    setError("");
  };
  let unallocated: number | null = null,
    allocationError = "";
  if (mode === "edit" && limit)
    try {
      unallocated =
        parseBudgetLimit(limit) -
        rows.reduce((n, a) => n + parseAllocation(a.limit), 0);
      if (unallocated < 0)
        allocationError =
          "Category allocations exceed the overall cap. Reduce allocations or increase the cap.";
    } catch {
      unallocated = null;
    }
  const submit = async (kind: "save" | "delete" | "copy") => {
    setError("");
    if (kind === "save")
      try {
        parseBudgetLimit(limit);
        for (const row of rows) parseAllocation(row.limit);
        if (allocationError) throw new Error(allocationError);
      } catch (e) {
        setError(message(e));
        requestAnimationFrame(() => errorRef.current?.focus());
        return;
      }
    if (kind === "copy" && !preview) {
      setError(previewError);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    const common = {
      id: base.id,
      month,
      expectedStoreRevision: base.snapshot.store.revision,
      expectedWorkspaceRevision: base.snapshot.workspace.revision,
      recordRevision: base.budget?.revision ?? 0,
      confirmPastEdit: confirmed,
    };
    try {
      await commit(
        kind === "save"
          ? { ...common, kind, limit, allocations: rows }
          : kind === "delete"
            ? { ...common, kind }
            : {
                ...common,
                kind,
                sourceMonth: preview!.source.month,
                sourceRevision: preview!.source.revision,
                confirmOverwrite: overwrite,
                acknowledgeSkipped: skipped,
              },
      );
    } catch (e) {
      setError(message(e));
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return (
    <form
      data-protect-draft
      ref={formRef}
      className="card budget-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit(mode === "copy" ? "copy" : "save");
      }}
    >
      <div className="budget-form-intro">
        <h2>{mode === "copy" ? "Review the copy" : monthLabel(month)}</h2>
        <p>
          {mode === "copy"
            ? "Copy limits only. Destination spending and transactions remain unchanged."
            : "Save the overall cap and all category allocations together. Zero is valid for a category; removing a row means Not budgeted."}
        </p>
      </div>
      {stale && (
        <p role="status" className="budget-notice">
          Saved data changed in another tab. Your draft has not been replaced.
          Saving will check its original revision.
        </p>
      )}
      {(error || previewError) && (
        <p role="alert" tabIndex={-1} ref={errorRef} className="error-banner">
          {error || previewError}
        </p>
      )}
      <fieldset disabled={busy || !available}>
        {mode === "edit" ? (
          <>
            <label className="field-label">
              Monthly limit (INR)
              <input
                id="budget-limit"
                aria-label="Monthly limit (INR)"
                inputMode="decimal"
                value={limit}
                onChange={(e) => {
                  setLimit(e.target.value);
                  clearConfirm();
                }}
                required
              />
            </label>
            <h3>Category allocations (optional)</h3>
            <div className="allocation-picker">
              <SearchableSelect
                name="allocation-parent"
                label="Expense category"
                value={picked}
                options={[
                  { name: "Choose a category", value: "" },
                  ...snapshot.workspace.configuration.data.expense.categories
                    .filter(
                      (p) =>
                        p.active && !rows.some((a) => a.categoryId === p.id),
                    )
                    .map((p) => ({ name: p.name, value: p.id })),
                ]}
                onChange={setPicked}
                onBlur={() => {}}
                required={false}
              />
              <Button
                type="button"
                variant="outline"
                disabled={!picked}
                onClick={() => {
                  setRows([...rows, { categoryId: picked, limit: "" }]);
                  setPicked("");
                  clearConfirm();
                }}
              >
                Add allocation
              </Button>
            </div>
            {rows.map((row) => {
              const parent =
                  snapshot.workspace.configuration.data.expense.categories.find(
                    (p) => p.id === row.categoryId,
                  ),
                recorded = base.budget?.allocations.find(
                  (a) => a.categoryId === row.categoryId,
                )?.categoryLabel;
              return (
                <div className="allocation-edit-row" key={row.categoryId}>
                  <label className="field-label">
                    {parent?.name ?? recorded ?? row.categoryId}
                    {parent && !parent.active ? " (archived)" : ""}
                    <input
                      aria-label={`Allocation for ${parent?.name ?? recorded ?? row.categoryId} (INR)`}
                      inputMode="decimal"
                      value={row.limit}
                      onChange={(e) => {
                        setRows(
                          rows.map((a) =>
                            a.categoryId === row.categoryId
                              ? { ...a, limit: e.target.value }
                              : a,
                          ),
                        );
                        clearConfirm();
                      }}
                    />
                  </label>
                  <Button
                    variant="outline"
                    type="button"
                    aria-label={`Remove allocation for ${parent?.name ?? recorded ?? row.categoryId}`}
                    onClick={() => {
                      setRows(
                        rows.filter((a) => a.categoryId !== row.categoryId),
                      );
                      clearConfirm();
                    }}
                  >
                    Remove
                  </Button>
                </div>
              );
            })}
            <p className="budget-notice">
              <strong>
                Unallocated:{" "}
                {unallocated === null
                  ? "Enter valid amounts"
                  : money(unallocated, true)}
              </strong>
            </p>
            {allocationError && (
              <p role="alert" className="error-banner">
                {allocationError}
              </p>
            )}
          </>
        ) : (
          preview && (
            <>
              <p>
                From <strong>{monthLabel(preview.source.month)}</strong> to{" "}
                <strong>{monthLabel(month)}</strong>
              </p>
              <p>
                Overall cap:{" "}
                <strong>{money(preview.source.limitPaise, true)}</strong>
              </p>
              <ul className="copy-allocation-list">
                {preview.allocations.map((a) => (
                  <li key={a.categoryId}>
                    <span>{a.categoryLabel}</span>
                    <strong>{money(a.limitPaise, true)}</strong>
                  </li>
                ))}
              </ul>
              {!preview.allocations.length && (
                <p>No active category allocations will be copied.</p>
              )}
              <p>
                Unallocated after copy:{" "}
                {money(
                  preview.source.limitPaise -
                    preview.allocations.reduce((n, a) => n + a.limitPaise, 0),
                  true,
                )}
              </p>
              {preview.skipped.length > 0 && (
                <div className="budget-notice">
                  <p>Archived categories excluded from this new plan:</p>
                  <ul>
                    {preview.skipped.map((a) => (
                      <li key={a.categoryId}>
                        {a.categoryLabel}: {money(a.limitPaise, true)}
                      </li>
                    ))}
                  </ul>
                  <label className="budget-check">
                    <input
                      type="checkbox"
                      checked={skipped}
                      onChange={(e) => setSkipped(e.target.checked)}
                    />
                    I reviewed every excluded archived allocation; these amounts
                    will become Unallocated.
                  </label>
                </div>
              )}
              {preview.target && (
                <label className="budget-check">
                  <input
                    type="checkbox"
                    checked={overwrite}
                    onChange={(e) => setOverwrite(e.target.checked)}
                  />
                  Replace the existing {monthLabel(month)} plan, including all
                  its category allocations. Transactions remain unchanged.
                </label>
              )}
            </>
          )
        )}
        {past && (
          <label className="budget-check">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I confirm this change to a past month. Recorded transactions will
            not be changed.
          </label>
        )}
      </fieldset>
      <div className="budget-form-actions">
        <Button
          type="button"
          variant="outline"
          onClick={cancel}
          disabled={busy}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={
            busy ||
            !available ||
            !!allocationError ||
            (past && !confirmed) ||
            (mode === "copy" &&
              (!preview ||
                (!!preview.target && !overwrite) ||
                (!!preview.skipped.length && !skipped)))
          }
        >
          {busy ? "Saving…" : mode === "copy" ? "Confirm copy" : "Save budget"}
        </Button>
      </div>
      <fieldset disabled={busy || !available}>
        {mode === "edit" && base.budget && (
          <div className="budget-delete">
            <h3>Delete this month’s plan</h3>
            <p>Deletes the cap and all allocations, never transactions.</p>
            {!deleting ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleting(true)}
              >
                Delete budget
              </Button>
            ) : (
              <div>
                <p>Delete {monthLabel(month)} permanently?</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeleting(false)}
                >
                  Keep budget
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={past && !confirmed}
                  onClick={() => void submit("delete")}
                >
                  Confirm delete budget
                </Button>
              </div>
            )}
          </div>
        )}
      </fieldset>
      <div className="budget-reload">
        <p>
          Reload saved data to review conflicts; this does not replace your
          input automatically.
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={reload}
        >
          Reload saved data
        </Button>
        {stale && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              const next = capture(snapshot);
              setBase(next);
              setLimit(
                next.budget ? (next.budget.limitPaise / 100).toFixed(2) : "",
              );
              setRows(
                next.budget?.allocations.map((a) => ({
                  categoryId: a.categoryId,
                  limit: (a.limitPaise / 100).toFixed(2),
                })) ?? [],
              );
              clearConfirm();
            }}
          >
            Replace draft with saved version
          </Button>
        )}
      </div>
    </form>
  );
}
