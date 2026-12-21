"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { money, monthLabel } from "@/lib/data";
import {
  accountBudgetMonth,
  accountBudgetInput,
  accountBudgetPaise,
  accountBudgetSnapshot,
  accountBudgetSummary,
  budgetMonthNow,
  createAccountBudget,
  updateAccountBudget,
  deleteAccountBudget,
  copyAccountBudget,
  type AccountBudgetSnapshot,
  type AccountBudgetCopyPreview,
} from "@/lib/account-budgets";
import { request } from "./request";
import { z } from "zod";
import "../budget-workspace.css";
const message = (e: unknown) =>
  e instanceof z.ZodError
    ? (e.issues[0]?.message ?? "Check your input.")
    : e instanceof Error
      ? e.message
      : "Account data is unavailable. Your input is kept.";
async function read(month: string) {
  return accountBudgetSnapshot.parse(
    await request(`/api/finance/budgets?month=${month}`),
  );
}
function useToday() {
  const [today, setToday] = useState(budgetMonthNow());
  useEffect(() => {
    const sync = () => setToday(budgetMonthNow()),
      timer = setInterval(sync, 60000);
    addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      removeEventListener("focus", sync);
    };
  }, []);
  return today;
}
function useFormNavigation(onClose: () => void, busy: boolean) {
  const ref = useRef({ onClose, busy });
  ref.current = { onClose, busy };
  const marker = useRef("");
  useEffect(() => {
    marker.current = crypto.randomUUID();
    const previous = location.href;
    history.pushState(
      { ...history.state, accountBudgetForm: marker.current },
      "",
      "#account-budgets/form",
    );
    const pop = () => {
      if (history.state?.accountBudgetForm === marker.current) return;
      if (ref.current.busy) {
        history.pushState(
          { ...history.state, accountBudgetForm: marker.current },
          "",
          "#account-budgets/form",
        );
        return;
      }
      ref.current.onClose();
    };
    addEventListener("popstate", pop);
    return () => {
      removeEventListener("popstate", pop);
      if (history.state?.accountBudgetForm === marker.current) {
        history.replaceState(
          { ...history.state, accountBudgetForm: false },
          "",
          location.hash === "#account-budgets/form" ? previous : location.href,
        );
      }
    };
  }, []);
  return () => {
    if (ref.current.busy) return;
    if (history.state?.accountBudgetForm === marker.current) history.back();
    else ref.current.onClose();
  };
}
export default function AccountBudgets({
  refresh,
  onBusy,
  enabled,
}: {
  refresh: number;
  onBusy: (busy: boolean) => void;
  enabled: boolean;
}) {
  const [month, setMonth] = useState(budgetMonthNow()),
    [data, setData] = useState<AccountBudgetSnapshot | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [form, setForm] = useState<"edit" | "delete" | "copy" | null>(null),
    [working, setWorking] = useState(false),
    [tick, setTick] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null),
    returning = useRef("account-budget-edit");
  const busy = useCallback(
    (value: boolean) => {
      setWorking(value);
      onBusy(value);
    },
    [onBusy],
  );
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    setError("");
    read(month)
      .then((next) => {
        if (active) setData(next);
      })
      .catch((e) => {
        if (active) {
          setError(message(e));
          setData(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, refresh, tick, enabled]);
  useEffect(() => {
    if (!form)
      requestAnimationFrame(() =>
        (
          document.getElementById(returning.current) ?? heading.current
        )?.focus(),
      );
  }, [form]);
  const close = useCallback(() => setForm(null), []);
  const saved = () => {
    setNotice(
      "Account budget saved. Only limits changed; spending and transactions are unchanged.",
    );
    setData(null);
    setTick((n) => n + 1);
  };
  function open(mode: "edit" | "copy" | "delete", id: string) {
    returning.current = id;
    setNotice("");
    setForm(mode);
  }
  if (!enabled)
    return (
      <section className="budget-workspace">
        <h2>Account budgets</h2>
        <p className="budget-notice">
          Enable account subcategories in Configuration first so category
          identities are stable. This does not import demo budgets or create
          starter allocations.
        </p>
      </section>
    );
  const summary = data ? accountBudgetSummary(data) : null;
  return (
    <section className="budget-workspace" aria-label="Account budgets">
      <h2 ref={heading} tabIndex={-1}>
        Account monthly budgets
      </h2>
      <p className="budget-notice">
        Online account only · no rollover, income-based cap, offline queue or
        demo import. Spending covers every expense in the selected calendar
        month, including children and No subcategory exactly once.
      </p>
      {!form && (
        <label className="field-label budget-month">
          Budget month
          <input
            type="month"
            aria-label="Account budget month"
            min="1900-01"
            max="2100-12"
            value={month}
            onChange={(e) => {
              if (accountBudgetMonth.safeParse(e.target.value).success) {
                setMonth(e.target.value);
                setData(null);
                setNotice("");
              }
            }}
          />
        </label>
      )}
      {notice && (
        <p role="status" className="budget-notice">
          {notice}
        </p>
      )}
      {error && (
        <p className="error-banner" role="alert">
          {error}{" "}
          <Button variant="outline" onClick={() => setTick((n) => n + 1)}>
            Reload budgets
          </Button>
        </p>
      )}
      {form === "copy" ? (
        <CopyForm
          month={month}
          close={close}
          busyChanged={busy}
          saved={saved}
        />
      ) : form && data ? (
        <BudgetForm
          key={`${form}/${month}`}
          mode={form}
          initial={data}
          onReload={setData}
          close={close}
          busyChanged={busy}
          saved={saved}
        />
      ) : (
        !form && (
          <>
            {loading && <p role="status">Loading account budget…</p>}
            {data && summary && (
              <>
                <div className="budget-heading">
                  <h3>{monthLabel(month)}</h3>
                  <div className="budget-actions">
                    <Button
                      id="account-budget-edit"
                      disabled={working || loading}
                      onClick={() => open("edit", "account-budget-edit")}
                    >
                      {data.budget
                        ? "Edit account budget"
                        : "Set account budget"}
                    </Button>
                    <Button
                      id="account-budget-copy"
                      variant="outline"
                      disabled={working || loading || month === "1900-01"}
                      onClick={() => open("copy", "account-budget-copy")}
                    >
                      Copy previous month
                    </Button>
                    {data.budget && (
                      <Button
                        id="account-budget-delete"
                        variant="outline"
                        disabled={working || loading}
                        onClick={() => open("delete", "account-budget-delete")}
                      >
                        Delete account budget
                      </Button>
                    )}
                  </div>
                </div>
                <div
                  className="budget-stats"
                  aria-label="Account budget totals"
                >
                  {[
                    [
                      "Overall limit",
                      data.budget
                        ? money(data.budget.limitPaise, true)
                        : "Not set",
                    ],
                    ["Full-month spending", money(summary.spentPaise, true)],
                    [
                      "Remaining",
                      summary.remainingPaise === null
                        ? "Not budgeted"
                        : money(summary.remainingPaise, true),
                    ],
                    [
                      "Unallocated",
                      summary.unallocatedPaise === null
                        ? "No plan"
                        : money(summary.unallocatedPaise, true),
                    ],
                  ].map(([label, value]) => (
                    <div className="card" key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
                <section
                  className="card budget-progress"
                  aria-label="Account budget status"
                >
                  <h3>{summary.status}</h3>
                  <p>
                    {data.budget
                      ? `Revision ${data.budget.revision} · Updated ${new Date(data.budget.updatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`
                      : "No budget is set. Spending is still recorded; a missing budget is not a zero cap."}
                  </p>
                  <p>
                    Unallocated is the part of the cap without category limits,
                    not money remaining after spending.
                  </p>
                  <div className="allocation-report">
                    {summary.rows.map((row) => (
                      <article
                        key={row.id}
                        aria-label={`${row.name} account budget`}
                      >
                        <h4>
                          {row.name}
                          {row.archived ? " · Archived" : ""}
                        </h4>
                        {row.recordedLabel &&
                          row.recordedLabel !== row.name && (
                            <p className="budget-small">
                              Recorded allocation label: {row.recordedLabel}
                            </p>
                          )}
                        <span className="allocation-status">{row.status}</span>
                        <dl>
                          <div>
                            <dt>Limit</dt>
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
                    <article aria-label="Unmapped account spending">
                      <h4>Unmapped</h4>
                      <p>
                        {money(summary.unmappedPaise, true)} · included in
                        overall spending; no guessed category.
                      </p>
                    </article>
                  </div>
                </section>
              </>
            )}
          </>
        )
      )}
    </section>
  );
}
function BudgetForm({
  mode,
  initial,
  onReload,
  close,
  busyChanged,
  saved,
}: {
  mode: "edit" | "delete";
  initial: AccountBudgetSnapshot;
  onReload: (snapshot: AccountBudgetSnapshot) => void;
  close: () => void;
  busyChanged: (v: boolean) => void;
  saved: () => void;
}) {
  const [base, setBase] = useState(initial),
    [limit, setLimit] = useState(
      initial.budget ? accountBudgetInput(initial.budget.limitPaise) : "",
    ),
    [allocations, setAllocations] = useState<Record<string, string>>(() =>
      Object.fromEntries(
        initial.budget?.allocations.map((a) => [
          a.categoryId,
          accountBudgetInput(a.limitPaise),
        ]) ?? [],
      ),
    );
  const [id] = useState(() => initial.budget?.id ?? crypto.randomUUID()),
    [past, setPast] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const today = useToday(),
    back = useFormNavigation(close, busy),
    title = useRef<HTMLHeadingElement>(null),
    alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    requestAnimationFrame(() => title.current?.focus());
  }, []);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  const parents = base.parents.filter(
    (p) =>
      p.active || base.budget?.allocations.some((a) => a.categoryId === p.id),
  );
  let unallocated: string = "Check the amounts";
  try {
    unallocated = money(
      accountBudgetPaise(limit) -
        Object.values(allocations).reduce(
          (n, v) => n + accountBudgetPaise(v, true),
          0,
        ),
      true,
    );
  } catch {
    /* Empty/invalid draft is not treated as a saved zero. */
  }
  function changed() {
    setPast(false);
    setError("");
  }
  async function reload() {
    setBusy(true);
    busyChanged(true);
    try {
      const next = await read(base.month);
      setBase(next);
      onReload(next);
      setLimit(next.budget ? accountBudgetInput(next.budget.limitPaise) : "");
      setAllocations(
        Object.fromEntries(
          next.budget?.allocations.map((a) => [
            a.categoryId,
            accountBudgetInput(a.limitPaise),
          ]) ?? [],
        ),
      );
      setPast(false);
      setError("");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      busyChanged(false);
    }
  }
  async function submit() {
    setError("");
    if (!navigator.onLine) {
      setError(
        "An online connection is required. Your input is kept; nothing is queued.",
      );
      return;
    }
    setBusy(true);
    busyChanged(true);
    try {
      const common = {
        contractVersion: 2 as const,
        configurationRevision: base.configurationRevision,
        confirmPastEdit: past,
      };
      if (mode === "delete") {
        if (!base.budget)
          throw new Error(
            "The budget is no longer available. Cancel and review.",
          );
        await request(
          `/api/finance/budgets/${base.budget.id}`,
          "DELETE",
          deleteAccountBudget.parse({
            ...common,
            revision: base.budget.revision,
          }),
        );
      } else {
        const values = {
          ...common,
          limit,
          allocations: Object.entries(allocations).map(
            ([categoryId, limit]) => ({ categoryId, limit }),
          ),
        };
        if (base.budget)
          await request(
            `/api/finance/budgets/${base.budget.id}`,
            "PATCH",
            updateAccountBudget.parse({
              ...values,
              revision: base.budget.revision,
            }),
          );
        else
          await request(
            "/api/finance/budgets",
            "POST",
            createAccountBudget.parse({ ...values, id, month: base.month }),
          );
      }
      saved();
      setBusy(false);
      busyChanged(false);
      close();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      busyChanged(false);
    }
  }
  return (
    <section className="card budget-form" data-account-budget-form>
      <Button variant="outline" disabled={busy} onClick={back}>
        Back to account budgets
      </Button>
      <h3 ref={title} tabIndex={-1}>
        {mode === "delete"
          ? "Delete account budget"
          : base.budget
            ? "Edit account budget"
            : "Set account budget"}{" "}
        · {monthLabel(base.month)}
      </h3>
      <p>
        {mode === "delete"
          ? "Deletes this cap and its allocations only. Transactions, configuration and recorded spending will remain."
          : "Explicit save replaces this month’s limits together, never spending. Leave a category unselected for Not budgeted; zero is an explicit allocation."}
      </p>
      <form
        data-protect-draft
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {mode === "edit" && (
          <>
            <label className="field-label">
              Overall limit (INR)
              <input
                aria-label="Account overall limit (INR)"
                inputMode="decimal"
                value={limit}
                disabled={busy}
                maxLength={11}
                onChange={(e) => {
                  setLimit(e.target.value);
                  changed();
                }}
              />
            </label>
            <fieldset disabled={busy}>
              <legend>Optional category allocations</legend>
              {parents.map((parent) => (
                <div className="allocation-edit-row" key={parent.id}>
                  <label className="budget-check">
                    <input
                      type="checkbox"
                      aria-label={`Allocate ${parent.name}`}
                      checked={parent.id in allocations}
                      onChange={(e) => {
                        setAllocations((old) => {
                          const next = { ...old };
                          if (e.target.checked) next[parent.id] = "0.00";
                          else delete next[parent.id];
                          return next;
                        });
                        changed();
                      }}
                    />
                    {parent.name}
                    {parent.active ? "" : " (archived — retained this month)"}
                  </label>
                  {parent.id in allocations && (
                    <label className="field-label">
                      Allocation for {parent.name} (INR)
                      <input
                        aria-label={`Allocation for ${parent.name} (INR)`}
                        inputMode="decimal"
                        maxLength={11}
                        value={allocations[parent.id]}
                        onChange={(e) => {
                          setAllocations((old) => ({
                            ...old,
                            [parent.id]: e.target.value,
                          }));
                          changed();
                        }}
                      />
                    </label>
                  )}
                </div>
              ))}
            </fieldset>
            <p className="budget-notice" role="status">
              Unallocated: {unallocated}
            </p>
          </>
        )}
        {base.month < today && (
          <label className="budget-check">
            <input
              type="checkbox"
              disabled={busy}
              checked={past}
              onChange={(e) => setPast(e.target.checked)}
            />
            I confirm this change to a past month.
          </label>
        )}
        {error && (
          <p tabIndex={-1} ref={alert} role="alert" className="error-banner">
            {error} Your input is kept. If a response was interrupted, reload
            saved values before retrying.
          </p>
        )}
        <div className="budget-form-actions">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={back}
          >
            Cancel
          </Button>
          <Button
            variant={mode === "delete" ? "danger" : "default"}
            disabled={busy || (base.month < today && !past)}
            type="submit"
          >
            {busy
              ? "Saving…"
              : mode === "delete"
                ? "Delete budget"
                : "Save account budget"}
          </Button>
        </div>
      </form>
      <div className="budget-reload">
        <p>
          Reload saved version replaces every unsaved amount/selection and
          clears confirmation. It does not save.
        </p>
        <Button variant="outline" disabled={busy} onClick={() => void reload()}>
          Reload saved version
        </Button>
      </div>
    </section>
  );
}
function CopyForm({
  month,
  close,
  busyChanged,
  saved,
}: {
  month: string;
  close: () => void;
  busyChanged: (v: boolean) => void;
  saved: () => void;
}) {
  const [preview, setPreview] = useState<AccountBudgetCopyPreview | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [past, setPast] = useState(false),
    [replace, setReplace] = useState(false),
    [excluded, setExcluded] = useState(false),
    [id] = useState(() => crypto.randomUUID());
  const today = useToday(),
    back = useFormNavigation(close, busy),
    heading = useRef<HTMLHeadingElement>(null);
  const load = useCallback(async () => {
    setBusy(true);
    busyChanged(true);
    try {
      const next = await request<AccountBudgetCopyPreview>(
        `/api/finance/budgets/copy?month=${month}`,
      );
      setPreview(next);
      setError("");
      setPast(false);
      setReplace(false);
      setExcluded(false);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      busyChanged(false);
    }
  }, [month, busyChanged]);
  useEffect(() => {
    void load();
    requestAnimationFrame(() => heading.current?.focus());
  }, [load]);
  async function confirm() {
    if (!preview?.source.budget) return;
    setBusy(true);
    busyChanged(true);
    try {
      if (!navigator.onLine)
        throw new Error("An online connection is required. Nothing is queued.");
      const body = copyAccountBudget.parse({
        contractVersion: 2,
        id: preview.target.budget?.id ?? id,
        month,
        revision: preview.target.budget?.revision ?? 0,
        sourceId: preview.source.budget.id,
        sourceRevision: preview.source.budget.revision,
        configurationRevision: preview.target.configurationRevision,
        confirmPastEdit: past,
        confirmReplace: replace,
        acknowledgeExcluded: excluded,
      });
      await request("/api/finance/budgets/copy", "POST", body);
      saved();
      setBusy(false);
      busyChanged(false);
      close();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      busyChanged(false);
    }
  }
  return (
    <section className="card budget-form" data-account-budget-copy>
      <Button variant="outline" disabled={busy} onClick={back}>
        Back to account budgets
      </Button>
      <h3 ref={heading} tabIndex={-1}>
        Copy previous month into {monthLabel(month)}
      </h3>
      <p>
        Limits only, never transactions, spending, income or source record IDs.
        Source/target/configuration revisions are checked again atomically on
        confirmation.
      </p>
      {error && (
        <p role="alert" className="error-banner">
          {error} The preview is kept. Reload it explicitly to review current
          limits before retrying.
        </p>
      )}
      {preview && (
        <>
          <p>
            From {monthLabel(preview.source.month)} · Overall limit{" "}
            {money(preview.source.budget!.limitPaise, true)} · Unallocated after
            exclusions {money(preview.unallocatedPaise, true)}
          </p>
          <ul>
            {preview.included.map((a) => (
              <li key={a.categoryId}>
                {preview.target.parents.find((p) => p.id === a.categoryId)
                  ?.name ?? a.categoryLabel}
                : {money(a.limitPaise, true)}
              </li>
            ))}
          </ul>
          {!preview.included.length && (
            <p>No active allocations will be copied; the cap is preserved.</p>
          )}
          {preview.excluded.length > 0 && (
            <>
              <h4>Archived allocations excluded</h4>
              <ul>
                {preview.excluded.map((a) => (
                  <li key={a.categoryId}>
                    {preview.target.parents.find((p) => p.id === a.categoryId)
                      ?.name ?? a.categoryLabel}
                    : {money(a.limitPaise, true)}
                  </li>
                ))}
              </ul>
              <label className="budget-check">
                <input
                  type="checkbox"
                  checked={excluded}
                  disabled={busy}
                  onChange={(e) => setExcluded(e.target.checked)}
                />
                I acknowledge the excluded archived allocations.
              </label>
            </>
          )}
          {preview.target.budget && (
            <label className="budget-check">
              <input
                type="checkbox"
                checked={replace}
                disabled={busy}
                onChange={(e) => setReplace(e.target.checked)}
              />
              Replace this month’s existing budget and allocations.
            </label>
          )}
          {month < today && (
            <label className="budget-check">
              <input
                type="checkbox"
                checked={past}
                disabled={busy}
                onChange={(e) => setPast(e.target.checked)}
              />
              I confirm this change to a past month.
            </label>
          )}
        </>
      )}
      <div className="budget-form-actions">
        <Button variant="outline" disabled={busy} onClick={back}>
          Cancel
        </Button>
        <Button
          disabled={
            busy ||
            !preview ||
            (preview.excluded.length > 0 && !excluded) ||
            (!!preview.target.budget && !replace) ||
            (month < today && !past)
          }
          onClick={() => void confirm()}
        >
          Confirm account copy
        </Button>
      </div>
      <div className="budget-reload">
        <Button variant="outline" disabled={busy} onClick={() => void load()}>
          Reload copy preview
        </Button>
      </div>
    </section>
  );
}
