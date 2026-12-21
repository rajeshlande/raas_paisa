"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  accountWealthToday,
  realWealthDate,
  type AccountWealthSnapshot,
} from "@/lib/account-wealth";
import {
  WEALTH_GROUP_LABELS,
  type AccountWealthItem,
  type AccountWealthObservation,
} from "@/lib/account-wealth-ui";
import { wealthSnapshot, wealthHistory, wealthTrend } from "./wealth-client";
import WealthForm from "./wealth-form";
import { z } from "zod";
import "../wealth-workspace.css";
import "./wealth.css";
export const wealthMoney = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n / 100);
export const wealthError = (e: unknown) =>
  e instanceof z.ZodError
    ? "Account wealth data/input is invalid. No saved data was replaced."
    : e instanceof Error
      ? e.message
      : "Account wealth is unavailable.";
type FormMode = "create" | "metadata" | "observe" | "close";
type View =
  | { type: "overview" }
  | { type: "history"; item: AccountWealthItem }
  | { type: "trend" }
  | {
      type: "form";
      mode: FormMode;
      item?: AccountWealthItem;
      observation?: AccountWealthObservation;
    };
function useNavigation(busy: boolean) {
  const [view, setView] = useState<View>({ type: "overview" }),
    state = useRef({ view, busy }),
    session = useRef(""),
    token = useRef(""),
    views = useRef(new Map<string, View>());
  state.current = { view, busy };
  useEffect(() => {
    session.current = crypto.randomUUID();
    token.current = crypto.randomUUID();
    views.current.set(token.current, { type: "overview" });
    const original = location.pathname + location.search + "#account/wealth";
    history.replaceState(
      {
        ...history.state,
        accountWealth: { session: session.current, token: token.current },
      },
      "",
      location.href,
    );
    const pop = () => {
      if (state.current.busy) {
        history.pushState(
          {
            ...history.state,
            accountWealth: { session: session.current, token: token.current },
          },
          "",
          `#account-wealth/${state.current.view.type}`,
        );
        return;
      }
      const marker = history.state?.accountWealth;
      token.current =
        marker?.session === session.current
          ? marker.token
          : crypto.randomUUID();
      setView(views.current.get(token.current) ?? { type: "overview" });
    };
    addEventListener("popstate", pop);
    return () => {
      removeEventListener("popstate", pop);
      if (history.state?.accountWealth?.session === session.current)
        history.replaceState(
          { ...history.state, accountWealth: null },
          "",
          /^#account-wealth(?:\/|$)/.test(location.hash)
            ? original
            : location.href,
        );
    };
  }, []);
  function go(next: View) {
    if (state.current.busy) return;
    token.current = crypto.randomUUID();
    views.current.set(token.current, next);
    history.pushState(
      {
        ...history.state,
        accountWealth: { session: session.current, token: token.current },
      },
      "",
      `#account-wealth/${next.type}`,
    );
    setView(next);
  }
  function back() {
    if (state.current.busy) return;
    if (history.state?.accountWealth?.session === session.current)
      history.back();
    else setView({ type: "overview" });
  }
  function overview() {
    views.current.clear();
    token.current = crypto.randomUUID();
    views.current.set(token.current, { type: "overview" });
    history.replaceState(
      {
        ...history.state,
        accountWealth: { session: session.current, token: token.current },
      },
      "",
      "#account-wealth",
    );
    setView({ type: "overview" });
  }
  return { view, go, back, overview };
}
type OverviewQuery = {
  input: string;
  asOf: string;
  archived: boolean;
  limit: number;
  cursor: string | null;
  previous: (string | null)[];
};
export default function AccountWealth({
  refresh,
  onBusy,
}: {
  refresh: number;
  onBusy: (v: boolean) => void;
}) {
  const [busy, setBusy] = useState(false),
    [tick, setTick] = useState(0),
    [notice, setNotice] = useState("");
  const [overviewQuery, setOverviewQuery] = useState<OverviewQuery>(() => ({
    input: accountWealthToday(),
    asOf: accountWealthToday(),
    archived: false,
    limit: 25,
    cursor: null,
    previous: [],
  }));
  const nav = useNavigation(busy),
    focus = useRef("account-wealth-add");
  const working = useCallback(
    (v: boolean) => {
      setBusy(v);
      onBusy(v);
    },
    [onBusy],
  );
  useEffect(() => () => onBusy(false), [onBusy]);
  const open = (view: View, id: string) => {
    focus.current = id;
    setNotice("");
    nav.go(view);
  };
  const saved = (text: string) => {
    setNotice(text);
    setOverviewQuery((q) => ({ ...q, cursor: null, previous: [] }));
    setTick((n) => n + 1);
    nav.overview();
  };
  return (
    <section
      className="wealth-workspace account-wealth"
      aria-label="Account wealth"
    >
      <h2>Account net worth</h2>
      <p className="wealth-notice">
        Manual INR assets minus positive debts, independent of Recorded balance,
        transactions and budget spending. Online account only: no demo import,
        local finance storage, offline queue or bank connection. Drafts are kept
        only while this screen remains open.
      </p>
      {notice && (
        <p role="status" className="wealth-notice">
          {notice}
        </p>
      )}
      {nav.view.type === "form" ? (
        <WealthForm
          key={`${nav.view.mode}/${nav.view.item?.id ?? "new"}/${nav.view.observation?.id ?? ""}`}
          mode={nav.view.mode}
          item={nav.view.item}
          observation={nav.view.observation}
          onBack={nav.back}
          onBusy={working}
          onSaved={saved}
        />
      ) : nav.view.type === "history" ? (
        <History
          item={nav.view.item}
          back={nav.back}
          edit={(item, observation) =>
            nav.go({ type: "form", mode: "observe", item, observation })
          }
        />
      ) : nav.view.type === "trend" ? (
        <Trends back={nav.back} />
      ) : (
        <Overview
          refresh={refresh + tick}
          query={overviewQuery}
          persist={setOverviewQuery}
          returnFocus={focus.current}
          open={open}
        />
      )}
    </section>
  );
}
function Overview({
  query,
  persist,
  refresh,
  returnFocus,
  open,
}: {
  query: OverviewQuery;
  persist: (q: OverviewQuery) => void;
  refresh: number;
  returnFocus: string;
  open: (v: View, id: string) => void;
}) {
  const [today, setToday] = useState(accountWealthToday()),
    [input, setInput] = useState(query.input),
    [asOf, setAsOf] = useState(query.asOf),
    [archived, setArchived] = useState(query.archived),
    [limit, setLimit] = useState(query.limit),
    [cursor, setCursor] = useState<string | null>(query.cursor),
    [previous, setPrevious] = useState<(string | null)[]>(query.previous),
    [data, setData] = useState<AccountWealthSnapshot | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [tick, setTick] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null),
    initialFocus = useRef(true);
  useEffect(
    () => persist({ input, asOf, archived, limit, cursor, previous }),
    [input, asOf, archived, limit, cursor, previous, persist],
  );
  useEffect(() => {
    const sync = () => setToday(accountWealthToday()),
      timer = setInterval(sync, 60000);
    addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      removeEventListener("focus", sync);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError("");
    wealthSnapshot(asOf, limit, cursor, archived, controller.signal)
      .then((s) => setData(s))
      .catch((e) => {
        if (!controller.signal.aborted) setError(wealthError(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [asOf, limit, cursor, archived, refresh, tick]);
  useEffect(() => {
    if (data && initialFocus.current) {
      initialFocus.current = false;
      requestAnimationFrame(() =>
        (document.getElementById(returnFocus) ?? heading.current)?.focus(),
      );
    }
  }, [data, returnFocus]);
  function reset() {
    setPrevious([]);
    setCursor(null);
  }
  return (
    <>
      <div className="wealth-actions">
        <Button
          id="account-wealth-add"
          disabled={!data || loading || data.totals.itemCount >= 100}
          onClick={() =>
            open({ type: "form", mode: "create" }, "account-wealth-add")
          }
        >
          Add wealth item
        </Button>
        <Button
          id="account-wealth-trends"
          variant="outline"
          onClick={() => open({ type: "trend" }, "account-wealth-trends")}
        >
          Month-end trends
        </Button>
        <Button
          variant="outline"
          disabled={loading}
          onClick={() => {
            reset();
            setTick((n) => n + 1);
          }}
        >
          Refresh wealth
        </Button>
      </div>
      <form
        className="card account-wealth-controls"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!realWealthDate(input) || input > today) {
            setError(
              "Choose a real as-of date on or before today in Asia/Kolkata.",
            );
            return;
          }
          reset();
          setAsOf(input);
          setTick((n) => n + 1);
        }}
      >
        <label className="field-label">
          As-of date
          <input
            type="date"
            aria-label="Account wealth as-of date"
            min="1900-01-01"
            max={today}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <Button type="submit" variant="outline" disabled={loading}>
          Apply as-of date
        </Button>
        <label className="field-label">
          Items per page
          <select
            aria-label="Wealth items per page"
            value={limit}
            onChange={(e) => {
              reset();
              setLimit(Number(e.target.value));
            }}
          >
            {[10, 25, 100].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </form>
      {error && (
        <p role="alert" className="error-banner">
          {error} No zero balance is substituted for a failed read.
        </p>
      )}
      {loading && <p role="status">Loading account wealth…</p>}
      {data && (
        <>
          <h3 ref={heading} tabIndex={-1} className="wealth-list-title">
            As of {data.asOf} · Asia/Kolkata
          </h3>
          <div className="wealth-stats" aria-label="Account wealth totals">
            {[
              ["Assets", data.totals.assetsPaise],
              ["Liabilities", data.totals.liabilitiesPaise],
              ["Net worth", data.totals.netWorthPaise],
            ].map(([name, value]) => (
              <div className="card" key={name}>
                <span>{name}</span>
                <strong>{wealthMoney(Number(value))}</strong>
              </div>
            ))}
          </div>
          <p className="wealth-notice">
            {data.totals.itemCount === 0
              ? "No wealth items yet. No starter balances have been created."
              : `${data.totals.knownCount} of ${data.totals.itemCount} retained items known · ${data.totals.staleCount} stale.`}{" "}
            {data.totals.incomplete
              ? "Incomplete: unknown before at least one first valuation; shown totals cover known values only."
              : "All retained items have a known value for this date."}{" "}
            Stale means more than 35 days since valuation relative to this as-of
            date. Totals include every retained item, not just this page.
          </p>
        </>
      )}
      <details className="wealth-archived">
        <summary>Archived balances still count</summary>
        {data && (
          <p>
            Archived assets {wealthMoney(data.totals.archivedAssetsPaise)} ·
            Archived liabilities{" "}
            {wealthMoney(data.totals.archivedLiabilitiesPaise)}
          </p>
        )}
        <label className="wealth-check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => {
              reset();
              setArchived(e.target.checked);
            }}
          />
          Include archived items in the list
        </label>
      </details>
      {data && (
        <>
          <div aria-label="Account wealth items">
            {data.items.map((item) => (
              <article
                className="card wealth-item"
                key={item.id}
                aria-label={`${item.name} wealth item`}
              >
                <div className="wealth-item-top">
                  <div>
                    <h3>{item.name}</h3>
                    <p>
                      {item.kind === "asset" ? "Asset" : "Liability"} ·{" "}
                      {WEALTH_GROUP_LABELS[item.group]}
                      {item.archived ? " · Archived" : ""}
                      {item.closedOn ? ` · Closed ${item.closedOn}` : ""}
                    </p>
                  </div>
                  <strong>
                    {item.valuePaise === null
                      ? "Unknown"
                      : wealthMoney(item.valuePaise)}
                  </strong>
                </div>
                <p className="wealth-small">
                  {item.valuationDate
                    ? `Valued ${item.valuationDate} · ${item.ageDays} days carried · ${item.stale ? "Stale" : "Not stale"}`
                    : "No valuation on or before this as-of date. Unknown is not zero."}{" "}
                  · Item revision {item.revision}
                </p>
                <div className="wealth-actions">
                  <Button
                    id={`wealth-value-${item.id}`}
                    variant="outline"
                    onClick={() =>
                      open(
                        { type: "form", mode: "observe", item },
                        `wealth-value-${item.id}`,
                      )
                    }
                  >
                    Record value for {item.name}
                  </Button>
                  <Button
                    id={`wealth-meta-${item.id}`}
                    variant="outline"
                    onClick={() =>
                      open(
                        { type: "form", mode: "metadata", item },
                        `wealth-meta-${item.id}`,
                      )
                    }
                  >
                    Edit details for {item.name}
                  </Button>
                  <Button
                    id={`wealth-history-${item.id}`}
                    variant="outline"
                    onClick={() =>
                      open(
                        { type: "history", item },
                        `wealth-history-${item.id}`,
                      )
                    }
                  >
                    History for {item.name}
                  </Button>
                  {!item.closedOn && (
                    <Button
                      id={`wealth-close-${item.id}`}
                      variant="outline"
                      onClick={() =>
                        open(
                          { type: "form", mode: "close", item },
                          `wealth-close-${item.id}`,
                        )
                      }
                    >
                      Close {item.name}
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
          {data.items.length === 0 && (
            <p className="wealth-notice">
              No items on this page. Archived balances may be hidden; all
              retained values still count in totals.
            </p>
          )}
          <div className="wealth-actions" aria-label="Wealth item pagination">
            <Button
              variant="outline"
              disabled={!previous.length || loading}
              onClick={() => {
                setCursor(previous.at(-1) ?? null);
                setPrevious((p) => p.slice(0, -1));
              }}
            >
              Previous items
            </Button>
            <span>Page {previous.length + 1}</span>
            <Button
              variant="outline"
              disabled={!data.nextCursor || loading}
              onClick={() => {
                setPrevious((p) => [...p, cursor]);
                setCursor(data.nextCursor);
              }}
            >
              Next items
            </Button>
          </div>
          <p className="wealth-small">
            Pages are live keyset reads, not a frozen multi-page export. Refresh
            restarts the list; concurrent changes require review.
          </p>
        </>
      )}
    </>
  );
}
function History({
  item,
  back,
  edit,
}: {
  item: AccountWealthItem;
  back: () => void;
  edit: (i: AccountWealthItem, o: AccountWealthObservation) => void;
}) {
  const [data, setData] = useState<Awaited<
      ReturnType<typeof wealthHistory>
    > | null>(null),
    [cursor, setCursor] = useState<string | null>(null),
    [previous, setPrevious] = useState<(string | null)[]>([]),
    [error, setError] = useState(""),
    [tick, setTick] = useState(0),
    [loading, setLoading] = useState(true);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setData(null);
    setError("");
    wealthHistory(item.id, 25, cursor, c.signal)
      .then(setData)
      .catch((e) => {
        if (!c.signal.aborted) setError(wealthError(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [item.id, cursor, tick]);
  return (
    <section className="wealth-history" aria-label="Account wealth history">
      <Button variant="outline" onClick={back}>
        Back to wealth
      </Button>
      <h3 ref={heading} tabIndex={-1}>
        Valuation history · {item.name}
      </h3>
      <p>
        Append-only revisions, newest date first. Only the latest revision for a
        date can be corrected here; a correction does not sum with or erase its
        previous value.
      </p>
      <Button
        variant="outline"
        disabled={loading}
        onClick={() => {
          setCursor(null);
          setPrevious([]);
          setTick((n) => n + 1);
        }}
      >
        Reload history
      </Button>
      {loading && <p role="status">Loading valuation history…</p>}
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      {data && (
        <>
          <p className="wealth-notice">
            {data.totalDates} valuation dates · {data.totalRevisions} revisions
            · Item revision {data.itemRevision}
            {data.closedOn ? ` · Closed ${data.closedOn}` : ""}
          </p>
          {data.rows.map((row) => (
            <article
              key={row.id}
              className="card wealth-item"
              aria-label={`${row.valuationDate} revision ${row.revision}`}
            >
              <h4>
                {row.valuationDate} · Revision {row.revision} ·{" "}
                {row.currentRevision ? "Current revision" : "Superseded"}
              </h4>
              <strong>{wealthMoney(row.amountPaise)}</strong>
              <p className="account-wealth-note">{row.note || "No note"}</p>
              <p className="wealth-small">
                Recorded{" "}
                {new Date(row.createdAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </p>
              {row.currentRevision &&
                (!data.closedOn || row.valuationDate < data.closedOn) && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      edit(
                        {
                          ...item,
                          revision: data.itemRevision,
                          closedOn: data.closedOn,
                          closeOperationId: data.closeOperationId,
                        },
                        row,
                      )
                    }
                  >
                    Correct value dated {row.valuationDate}
                  </Button>
                )}
            </article>
          ))}
          <div className="wealth-actions">
            <Button
              variant="outline"
              disabled={!previous.length}
              onClick={() => {
                setCursor(previous.at(-1) ?? null);
                setPrevious((p) => p.slice(0, -1));
              }}
            >
              Previous revisions
            </Button>
            <span>Page {previous.length + 1}</span>
            <Button
              variant="outline"
              disabled={!data.nextCursor}
              onClick={() => {
                setPrevious((p) => [...p, cursor]);
                setCursor(data.nextCursor);
              }}
            >
              Older revisions
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
function Trends({ back }: { back: () => void }) {
  const today = accountWealthToday(),
    d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  const last = d.toISOString().slice(0, 7),
    [month, setMonth] = useState(last),
    [count, setCount] = useState("12"),
    [query, setQuery] = useState({ month: last, count: 12, tick: 0 }),
    [data, setData] = useState<Awaited<ReturnType<typeof wealthTrend>> | null>(
      null,
    ),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    const c = new AbortController();
    setData(null);
    setLoading(true);
    setError("");
    wealthTrend(query.month, query.count, c.signal)
      .then(setData)
      .catch((e) => {
        if (!c.signal.aborted) setError(wealthError(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [query]);
  return (
    <section className="wealth-history" aria-label="Account wealth trends">
      <Button variant="outline" onClick={back}>
        Back to wealth
      </Button>
      <h3 ref={heading} tabIndex={-1}>
        Completed month-end trends
      </h3>
      <p>
        Full-owner assets minus liabilities at each calendar month end. Archived
        values count; unknown and stale flags are evaluated at that historical
        date. The current month is not completed.
      </p>
      <form
        className="card account-wealth-controls"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (
            !realWealthDate(`${month}-01`) ||
            month >= today.slice(0, 7) ||
            !/^\d+$/.test(count) ||
            Number(count) < 1 ||
            Number(count) > 24
          ) {
            setError("Choose a completed month and 1–24 months.");
            return;
          }
          setQuery((q) => ({ month, count: Number(count), tick: q.tick + 1 }));
        }}
      >
        <label className="field-label">
          Last completed month
          <input
            type="month"
            aria-label="Trend end month"
            min="1900-01"
            max={last}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </label>
        <label className="field-label">
          Number of months
          <input
            aria-label="Trend month count"
            type="number"
            min="1"
            max="24"
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </label>
        <Button type="submit" variant="outline" disabled={loading}>
          Apply trend range
        </Button>
      </form>
      {loading && <p role="status">Loading month-end trends…</p>}
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      {data && (
        <div
          className="account-wealth-table"
          role="region"
          aria-label="Month-end values"
          tabIndex={0}
        >
          <table>
            <caption>
              Month-end net worth · {data.points.length} completed months
            </caption>
            <thead>
              <tr>
                <th scope="col">As of</th>
                <th scope="col">Assets</th>
                <th scope="col">Liabilities</th>
                <th scope="col">Net worth</th>
                <th scope="col">Coverage</th>
              </tr>
            </thead>
            <tbody>
              {data.points.map((p) => (
                <tr key={p.asOf}>
                  <th scope="row">{p.asOf}</th>
                  <td>{wealthMoney(p.totals.assetsPaise)}</td>
                  <td>{wealthMoney(p.totals.liabilitiesPaise)}</td>
                  <td>{wealthMoney(p.totals.netWorthPaise)}</td>
                  <td>
                    {p.totals.itemCount === 0
                      ? "No items"
                      : p.totals.incomplete
                        ? "Incomplete"
                        : "Known"}{" "}
                    · {p.totals.staleCount} stale
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
