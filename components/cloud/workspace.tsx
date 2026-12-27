"use client";
import dynamic from "next/dynamic";
import { request } from "./request";
import { useEffect, useRef, useState } from "react";
import { useHashPanel } from "@/components/ui/use-hash-panel";
import {
  getCoreRowModel,
  useReactTable,
  type SortingState,
  type PaginationState,
} from "@tanstack/react-table";
import {
  Plus,
  RefreshCw,
  LogOut,
  Cloud,
  ArrowDownLeft,
  SlidersHorizontal,
  Wallet,
  Sprout,
  Settings2,
  HandCoins,
} from "lucide-react";
import { ThemeMenu } from "@/components/appearance-settings";
import Brand from "@/components/brand";
import { OfflineStatus, PwaControl, usePwa } from "@/components/pwa-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  TransactionList,
  transactionColumns,
} from "@/components/transaction-list";
const TransactionEditor = dynamic(
  () => import("@/components/transaction-editor"),
  { ssr: false, loading: () => <p role="status">Opening transaction form…</p> },
);
import { TransactionDetails } from "@/components/transaction-details";
import { WorkspaceLoading } from "@/components/ui/feedback";
import { money, type Transaction, type TransactionInput } from "@/lib/data";
import type {
  CloudConfiguration,
  CloudList,
  CloudSummary,
  CloudTransaction,
} from "@/lib/backend/schema";
import type { Viewer } from "@/lib/viewer";
const AccountWealth = dynamic(() => import("./wealth"), {
  loading: () => <p role="status">Loading account wealth…</p>,
});
const AccountBudgets = dynamic(() => import("./budgets"), {
  loading: () => <p role="status">Loading account budgets…</p>,
});
const AccountTaxonomy = dynamic(() => import("./taxonomy"), {
  loading: () => <p role="status">Loading account category tools…</p>,
});
const AccountSettings = dynamic(() => import("./settings"), {
  loading: () => <p role="status">Loading account settings…</p>,
});
const PersonalLoans = dynamic(() => import("./loans"), {
  loading: () => <p role="status">Loading lending & borrowing…</p>,
});
export default function CloudWorkspace({ viewer }: { viewer: Viewer }) {
  const { offline } = usePwa();
  const [section, navigate] = useHashPanel(
    "account",
    [
      "transactions",
      "configuration",
      "budgets",
      "wealth",
      "loans",
      "settings",
    ] as const,
    "transactions",
  );
  const [config, setConfig] = useState<CloudConfiguration | null>(null),
    [listing, setListing] = useState<CloudList>({ items: [], count: 0 }),
    [summary, setSummary] = useState<CloudSummary | null>(null);
  const [ready, setReady] = useState(false),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [configurationLoading, setConfigurationLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [readErrors, setReadErrors] = useState({
    listing: "",
    summary: "",
    configuration: "",
  });
  const [month, setMonth] = useState(() => {
    const parts = new Intl.DateTimeFormat("en", {
      year: "numeric",
      month: "2-digit",
      timeZone: "Asia/Kolkata",
    }).formatToParts(new Date());
    return `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
  });
  const [categoryId, setCategoryId] = useState(""),
    [subcategoryId, setSubcategoryId] = useState("");
  const [search, setSearch] = useState(""),
    [type, setType] = useState("all");
  const [sorting, setSorting] = useState<SortingState>([
      { id: "date", desc: true },
    ]),
    [pagination, setPagination] = useState<PaginationState>({
      pageIndex: 0,
      pageSize: 25,
    }),
    [refresh, setRefresh] = useState(0);
  const [detail, setDetail] = useState<Transaction | null>(null),
    [editing, setEditing] = useState<CloudTransaction | null>(null),
    [editorOpen, setEditorOpen] = useState(false),
    [deleting, setDeleting] = useState<CloudTransaction | null>(null);
  const [editorConfig, setEditorConfig] = useState<CloudConfiguration | null>(
    null,
  );
  const [deletionError, setDeletionError] = useState("");
  const draftId = useRef(""),
    returnFocus = useRef<HTMLElement | null>(null);
  function restoreFocus(event: Event) {
    event.preventDefault();
    const target = returnFocus.current;
    returnFocus.current = null;
    requestAnimationFrame(() => {
      (target?.isConnected
        ? target
        : document.getElementById("cloud-workspace-heading")
      )?.focus();
    });
  }
  useEffect(() => {
    const controller = new AbortController();
    request("/api/finance/workspace", "POST", undefined, controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setReady(true);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    setLoading(true);
    setSummary(null);
    setSummaryLoading(true);
    setError("");
    const sort = sorting[0];
    const params = new URLSearchParams({
      month,
      search,
      type,
      page: String(pagination.pageIndex + 1),
      limit: "25",
      sort: sort.id,
      direction: sort.desc ? "desc" : "asc",
    });
    if (categoryId) params.set("categoryId", categoryId);
    if (categoryId && subcategoryId) params.set("subcategoryId", subcategoryId);
    setConfigurationLoading(true);
    setReadErrors({ listing: "", summary: "", configuration: "" });
    const failed = (area: keyof typeof readErrors) => (e: Error) => {
      if (!controller.signal.aborted)
        setReadErrors((current) => ({ ...current, [area]: e.message }));
    };
    // Publish each validated read independently; never substitute demo options.
    void request<CloudList>(
      `/api/finance/transactions?${params}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((rows) => {
        if (controller.signal.aborted) return;
        setListing(rows);
        if (rows.count > 0 && rows.items.length === 0)
          setPagination((p) => ({
            ...p,
            pageIndex: Math.max(0, Math.ceil(rows.count / 25) - 1),
          }));
      })
      .catch((e) => {
        if (!controller.signal.aborted) setListing({ items: [], count: 0 });
        failed("listing")(e);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    void request<CloudSummary>(
      `/api/finance/summary?month=${month}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((totals) => {
        if (!controller.signal.aborted) setSummary(totals);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setSummary(null);
        failed("summary")(e);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSummaryLoading(false);
      });
    void request<CloudConfiguration>(
      "/api/finance/configuration",
      "GET",
      undefined,
      controller.signal,
    )
      .then((options) => {
        if (!controller.signal.aborted) setConfig(options);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setConfig(null);
        failed("configuration")(e);
      })
      .finally(() => {
        if (!controller.signal.aborted) setConfigurationLoading(false);
      });
    return () => controller.abort();
  }, [
    ready,
    month,
    search,
    type,
    sorting,
    pagination.pageIndex,
    refresh,
    categoryId,
    subcategoryId,
  ]);
  function reload() {
    setRefresh((value) => value + 1);
  }
  function resetPage() {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }
  function fullEntry(entry: Transaction) {
    if (loading || readErrors.listing) {
      setError("Reload transactions before editing this entry.");
      return null;
    }
    const value = listing.items.find((item) => item.id === entry.id);
    if (!value) {
      setError(
        "This entry is no longer in the current view. Reload before changing it.",
      );
      return null;
    }
    return value;
  }
  function edit(entry: Transaction, target?: HTMLElement | null) {
    returnFocus.current = target || (document.activeElement as HTMLElement);
    const current = fullEntry(entry);
    if (!current) return;
    if (
      !config ||
      configurationLoading ||
      readErrors.configuration ||
      offline
    ) {
      setError(
        "Reload account configuration while online before editing. No demo options are used.",
      );
      return;
    }
    setEditorConfig(config);
    setEditing(current);
    setEditorOpen(true);
  }
  function remove(entry: Transaction, target?: HTMLElement | null) {
    returnFocus.current = target || (document.activeElement as HTMLElement);
    const current = fullEntry(entry);
    if (!current) return;
    setDeletionError("");
    setDeleting(current);
  }
  async function save(input: TransactionInput) {
    setBusy(true);
    setError("");
    try {
      let taxonomyFields = {};
      if (editorConfig?.contractVersion === 2) {
        const parent =
          input.type === "expense"
            ? editorConfig.configuration.expense.categories.find(
                (p) =>
                  p.id === input.categoryId ||
                  (!input.categoryId && p.name === input.category),
              )
            : null;
        const sameParent =
          editing?.type === "expense" &&
          input.type === "expense" &&
          editing.category === input.category &&
          (!input.categoryId || input.categoryId === editing.categoryId);
        const parentId =
          input.type === "expense"
            ? sameParent
              ? (editing?.categoryId ?? null)
              : (parent?.id ?? null)
            : null;
        const selectedParent =
          editorConfig.configuration.expense.categories.find(
            (p) => p.id === parentId,
          );
        const child =
          input.type === "expense"
            ? selectedParent?.subcategories?.find(
                (c) => c.id === input.subcategoryId,
              )
            : null;
        const retained =
          sameParent && editing?.subcategoryId === input.subcategoryId;
        taxonomyFields = {
          contractVersion: 2,
          categoryId: parentId,
          subcategoryId: child?.id ?? null,
          subcategoryLabel: child
            ? retained
              ? (editing?.subcategoryLabel ?? child.name)
              : child.name
            : null,
        };
        if (input.subcategoryId && !child)
          throw new Error(
            "This child is no longer available. Reload and review the selection.",
          );
      }
      await request(
        editing
          ? `/api/finance/transactions/${editing.id}`
          : "/api/finance/transactions",
        editing ? "PATCH" : "POST",
        {
          ...input,
          ...taxonomyFields,
          ...(editing
            ? { revision: editing.revision }
            : { id: draftId.current }),
        },
      );
      setEditorOpen(false);
      setMonth(input.date.slice(0, 7));
      resetPage();
      setNotice(editing ? "Transaction updated." : "Transaction added.");
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The entry was not saved.");
      throw e;
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await request("/api/auth/session", "POST", { action: "logout" });
      setListing({ items: [], count: 0 });
      setConfig(null);
      setSummary(null);
      window.location.replace("/account/login");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-out failed.");
      setBusy(false);
    }
  }
  const table = useReactTable<Transaction>({
    data: listing.items,
    columns: transactionColumns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    manualPagination: true,
    rowCount: listing.count,
    getRowId: (row) => row.id,
    state: { sorting, pagination },
    onSortingChange: (updater) => {
      setSorting(updater);
      resetPage();
    },
    onPaginationChange: setPagination,
    enableSortingRemoval: false,
    enableMultiSort: false,
  });
  return (
    <>
      <div hidden={editorOpen} inert={editorOpen}>
        <div className="cloud-workspace">
          <a href="#cloud-workspace-heading" className="skip-link">
            Skip to main content
          </a>
          <header className="cloud-header">
            <Brand />
            <ThemeMenu />
            <PwaControl />
            <span className="cloud-badge">
              <Cloud size={16} aria-hidden="true" />
              Supabase account · online only
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={logout}
            >
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </Button>
          </header>
          <OfflineStatus account />
          <main className="cloud-main">
            <div className="cloud-title">
              <div>
                <span className="eyebrow">YOUR CONNECTED WORKSPACE</span>
                <h1 id="cloud-workspace-heading" tabIndex={-1}>
                  Your money, recorded.
                </h1>
                <p>
                  {viewer.name} · {viewer.email}
                </p>
              </div>
              <Button
                disabled={
                  !config ||
                  busy ||
                  configurationLoading ||
                  !!readErrors.configuration ||
                  !!error ||
                  offline
                }
                onClick={() => {
                  returnFocus.current = document.activeElement as HTMLElement;
                  draftId.current = crypto.randomUUID();
                  setEditorConfig(config);
                  setEditing(null);
                  setEditorOpen(true);
                }}
              >
                <Plus size={17} aria-hidden="true" />
                Add transaction
              </Button>
            </div>
            <p className="notice">
              These entries belong to your signed-in account. Demo storage is
              not read or uploaded. Online writes are not queued for offline
              sync.
            </p>
            <div className="cloud-controls">
              <nav aria-label="Account workspace">
                <button
                  className={section === "transactions" ? "active" : ""}
                  aria-current={section === "transactions" ? "page" : undefined}
                  disabled={busy}
                  onClick={() => navigate("transactions")}
                >
                  <ArrowDownLeft size={20} aria-hidden="true" />
                  <span>Transactions</span>
                </button>
                <button
                  className={section === "configuration" ? "active" : ""}
                  aria-current={
                    section === "configuration" ? "page" : undefined
                  }
                  disabled={busy}
                  onClick={() => navigate("configuration")}
                >
                  <SlidersHorizontal size={20} aria-hidden="true" />
                  <span>Configuration</span>
                </button>
                <button
                  disabled={busy}
                  className={section === "budgets" ? "active" : ""}
                  aria-current={section === "budgets" ? "page" : undefined}
                  onClick={() => navigate("budgets")}
                >
                  <Wallet size={20} aria-hidden="true" />
                  <span>Budgets</span>
                </button>
                <button
                  disabled={busy}
                  className={section === "wealth" ? "active" : ""}
                  aria-current={section === "wealth" ? "page" : undefined}
                  onClick={() => navigate("wealth")}
                >
                  <Sprout size={20} aria-hidden="true" />
                  <span>Net worth</span>
                </button>
                <button
                  className={section === "settings" ? "active" : ""}
                  aria-current={section === "settings" ? "page" : undefined}
                  disabled={busy}
                  onClick={() => navigate("settings")}
                >
                  <Settings2 size={20} aria-hidden="true" />
                  <span>Settings</span>
                </button>
              </nav>
              <Button
                variant={section === "loans" ? "default" : "outline"}
                size="sm"
                aria-current={section === "loans" ? "page" : undefined}
                disabled={busy}
                onClick={() => navigate("loans")}
              >
                <HandCoins size={18} aria-hidden="true" />
                Lending & borrowing
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy || loading}
                onClick={reload}
              >
                <RefreshCw size={15} aria-hidden="true" />
                Reload account data
              </Button>
            </div>
            {error && (
              <div className="error-banner" role="alert">
                {error}{" "}
                {ready
                  ? "Use Reload account data to review the current state. If a save response was interrupted, check for the entry before retrying."
                  : "Reload this page to retry workspace initialization."}
              </div>
            )}
            {Object.entries(readErrors)
              .filter(([, message]) => message)
              .map(([area, message]) => (
                <div className="error-banner" role="alert" key={area}>
                  Account {area === "listing" ? "transactions" : area}{" "}
                  unavailable: {message}. Other loaded areas remain available.{" "}
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={reload}
                  >
                    Retry account reads
                  </button>
                </div>
              ))}
            {ready && configurationLoading && (
              <p role="status">
                Loading account configuration. Entry actions stay unavailable
                until the saved lists are ready.
              </p>
            )}
            {notice && (
              <p className="cloud-caption" role="status">
                {notice}
              </p>
            )}
            {section === "settings" ? (
              <AccountSettings
                viewer={viewer}
                onConfigure={() => navigate("configuration")}
              />
            ) : !ready ? (
              error || readErrors.configuration ? (
                <p className="empty-state">
                  Account data has not been loaded. No demo data is used as a
                  fallback.
                </p>
              ) : (
                <WorkspaceLoading />
              )
            ) : section === "loans" ? (
              <PersonalLoans refresh={refresh} onBusy={setBusy} />
            ) : section === "wealth" ? (
              <AccountWealth refresh={refresh} onBusy={setBusy} />
            ) : (section === "budgets" || section === "configuration") &&
              !config ? (
              readErrors.configuration ? (
                <p role="status">
                  Configuration is unavailable. Retry account reads; no demo
                  options are used.
                </p>
              ) : (
                <WorkspaceLoading />
              )
            ) : section === "budgets" && config ? (
              <AccountBudgets
                refresh={refresh}
                onBusy={setBusy}
                enabled={config.contractVersion === 2}
              />
            ) : section === "configuration" && config ? (
              <AccountTaxonomy
                config={config}
                busy={busy || configurationLoading}
                unavailable={!!error || !!readErrors.configuration}
                onSaved={(updated) => {
                  setConfig(updated);
                  reload();
                }}
              />
            ) : (
              <>
                {config?.contractVersion === 2 && (
                  <AccountTaxonomy
                    config={config}
                    busy={busy || configurationLoading}
                    unavailable={!!error || !!readErrors.configuration}
                    month={month}
                    onSaved={(updated) => setConfig(updated)}
                  />
                )}
                <div className="cloud-stats" aria-busy={summaryLoading}>
                  {summaryLoading && (
                    <p role="status">Loading account summary…</p>
                  )}
                  {[
                    ["Recorded balance", summary?.balance],
                    ["Monthly income", summary?.income],
                    ["Monthly expenses", summary?.expense],
                  ].map(([label, value]) => (
                    <section key={String(label)} className="card">
                      <h2>{label}</h2>
                      <strong>
                        {typeof value === "number" ? money(value) : "—"}
                      </strong>
                      <small>
                        {label === "Recorded balance"
                          ? "All entries · zero opening balance"
                          : "Selected reporting month"}
                      </small>
                    </section>
                  ))}
                </div>
                <section
                  className="card transaction-card cloud-transactions"
                  aria-busy={loading}
                >
                  <div className="transaction-heading">
                    <div>
                      <h2>Account transactions</h2>
                      <p>INR · calendar dates reported in Asia/Kolkata</p>
                    </div>
                    <label className="cloud-month">
                      Reporting month
                      <input
                        type="month"
                        min="1900-01"
                        max="2100-12"
                        value={month}
                        onChange={(event) => {
                          if (event.target.value) {
                            setMonth(event.target.value);
                            resetPage();
                          }
                        }}
                      />
                    </label>
                  </div>
                  <div className="cloud-filters">
                    <label>
                      Search descriptions
                      <input
                        value={search}
                        maxLength={80}
                        onChange={(event) => {
                          setSearch(event.target.value);
                          resetPage();
                        }}
                        type="search"
                      />
                    </label>
                    {config?.contractVersion === 2 && (
                      <>
                        <label>
                          Expense parent filter
                          <select
                            aria-label="Expense parent filter"
                            value={categoryId}
                            onChange={(e) => {
                              setCategoryId(e.target.value);
                              setSubcategoryId("");
                              resetPage();
                            }}
                          >
                            <option value="">All parents</option>
                            {config.configuration.expense.categories.map(
                              (p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                  {p.active ? "" : " (archived)"}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                        {categoryId && (
                          <label>
                            Subcategory filter
                            <select
                              aria-label="Subcategory filter"
                              value={subcategoryId}
                              onChange={(e) => {
                                setSubcategoryId(e.target.value);
                                resetPage();
                              }}
                            >
                              <option value="">All subcategories</option>
                              <option value="none">No subcategory</option>
                              {config.configuration.expense.categories
                                .find((p) => p.id === categoryId)
                                ?.subcategories?.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                    {c.active ? "" : " (archived)"}
                                  </option>
                                ))}
                            </select>
                          </label>
                        )}
                      </>
                    )}
                    <label>
                      Transaction type
                      <select
                        value={type}
                        onChange={(event) => {
                          setType(event.target.value);
                          resetPage();
                        }}
                      >
                        <option value="all">All types</option>
                        <option value="income">Income</option>
                        <option value="expense">Expenses</option>
                      </select>
                    </label>
                  </div>
                  {!loading && !readErrors.listing && (
                    <TransactionList.Provider
                      value={{
                        state: { table },
                        actions: { view: setDetail, edit, remove },
                        meta: { month },
                      }}
                    >
                      <TransactionList.SortControl />
                      <TransactionList.Desktop />
                      <TransactionList.Mobile />
                      <TransactionList.Pagination />
                    </TransactionList.Provider>
                  )}
                  {loading && (
                    <p role="status">Loading account transactions…</p>
                  )}
                  {listing.count === 0 && !loading && !readErrors.listing && (
                    <p className="empty-state">
                      No matching account entries. Add one or change your
                      filters.
                    </p>
                  )}
                  <div className="table-footer">
                    <span>
                      {loading
                        ? "Refreshing…"
                        : `${listing.count} matching entries`}
                    </span>
                    <span>Supabase account · not browser storage</span>
                  </div>
                </section>
              </>
            )}
            <footer className="cloud-footer">
              No bank connection. Account data is never saved to the demo’s
              local storage or public PWA cache.
            </footer>
          </main>
          <TransactionDetails
            entry={detail}
            description="Review the saved account entry before making changes."
            storageNotice="Saved to your Supabase account. Online connection required."
            onClose={() => setDetail(null)}
            onEdit={edit}
            onDelete={remove}
          />

          <Dialog
            open={!!deleting}
            onOpenChange={(open) => {
              if (!open && !busy) setDeleting(null);
            }}
          >
            <DialogContent onCloseAutoFocus={restoreFocus}>
              <DialogTitle>Delete this account entry?</DialogTitle>
              <DialogDescription>
                “{deleting?.title}” will be removed from your account. This
                can’t be undone.
              </DialogDescription>
              {deletionError && (
                <div className="error-banner" role="alert">
                  {deletionError}
                </div>
              )}
              <div className="modal-actions">
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setDeleting(null)}
                >
                  Keep transaction
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={async () => {
                    if (!deleting) return;
                    setBusy(true);
                    try {
                      await request(
                        `/api/finance/transactions/${deleting.id}`,
                        "DELETE",
                        { revision: deleting.revision },
                      );
                      setDeleting(null);
                      setNotice("Transaction deleted.");
                      reload();
                    } catch (e) {
                      const message =
                        e instanceof Error ? e.message : "Delete failed.";
                      setDeletionError(message);
                      setError(message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? "Deleting…" : "Delete transaction"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      {config && editorOpen && (
        <TransactionEditor
          open={editorOpen}
          onOpenChange={setEditorOpen}
          transaction={editing}
          onSave={save}
          busy={busy}
          configuration={(editorConfig ?? config).configuration}
          taxonomy={editorConfig?.contractVersion === 2}
          onCloseAutoFocus={restoreFocus}
          workspaceLabel="Account workspace · online only"
          storageNotice="Saved to your Supabase account only after validation succeeds."
        />
      )}
    </>
  );
}
