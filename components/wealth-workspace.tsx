"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { dateLabel, money, validDate } from "@/lib/data";
import { MANIFEST_KEY } from "@/lib/budgets";
import {
  GROUPS,
  WEALTH_KEY,
  balanceInput,
  currentWealth,
  kolkataToday,
  observationOn,
  parseWealthBalance,
  readWealthStore,
  wealthWritesAvailable,
  writeWealthCommand,
  type WealthCommand,
  type WealthItem,
  type WealthStore,
} from "@/lib/wealth";
import "./wealth-workspace.css";

const WealthHistory = dynamic(() => import("./wealth-history"), {
  loading: () => <p role="status">Loading valuation history…</p>,
});

type Mode = "create" | "balance" | "edit" | "close";
type Route =
  | { mode: "overview" }
  | { mode: "history"; id?: string; query: string }
  | { mode: Mode; id?: string; date?: string }
  | null;
function route(): Route {
  if (location.hash === "#net-worth") return { mode: "overview" };
  if (location.hash === "#net-worth/items/new") return { mode: "create" };
  const historyMatch = location.hash.match(
    /^#net-worth(?:\/items\/([0-9a-f-]{36}))?\/history(?:\?(.*))?$/i,
  );
  if (historyMatch)
    return {
      mode: "history",
      id: historyMatch[1],
      query: historyMatch[2] ?? "",
    };
  const correction = location.hash.match(
    /^#net-worth\/items\/([0-9a-f-]{36})\/balance\?date=(\d{4}-\d{2}-\d{2})$/i,
  );
  if (correction)
    return validDate(correction[2]) && correction[2] <= kolkataToday()
      ? { mode: "balance", id: correction[1], date: correction[2] }
      : null;
  const match = location.hash.match(
    /^#net-worth\/items\/([0-9a-f-]{36})\/(balance|edit|close)$/i,
  );
  return match ? { id: match[1], mode: match[2] as Mode } : null;
}
function go(path: string, replace = false) {
  history[replace ? "replaceState" : "pushState"](
    { ...history.state, raasWealthForm: path !== "#net-worth" },
    "",
    path,
  );
  dispatchEvent(new HashChangeEvent("hashchange"));
}
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Storage is unavailable. No change was saved.";
export default function WealthWorkspace({
  onBusy,
}: {
  onBusy: (busy: boolean) => void;
}) {
  const [locationRoute, setRoute] = useState<Route>(null);
  const [store, setStore] = useState<WealthStore | null>(null);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(kolkataToday());
  const [available, setAvailable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const returning = useRef<string | null>(null);
  const reload = useCallback(() => {
    try {
      setStore(readWealthStore());
      setError("");
    } catch (e) {
      setError(message(e));
    }
    setToday(kolkataToday());
    setAvailable(wealthWritesAvailable());
    setLoaded(true);
  }, []);
  useEffect(() => {
    const sync = () => setRoute(route());
    const changed = (e: StorageEvent) => {
      if (
        !e.key ||
        [
          WEALTH_KEY,
          MANIFEST_KEY,
          "raas_paisa_demo_workspace_v2",
          "raas_paisa_demo_budgets_v1",
          "raas_paisa_demo_budgets_v2",
          "raas_paisa_demo_transactions_v1",
          "raas_paisa_demo_configuration_v1",
        ].includes(e.key)
      )
        reload();
    };
    sync();
    reload();
    addEventListener("hashchange", sync);
    addEventListener("popstate", sync);
    addEventListener("storage", changed);
    addEventListener("focus", reload);
    const timer = setInterval(() => setToday(kolkataToday()), 60000);
    return () => {
      clearInterval(timer);
      removeEventListener("hashchange", sync);
      removeEventListener("popstate", sync);
      removeEventListener("storage", changed);
      removeEventListener("focus", reload);
    };
  }, [reload]);
  const mode = locationRoute?.mode;
  const routeId =
    locationRoute && "id" in locationRoute ? locationRoute.id : undefined;
  const routeDate =
    locationRoute && "date" in locationRoute ? locationRoute.date : undefined;
  useEffect(() => {
    if (!loaded || mode === "history") return;
    const frame = requestAnimationFrame(() => {
      if (mode === "overview") {
        const target = returning.current
          ? document.getElementById(returning.current)
          : null;
        (target ?? heading.current)?.focus();
        returning.current = null;
      } else {
        const form = document.querySelector<HTMLElement>("[data-wealth-form]");
        // A user (or assistive technology) may reach a control before this frame.
        // Never steal that focus while they are entering a name/balance/date.
        if (form?.contains(document.activeElement)) return;
        (
          form?.querySelector<HTMLElement>("input:not([disabled])") ??
          heading.current
        )?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [mode, routeId, loaded]);
  const title =
    mode === "history"
      ? "Your wealth history"
      : mode === "create"
        ? "Add an asset or debt"
        : mode === "balance"
          ? "Update a balance"
          : mode === "edit"
            ? "Edit item"
            : mode === "close"
              ? "Close with zero balance"
              : "Your net worth";
  useEffect(() => {
    document.title = `${title} | raas paisa`;
  }, [title]);
  const selected = store?.items.find((i) => i.id === routeId) ?? null;
  let summary: ReturnType<typeof currentWealth> | null = null;
  let aggregateError = "";
  if (store && !error)
    try {
      summary = currentWealth(store, today);
    } catch (e) {
      aggregateError = message(e);
    }
  function open(path: string, focusId: string) {
    returning.current = focusId;
    go(path);
  }
  function cancel() {
    if (history.state?.raasWealthForm) history.back();
    else go("#net-worth", true);
  }
  async function commit(command: WealthCommand) {
    onBusy(true);
    try {
      const next = await writeWealthCommand(command);
      setStore(next);
      setError("");
      onBusy(false);
      if (history.state?.raasWealthForm) history.back();
      else go("#net-worth", true);
      toast.success(
        command.kind === "close"
          ? "Item closed with a dated zero. History retained."
          : "Net-worth item saved",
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
          "Couldn’t save net worth. Browser storage is full or unavailable. Your input is kept; history, budgets and transactions are unchanged.",
        );
      throw e;
    } finally {
      onBusy(false);
    }
  }
  const rows = (list: NonNullable<typeof summary>["rows"]) =>
    list.map(({ item, value, stale }) => (
      <article
        className="card wealth-item"
        key={item.id}
        aria-label={item.name}
      >
        <div className="wealth-item-top">
          <div>
            <h3>{item.name}</h3>
            <p>
              {item.kind === "asset" ? "Asset" : "Liability"} ·{" "}
              {(GROUPS[item.kind] as Record<string, string>)[item.group] ??
                item.group}
            </p>
          </div>
          <strong>{value ? money(value.amountPaise, true) : "Unknown"}</strong>
        </div>
        <p className="wealth-small">
          {value
            ? `Valued ${dateLabel(value.valuationDate)}`
            : "No eligible valuation yet; not assumed zero."}
          {stale && " · Stale: more than 35 days old"}
          {item.closedOn && ` · Closed ${dateLabel(item.closedOn)}`}
        </p>
        <p className="wealth-small">
          Revision {item.revision} · Updated{" "}
          {new Date(item.updatedAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })}{" "}
          IST
        </p>
        <div className="wealth-actions">
          <Button
            id={`history-${item.id}`}
            variant="outline"
            aria-label={`View valuation history for ${item.name}`}
            onClick={() =>
              open(`#net-worth/items/${item.id}/history`, `history-${item.id}`)
            }
          >
            View history
          </Button>
          {(!item.closedOn || item.closedOn > "1900-01-01") && (
            <button
              id={`balance-${item.id}`}
              className="btn btn-outline"
              disabled={!available || !!error}
              aria-label={`${item.closedOn ? "Correct earlier balance for" : "Update balance for"} ${item.name}`}
              onClick={() =>
                open(
                  `#net-worth/items/${item.id}/balance`,
                  `balance-${item.id}`,
                )
              }
            >
              {item.closedOn ? "Correct earlier balance" : "Update balance"}
            </button>
          )}
          <button
            id={`edit-${item.id}`}
            className="btn btn-outline"
            disabled={!available || !!error}
            aria-label={`Edit item ${item.name}`}
            onClick={() =>
              open(`#net-worth/items/${item.id}/edit`, `edit-${item.id}`)
            }
          >
            Edit item
          </button>
          {!item.closedOn && (
            <button
              id={`close-${item.id}`}
              className="btn btn-outline"
              disabled={!available || !!error}
              aria-label={`Close item ${item.name}`}
              onClick={() =>
                open(`#net-worth/items/${item.id}/close`, `close-${item.id}`)
              }
            >
              Close item
            </button>
          )}
        </div>
      </article>
    ));
  return (
    <div className="wealth-workspace" data-wealth-screen>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WEALTH. AT YOUR PACE.</div>
          <h1 id="workspace-heading" ref={heading} tabIndex={-1}>
            {title}
            <span>.</span>
          </h1>
          <p>Manual balances, not bank-connected or market-priced values.</p>
        </div>
        {mode === "overview" && (
          <button
            className="btn btn-primary"
            id="wealth-add"
            disabled={
              !available || !store || !!error || store.items.length >= 100
            }
            onClick={() => open("#net-worth/items/new", "wealth-add")}
          >
            <Plus size={17} aria-hidden="true" />
            Add item
          </button>
        )}
      </div>
      <p className="wealth-notice">
        Offline demo · Shared across demo logins in this browser, not private
        cloud data. Balances never become income or expenses and never affect
        budgets or Recorded balance.
      </p>
      {!loaded ? (
        <p role="status">Loading net worth…</p>
      ) : (
        <>
          {error && (
            <div className="error-banner" role="alert">
              {error}
              <Button variant="outline" onClick={reload}>
                Try loading net worth again
              </Button>
            </div>
          )}
          {!available && (
            <p className="wealth-notice" role="status">
              Read-only: net-worth editing requires a secure browser with Web
              Locks.
            </p>
          )}
          {!locationRoute ? (
            <div className="error-banner" role="alert">
              This net-worth link is invalid.
              <Button variant="outline" onClick={() => go("#net-worth", true)}>
                Back to net worth
              </Button>
            </div>
          ) : mode === "history" && store && !error ? (
            <WealthHistory
              store={store}
              today={today}
              itemId={routeId}
              query={
                locationRoute && "query" in locationRoute
                  ? locationRoute.query
                  : ""
              }
              available={available}
              focusId={returning.current ?? undefined}
              onNavigate={(path, focusId) =>
                open(path, focusId ?? "wealth-history-heading")
              }
              onCorrect={(id, date, focusId) =>
                open(`#net-worth/items/${id}/balance?date=${date}`, focusId)
              }
            />
          ) : mode !== "overview" && mode !== "history" && store ? (
            mode !== "create" && !selected ? (
              <div className="error-banner" role="alert">
                This item is no longer available.
                <Button
                  variant="outline"
                  onClick={() => go("#net-worth", true)}
                >
                  Back to net worth
                </Button>
              </div>
            ) : (
              <WealthForm
                key={`${mode}/${routeId ?? "new"}/${routeDate ?? ""}`}
                mode={mode as Mode}
                itemId={routeId}
                correctionDate={routeDate}
                initialStore={store}
                currentStore={store}
                available={available && !error}
                cancel={cancel}
                reload={reload}
                commit={commit}
              />
            )
          ) : (
            mode === "overview" && (
              <>
                <Button
                  id="wealth-history-open"
                  variant="outline"
                  onClick={() =>
                    open("#net-worth/history", "wealth-history-open")
                  }
                >
                  History & month-end trends
                </Button>
                {aggregateError && (
                  <p className="error-banner" role="alert">
                    {aggregateError}
                  </p>
                )}
                <div
                  className="wealth-stats"
                  aria-label="Current net-worth totals"
                >
                  {[
                    ["Assets", summary?.assetsPaise],
                    ["Liabilities", summary?.liabilitiesPaise],
                    ["Net worth", summary?.netWorthPaise],
                  ].map(([label, value]) => (
                    <div className="card" key={label}>
                      <span>
                        {label}
                        {summary?.incomplete ? " (known balances)" : ""}
                      </span>
                      <strong>
                        {!summary
                          ? "Unavailable"
                          : !summary.rows.length
                            ? "—"
                            : summary.rows.every((r) => !r.value)
                              ? "Unknown"
                              : money(value as number, true)}
                      </strong>
                    </div>
                  ))}
                </div>
                {summary && (
                  <>
                    {(summary.staleCount > 0 || summary.incomplete) && (
                      <p className="wealth-notice" role="status">
                        {summary.staleCount > 0
                          ? `${summary.staleCount} item(s) have valuations more than 35 days old. `
                          : ""}
                        {summary.incomplete
                          ? "Some items have no eligible valuation; totals are incomplete, not assumed zero."
                          : "Older manual values are carried forward with their dates. Review them when you can."}
                      </p>
                    )}
                    {!store?.items.length ? (
                      <section className="card wealth-empty">
                        <h2>A clearer view starts with one item.</h2>
                        <p>
                          Add a bank balance, an asset or an amount you owe. No
                          items yet does not mean zero real wealth.
                        </p>
                      </section>
                    ) : (
                      <>
                        <h2 className="wealth-list-title">Your items</h2>
                        {rows(summary.rows.filter((r) => !r.item.archived))}
                        {summary.rows.some((r) => r.item.archived) && (
                          <details className="wealth-archived" open>
                            <summary>
                              Archived balances (
                              {
                                summary.rows.filter((r) => r.item.archived)
                                  .length
                              }
                              ) — still included in totals
                            </summary>
                            {rows(summary.rows.filter((r) => r.item.archived))}
                          </details>
                        )}
                      </>
                    )}
                    <p className="wealth-small">
                      As of {dateLabel(today)} · INR only · Stale after more
                      than 35 calendar days. Dates after today are rejected.
                    </p>
                    <p className="wealth-small">
                      Dated revisions are retained from the first save. Browse
                      as-of totals, month-end trends and corrections in History.
                      Closing records an explicit dated zero; archiving alone
                      never removes a balance from totals.
                    </p>
                  </>
                )}
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
function initialFields(
  store: WealthStore,
  itemId?: string,
  correctionDate?: string,
) {
  const item = store.items.find((i) => i.id === itemId);
  const beforeClose = item?.closedOn
    ? [
        "1900-01-01",
        new Date(Date.parse(`${item.closedOn}T00:00:00Z`) - 86400000)
          .toISOString()
          .slice(0, 10),
      ]
        .sort()
        .at(-1)!
    : kolkataToday();
  const value = item
    ? correctionDate
      ? observationOn(store, item.id, correctionDate)
      : currentWealth(store, beforeClose).rows.find(
          (r) => r.item.id === item.id,
        )?.value
    : null;
  return {
    name: item?.name ?? "",
    itemKind: item?.kind ?? ("asset" as WealthItem["kind"]),
    group: item?.group ?? ("cash_bank" as WealthItem["group"]),
    balance: value ? balanceInput(value.amountPaise) : "",
    valuationDate: correctionDate ?? value?.valuationDate ?? beforeClose,
    note: value?.note ?? "",
    archived: item?.archived ?? false,
  };
}
function WealthForm({
  mode,
  itemId,
  correctionDate,
  initialStore,
  currentStore,
  available,
  cancel,
  reload,
  commit,
}: {
  mode: Mode;
  itemId?: string;
  correctionDate?: string;
  initialStore: WealthStore;
  currentStore: WealthStore;
  available: boolean;
  cancel: () => void;
  reload: () => void;
  commit: (command: WealthCommand) => Promise<void>;
}) {
  const [base, setBase] = useState(initialStore);
  const [fields, setFields] = useState(() => ({
    ...initialFields(initialStore, itemId, correctionDate),
    ...(mode === "close" ? { valuationDate: kolkataToday(), note: "" } : {}),
  }));
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState("");
  const [busy, setBusy] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const ids = useRef<{
    itemId: string;
    id: string;
    dates: Map<string, string>;
  } | null>(null);
  if (!ids.current)
    ids.current = {
      itemId: itemId ?? globalThis.crypto?.randomUUID?.() ?? "",
      id: globalThis.crypto?.randomUUID?.() ?? "",
      dates: new Map(),
    };
  const selected = base.items.find((i) => i.id === itemId);
  const existingDate = itemId
    ? observationOn(base, itemId, fields.valuationDate)
    : null;
  const stale = currentStore.revision !== base.revision;
  const today = kolkataToday();
  function change<K extends keyof typeof fields>(
    key: K,
    value: (typeof fields)[K],
  ) {
    setFields((f) => ({ ...f, [key]: value }));
    setConfirmed(false);
  }
  function fail(text: string, field: string) {
    setError(text);
    setInvalid(field);
    document.getElementById(`wealth-${field}`)?.focus();
  }
  async function submit() {
    setError("");
    setInvalid("");
    if (
      (mode === "create" || mode === "edit") &&
      (!fields.name.trim() ||
        fields.name.trim().length > 80 ||
        /[\u0000-\u001f\u007f-\u009f]/.test(fields.name))
    ) {
      fail(
        "Enter an item name of 1–80 characters without control characters.",
        "name",
      );
      return;
    }
    if (mode !== "edit") {
      if (!validDate(fields.valuationDate) || fields.valuationDate > today) {
        fail(
          "Choose a real valuation date from 1900 through today in Asia/Kolkata.",
          "date",
        );
        return;
      }
      if (mode !== "close")
        try {
          parseWealthBalance(fields.balance);
        } catch (e) {
          fail(message(e), "balance");
          return;
        }
    }
    const common = {
      itemId: ids.current!.itemId,
      expectedStoreRevision: base.revision,
    };
    let command: WealthCommand;
    if (mode === "edit")
      command = {
        ...common,
        kind: "metadata",
        itemRevision: selected!.revision,
        name: fields.name,
        archived: fields.archived,
      };
    else {
      let logicalId =
        existingDate?.observationId ??
        ids.current!.dates.get(fields.valuationDate);
      if (!logicalId) {
        logicalId = globalThis.crypto?.randomUUID?.() ?? "";
        ids.current!.dates.set(fields.valuationDate, logicalId);
      }
      const dated = {
        ...common,
        id: ids.current!.id,
        observationId: logicalId,
        valuationDate: fields.valuationDate,
        note: fields.note,
      };
      command =
        mode === "create"
          ? {
              ...dated,
              kind: "create",
              itemKind: fields.itemKind,
              group: fields.group,
              name: fields.name,
              balance: fields.balance,
            }
          : mode === "close"
            ? {
                ...dated,
                kind: "close",
                itemRevision: selected!.revision,
                expectedObservationRevision: existingDate?.revision ?? 0,
                confirmClose: confirmed,
              }
            : {
                ...dated,
                kind: "balance",
                itemRevision: selected!.revision,
                expectedObservationRevision: existingDate?.revision ?? 0,
                balance: fields.balance,
              };
    }
    setBusy(true);
    try {
      await commit(command);
    } catch (e) {
      setError(message(e));
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }
  const errorProps = (field: string) => ({
    "aria-invalid": invalid === field,
    "aria-describedby": "wealth-form-error",
  });
  return (
    <section
      className="card wealth-form"
      data-wealth-form
      aria-busy={busy}
      aria-label={mode === "create" ? "New wealth item" : selected?.name}
    >
      <button className="wealth-text-button" onClick={cancel} disabled={busy}>
        <ArrowLeft size={16} aria-hidden="true" />
        {correctionDate ? "Back to valuation history" : "Back to net worth"}
      </button>
      <h2>{selected?.name ?? "Item and initial balance"}</h2>
      {stale && (
        <p className="wealth-notice" role="status">
          Saved net-worth data changed in another tab. Your input is kept.
          Reload the saved version before making another change.
        </p>
      )}
      <form
        data-protect-draft
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {(mode === "create" || mode === "edit") && (
          <label className="field-label">
            Item name
            <input
              id="wealth-name"
              maxLength={80}
              value={fields.name}
              onChange={(e) => change("name", e.target.value)}
              disabled={busy}
              {...errorProps("name")}
            />
          </label>
        )}
        {mode === "create" ? (
          <div className="wealth-fields">
            <label className="field-label">
              Item type
              <select
                value={fields.itemKind}
                onChange={(e) => {
                  const itemKind = e.target.value as WealthItem["kind"];
                  setFields((f) => ({
                    ...f,
                    itemKind,
                    group: itemKind === "asset" ? "cash_bank" : "credit_card",
                  }));
                }}
                disabled={busy}
              >
                <option value="asset">Asset</option>
                <option value="liability">Liability (amount owed)</option>
              </select>
            </label>
            <label className="field-label">
              Item group
              <select
                value={fields.group}
                onChange={(e) =>
                  change("group", e.target.value as WealthItem["group"])
                }
                disabled={busy}
              >
                {Object.entries(GROUPS[fields.itemKind]).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <p className="wealth-small">
            {selected?.kind === "asset" ? "Asset" : "Liability"} · Kind and
            group remain fixed after the initial observation.
          </p>
        )}
        {mode !== "edit" && (
          <>
            {mode !== "close" && (
              <label className="field-label">
                Balance (INR)
                <input
                  id="wealth-balance"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={14}
                  value={fields.balance}
                  onChange={(e) => change("balance", e.target.value)}
                  disabled={busy}
                  {...errorProps("balance")}
                />
              </label>
            )}
            <p className="wealth-small">
              {mode === "close"
                ? "Closing records ₹0.00 on the chosen date and preserves older values. No reopen or hard-delete workflow is available."
                : "Enter a non-negative value in INR, with at most two decimals and no commas. Debts are positive amounts owed; zero is allowed."}
            </p>
            <label className="field-label">
              Valuation date
              <input
                id="wealth-date"
                type="date"
                min="1900-01-01"
                max={today}
                value={fields.valuationDate}
                onChange={(e) => change("valuationDate", e.target.value)}
                disabled={busy}
                {...errorProps("date")}
              />
            </label>
            {selected?.closedOn && (
              <p className="wealth-notice">
                This item is closed. Corrections must be dated before{" "}
                {dateLabel(selected.closedOn)}; the closing zero cannot be
                changed.
              </p>
            )}
            {existingDate && (
              <p className="wealth-notice">
                An observation already exists for this date:{" "}
                {money(existingDate.amountPaise, true)} (revision{" "}
                {existingDate.revision}). Saving appends a correction; the
                previous value is retained. Earlier dates do not replace a later
                current valuation.
              </p>
            )}
            <label className="field-label">
              Note (optional)
              <textarea
                maxLength={240}
                rows={3}
                value={fields.note}
                onChange={(e) => change("note", e.target.value)}
                disabled={busy}
              />
            </label>
          </>
        )}
        {mode === "edit" && (
          <label className="wealth-check">
            <input
              type="checkbox"
              checked={fields.archived}
              onChange={(e) => change("archived", e.target.checked)}
              disabled={busy}
            />
            Hide from the main list (still included in totals and history).
          </label>
        )}
        {mode === "close" && (
          <label className="wealth-check">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={busy}
            />
            I confirm closing this item with a dated zero balance.
          </label>
        )}
        <p
          id="wealth-form-error"
          className="field-error"
          ref={errorRef}
          tabIndex={-1}
          role={error ? "alert" : undefined}
        >
          {error}
        </p>
        <div className="wealth-actions wealth-form-actions">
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
            disabled={
              busy || stale || !available || (mode === "close" && !confirmed)
            }
          >
            {busy
              ? "Saving…"
              : mode === "close"
                ? "Close item with zero"
                : mode === "create"
                  ? "Save item"
                  : "Save changes"}
          </Button>
        </div>
      </form>
      {(stale || error) && (
        <div className="wealth-reload">
          <p className="wealth-small">
            Reload saved version replaces all unsaved fields with the latest
            saved values. It does not save anything.
          </p>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              try {
                const next = readWealthStore();
                if (itemId && !next.items.some((i) => i.id === itemId))
                  throw new Error(
                    "This item is no longer available. Cancel to return safely.",
                  );
                setBase(next);
                setFields({
                  ...initialFields(next, itemId, correctionDate),
                  ...(mode === "close"
                    ? { valuationDate: kolkataToday(), note: "" }
                    : {}),
                });
                setError("");
                setInvalid("");
                setConfirmed(false);
                reload();
              } catch (e) {
                setError(message(e));
              }
            }}
          >
            Reload saved version
          </Button>
        </div>
      )}
    </section>
  );
}
