"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { request } from "./request";
import { Button } from "@/components/ui/button";
import ConfigurationPanel from "@/components/configuration-panel";
import ChildManager from "@/components/child-manager";
import {
  changeAccountParent,
  changeAccountChild,
  parseConfigurationV2,
  type ChildChange,
} from "@/lib/taxonomy";
import type { CloudConfiguration } from "@/lib/backend/schema";
import type { ConfigChange } from "@/lib/configuration";
import { money } from "@/lib/data";
export default function AccountTaxonomy({
  config,
  busy,
  unavailable,
  onSaved,
  month,
}: {
  config: CloudConfiguration;
  busy: boolean;
  unavailable: boolean;
  onSaved: (next: CloudConfiguration) => void;
  month?: string;
}) {
  const [working, setWorking] = useState(false),
    [error, setError] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  const draft = useRef(config),
    saveDraft = useRef({ onSaved });
  saveDraft.current = { onSaved };
  const begin = () => {
    draft.current = config;
    setError("");
  };
  const save = async (
    next: typeof config.configuration,
    base: CloudConfiguration,
  ) => {
    if (!navigator.onLine)
      throw new Error(
        "Account writes require an online connection. Nothing is queued.",
      );
    setWorking(true);
    try {
      const updated = await request<CloudConfiguration>(
        "/api/finance/configuration",
        "PATCH",
        { contractVersion: 2, configuration: next, revision: base.revision },
      );
      saveDraft.current.onSaved({ ...updated, usage: base.usage });
      setError("");
    } finally {
      setWorking(false);
    }
  };
  const validateChild = useCallback(async (change: ChildChange) => {
    changeAccountChild(
      draft.current.configuration,
      change,
      draft.current.usage,
    );
  }, []);
  const validateParent = useCallback(async (change: ConfigChange) => {
    changeAccountParent(draft.current.configuration, change);
  }, []);
  if (month) return <AccountBreakdown month={month} config={config} />;
  if (config.contractVersion !== 2)
    return (
      <section
        className="card taxonomy-tools"
        aria-label="Account subcategory upgrade"
      >
        <h2>Optional account subcategories</h2>
        <p>
          Upgrade this account explicitly. Existing labels and amounts stay
          intact; only unique category matches receive an identity. No starter
          children or demo data are imported. This cannot be downgraded after
          new writes. Finish drafts and close old app tabs first.
        </p>
        <label className="archive-toggle">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={working || busy}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          I understand that this upgrades only my online account and older
          clients must reload.
        </label>
        {error && (
          <p className="config-form-error" role="alert">
            {error}
          </p>
        )}
        <Button
          variant="outline"
          disabled={!confirmed || working || busy || unavailable}
          onClick={async () => {
            try {
              const next = structuredClone(config.configuration);
              next.expense.categories.forEach((p) => (p.subcategories = []));
              await save(parseConfigurationV2(next), config);
            } catch (e) {
              setError(
                e instanceof Error
                  ? e.message
                  : "Upgrade failed. Reload and review before retrying.",
              );
            }
          }}
        >
          {working ? "Upgrading account…" : "Enable account subcategories"}
        </Button>
      </section>
    );
  return (
    <section aria-label="Account taxonomy configuration">
      <p className="wealth-notice">
        Account format 2 · optional expense children enabled. Server and
        database validate membership, history and deletion. Changes require a
        connection and are never saved to demo storage.
      </p>
      <ConfigurationPanel
        config={config.configuration}
        transactions={[]}
        onBegin={begin}
        validateChange={validateParent}
        storageNotice="Online account configuration only; never browser-local finance storage."
        getUsage={(entry, type, kind) =>
          [...new Set([entry.name, ...entry.previousNames])].reduce(
            (n, name) => n + (config.usage?.[`${type}:${kind}:${name}`] ?? 0),
            0,
          )
        }
        onChange={async (change) => {
          const base = draft.current;
          if (
            change.type === "expense" &&
            change.kind === "categories" &&
            change.action === "delete" &&
            (base.usage?.[`budgetparent:${change.id}`] ?? 0) > 0
          )
            throw new Error(
              "This parent is referenced by a monthly budget. Archive it instead.",
            );
          await save(changeAccountParent(base.configuration, change), base);
        }}
        busy={busy || working}
        unavailable={unavailable}
        renderChildren={(parent, archived) => (
          <>
            {(config.usage?.[`budgetparent:${parent.id}`] ?? 0) > 0 && (
              <p className="budget-small">
                Referenced by {config.usage?.[`budgetparent:${parent.id}`]}{" "}
                monthly budget(s); archive instead of deleting.
              </p>
            )}
            <ChildManager
              parent={parent}
              archived={archived}
              transactions={[]}
              busy={busy || working}
              unavailable={unavailable}
              onBegin={begin}
              getUsage={(id) => config.usage?.[`subcategory:${id}`] ?? 0}
              validateChange={validateChild}
              onChange={async (change) => {
                const base = draft.current;
                await save(
                  changeAccountChild(base.configuration, change, base.usage),
                  base,
                );
              }}
            />
          </>
        )}
      />
    </section>
  );
}
type Breakdown = {
  items: {
    categoryId: string | null;
    subcategoryId: string | null;
    amount: number;
    count: number;
  }[];
  total: number;
};
function AccountBreakdown({
  month,
  config,
}: {
  month: string;
  config: CloudConfiguration;
}) {
  const [data, setData] = useState<Breakdown | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    request<Breakdown>(
      `/api/finance/summary/taxonomy?month=${month}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((d) => {
        if (!controller.signal.aborted) setData(d);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [month, config]);
  return (
    <section
      className="card taxonomy-tools"
      aria-label="Account full-month category breakdown"
    >
      <h2>Full-month expense breakdown</h2>
      <p>
        Entire selected month, not just the transaction page. Current category
        names; recorded labels stay on each transaction.
      </p>
      {error ? (
        <p role="alert" className="config-form-error">
          {error}
        </p>
      ) : !data ? (
        <p role="status">Loading category totals…</p>
      ) : (
        <>
          <ul>
            {data.items.map((row) => {
              const parent = config.configuration.expense.categories.find(
                  (p) => p.id === row.categoryId,
                ),
                child = parent?.subcategories?.find(
                  (c) => c.id === row.subcategoryId,
                );
              return (
                <li key={`${row.categoryId}/${row.subcategoryId}`}>
                  <strong>
                    {parent?.name ?? "Unmapped"}
                    {parent && !parent.active ? " (archived)" : ""}
                  </strong>{" "}
                  →{" "}
                  {row.subcategoryId
                    ? (child?.name ?? "Retained child")
                    : "No subcategory"}{" "}
                  · {money(row.amount, true)} · {row.count} entries
                </li>
              );
            })}
          </ul>
          <p>
            Total expenses: <strong>{money(data.total, true)}</strong>
          </p>
        </>
      )}
    </section>
  );
}
