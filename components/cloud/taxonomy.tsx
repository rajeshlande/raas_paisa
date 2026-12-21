"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { request } from "./request";
import ConfigurationWorkspace from "@/components/configuration-workspace";
import {
  changeAccountParent,
  changeAccountChild,
  parseConfigurationV2,
  type ChildChange,
} from "@/lib/taxonomy";
import {
  changeConfiguration,
  type ConfigChange,
  type Configuration,
} from "@/lib/configuration";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import type { CloudConfiguration } from "@/lib/backend/schema";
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
    draft = useRef(config),
    saved = useRef(onSaved),
    inFlight = useRef(false);
  saved.current = onSaved;
  const nextConfiguration = (base: CloudConfiguration, change: ConfigChange) =>
    base.contractVersion === 2
      ? changeAccountParent(base.configuration, change)
      : changeConfiguration(base.configuration, change, []);
  const validate = useCallback(async (change: ConfigChange) => {
    nextConfiguration(draft.current, change);
  }, []);
  const validateChild = useCallback(async (change: ChildChange) => {
    if (draft.current.contractVersion !== 2)
      throw new Error("Enable optional subcategories first.");
    changeAccountChild(
      draft.current.configuration,
      change,
      draft.current.usage,
    );
  }, []);
  async function write(
    next: Configuration,
    base = draft.current,
    version = base.contractVersion,
  ) {
    if (unavailable || busy || inFlight.current)
      throw new Error("Configuration is unavailable. Reload before editing.");
    if (!navigator.onLine)
      throw new Error(
        "Account writes require an online connection. Nothing is queued.",
      );
    inFlight.current = true;
    setWorking(true);
    try {
      const updated = await request<CloudConfiguration>(
        "/api/finance/configuration",
        "PATCH",
        {
          ...(version === 2 ? { contractVersion: 2 } : {}),
          configuration: next,
          revision: base.revision,
        },
      );
      saved.current({ ...updated, usage: base.usage });
    } finally {
      inFlight.current = false;
      setWorking(false);
    }
  }
  if (month) return <AccountBreakdown month={month} config={config} />;
  return (
    <ConfigurationWorkspace
      config={config.configuration}
      transactions={[]}
      busy={busy || working}
      unavailable={unavailable}
      account
      taxonomy={config.contractVersion === 2}
      onBegin={() => {
        draft.current = config;
      }}
      validateChange={validate}
      storageNotice="Saved to your online account only. Changes require a connection and are never queued or copied into demo storage."
      getUsage={(entry, type, kind) =>
        [...new Set([entry.name, ...entry.previousNames])].reduce(
          (n, name) => n + (config.usage?.[`${type}:${kind}:${name}`] ?? 0),
          0,
        )
      }
      onChange={async (change) => {
        const base = draft.current,
          entry = base.configuration[change.type][change.kind].find(
            (item) => item.id === change.id,
          );
        if (
          change.action === "delete" &&
          entry &&
          [...new Set([entry.name, ...entry.previousNames])].some(
            (name) =>
              (base.usage?.[`${change.type}:${change.kind}:${name}`] ?? 0) > 0,
          )
        )
          throw new Error("This option is used. Archive it instead.");
        await write(nextConfiguration(base, change), base);
      }}
      validateChildChange={validateChild}
      getChildUsage={(id) => config.usage?.[`subcategory:${id}`] ?? 0}
      onChildChange={async (change) => {
        await validateChild(change);
        await write(
          changeAccountChild(
            draft.current.configuration,
            change,
            draft.current.usage,
          ),
        );
      }}
      childrenTools={
        <AccountCompatibility
          config={config}
          disabled={busy || working || unavailable}
          onUpgrade={async (base) => {
            const next = structuredClone(base.configuration);
            next.expense.categories.forEach(
              (parent) => (parent.subcategories = []),
            );
            await write(parseConfigurationV2(next), base, 2);
          }}
        />
      }
    />
  );
}
function AccountCompatibility({
  config,
  disabled,
  onUpgrade,
}: {
  config: CloudConfiguration;
  disabled: boolean;
  onUpgrade: (base: CloudConfiguration) => Promise<void>;
}) {
  const [base, setBase] = useState<CloudConfiguration | null>(null),
    [confirmed, setConfirmed] = useState(false),
    [working, setWorking] = useState(false),
    [error, setError] = useState("");
  return (
    <section className="card settings-card hub-compatibility">
      <h3>Optional expense subcategories</h3>
      <p>
        {config.contractVersion === 2
          ? "Enabled for this account. Keep categories as your first level and add optional detail beneath an expense category."
          : "Enable one optional level of detail under expense categories with a reviewed compatibility update. Existing transaction amounts and recorded labels stay unchanged; older clients cannot write the new format."}
      </p>
      {config.contractVersion !== 2 && (
        <Button
          variant="outline"
          disabled={disabled || working}
          onClick={() => {
            setBase(structuredClone(config));
            setConfirmed(false);
            setError("");
          }}
        >
          Preview subcategory upgrade
        </Button>
      )}
      <Dialog
        open={!!base}
        onOpenChange={(open) => {
          if (!open && !working) setBase(null);
        }}
      >
        <DialogContent className="hub-editor">
          <DialogTitle>Enable optional subcategories?</DialogTitle>
          <DialogDescription>
            This updates your account configuration format in one
            revision-checked save. It does not add starter subcategories or
            rewrite recorded labels. Close older app tabs first. No automatic
            rollback or offline queue is provided.
          </DialogDescription>
          <label className="archive-toggle">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={working}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I closed older tabs and reviewed this account compatibility change.
          </label>
          {error && (
            <p role="alert" className="config-form-error">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <Button
              variant="outline"
              disabled={working}
              onClick={() => setBase(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={!confirmed || working || disabled}
              onClick={async () => {
                if (!base || working) return;
                setWorking(true);
                setError("");
                try {
                  await onUpgrade(base);
                  setBase(null);
                } catch (e) {
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Upgrade failed. Saved data is unchanged.",
                  );
                } finally {
                  setWorking(false);
                }
              }}
            >
              {working ? "Enabling…" : "Enable subcategories"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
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
