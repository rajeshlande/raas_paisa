"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { dateLabel, money, monthLabel } from "@/lib/data";
import { calendarAge, type WealthStore } from "@/lib/wealth";
import {
  historicalWealth,
  lastCompletedWealthMonth,
  wealthMonthEndTrend,
  wealthObservationPage,
  validateWealthAsOf,
  wealthMonthEnds,
  type HistoricalWealth,
} from "@/lib/wealth-history";
const message = (e: unknown) =>
  e instanceof Error
    ? e.message
    : "History could not be read. Saved data has not been changed.";
function parameters(query: string, allowed: string[]) {
  const params = new URLSearchParams(query);
  for (const key of params.keys())
    if (!allowed.includes(key) || params.getAll(key).length !== 1)
      throw new Error(
        "This history link has unsupported or duplicate parameters.",
      );
  return params;
}
const valueText = (summary: HistoricalWealth, value: number) =>
  summary.knownCount ? money(value, true) : "Unknown";
export default function WealthHistory({
  store,
  today,
  itemId,
  query,
  available,
  focusId,
  onNavigate,
  onCorrect,
}: {
  store: WealthStore;
  today: string;
  itemId?: string;
  query: string;
  available: boolean;
  focusId?: string;
  onNavigate: (path: string, focusId?: string) => void;
  onCorrect: (itemId: string, date: string, focusId: string) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      (focusId
        ? (document.getElementById(focusId) ?? heading.current)
        : heading.current
      )?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [query, itemId, focusId]);
  return (
    <section className="wealth-history" data-wealth-history>
      <div className="wealth-actions">
        <Button variant="outline" onClick={() => onNavigate("#net-worth")}>
          Back to net worth
        </Button>
        {itemId && (
          <Button
            variant="outline"
            onClick={() => onNavigate("#net-worth/history")}
          >
            As-of totals & trends
          </Button>
        )}
      </div>
      <h2 ref={heading} tabIndex={-1} id="wealth-history-heading">
        {itemId
          ? `${store.items.find((i) => i.id === itemId)?.name ?? "Item"} — valuation history`
          : "As-of totals & month-end trends"}
      </h2>
      <p className="wealth-small">
        Read-only projections from retained observation revisions. Current names
        and archive flags are shown, not reconstructed historical metadata. No
        transaction or budget is changed by browsing.
      </p>
      {itemId ? (
        <ItemHistory
          store={store}
          today={today}
          itemId={itemId}
          query={query}
          available={available}
          onNavigate={onNavigate}
          onCorrect={onCorrect}
        />
      ) : (
        <PortfolioHistory
          store={store}
          today={today}
          query={query}
          onNavigate={onNavigate}
        />
      )}
    </section>
  );
}
function ItemHistory({
  store,
  today,
  itemId,
  query,
  available,
  onNavigate,
  onCorrect,
}: {
  store: WealthStore;
  today: string;
  itemId: string;
  query: string;
  available: boolean;
  onNavigate: (path: string, focusId?: string) => void;
  onCorrect: (id: string, date: string, focusId: string) => void;
}) {
  const result = useMemo(() => {
    try {
      const p = parameters(query, ["page", "size"]);
      if (
        [p.get("page"), p.get("size")].some(
          (v) => v !== null && !/^[1-9]\d*$/.test(v),
        )
      )
        throw new Error(
          "History page and size must be positive whole numbers.",
        );
      if (![25, 50, 100].includes(Number(p.get("size") ?? 25)))
        throw new Error("Choose 25, 50 or 100 revisions per page.");
      return {
        data: wealthObservationPage(
          store,
          itemId,
          Number(p.get("page") ?? 1),
          Number(p.get("size") ?? 25),
          today,
        ),
        error: "",
      };
    } catch (e) {
      return { data: null, error: message(e) };
    }
  }, [store, itemId, query, today]);
  const item = store.items.find((i) => i.id === itemId);
  const path = (page: number, size: number) =>
    `#net-worth/items/${itemId}/history?page=${page}&size=${size}`;
  if (!result.data)
    return (
      <div className="error-banner" role="alert">
        {result.error}
        <Button
          variant="outline"
          onClick={() => onNavigate(`#net-worth/items/${itemId}/history`)}
        >
          Open first history page
        </Button>
      </div>
    );
  const data = result.data;
  return (
    <>
      <p>
        {data.totalRevisions} retained revisions across {data.totalDates}{" "}
        valuation dates. Newest dates first; newest correction first within a
        date. Superseded values are never added to totals.
      </p>
      <label className="wealth-page-size">
        Revisions per page
        <select
          aria-label="Revisions per page"
          value={data.pageSize}
          onChange={(e) => onNavigate(path(1, Number(e.target.value)))}
        >
          {[25, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {item?.archived && (
        <p className="wealth-notice">
          Archived now — still included in totals and historical views.
        </p>
      )}
      {item?.closedOn && (
        <p className="wealth-notice">
          Closed {dateLabel(item.closedOn)} with an explicit zero. The closing
          zero and later dates cannot be edited. Earlier-date corrections retain
          the closure.
        </p>
      )}
      <ol className="valuation-history-list" aria-label="Valuation revisions">
        {data.rows.map(({ observation: o, currentRevision, future }) => {
          const closedZero =
            !!item?.closedOn &&
            o.valuationDate === item.closedOn &&
            currentRevision;
          const correctable =
            currentRevision &&
            !future &&
            (!item?.closedOn || o.valuationDate < item.closedOn);
          return (
            <li
              className="card"
              key={o.id}
              data-observation-revision={o.revision}
            >
              <div className="wealth-item-top">
                <div>
                  <h3>
                    <time dateTime={o.valuationDate}>
                      {dateLabel(o.valuationDate)}
                    </time>{" "}
                    · revision {o.revision}
                  </h3>
                  <p className="wealth-small">
                    {currentRevision
                      ? "Current revision for this date"
                      : "Superseded revision — retained, not counted"}
                    {closedZero ? " · Closing zero (read-only)" : ""}
                    {future
                      ? " · Future date — excluded from eligible totals"
                      : ""}
                  </p>
                </div>
                <strong>{money(o.amountPaise, true)}</strong>
              </div>
              <p className="history-note">{o.note || "No note recorded."}</p>
              <p className="wealth-small">
                Saved{" "}
                {new Date(o.createdAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </p>
              {currentRevision && (
                <Button
                  id={`correct-${o.observationId}`}
                  variant="outline"
                  disabled={!available || !correctable}
                  aria-label={`Correct valuation on ${dateLabel(o.valuationDate)} for ${item?.name ?? "item"}`}
                  onClick={() =>
                    onCorrect(
                      itemId,
                      o.valuationDate,
                      `correct-${o.observationId}`,
                    )
                  }
                >
                  Correct this valuation
                </Button>
              )}
            </li>
          );
        })}
      </ol>
      <nav
        className="wealth-history-pagination"
        aria-label="Valuation history pages"
      >
        <Button
          variant="outline"
          disabled={data.page === 1}
          onClick={() => onNavigate(path(data.page - 1, data.pageSize))}
        >
          Previous revisions
        </Button>
        <span role="status">
          Page {data.page} of {data.pages} · {data.rows.length} of{" "}
          {data.totalRevisions} revisions
        </span>
        <Button
          variant="outline"
          disabled={data.page === data.pages}
          onClick={() => onNavigate(path(data.page + 1, data.pageSize))}
        >
          Next revisions
        </Button>
      </nav>
    </>
  );
}
function PortfolioHistory({
  store,
  today,
  query,
  onNavigate,
}: {
  store: WealthStore;
  today: string;
  query: string;
  onNavigate: (path: string, focusId?: string) => void;
}) {
  const raw = new URLSearchParams(query),
    defaultEnd = lastCompletedWealthMonth(today);
  const [asOf, setAsOf] = useState(raw.get("asOf") ?? today),
    [end, setEnd] = useState(raw.get("end") ?? defaultEnd ?? ""),
    [months, setMonths] = useState(raw.get("months") ?? "12"),
    [inputError, setInputError] = useState("");
  useEffect(() => {
    const p = new URLSearchParams(query);
    setAsOf(p.get("asOf") ?? today);
    setEnd(p.get("end") ?? defaultEnd ?? "");
    setMonths(p.get("months") ?? "12");
    setInputError("");
  }, [query, today, defaultEnd]);
  const result = useMemo(() => {
    try {
      const p = parameters(query, ["asOf", "end", "months"]),
        date = p.get("asOf") ?? today,
        last = p.get("end") ?? defaultEnd,
        count = p.get("months") ?? "12";
      if (!/^[1-9]\d*$/.test(count) || ![3, 6, 12, 24].includes(Number(count)))
        throw new Error("Choose a whole-number month range.");
      const summary = historicalWealth(store, date, today);
      const trend = last
        ? wealthMonthEndTrend(store, last, Number(count), today)
        : [];
      return { summary, trend, end: last, count, error: "" };
    } catch (e) {
      return {
        summary: null,
        trend: [],
        end: null,
        count: "12",
        error: message(e),
      };
    }
  }, [store, query, today, defaultEnd]);
  const navigate = (date: string, last: string, count: string) => {
    const params = new URLSearchParams({
      asOf: date,
      ...(last ? { end: last } : {}),
      months: count,
    });
    onNavigate(`#net-worth/history?${params}`);
  };
  const summary = result.summary;
  return (
    <>
      <form
        className="card wealth-history-controls"
        aria-label="Historical net-worth controls"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            validateWealthAsOf(asOf, today);
            if (end) wealthMonthEnds(end, Number(months), today);
            setInputError("");
            navigate(asOf, end, months);
          } catch (error) {
            setInputError(message(error));
          }
        }}
        noValidate
      >
        <div>
          <label className="field-label">
            As-of date
            <input
              aria-label="As-of date"
              type="date"
              min="1900-01-01"
              max={today}
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
            />
          </label>
        </div>
        <div>
          <label className="field-label">
            Trend end month
            <input
              aria-label="Trend end month"
              type="month"
              min="1900-01"
              max={defaultEnd ?? "1900-01"}
              value={end}
              disabled={!defaultEnd}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        </div>
        <div>
          <label className="field-label">
            Trend range
            <select
              aria-label="Trend range"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
            >
              {[3, 6, 12, 24].map((n) => (
                <option key={n} value={n}>
                  {n} months
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="wealth-actions">
          <Button type="submit">View history</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(today, defaultEnd ?? "", months)}
          >
            Use today’s date
          </Button>
        </div>
        {inputError && (
          <p role="alert" className="error-banner">
            {inputError}
          </p>
        )}
      </form>
      {result.error && (
        <div className="error-banner" role="alert">
          {result.error}
          <Button
            variant="outline"
            onClick={() => onNavigate("#net-worth/history")}
          >
            Reset history view
          </Button>
        </div>
      )}
      {summary && (
        <>
          <h3>As of {dateLabel(summary.asOf)}</h3>
          <p className="wealth-small">
            Latest eligible date per item, using its newest correction.
            Corrections restate valuation history; this is not a record of what
            the app knew at that time. All retained items are considered,
            including those added later: pre-first values stay Unknown.
          </p>
          <div
            className="wealth-stats"
            aria-label="Historical net-worth totals"
          >
            {[
              ["Assets", summary.assetsPaise],
              ["Liabilities", summary.liabilitiesPaise],
              ["Net worth", summary.netWorthPaise],
            ].map(([label, value]) => (
              <div className="card" key={label}>
                <span>
                  {label}
                  {summary.incomplete ? " (known balances)" : ""}
                </span>
                <strong>{valueText(summary, value as number)}</strong>
              </div>
            ))}
          </div>
          <p className="wealth-notice" role="status">
            {summary.empty
              ? "No tracked items. These totals are unknown, not a zero balance sheet."
              : summary.incomplete
                ? `Incomplete: ${summary.knownCount} of ${summary.itemCount} items have eligible values; unknown items are not assumed zero.`
                : `Complete tracked inventory: ${summary.knownCount} items with eligible values.`}
            {summary.staleCount > 0
              ? ` ${summary.staleCount} stale item(s), valued more than 35 calendar days before this as-of date.`
              : ""}
          </p>
          <div className="historical-items" aria-label="As-of item balances">
            {summary.rows.map(({ item, value, stale }) => (
              <article
                className="card wealth-item"
                key={item.id}
                aria-label={`${item.name} historical balance`}
              >
                <div className="wealth-item-top">
                  <div>
                    <h3>{item.name}</h3>
                    <p>
                      {item.kind === "asset" ? "Asset" : "Liability"}
                      {item.archived ? " · Archived now" : ""}
                      {item.closedOn
                        ? item.closedOn <= summary.asOf
                          ? ` · Closed ${dateLabel(item.closedOn)}`
                          : ` · Closure is later (${dateLabel(item.closedOn)})`
                        : ""}
                    </p>
                  </div>
                  <strong>
                    {value ? money(value.amountPaise, true) : "Unknown"}
                  </strong>
                </div>
                <p className="wealth-small">
                  {value
                    ? `${dateLabel(value.valuationDate)} · revision ${value.revision} · ${calendarAge(value.valuationDate, summary.asOf)} calendar days old${stale ? " · Stale" : ""}`
                    : "Before the first eligible valuation; not assumed zero."}
                </p>
                <Button
                  variant="outline"
                  aria-label={`View valuation history for ${item.name}`}
                  onClick={() =>
                    onNavigate(`#net-worth/items/${item.id}/history`)
                  }
                >
                  View valuation history
                </Button>
              </article>
            ))}
          </div>
          <section
            className="card wealth-trend"
            aria-label="Month-end net-worth trend"
          >
            <h3>Completed month-end trend</h3>
            <p>
              Uses each month’s final calendar date. No current/future partial
              month is labelled month-end. The end-month/range controls are
              independent of the as-of snapshot.
            </p>
            <p className="wealth-small">
              The line shows complete tracked-inventory estimates only. Gaps
              mean unknown/incomplete, never zero. Stale complete values are
              carried forward, not treated as fresh market prices. Exact values
              and completeness are in the table.
            </p>
            <TrendChart rows={result.trend} />
            <div
              className="wealth-history-table"
              role="region"
              aria-label="Month-end exact values"
              tabIndex={0}
            >
              <table>
                <caption>
                  Derived month-end estimates, INR. Known balances only when
                  incomplete.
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
                  {result.trend.map((row) => (
                    <tr key={row.asOf}>
                      <th scope="row">
                        <button
                          className="text-link"
                          aria-label={`View as of ${dateLabel(row.asOf)}`}
                          onClick={() =>
                            navigate(row.asOf, result.end ?? "", result.count)
                          }
                        >
                          {monthLabel(row.asOf.slice(0, 7))}
                        </button>
                      </th>
                      <td>{valueText(row, row.assetsPaise)}</td>
                      <td>{valueText(row, row.liabilitiesPaise)}</td>
                      <td>{valueText(row, row.netWorthPaise)}</td>
                      <td>
                        {row.empty
                          ? "Unknown — no tracked items"
                          : row.incomplete
                            ? `Incomplete: ${row.knownCount}/${row.itemCount} known`
                            : "Complete"}
                        {row.staleCount ? ` · ${row.staleCount} stale` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!result.trend.length && (
              <p>
                No completed months are available in the supported date range.
              </p>
            )}
          </section>
        </>
      )}
    </>
  );
}
function TrendChart({ rows }: { rows: HistoricalWealth[] }) {
  const complete = rows.filter((r) => r.complete);
  if (!complete.length)
    return (
      <p className="wealth-notice">
        No complete month-end points to plot. Unknown and partial history
        remains visible in the exact-value table.
      </p>
    );
  const low = Math.min(0, ...complete.map((r) => r.netWorthPaise)),
    high = Math.max(0, ...complete.map((r) => r.netWorthPaise)),
    spread = high - low || 1;
  const x = (i: number) =>
      40 + (rows.length > 1 ? (i / (rows.length - 1)) * 560 : 280),
    y = (value: number) => 190 - ((value - low) / spread) * 155;
  const segments: string[] = [];
  let segment = "";
  rows.forEach((r, i) => {
    if (r.complete)
      segment += `${segment ? " L" : "M"}${x(i)} ${y(r.netWorthPaise)}`;
    else if (segment) {
      segments.push(segment);
      segment = "";
    }
  });
  if (segment) segments.push(segment);
  return (
    <figure className="wealth-trend-chart">
      <svg
        viewBox="0 0 640 230"
        role="img"
        aria-label="Month-end net-worth line. Gaps indicate incomplete history; exact values follow in the table."
      >
        <line
          x1="40"
          x2="600"
          y1={y(0)}
          y2={y(0)}
          stroke="var(--text-muted)"
          strokeDasharray="4 4"
        />
        {segments.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke="var(--green)"
            strokeWidth="3"
          />
        ))}
        {rows.map((r, i) =>
          r.complete ? (
            <circle
              key={r.asOf}
              cx={x(i)}
              cy={y(r.netWorthPaise)}
              r="4"
              fill="var(--text-strong)"
            >
              <title>
                {dateLabel(r.asOf)}: {money(r.netWorthPaise, true)}
                {r.staleCount ? `, ${r.staleCount} stale` : ""}
              </title>
            </circle>
          ) : null,
        )}
        <text x="40" y="220" fill="var(--text-muted)" fontSize="12">
          {rows[0]?.asOf}
        </text>
        <text
          x="600"
          y="220"
          textAnchor="end"
          fill="var(--text-muted)"
          fontSize="12"
        >
          {rows.at(-1)?.asOf}
        </text>
      </svg>
      <figcaption className="wealth-small">
        Manual net-worth estimates, not investment performance. Zero reference
        line shown; the table preserves exact paise.
      </figcaption>
    </figure>
  );
}
