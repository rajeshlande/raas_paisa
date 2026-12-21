"use client";

import dynamic from "next/dynamic";
const CategoryBudgetWorkspace = dynamic(
  () => import("./category-budget-workspace"),
  { ssr: false, loading: () => <p role="status">Loading monthly budget…</p> },
);
const CategoryBudgetUpgrade = dynamic(
  () => import("./category-budget-upgrade"),
  { ssr: false },
);
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { money, monthLabel, type Transaction } from "@/lib/data";
import {
  BUDGET_KEY,
  MANIFEST_KEY,
  budgetSummary,
  budgetWritesAvailable,
  kolkataMonth,
  parseBudgetLimit,
  readBudgetStore,
  validBudgetMonth,
  writeBudgetCommand,
  type Budget,
  type BudgetCommand,
  type BudgetStore,
} from "@/lib/budgets";
import { readTransactions } from "@/lib/demo-workspace";
import "./budget-workspace.css";

type Route = { month: string; edit: boolean } | null;
function route(): Route {
  const match = location.hash.match(/^#budgets\/(\d{4}-\d{2})(\/edit)?$/);
  return match && validBudgetMonth(match[1])
    ? { month: match[1], edit: !!match[2] }
    : null;
}
function go(month: string, edit = false, replace = false) {
  const hash = `#budgets/${month}${edit ? "/edit" : ""}`;
  if (location.hash === hash) return;
  history[replace ? "replaceState" : "pushState"](
    { ...history.state, raasBudgetForm: edit },
    "",
    hash,
  );
  dispatchEvent(new HashChangeEvent("hashchange"));
}
const message = (e: unknown) =>
  e instanceof Error
    ? e.message
    : "Browser storage is unavailable. No change was saved.";
export default function BudgetWorkspace({
  onBusy,
}: {
  onBusy: (value: boolean) => void;
}) {
  const [format, setFormat] = useState<number | null>(null);
  const detect = useCallback(() => {
    try {
      const raw = localStorage.getItem(MANIFEST_KEY);
      const next = raw && JSON.parse(raw).activeBudgetFormat === 2 ? 2 : 1;
      // Another tab's opt-in upgrade must not discard an open legacy draft.
      // Its old writer is disabled by compatibility validation; switch on exit.
      setFormat((current) =>
        current === 1 && next === 2 && location.hash.endsWith("/edit")
          ? 1
          : next,
      );
    } catch {
      setFormat(1);
    }
  }, []);
  useEffect(() => {
    detect();
    const changed = (e: StorageEvent) => {
      if (!e.key || e.key === MANIFEST_KEY) detect();
    };
    addEventListener("storage", changed);
    addEventListener("raas-budget-upgraded", detect);
    addEventListener("hashchange", detect);
    return () => {
      removeEventListener("storage", changed);
      removeEventListener("raas-budget-upgraded", detect);
      removeEventListener("hashchange", detect);
    };
  }, [detect]);
  return format === null ? (
    <p role="status">Loading monthly budget…</p>
  ) : format === 2 ? (
    <CategoryBudgetWorkspace onBusy={onBusy} />
  ) : (
    <LegacyBudgetWorkspace onBusy={onBusy} onUpgraded={detect} />
  );
}
function LegacyBudgetWorkspace({
  onBusy,
  onUpgraded,
}: {
  onBusy: (value: boolean) => void;
  onUpgraded: () => void;
}) {
  const [locationRoute, setRoute] = useState<Route>(null);
  const [loaded, setLoaded] = useState(false);
  const [store, setStore] = useState<BudgetStore | null>(null);
  const [items, setItems] = useState<Transaction[] | null>(null);
  const [budgetError, setBudgetError] = useState("");
  const [spendingError, setSpendingError] = useState("");
  const [available, setAvailable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEdit = useRef(false);
  const reload = useCallback(() => {
    try {
      setStore(readBudgetStore());
      setBudgetError("");
    } catch (e) {
      setBudgetError(message(e));
    }
    try {
      setItems(readTransactions());
      setSpendingError("");
    } catch {
      setItems(null);
      setSpendingError(
        "Spending could not be loaded. Saved transactions have not been changed; no zero estimate is shown.",
      );
    }
    setAvailable(budgetWritesAvailable());
    setLoaded(true);
  }, []);
  useEffect(() => {
    const sync = () => {
      const next = route();
      setRoute(next);
    };
    const changed = (event: StorageEvent) => {
      if (
        !event.key ||
        [
          BUDGET_KEY,
          MANIFEST_KEY,
          "raas_paisa_demo_workspace_v2",
          "raas_paisa_demo_transactions_v1",
          "raas_paisa_demo_configuration_v1",
        ].includes(event.key)
      )
        reload();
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
  useEffect(() => {
    if (!loaded) return;
    const returning = wasEdit.current && !locationRoute?.edit;
    wasEdit.current = !!locationRoute?.edit;
    const frame = requestAnimationFrame(() => {
      if (returning && editButton.current) editButton.current.focus();
      else if (locationRoute?.edit)
        document.getElementById("budget-limit")?.focus();
      else heading.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [locationRoute?.month, locationRoute?.edit, loaded]);
  useEffect(() => {
    document.title = `${locationRoute?.edit ? "Edit monthly budget" : "Monthly budget"} | raas paisa`;
  }, [locationRoute]);
  const month = locationRoute?.month ?? kolkataMonth();
  const budget = store?.budgets.find((b) => b.month === month) ?? null;
  let summary: ReturnType<typeof budgetSummary> | null = null;
  let aggregateError = spendingError;
  if (items && locationRoute) {
    try {
      summary = budgetSummary(items, month, budget);
    } catch (e) {
      aggregateError = message(e);
    }
  }
  async function commit(command: BudgetCommand) {
    onBusy(true);
    try {
      const next = await writeBudgetCommand(command);
      setStore(next);
      setBudgetError("");
      // The atomic write is finished; synchronous route changes are now safe.
      onBusy(false);
      // Exit the form without leaving an editable saved draft in Back history.
      if (location.hash.endsWith("/edit") && history.state?.raasBudgetForm)
        history.back();
      else go(command.month, false, true);
      toast.success(
        command.kind === "delete"
          ? "Monthly budget deleted. Transactions are unchanged."
          : "Monthly budget saved",
        {
          style: {
            color: "var(--text-strong)",
            background: "var(--surface, #fff)",
            borderColor: "var(--line)",
          },
        },
      );
    } catch (e) {
      if (
        e instanceof DOMException &&
        ["QuotaExceededError", "SecurityError"].includes(e.name)
      )
        throw new Error(
          "Couldn’t save the budget. Browser storage is full or unavailable. Your input is kept; no transaction data was changed.",
        );
      throw e;
    } finally {
      onBusy(false);
    }
  }
  function cancel() {
    if (history.state?.raasBudgetForm) history.back();
    else go(month, false, true);
  }
  const title = locationRoute?.edit
    ? budget
      ? "Edit monthly budget"
      : "Create monthly budget"
    : "Monthly budget";
  return (
    <div className="budget-workspace" data-budget-screen>
      <div className="page-heading">
        <div>
          <div className="eyebrow">A LITTLE PLAN. MORE PEACE OF MIND.</div>
          <h1 id="workspace-heading" ref={heading} tabIndex={-1}>
            {title}
            <span>.</span>
          </h1>
          <p>One monthly cap. All your expenses. No rollover.</p>
        </div>
        {!locationRoute?.edit && (
          <label className="field-label budget-month">
            Budget month
            <span>
              <CalendarDays size={17} aria-hidden="true" />
              <input
                type="month"
                aria-label="Budget month"
                min="1900-01"
                max="2100-12"
                value={month}
                onChange={(e) => {
                  if (validBudgetMonth(e.target.value)) go(e.target.value);
                }}
              />
            </span>
          </label>
        )}
      </div>
      <p className="budget-notice">
        <Check size={16} aria-hidden="true" /> Offline demo · Budgets stay in
        this browser and are shared across demo logins. No account or bank is
        connected.
      </p>
      {!loaded ? (
        <p role="status">Loading monthly budget…</p>
      ) : !locationRoute ? (
        <div className="error-banner" role="alert">
          This budget link is invalid. Choose a valid month.
          <Button
            variant="outline"
            onClick={() => go(kolkataMonth(), false, true)}
          >
            Open current month
          </Button>
        </div>
      ) : (
        <>
          {budgetError && (
            <div className="error-banner" role="alert">
              {budgetError}
              <Button variant="outline" onClick={reload}>
                Try loading budgets again
              </Button>
            </div>
          )}
          {!available && (
            <div className="budget-notice" role="status">
              Read-only: budget editing requires a secure browser with Web
              Locks. Existing budgets can still be viewed.
            </div>
          )}
          {locationRoute.edit && store ? (
            <BudgetForm
              key={month}
              month={month}
              initialStore={store}
              currentStore={store}
              budget={budget}
              available={available && !budgetError}
              reload={reload}
              cancel={cancel}
              commit={commit}
            />
          ) : (
            !locationRoute.edit && (
              <>
                <div className="budget-heading">
                  <h2>{monthLabel(month)}</h2>
                  {store && budget && (
                    <div className="budget-actions">
                      <button
                        ref={editButton}
                        className="btn btn-outline"
                        onClick={() => go(month, true)}
                        disabled={!available || !!budgetError}
                      >
                        Edit budget
                      </button>
                    </div>
                  )}
                </div>
                {aggregateError && (
                  <div className="error-banner" role="alert">
                    {aggregateError}
                    <Button variant="outline" onClick={reload}>
                      Try loading spending again
                    </Button>
                  </div>
                )}
                <div
                  className="budget-stats"
                  aria-label="Monthly budget totals"
                >
                  <div className="card">
                    <span>Monthly limit</span>
                    <strong>
                      {budgetError
                        ? "Unavailable"
                        : budget
                          ? money(budget.limitPaise, true)
                          : "Not set"}
                    </strong>
                  </div>
                  <div className="card">
                    <span>Spent this month</span>
                    <strong>
                      {summary
                        ? money(summary.spentPaise, true)
                        : "Unavailable"}
                    </strong>
                  </div>
                  <div className="card">
                    <span>Remaining</span>
                    <strong>
                      {budgetError ||
                      !summary ||
                      summary.remainingPaise === null
                        ? "—"
                        : money(summary.remainingPaise, true)}
                    </strong>
                  </div>
                </div>
                {store && !budget ? (
                  <div className="card">
                    <EmptyState
                      title="No budget set"
                      description="Give this month a little direction. Create an overall spending limit; expenses will still be allowed above it."
                    >
                      <button
                        ref={editButton}
                        className="btn btn-primary"
                        onClick={() => go(month, true)}
                        disabled={!available}
                      >
                        <Plus size={17} aria-hidden="true" />
                        Create budget
                      </button>
                    </EmptyState>
                  </div>
                ) : (
                  store &&
                  budget &&
                  !budgetError && (
                    <section
                      className="card budget-progress"
                      aria-labelledby="budget-status-heading"
                    >
                      <h2 id="budget-status-heading">
                        {summary?.status ?? "Spending unavailable"}
                      </h2>
                      {summary && (
                        <>
                          <p>
                            {summary.remainingPaise! < 0
                              ? `${money(-summary.remainingPaise!, true)} above your monthly limit.`
                              : summary.remainingPaise === 0
                                ? "Your monthly limit is fully used."
                                : `${money(summary.remainingPaise!, true)} left in your monthly plan.`}
                          </p>
                          <div
                            className="progress-track"
                            role="progressbar"
                            aria-label="Monthly budget used"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.min(
                              100,
                              Math.floor(
                                (summary.spentPaise / budget.limitPaise) * 100,
                              ),
                            )}
                            aria-valuetext={`${summary.status}. ${money(summary.spentPaise, true)} spent of ${money(budget.limitPaise, true)}.`}
                          >
                            <span
                              style={{
                                width: `${Math.min(100, (summary.spentPaise / budget.limitPaise) * 100)}%`,
                              }}
                            />
                          </div>
                          <p>
                            {summary.status === "Nearing limit"
                              ? "You’ve used at least 80% of your limit. A quick check-in can help."
                              : summary.status === "Over budget"
                                ? "Over budget is information, not a block. You can still record every expense."
                                : "Your limit guides your spending. It never blocks a transaction."}
                          </p>
                        </>
                      )}
                      <p className="budget-small">
                        Includes every expense dated in this month, regardless
                        of Activity filters or pagination. Income is excluded.
                      </p>
                      <p className="budget-small">
                        Revision {budget.revision} · Updated{" "}
                        {new Date(budget.updatedAt).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                        })}{" "}
                        IST
                      </p>
                      <p className="budget-small">
                        Choose Edit budget to change or delete this month’s
                        limit.
                      </p>
                    </section>
                  )
                )}
                <CategoryBudgetUpgrade onDone={onUpgraded} onBusy={onBusy} />
                <p className="budget-small">
                  This retained format supports overall monthly budgets. Use the
                  optional upgrade above to enable category allocations and
                  copying months.
                </p>
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
function BudgetForm({
  month,
  initialStore,
  currentStore,
  budget,
  available,
  reload,
  cancel,
  commit,
}: {
  month: string;
  initialStore: BudgetStore;
  currentStore: BudgetStore;
  budget: Budget | null;
  available: boolean;
  reload: () => void;
  cancel: () => void;
  commit: (command: BudgetCommand) => Promise<void>;
}) {
  // Capture the exact saved revision on entry; cross-tab refresh never resets input.
  const [base, setBase] = useState(() => ({
    storeRevision: initialStore.revision,
    budget,
    id: budget?.id ?? globalThis.crypto?.randomUUID?.() ?? "",
  }));
  const [limit, setLimit] = useState(() =>
    budget ? (budget.limitPaise / 100).toFixed(2) : "",
  );
  const [confirmed, setConfirmed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const past = month < kolkataMonth();
  useEffect(() => {
    input.current?.focus();
  }, []);
  const stale = currentStore.revision !== base.storeRevision;
  async function submit(kind: "save" | "delete") {
    setError("");
    if (kind === "save") {
      try {
        parseBudgetLimit(limit);
      } catch (e) {
        setError(message(e));
        input.current?.focus();
        return;
      }
    }
    setBusy(true);
    try {
      const common = {
        id: base.id,
        month,
        expectedStoreRevision: base.storeRevision,
        recordRevision: base.budget?.revision ?? 0,
        confirmPastEdit: confirmed,
      };
      await commit(
        kind === "save" ? { ...common, kind, limit } : { ...common, kind },
      );
    } catch (e) {
      setError(message(e));
      requestAnimationFrame(() => errorBox.current?.focus());
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="card budget-form"
      aria-labelledby="budget-form-heading"
      aria-busy={busy}
    >
      <button className="budget-text-button" onClick={cancel} disabled={busy}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to monthly budget
      </button>
      <h2 id="budget-form-heading">{monthLabel(month)}</h2>
      <p>
        The month is fixed. Changing a limit never edits or deletes
        transactions.
      </p>
      {stale && (
        <div className="budget-notice" role="status">
          Saved budget data changed in another tab. Your input is kept. Reload
          the saved version before making another change.
        </div>
      )}
      <form
        data-protect-draft
        onSubmit={(e) => {
          e.preventDefault();
          void submit("save");
        }}
        noValidate
      >
        <label className="field-label" htmlFor="budget-limit">
          Monthly limit (INR)
        </label>
        <input
          id="budget-limit"
          className="budget-limit"
          ref={input}
          inputMode="decimal"
          autoComplete="off"
          maxLength={11}
          value={limit}
          aria-describedby="budget-limit-hint budget-form-error"
          aria-invalid={!!error}
          onChange={(e) => {
            setLimit(e.target.value);
            setConfirmed(false);
            setDeleting(false);
          }}
          disabled={busy}
        />
        <p id="budget-limit-hint" className="budget-small">
          ₹0.01 to ₹9,99,99,999.99. Up to two decimals; no commas. This is an
          overall cap, not a category allocation.
        </p>
        {past && (
          <div className="budget-notice">
            <p>
              This is a past month. Review the amount and confirm this
              correction.
            </p>
            <label className="budget-check">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                disabled={busy}
              />
              I confirm this past-month change.
            </label>
          </div>
        )}
        <p
          id="budget-form-error"
          ref={errorBox}
          tabIndex={-1}
          className="field-error"
          role={error ? "alert" : undefined}
        >
          {error}
        </p>
        <div className="budget-form-actions">
          <Button
            variant="outline"
            type="button"
            onClick={cancel}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={busy || !available || stale || (past && !confirmed)}
          >
            {busy ? "Saving…" : "Save budget"}
          </Button>
        </div>
      </form>
      {(stale || error) && (
        <div className="budget-reload">
          <p className="budget-small">
            Reload replaces your unsaved amount with the latest saved value. It
            does not save anything.
          </p>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              try {
                const next = readBudgetStore();
                const saved =
                  next.budgets.find((b) => b.month === month) ?? null;
                setBase({
                  storeRevision: next.revision,
                  budget: saved,
                  id: saved?.id ?? base.id,
                });
                setLimit(saved ? (saved.limitPaise / 100).toFixed(2) : "");
                setConfirmed(false);
                setDeleting(false);
                setError("");
                reload();
                input.current?.focus();
              } catch (e) {
                setError(message(e));
              }
            }}
          >
            Reload saved version
          </Button>
        </div>
      )}
      {base.budget && (
        <div className="budget-delete">
          <h3>Delete this monthly budget</h3>
          <p>Only the cap is removed. Every transaction stays as recorded.</p>
          {!deleting ? (
            <Button
              variant="outline"
              disabled={busy || !available || stale}
              onClick={() => {
                setDeleting(true);
                setConfirmed(false);
              }}
            >
              Delete budget
            </Button>
          ) : (
            <div
              className="budget-notice"
              role="group"
              aria-label="Confirm budget deletion"
            >
              <p>
                Delete the {monthLabel(month)} budget of{" "}
                {money(base.budget.limitPaise, true)}? This cannot be undone.
              </p>
              {past && (
                <p>Also confirm the past-month change above to continue.</p>
              )}
              <div className="budget-actions">
                <Button
                  variant="outline"
                  onClick={() => setDeleting(false)}
                  disabled={busy}
                >
                  Keep budget
                </Button>
                <Button
                  variant="danger"
                  disabled={busy || !available || stale || (past && !confirmed)}
                  onClick={() => void submit("delete")}
                >
                  {busy ? "Deleting…" : "Confirm delete budget"}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
