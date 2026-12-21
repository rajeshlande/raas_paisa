"use client";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  ACCOUNT_WEALTH_GROUPS,
  accountWealthToday,
  accountWealthPaise,
  realWealthDate,
  createAccountWealth,
  updateAccountWealth,
  observeAccountWealth,
  closeAccountWealth,
} from "@/lib/account-wealth";
import {
  WEALTH_GROUP_LABELS,
  defaultWealthGroup,
  wealthAmountInput,
  observationAllowed,
  type AccountWealthItem,
  type AccountWealthObservation,
} from "@/lib/account-wealth-ui";
import { request, AccountRequestError } from "./request";
import {
  findWealthItem,
  loadWealthDate,
  checkWealthAttempt,
  type WealthAttempt,
} from "./wealth-client";
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n / 100,
  );
const errorText = (e: unknown) =>
  e instanceof z.ZodError
    ? (e.issues[0]?.message ?? "Check the highlighted input.")
    : e instanceof Error
      ? e.message
      : "Account data is unavailable.";
type Props = {
  mode: "create" | "metadata" | "observe" | "close";
  item?: AccountWealthItem;
  observation?: AccountWealthObservation;
  onBack: () => void;
  onBusy: (v: boolean) => void;
  onSaved: (s: string) => void;
};
export default function WealthForm({
  mode,
  item,
  observation,
  onBack,
  onBusy,
  onSaved,
}: Props) {
  const [base, setBase] = useState(item),
    [kind, setKind] = useState<"asset" | "liability">("asset"),
    [group, setGroup] = useState<string>("cash_bank"),
    [name, setName] = useState(item?.name ?? ""),
    [archived, setArchived] = useState(item?.archived ?? false),
    [date, setDate] = useState(
      observation?.valuationDate ?? accountWealthToday(),
    ),
    [balance, setBalance] = useState(
      observation ? wealthAmountInput(observation.amountPaise) : "",
    ),
    [note, setNote] = useState(observation?.note ?? ""),
    [confirmation, setConfirmation] = useState(false),
    [busy, setBusy] = useState(false),
    [context, setContext] = useState<Awaited<
      ReturnType<typeof loadWealthDate>
    > | null>(null),
    [contextLoading, setContextLoading] = useState(false),
    [contextTick, setContextTick] = useState(0),
    [error, setError] = useState(""),
    [uncertain, setUncertain] = useState(false),
    [blocked, setBlocked] = useState(false),
    [today, setToday] = useState(accountWealthToday());
  const [ids] = useState(() => ({
      item: crypto.randomUUID(),
      revision: crypto.randomUUID(),
      close: crypto.randomUUID(),
    })),
    logical = useRef(new Map<string, string>()),
    attempt = useRef<WealthAttempt | null>(null),
    heading = useRef<HTMLHeadingElement>(null),
    alert = useRef<HTMLParagraphElement>(null),
    form = useRef<HTMLFormElement>(null);
  const needsContext = mode === "observe" || mode === "close",
    locked = busy || uncertain;
  useEffect(() => {
    heading.current?.focus();
    const sync = () => setToday(accountWealthToday()),
      timer = setInterval(sync, 60000);
    addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      removeEventListener("focus", sync);
    };
  }, []);
  useEffect(() => {
    const before = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    addEventListener("beforeunload", before);
    return () => removeEventListener("beforeunload", before);
  }, []);
  useEffect(() => {
    if (!needsContext || !base) return;
    const controller = new AbortController();
    setContext(null);
    if (!realWealthDate(date) || date > accountWealthToday()) {
      setContextLoading(false);
      return;
    }
    setContextLoading(true);
    loadWealthDate(base, date, controller.signal)
      .then((c) => {
        if (!controller.signal.aborted) setContext(c);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(errorText(e));
          setBlocked(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setContextLoading(false);
      });
    return () => controller.abort();
  }, [base, date, needsContext, contextTick]);
  useEffect(() => {
    if (error) requestAnimationFrame(() => alert.current?.focus());
  }, [error]);
  function changed() {
    setConfirmation(false);
    if (!blocked && !uncertain) setError("");
  }
  function working(value: boolean) {
    setBusy(value);
    onBusy(value);
  }
  function logicalId() {
    const existing = context?.observation?.observationId;
    if (existing) return existing;
    let value = logical.current.get(date);
    if (!value) {
      value = crypto.randomUUID();
      logical.current.set(date, value);
    }
    return value;
  }
  async function check() {
    if (!attempt.current) return;
    working(true);
    try {
      const found = await checkWealthAttempt(attempt.current);
      if (found) {
        setUncertain(false);
        onSaved(
          "Saved state confirmed using the submitted identifiers/current metadata. No retry was sent; review the refreshed values.",
        );
      } else {
        setUncertain(false);
        setBlocked(true);
        setError(
          "No matching saved operation was found at this check; an interrupted request may still be processing. Your input is kept. Explicitly reload saved values before retrying; stable IDs are retained.",
        );
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      working(false);
    }
  }
  async function reload() {
    if (uncertain) {
      setError("Check saved state first. No retry or replacement was sent.");
      return;
    }
    working(true);
    try {
      if (mode === "create") {
        if (attempt.current && (await checkWealthAttempt(attempt.current))) {
          onSaved(
            "The submitted initial value is already saved. No duplicate was created.",
          );
          return;
        }
        setKind("asset");
        setGroup("cash_bank");
        setName("");
        setBalance("");
        setDate(accountWealthToday());
        setNote("");
      } else {
        const next = await findWealthItem(base!.id),
          chosenDate =
            realWealthDate(date) && date <= accountWealthToday()
              ? date
              : accountWealthToday();
        const c = needsContext ? await loadWealthDate(next, chosenDate) : null;
        setBase(next);
        setName(next.name);
        setArchived(next.archived);
        setDate(chosenDate);
        setContext(c);
        setContextTick((n) => n + 1);
        if (mode === "observe") {
          setBalance(
            c?.observation ? wealthAmountInput(c.observation.amountPaise) : "",
          );
          setNote(c?.observation?.note ?? "");
        }
      }
      setError("");
      setBlocked(false);
      setConfirmation(false);
      attempt.current = null;
    } catch (e) {
      setError(errorText(e));
    } finally {
      working(false);
    }
  }
  async function submit() {
    if (busy || uncertain || blocked) return;
    setError("");
    if (!navigator.onLine) {
      setError(
        "An online connection is required. Your draft is kept; nothing is queued.",
      );
      return;
    }
    let sent = false;
    working(true);
    try {
      let body: Record<string, unknown>, url: string, method: string;
      const target = base?.id ?? ids.item;
      if (mode === "create") {
        body = createAccountWealth.parse({
          contractVersion: 1,
          id: ids.item,
          initialObservationId:
            logical.current.get("initial") ??
            (() => {
              const id = crypto.randomUUID();
              logical.current.set("initial", id);
              return id;
            })(),
          initialRevisionId: ids.revision,
          kind,
          group,
          name,
          balance,
          valuationDate: date,
          note,
        });
        url = "/api/finance/wealth/items";
        method = "POST";
        attempt.current = {
          mode,
          itemId: target,
          revisionId: ids.revision,
          date,
          amountPaise: accountWealthPaise(balance),
          note,
          name: String(body.name),
          kind,
          group,
        };
      } else if (mode === "metadata") {
        body = updateAccountWealth.parse({
          contractVersion: 1,
          revision: base!.revision,
          name,
          archived,
        });
        url = `/api/finance/wealth/items/${target}`;
        method = "PATCH";
        attempt.current = {
          mode,
          itemId: target,
          name: String(body.name),
          archived,
          openingRevision: base!.revision,
        };
      } else {
        if (!context || context.itemRevision !== base!.revision)
          throw new Error(
            "Load the date context and review saved values before saving.",
          );
        if (mode === "observe") {
          const paise = accountWealthPaise(balance);
          if (!observationAllowed(context.closedOn, date, paise))
            throw new Error(
              "This item is closed. Only earlier corrections or a zero closing value are allowed; reopening is not supported.",
            );
          if (context.observation && !confirmation)
            throw new Error(
              "Confirm the correction after reviewing your values.",
            );
          body = observeAccountWealth.parse({
            contractVersion: 1,
            id: ids.revision,
            observationId: logicalId(),
            itemRevision: base!.revision,
            expectedObservationRevision: context.observation?.revision ?? 0,
            valuationDate: date,
            balance,
            note,
          });
          url = `/api/finance/wealth/items/${target}/observations`;
          method = "POST";
          attempt.current = {
            mode,
            itemId: target,
            revisionId: ids.revision,
            date,
            amountPaise: paise,
            note,
          };
        } else {
          if (!confirmation)
            throw new Error("Confirm the explicit zero-balance closure.");
          if (context.closedOn)
            throw new Error("This item is already closed. Reload and review.");
          if (context.latestDate && date < context.latestDate)
            throw new Error(
              "Closure cannot precede the latest valuation date.",
            );
          body = closeAccountWealth.parse({
            contractVersion: 1,
            id: ids.close,
            observationId: logicalId(),
            observationRevisionId: ids.revision,
            revision: base!.revision,
            closedOn: date,
            expectedObservationRevision: context.observation?.revision ?? 0,
          });
          url = `/api/finance/wealth/items/${target}/close`;
          method = "POST";
          attempt.current = {
            mode,
            itemId: target,
            operationId: ids.close,
            revisionId: ids.revision,
            date,
          };
        }
      }
      sent = true;
      const ack = z
        .object({
          ok: z.literal(true),
          itemId: z.uuid(),
          observationRevisionId: z.uuid().optional(),
        })
        .parse(await request(url, method, body));
      if (
        ack.itemId !== target ||
        (attempt.current.revisionId &&
          ack.observationRevisionId !== attempt.current.revisionId)
      )
        throw new Error(
          "The acknowledgement did not match the submitted identifiers.",
        );
      onSaved(
        "Account wealth saved. Transactions, Recorded balance and budget spending were not changed.",
      );
    } catch (e) {
      const ambiguous =
        sent && (!(e instanceof AccountRequestError) || e.status >= 500);
      if (ambiguous) {
        setUncertain(true);
        setError(
          "The save response is uncertain. Your draft and stable IDs are kept. Do not retry blindly: check saved state first.",
        );
      } else {
        if (e instanceof AccountRequestError && e.status === 409)
          setBlocked(true);
        setError(errorText(e));
      }
    } finally {
      working(false);
    }
  }
  const title =
    mode === "create"
      ? "Add account wealth item"
      : mode === "metadata"
        ? "Edit account wealth details"
        : mode === "close"
          ? "Close account wealth item"
          : "Record account valuation";
  return (
    <section className="card wealth-form" aria-label="Account wealth form">
      <Button variant="outline" disabled={busy} onClick={onBack}>
        Back without saving
      </Button>
      <h3 ref={heading} tabIndex={-1}>
        {title}
        {base ? ` · ${base.name}` : ""}
      </h3>
      <p>
        {mode === "create"
          ? "Create the item and its initial valuation together. Balances are manual, non-negative INR amounts."
          : mode === "metadata"
            ? "Rename or archive only. Kind/group stay fixed; archived balances remain in totals."
            : mode === "close"
              ? "Closure explicitly records zero and closes this item atomically. No reopen/delete is provided; earlier history remains."
              : "A new date adds a valuation; an existing date appends a correction, never erases its older revision."}
      </p>
      {base && (
        <p className="wealth-small">
          Opening item revision {base.revision} · {base.kind} ·{" "}
          {WEALTH_GROUP_LABELS[base.group]}
          {base.closedOn ? ` · Closed ${base.closedOn}` : ""}
        </p>
      )}
      <form
        data-protect-draft
        ref={form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <fieldset disabled={locked} className="account-wealth-fields">
          <legend className="sr-only">Wealth values</legend>
          {mode === "create" && (
            <div className="wealth-fields">
              <label className="field-label">
                Item type
                <select
                  aria-label="Wealth item type"
                  value={kind}
                  onChange={(e) => {
                    const next = e.target.value as "asset" | "liability";
                    setKind(next);
                    setGroup(defaultWealthGroup(next));
                    changed();
                  }}
                >
                  <option value="asset">Asset</option>
                  <option value="liability">Liability (positive debt)</option>
                </select>
              </label>
              <label className="field-label">
                Group
                <select
                  aria-label="Wealth item group"
                  value={group}
                  onChange={(e) => {
                    setGroup(e.target.value);
                    changed();
                  }}
                >
                  {ACCOUNT_WEALTH_GROUPS[kind].map((g) => (
                    <option key={g} value={g}>
                      {WEALTH_GROUP_LABELS[g]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {(mode === "create" || mode === "metadata") && (
            <label className="field-label">
              Item name
              <input
                aria-label="Wealth item name"
                maxLength={80}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  changed();
                }}
                autoComplete="off"
              />
            </label>
          )}
          {mode === "metadata" && (
            <label className="wealth-check">
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => {
                  setArchived(e.target.checked);
                  changed();
                }}
              />
              Archive this item (its balance still counts)
            </label>
          )}
          {mode !== "metadata" && (
            <label className="field-label">
              {mode === "close" ? "Closure date" : "Valuation date"}
              <input
                aria-label={
                  mode === "close"
                    ? "Wealth closure date"
                    : "Wealth valuation date"
                }
                type="date"
                min="1900-01-01"
                max={today}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setContext(null);
                  changed();
                }}
              />
            </label>
          )}
          {(mode === "create" || mode === "observe") && (
            <>
              <label className="field-label">
                Balance (INR)
                <input
                  aria-label="Wealth balance (INR)"
                  inputMode="decimal"
                  maxLength={14}
                  value={balance}
                  onChange={(e) => {
                    setBalance(e.target.value);
                    changed();
                  }}
                />
                <span className="wealth-small">
                  Zero is explicit; debt is entered positive. No commas or more
                  than two decimal places.
                </span>
              </label>
              <label className="field-label">
                Valuation note
                <textarea
                  aria-label="Wealth valuation note"
                  rows={3}
                  maxLength={240}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    changed();
                  }}
                />
              </label>
            </>
          )}
          {contextLoading && (
            <p role="status">Checking this date’s saved revision…</p>
          )}
          {context && (
            <p className="wealth-notice">
              {context.observation
                ? `Saved on ${date}: ${money(context.observation.amountPaise)} · Observation revision ${context.observation.revision}.`
                : `No saved observation on ${date}; this creates a new logical date.`}
              {mode === "close" && context.latestDate
                ? ` Latest valuation: ${context.latestDate}.`
                : ""}
            </p>
          )}
          {mode === "observe" && context?.observation && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setBalance(
                    wealthAmountInput(context.observation!.amountPaise),
                  );
                  setNote(context.observation!.note);
                  changed();
                }}
              >
                Use this date’s saved value
              </Button>
              <label className="wealth-check">
                <input
                  type="checkbox"
                  checked={confirmation}
                  onChange={(e) => setConfirmation(e.target.checked)}
                />
                I confirm this correction appends a revision for the selected
                date.
              </label>
            </>
          )}
          {mode === "close" && (
            <label className="wealth-check">
              <input
                type="checkbox"
                checked={confirmation}
                onChange={(e) => setConfirmation(e.target.checked)}
              />
              I confirm an explicit zero balance and closure on this date;
              earlier values remain in history.
            </label>
          )}
        </fieldset>
        {error && (
          <p ref={alert} tabIndex={-1} role="alert" className="error-banner">
            {error} No automatic retry was sent.
          </p>
        )}
        {uncertain && (
          <p className="wealth-notice">
            Inputs and Save are locked until a saved-state check. Cancel/Back
            discards the in-memory draft, not a possibly committed server write.
          </p>
        )}
        <div className="wealth-actions wealth-form-actions">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onBack}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant={mode === "close" ? "danger" : "default"}
            disabled={
              locked ||
              blocked ||
              (needsContext && (!context || contextLoading)) ||
              ((mode === "close" ||
                (mode === "observe" && !!context?.observation)) &&
                !confirmation)
            }
          >
            {busy
              ? "Working…"
              : mode === "close"
                ? "Confirm zero and close"
                : mode === "metadata"
                  ? "Save item details"
                  : mode === "create"
                    ? "Create account item"
                    : "Save valuation"}
          </Button>
        </div>
      </form>
      {attempt.current && (
        <details className="wealth-small">
          <summary>Submitted identifiers for saved-state review</summary>
          <p>Item: {attempt.current.itemId}</p>
          {attempt.current.revisionId && (
            <p>Observation revision: {attempt.current.revisionId}</p>
          )}
          {attempt.current.operationId && (
            <p>Close operation: {attempt.current.operationId}</p>
          )}
        </details>
      )}
      <div className="wealth-reload">
        <p>
          Explicit reload replaces unsaved fields with current saved values,
          captures the current revision and clears confirmation. It never saves
          or silently merges. Full page reload or leaving Wealth discards this
          draft.
        </p>
        {attempt.current && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void check()}
          >
            Check saved state
          </Button>
        )}{" "}
        <Button
          variant="outline"
          disabled={busy || uncertain}
          onClick={() => void reload()}
        >
          {mode === "create"
            ? "Reset draft after saved-state review"
            : "Reload saved version"}
        </Button>
      </div>
    </section>
  );
}
