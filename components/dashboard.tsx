"use client";

import {
  OfflineStatus,
  PwaControl,
  PwaSettings,
} from "@/components/pwa-provider";
const ConfigurationPanel = dynamic(
  () => import("@/components/demo-configuration"),
  { loading: () => <p role="status">Opening configuration…</p>, ssr: false },
);
const MANIFEST = "raas_paisa_demo_data_manifest_v1";
const WORKSPACE = "raas_paisa_demo_workspace_v2";
const TaxonomyReport = dynamic(() => import("@/components/taxonomy-report"), {
  ssr: false,
});
import {
  DEFAULT_CONFIGURATION,
  activeNames,
  changeConfiguration,
  configuredTransactionSchema,
  saveConfiguration,
  readConfiguration,
  type ConfigChange,
  type Configuration,
} from "@/lib/configuration";

import { useEffect, useMemo, useState, useRef } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Download,
  House,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sprout,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  monthLabel,
  money,
  saveTransactions,
  readTransactions,
  SEED,
  toMinor,
  type Transaction,
  type TransactionInput,
} from "@/lib/data";

import { WorkspaceSidebar } from "@/components/workspace-sidebar";
import {
  TransactionList,
  useTransactionTable,
} from "@/components/transaction-list";
import dynamic from "next/dynamic";
const SettingsWorkspace = dynamic(
  () => import("@/components/settings-workspace"),
  { loading: () => <p role="status">Opening settings…</p>, ssr: false },
);
const BudgetWorkspace = dynamic(() => import("@/components/budget-workspace"), {
  loading: () => <p role="status">Opening budgets…</p>,
  ssr: false,
});
const TransactionEditor = dynamic(
  () => import("@/components/transaction-editor"),
  { ssr: false, loading: () => <p role="status">Opening transaction form…</p> },
);
import { TransactionDetails } from "@/components/transaction-details";
import type { SortingState } from "@tanstack/react-table";
import CommandPalette from "@/components/command-palette";
import { WorkspaceLoading, EmptyState } from "@/components/ui/feedback";
import { notifyError } from "@/lib/notifications";
import { ThemeMenu } from "@/components/appearance-settings";
import Brand from "@/components/brand";
import type { Viewer } from "@/lib/viewer";
const WealthWorkspace = dynamic(() => import("@/components/wealth-workspace"), {
  loading: () => <p role="status">Opening net worth…</p>,
  ssr: false,
});
type Section =
  | "overview"
  | "transactions"
  | "insights"
  | "settings"
  | "configuration"
  | "budgets"
  | "wealth";
const OPENING_BALANCE = 2450000;
const PALETTE = [
  "#146e58",
  "#79a994",
  "#bad4a8",
  "#e9c47b",
  "#c7d8d1",
  "#a3a7d4",
  "#dadde0",
];
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
export default function DashboardPage(props: {
  viewer: Viewer;
  logout: () => void;
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
            networkMode: "always",
          },
          mutations: { networkMode: "always" },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <WorkspaceSidebar.Provider>
        <Dashboard {...props} />
      </WorkspaceSidebar.Provider>
    </QueryClientProvider>
  );
}
function Dashboard({ viewer, logout }: { viewer: Viewer; logout: () => void }) {
  const newTransactionId = useRef("");
  const [writesAvailable, setWritesAvailable] = useState(true);
  useEffect(() => {
    setWritesAvailable(!!navigator.locks?.request && !!crypto.randomUUID);
  }, []);
  const [section, setSection] = useState<Section>("overview");
  const [insightsExpanded, setInsightsExpanded] = useState(
    () =>
      typeof window !== "undefined" && matchMedia("(min-width: 701px)").matches,
  );
  const financeBusy = useRef(false);
  const financeReturnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    let lastHash = location.hash;
    const sync = () => {
      if (financeBusy.current) {
        history.pushState(
          history.state,
          "",
          location.pathname + location.search + lastHash,
        );
        return;
      }
      lastHash = location.hash;
      const isBudget = /^#budgets(?:\/|$)/.test(lastHash);
      const isWealth = /^#net-worth(?:\/|$)/.test(lastHash);
      const primary = lastHash.replace(/^#/, "").split("/")[0];
      if (
        !["add-transaction", "edit-transaction", "workspace-heading"].includes(
          primary,
        )
      )
        setSection(
          isWealth
            ? "wealth"
            : isBudget
              ? "budgets"
              : [
                    "overview",
                    "transactions",
                    "insights",
                    "configuration",
                    "settings",
                  ].includes(primary)
                ? (primary as Section)
                : "overview",
        );
      if (!isBudget && !isWealth)
        requestAnimationFrame(() => {
          if (financeReturnFocus.current?.isConnected)
            financeReturnFocus.current.focus();
          financeReturnFocus.current = null;
        });
    };
    const leaving = (event: BeforeUnloadEvent) => {
      if (financeBusy.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    sync();
    addEventListener("hashchange", sync);
    addEventListener("popstate", sync);
    addEventListener("beforeunload", leaving);
    return () => {
      removeEventListener("hashchange", sync);
      removeEventListener("popstate", sync);
      removeEventListener("beforeunload", leaving);
    };
  }, []);
  const [page, setPage] = useState(1);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "date", desc: true },
  ]);
  const detailRevision = useRef(0);
  const [detail, setDetail] = useState<Transaction | null>(null);
  const entryReturnFocus = useRef<HTMLElement | null>(null);
  function restoreEntryFocus(event: Event) {
    const target = entryReturnFocus.current;
    if (!target) return;
    event.preventDefault();
    entryReturnFocus.current = null;
    requestAnimationFrame(() => {
      (target.isConnected
        ? target
        : document.getElementById("workspace-heading")
      )?.focus();
    });
  }
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const [month, setMonth] = useState("2026-12");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [subcategoryFilter, setSubcategoryFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [filters, setFilters] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const openingEditor = useRef(false);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [help, setHelp] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const client = useQueryClient();
  const snapshot = async () => {
    if (localStorage.getItem(MANIFEST) !== null) {
      const { readWorkspace } = await import("@/lib/demo-workspace");
      const w = readWorkspace();
      return {
        items: w.transactions,
        configuration: w.configuration.data,
        revision: w.revision,
      };
    }
    return {
      items: readTransactions(),
      configuration: readConfiguration(),
      revision: 0,
    };
  };
  const {
    data: saved,
    isLoading,
    error,
    refetch,
  } = useQuery({ queryKey: ["demo-snapshot"], queryFn: snapshot });
  const items = saved?.items ?? [];
  const configuration = saved?.configuration ?? DEFAULT_CONFIGURATION;
  const revision = saved?.revision ?? 0;
  const taxonomy = revision > 0;
  const configLoading = isLoading,
    configError = error;
  const editRevision = useRef(0),
    configRevision = useRef(0);
  const refresh = async () => {
    const next = await snapshot();
    client.setQueryData(["demo-snapshot"], next);
    return next;
  };
  useEffect(() => {
    const changed = (event?: StorageEvent) => {
      if (
        !event ||
        event.key === null ||
        [
          MANIFEST,
          WORKSPACE,
          "raas_paisa_demo_budgets_v1",
          "raas_paisa_demo_budgets_v2",
          "raas_paisa_demo_transactions_v1",
          "raas_paisa_demo_configuration_v1",
        ].includes(event.key)
      )
        void refetch();
    };
    const focus = () => changed();
    addEventListener("storage", changed);
    addEventListener("focus", focus);
    return () => {
      removeEventListener("storage", changed);
      removeEventListener("focus", focus);
    };
  }, [refetch]);
  const configure = useMutation({
    mutationFn: async (change: ConfigChange) => {
      const { mutateWorkspace, applyParentChange, withFinanceLock } =
        await import("@/lib/demo-workspace");
      if (taxonomy)
        await mutateWorkspace(configRevision.current, (w) =>
          applyParentChange(w, change),
        );
      else
        await withFinanceLock(() => {
          if (localStorage.getItem(MANIFEST) !== null)
            throw new Error(
              "Data was upgraded in another tab. Reload before editing.",
            );
          const next = changeConfiguration(
            readConfiguration(),
            change,
            readTransactions(),
          );
          saveConfiguration(next);
        });
      return refresh();
    },
    onSuccess: () => toast.success("Configuration saved"),
  });
  async function updateConfiguration(change: ConfigChange) {
    if (configError || error)
      throw new Error(
        "Saved data is unavailable. Configuration has not been changed.",
      );
    await configure.mutateAsync(change);
  }
  const persist = useMutation({
    mutationFn: async (next: Transaction[]) => {
      const { mutateWorkspace, withFinanceLock } =
        await import("@/lib/demo-workspace");
      if (taxonomy)
        await mutateWorkspace(editRevision.current, (w) => ({
          ...w,
          transactions: next,
        }));
      else
        await withFinanceLock(() => {
          if (localStorage.getItem(MANIFEST) !== null)
            throw new Error(
              "Data was upgraded in another tab. Reload before editing.",
            );
          saveTransactions(next);
        });
      return refresh();
    },
    onError: (e) =>
      notifyError(
        e instanceof Error
          ? e.message
          : "Couldn’t save demo data. Check browser storage availability.",
      ),
  });
  const monthItems = useMemo(
    () => items.filter((t) => t.date.startsWith(month)),
    [items, month],
  );
  const income = monthItems
    .filter((t) => t.type === "income")
    .reduce((a, t) => a + t.amount, 0);
  const expense = monthItems
    .filter((t) => t.type === "expense")
    .reduce((a, t) => a + t.amount, 0);
  const net = income - expense;
  const balance =
    OPENING_BALANCE +
    items.reduce((a, t) => a + (t.type === "income" ? t.amount : -t.amount), 0);
  const savings = income ? Math.round((net / income) * 100) : null;
  const visibleItems = useMemo(
    () =>
      monthItems
        .filter(
          (t) =>
            (typeFilter === "all" || t.type === typeFilter) &&
            (categoryFilter === "all" || t.category === categoryFilter) &&
            (subcategoryFilter === "all" ||
              (subcategoryFilter === "none"
                ? t.type === "expense" && !t.subcategoryId
                : t.subcategoryId === subcategoryFilter)) &&
            `${t.title} ${t.category} ${t.subcategoryLabel ?? ""} ${t.note} ${t.method}`
              .toLowerCase()
              .includes(search.toLowerCase()),
        )
        .sort(
          (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
        ),
    [monthItems, typeFilter, categoryFilter, subcategoryFilter, search],
  );
  const categories = Object.entries(
    monthItems
      .filter((t) => t.type === "expense")
      .reduce<Record<string, number>>(
        (map, t) => ({
          ...map,
          [t.category]:
            (typeof map[t.category] === "number" ? map[t.category] : 0) +
            t.amount,
        }),
        {},
      ),
  ).sort((a, b) => b[1] - a[1]);
  const months = Array.from(
    new Set([
      month,
      "2026-12",
      "2026-11",
      "2026-10",
      "2026-09",
      ...items.map((t) => t.date.slice(0, 7)),
    ]),
  )
    .sort()
    .reverse();
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(visibleItems.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const table = useTransactionTable({
    data: visibleItems,
    sorting,
    onSortingChange: (updater) => {
      setSorting(updater);
      setPage(1);
    },
    pageIndex: section === "overview" ? 0 : currentPage - 1,
    pageSize: section === "overview" ? 5 : pageSize,
    onPageChange: (index) => setPage(index + 1),
  });
  const displayedItems = table.getRowModel().rows.map((row) => row.original);
  const sortedItems = table
    .getPrePaginationRowModel()
    .rows.map((row) => row.original);
  const hasFilters =
    !!search ||
    typeFilter !== "all" ||
    categoryFilter !== "all" ||
    subcategoryFilter !== "all";
  function clearFilters() {
    setSearch("");
    setTypeFilter("all");
    setCategoryFilter("all");
    setSubcategoryFilter("all");
    setPage(1);
  }
  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, categoryFilter, subcategoryFilter, month]);
  useEffect(() => {
    document.title = `${section[0].toUpperCase() + section.slice(1)} | raas paisa`;
  }, [section]);
  useEffect(() => {
    const media = matchMedia("(min-width: 701px)");
    const close = () => {
      if (media.matches) setMobileNav(false);
    };
    media.addEventListener("change", close);
    return () => media.removeEventListener("change", close);
  }, []);
  function navigate(next: Section) {
    if (financeBusy.current) return;
    if (next === "budgets" || next === "wealth") {
      financeReturnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      history.pushState(
        null,
        "",
        next === "wealth" ? "#net-worth" : `#budgets/${month}`,
      );
      dispatchEvent(new HashChangeEvent("hashchange"));
    } else {
      const destination =
        next === "configuration"
          ? "configuration/payments"
          : next === "settings"
            ? "settings/appearance"
            : next;
      location.hash = destination;
    }
    setSection(next);
    setPage(1);
    window.scrollTo({ top: 0, behavior: "instant" });
    setMobileNav(false);
    setSearch("");
    setTypeFilter("all");
    setCategoryFilter("all");
    setSubcategoryFilter("all");
  }
  async function add() {
    if (financeBusy.current || openingEditor.current) return;
    // Never stack the transaction editor's history owner on a finance form.
    if (section === "budgets" || section === "wealth") navigate("transactions");
    if (!writesAvailable) {
      notifyError(
        "This browser needs secure Web Locks support for editing. Retained data is read-only; recovery export remains available in Configuration.",
      );
      return;
    }
    if (configLoading || configError || error) {
      notifyError(
        "Wait for valid configuration and transaction data before adding entries.",
      );
      return;
    }
    openingEditor.current = true;
    try {
      // Storage is authoritative. Query refresh notifications may still be pending.
      const current = await refresh();
      editRevision.current = current.revision;
      newTransactionId.current = crypto.randomUUID();
      setEditing(null);
      setEditorOpen(true);
    } catch {
      notifyError(
        "Couldn’t load saved categories and payment methods. Your data is unchanged. Open Settings → App & data for recovery.",
      );
    } finally {
      openingEditor.current = false;
    }
  }
  async function save(v: TransactionInput) {
    const currentConfiguration = (await snapshot()).configuration;
    const validation = configuredTransactionSchema(
      currentConfiguration,
      editing,
    ).safeParse(v);
    if (!validation.success) {
      notifyError(validation.error.issues[0].message);
      throw new Error("Configuration changed; review your selections.");
    }
    const transaction: Transaction = taxonomy
      ? (await import("@/lib/demo-workspace")).prepareTransaction(
          currentConfiguration,
          v,
          editing,
          editing?.id || newTransactionId.current,
        )
      : {
          ...v,
          id: editing?.id || newTransactionId.current,
          amount: toMinor(v.amount),
        };
    await persist.mutateAsync(
      editing
        ? items.map((t) => (t.id === editing.id ? transaction : t))
        : [transaction, ...items],
    );
    setMonth(v.date.slice(0, 7));
    setEditorOpen(false);
    toast.success(editing ? "Transaction updated" : "Transaction added");
  }
  function exportCSV(extended = false) {
    if (!visibleItems.length) {
      toast.info("There are no transactions to export.");
      return;
    }
    const cell = (v: string) =>
      '"' +
      (/^[\s]*[=+\-@\t\r]/.test(v) ? "'" : "") +
      v.replaceAll('"', '""') +
      '"';
    const csv =
      "\uFEFF" +
      [
        extended
          ? "Date,Description,Type,Category,Subcategory,Amount (INR),Method,Note"
          : "Date,Description,Type,Category,Amount (INR),Method,Note",
        ...sortedItems.map((t) =>
          [
            t.date,
            t.title,
            t.type,
            t.category,
            ...(extended ? [t.subcategoryLabel ?? ""] : []),
            (t.amount / 100).toFixed(2),
            t.method,
            t.note,
          ]
            .map(cell)
            .join(","),
        ),
      ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `raas paisa-${month}${extended ? "-with-subcategories" : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Your filtered transactions were exported");
  }
  const sidebarContent = (
    <>
      <button
        className="brand-button"
        onClick={() => navigate("overview")}
        aria-label="raas paisa overview"
      >
        <Brand />
      </button>
      <div className="workspace-switch">
        <span className="workspace-icon">
          <Wallet size={16} />
        </span>
        <span>
          Personal workspace<small>INR · India</small>
        </span>
        <span className="workspace-check">
          <Check size={13} />
        </span>
      </div>
      <p className="nav-caption">WORKSPACE</p>
      <nav aria-label="Workspace">
        {(
          [
            { key: "overview", label: "Overview", icon: LayoutDashboard },
            {
              key: "transactions",
              label: "Transactions",
              icon: ArrowDownLeft,
            },
            { key: "insights", label: "Insights", icon: ChartNoAxesCombined },
            { key: "budgets", label: "Budgets", icon: Wallet },
            { key: "wealth", label: "Net worth", icon: Sprout },
            {
              key: "configuration",
              label: "Configuration",
              icon: SlidersHorizontal,
            },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            aria-label={label}
            title={label}
            data-sidebar-label={label}
            className={section === key ? "nav-item active" : "nav-item"}
            aria-current={section === key ? "page" : undefined}
            onClick={() => navigate(key)}
          >
            <Icon size={19} />
            <span className="nav-label">{label}</span>
            {section === key && <span className="nav-active-dot" />}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button
          className={section === "settings" ? "nav-item active" : "nav-item"}
          aria-current={section === "settings" ? "page" : undefined}
          aria-label="Settings"
          title="Settings"
          data-sidebar-label="Settings"
          onClick={() => navigate("settings")}
        >
          <Settings2 size={18} />
          <span className="nav-label">Settings</span>
        </button>
        <button
          className="nav-item"
          aria-label="Help & getting started"
          title="Help & getting started"
          data-sidebar-label="Help & getting started"
          onClick={() => setHelp(true)}
        >
          <CircleHelp size={18} />
          <span className="nav-label">Help & getting started</span>
          <ArrowUpRight className="nav-help-arrow" size={14} />
        </button>
        <div className="sidebar-user">
          <span className="avatar">{initials(viewer.name)}</span>
          <span>
            <strong>{viewer.name}</strong>
            <small>Personal account · Demo</small>
          </span>
          <button
            className="icon-button"
            aria-label="Log out"
            title="Log out"
            onClick={() => {
              if (!financeBusy.current) logout();
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </>
  );
  return (
    <>
      <div hidden={editorOpen} inert={editorOpen}>
        <WorkspaceSidebar.Shell>
          <a className="skip-link" href="#workspace-heading">
            Skip to main content
          </a>
          <WorkspaceSidebar.Desktop>{sidebarContent}</WorkspaceSidebar.Desktop>
          <Dialog open={mobileNav} onOpenChange={setMobileNav}>
            <DialogContent
              className="navigation-drawer"
              id="workspace-navigation"
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                menuTrigger.current?.focus();
              }}
            >
              <DialogTitle className="sr-only">
                Workspace navigation
              </DialogTitle>
              <DialogDescription className="sr-only">
                Choose a section of your local demo workspace.
              </DialogDescription>
              {sidebarContent}
            </DialogContent>
          </Dialog>
          <div className="workspace">
            <header className="topbar">
              <div className="breadcrumb">
                <WorkspaceSidebar.Toggle />
                <button
                  className="icon-button mobile-menu"
                  ref={menuTrigger}
                  aria-expanded={mobileNav}
                  aria-controls="workspace-navigation"
                  aria-label="Open navigation"
                  onClick={() => setMobileNav(true)}
                >
                  <Menu size={20} />
                </button>
                <House size={16} />
                <span>/</span>
                <strong>
                  {section === "wealth"
                    ? "Net worth"
                    : section[0].toUpperCase() + section.slice(1)}
                </strong>
              </div>
              <div className="topbar-right">
                <ThemeMenu />
                <CommandPalette
                  commands={[
                    {
                      id: "overview",
                      label: "Overview",
                      keywords: "home dashboard balance",
                      group: "Navigation",
                      run: () => navigate("overview"),
                    },
                    {
                      id: "transactions",
                      label: "Transactions",
                      keywords: "activity history search",
                      group: "Navigation",
                      run: () => navigate("transactions"),
                    },
                    {
                      id: "insights",
                      label: "Insights",
                      keywords: "reports charts",
                      group: "Navigation",
                      run: () => navigate("insights"),
                    },
                    {
                      id: "budgets",
                      label: "Monthly budgets",
                      keywords: "cap limit spending",
                      group: "Navigation",
                      run: () => navigate("budgets"),
                    },
                    {
                      id: "wealth",
                      label: "Net worth",
                      keywords: "assets liabilities manual balances debt",
                      group: "Navigation",
                      run: () => navigate("wealth"),
                    },
                    {
                      id: "configuration",
                      label: "Configuration",
                      keywords:
                        "categories payment methods income expense setup",
                      group: "Navigation",
                      run: () => navigate("configuration"),
                    },
                    {
                      id: "settings",
                      label: "Settings",
                      keywords: "account install offline",
                      group: "Navigation",
                      run: () => navigate("settings"),
                    },
                    {
                      id: "add",
                      label: "Add transaction",
                      keywords: "new income expense entry",
                      group: "Actions",
                      run: () => {
                        requestAnimationFrame(add);
                      },
                    },
                    {
                      id: "help",
                      label: "Help & getting started",
                      keywords: "guide support",
                      group: "Actions",
                      run: () => {
                        requestAnimationFrame(() => setHelp(true));
                      },
                    },
                  ]}
                />

                <PwaControl />
                <span className="demo-pill">
                  <span /> Demo workspace
                </span>
                <span className="topbar-divider" />
                <div className="notification-wrap">
                  <button
                    className="icon-button notification-button"
                    aria-label="Notifications"
                    onClick={() => setNotifications(!notifications)}
                  >
                    <Bell size={19} />
                    <i />
                  </button>
                  {notifications && (
                    <div className="notification-panel">
                      <strong>
                        You’re all caught up <CheckCheck size={17} />
                      </strong>
                      <p>
                        No bank alerts or live notifications are connected. This
                        is your local demo workspace.
                      </p>
                    </div>
                  )}
                </div>
                <button
                  className="avatar avatar-top"
                  onClick={() => navigate("settings")}
                  aria-label="Open account settings"
                >
                  {initials(viewer.name)}
                </button>
              </div>
            </header>
            <OfflineStatus />
            <main className="dashboard-main">
              {section !== "budgets" && section !== "wealth" && (
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">Your pocket ledger</div>
                    <h1 id="workspace-heading" tabIndex={-1}>
                      {section === "overview" ? (
                        <>
                          Your money, at a glance<span>.</span>
                        </>
                      ) : section === "transactions" ? (
                        <>
                          Every little transaction<span>.</span>
                        </>
                      ) : section === "insights" ? (
                        <>
                          See the bigger picture<span>.</span>
                        </>
                      ) : (
                        <>
                          {section === "configuration"
                            ? "Configure your workspace"
                            : "Make yourself at home"}
                          <span>.</span>
                        </>
                      )}
                    </h1>
                    <p>
                      {section === "overview"
                        ? "Your recorded income and expenses, in one place."
                        : section === "transactions"
                          ? "Find, sort and review your recorded income and expenses."
                          : section === "insights"
                            ? "Compare monthly cash flow and category totals."
                            : section === "configuration"
                              ? "Manage payment methods, categories and optional subcategories. Preferences and app information live in Settings."
                              : "Your personal workspace, preferences and demo data."}
                    </p>
                  </div>
                  <div className="heading-actions">
                    {section !== "settings" && section !== "configuration" && (
                      <>
                        <label className="month-picker">
                          <CalendarDays size={16} />
                          <select
                            aria-label="Reporting month"
                            value={month}
                            onChange={(e) => setMonth(e.target.value)}
                          >
                            {months.map((m) => (
                              <option key={m} value={m}>
                                {monthLabel(m)}
                              </option>
                            ))}
                          </select>
                          <ChevronDown size={14} />
                        </label>
                        <Button onClick={add}>
                          <Plus size={17} />
                          Add transaction
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )}
              {!writesAvailable && (
                <p className="error-banner" role="status">
                  Editing is read-only in this browser: secure Web Locks support
                  is required. Your data is retained. Open Configuration to
                  export recovery copies.
                </p>
              )}
              {(error || configError) && (
                <div className="error-banner" role="alert">
                  {error instanceof Error && <p>{error.message}</p>}
                  {configError
                    ? "Configuration could not be loaded. Configuration changes and new entries are disabled; saved data has not been overwritten."
                    : "Demo transactions could not be loaded. Open Settings to reset sample data. Existing saved data hasn’t been overwritten."}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void client.invalidateQueries({
                        queryKey: ["demo-snapshot"],
                      });
                      void client.invalidateQueries({
                        queryKey: ["demo-snapshot"],
                      });
                    }}
                  >
                    Try loading again
                  </Button>
                </div>
              )}
              {isLoading || configLoading ? (
                <WorkspaceLoading />
              ) : section === "wealth" ? (
                <WealthWorkspace
                  onBusy={(value) => {
                    financeBusy.current = value;
                  }}
                />
              ) : section === "budgets" ? (
                <BudgetWorkspace
                  onBusy={(value) => {
                    financeBusy.current = value;
                  }}
                />
              ) : section === "configuration" ? (
                <>
                  <ConfigurationPanel
                    config={configuration}
                    transactions={items}
                    taxonomy={taxonomy}
                    revision={revision}
                    onSaved={refresh}
                    onBusy={(value) => {
                      financeBusy.current = value;
                    }}
                    onChange={updateConfiguration}
                    validateChange={
                      taxonomy
                        ? async (change) => {
                            const { readWorkspace, applyParentChange } =
                              await import("@/lib/demo-workspace");
                            applyParentChange(readWorkspace(), change);
                          }
                        : undefined
                    }
                    onBegin={() => {
                      configRevision.current = revision;
                    }}
                    busy={configure.isPending}
                    unavailable={!!configError || !!error || !writesAvailable}
                  />
                </>
              ) : section === "settings" ? (
                <SettingsWorkspace
                  onConfigure={() => navigate("configuration")}
                  appData={
                    <DemoAppDataPanel
                      viewer={viewer}
                      reset={() => {
                        editRevision.current = revision;
                        setResetOpen(true);
                      }}
                      logout={logout}
                    />
                  }
                />
              ) : (
                <>
                  {section === "overview" && (
                    <div className="budget-home-shortcut">
                      <Button
                        variant="outline"
                        onClick={() => navigate("budgets")}
                      >
                        <Wallet size={17} aria-hidden="true" />
                        Plan your monthly budget
                        <ArrowRight size={16} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => navigate("wealth")}
                      >
                        <Sprout size={17} aria-hidden="true" />
                        View your net worth
                        <ArrowRight size={16} aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                  <div className="stats-grid ledger-stats">
                    <Stat
                      label="Recorded balance"
                      value={money(balance)}
                      icon={Wallet}
                      primary
                      detail="Opening balance + all recorded activity"
                    />
                    <Stat
                      label="Income"
                      value={money(income)}
                      icon={ArrowDownLeft}
                      detail={`${monthItems.filter((t) => t.type === "income").length} income transactions`}
                      type="income"
                    />
                    <Stat
                      label="Expenses"
                      value={money(expense)}
                      icon={ArrowUpRight}
                      detail={`${monthItems.filter((t) => t.type === "expense").length} expense transactions`}
                      type="expense"
                    />
                    <Stat
                      label="Savings rate"
                      value={savings === null ? "—" : `${savings}%`}
                      icon={Sprout}
                      detail={
                        savings === null
                          ? "Add income to calculate your rate"
                          : `${money(net)} ${net < 0 ? "net outflow" : "left after expenses"}`
                      }
                      type="savings"
                    />
                  </div>
                  {section !== "transactions" && (
                    <details
                      className="overview-insights"
                      open={section === "insights" || insightsExpanded}
                      onToggle={(event) =>
                        setInsightsExpanded(event.currentTarget.open)
                      }
                    >
                      <summary>
                        Spending insights{" "}
                        <span>
                          Cash flow, categories & accessible data tables
                        </span>
                      </summary>
                      <div className="charts-grid">
                        <CashFlow
                          items={items}
                          month={month}
                          income={income}
                          expense={expense}
                        />
                        <div className="card spending-card">
                          <div className="card-heading">
                            <div>
                              <h2>Where it went</h2>
                              <p>Your expenses by category</p>
                            </div>
                            <span className="soft-icon">
                              <ShoppingBag size={17} />
                            </span>
                          </div>
                          <div className="spending-body">
                            <Donut
                              categories={
                                categories.length > 4
                                  ? [
                                      ...categories.slice(0, 4),
                                      [
                                        "Other categories",
                                        categories
                                          .slice(4)
                                          .reduce((n, c) => n + c[1], 0),
                                      ],
                                    ]
                                  : categories
                              }
                              total={expense}
                            />
                            <div className="category-legend">
                              {categories.length ? (
                                categories
                                  .slice(0, 4)
                                  .map(([label, value], i) => (
                                    <div key={label}>
                                      <span
                                        className="legend-dot"
                                        style={{
                                          background:
                                            PALETTE[i % PALETTE.length],
                                        }}
                                      />
                                      <span>{label}</span>
                                      <strong>
                                        {Math.round((value / expense) * 100)}
                                        <small>%</small>
                                      </strong>
                                    </div>
                                  ))
                              ) : (
                                <p>
                                  No expenses this month.
                                  <br />A fresh start!
                                </p>
                              )}
                              {categories.length > 4 && (
                                <div>
                                  <span
                                    className="legend-dot"
                                    style={{ background: PALETTE[4] }}
                                  />
                                  <span>Other categories</span>
                                  <strong>
                                    {Math.round(
                                      (categories
                                        .slice(4)
                                        .reduce((n, c) => n + c[1], 0) /
                                        expense) *
                                        100,
                                    )}
                                    <small>%</small>
                                  </strong>
                                </div>
                              )}
                            </div>
                          </div>
                          {categories.length > 0 && (
                            <details className="chart-data">
                              <summary>View spending data</summary>
                              <div
                                className="chart-data-scroll"
                                role="region"
                                aria-label="Spending data"
                                tabIndex={0}
                              >
                                <table>
                                  <caption className="sr-only">
                                    Expenses by category for {monthLabel(month)}
                                  </caption>
                                  <thead>
                                    <tr>
                                      <th scope="col">Category</th>
                                      <th scope="col">Amount</th>
                                      <th scope="col">Share</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {categories.map(([name, value]) => (
                                      <tr key={name}>
                                        <th scope="row">{name}</th>
                                        <td>{money(value, true)}</td>
                                        <td>
                                          {Math.round((value / expense) * 100)}%
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </details>
                          )}
                          <div className="spending-footer">
                            <span>
                              {categories.length
                                ? `${categories[0][0]} is your largest category.`
                                : "Your spending story starts with one entry."}
                            </span>
                            <button
                              aria-label="View category insights"
                              onClick={() => navigate("insights")}
                            >
                              <ArrowUpRight size={17} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </details>
                  )}
                  {section === "insights" ? (
                    <div className="insights-grid">
                      {taxonomy && (
                        <TaxonomyReport
                          items={monthItems}
                          configuration={configuration}
                        />
                      )}
                      <div className="card category-breakdown">
                        <div className="card-heading">
                          <div>
                            <h2>The details behind your spending</h2>
                            <p>{monthLabel(month)} · Recorded expenses only</p>
                          </div>
                        </div>
                        {categories.length ? (
                          categories.map(([name, value], i) => (
                            <div className="breakdown-row" key={name}>
                              <div>
                                <span
                                  className="legend-dot"
                                  style={{
                                    background: PALETTE[i % PALETTE.length],
                                  }}
                                />
                                {name}
                                <strong>{money(value)}</strong>
                              </div>
                              <div className="progress-track">
                                <span
                                  style={{
                                    width: `${(value / expense) * 100}%`,
                                    background: PALETTE[i % PALETTE.length],
                                  }}
                                />
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="empty-state">
                            Add an expense to see your category breakdown.
                          </div>
                        )}
                      </div>
                      <div className="insight-note">
                        <Sprout size={28} />
                        <h2>
                          {income > expense
                            ? "Room to grow."
                            : "Every number tells a story."}
                        </h2>
                        <p>
                          {income > expense
                            ? `You’ve kept ${money(net)} after this month’s recorded expenses. That’s a little more room for what matters to you.`
                            : "A clear view is the first step. Keep tracking your income and expenses to understand your cash flow."}
                        </p>
                        <span>
                          Based on your entries, not financial advice.
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="card transaction-card">
                      <div className="transaction-heading">
                        <div>
                          <h2>
                            {section === "overview"
                              ? sorting[0]?.id === "date" && sorting[0]?.desc
                                ? "Recent transactions"
                                : "Transactions"
                              : "All transactions"}
                            <span className="count-tag">
                              {visibleItems.length}
                            </span>
                          </h2>
                          <p>
                            {section === "overview"
                              ? sorting[0]?.id === "date" && sorting[0]?.desc
                                ? "Your five latest matching entries."
                                : "Five entries from your current view."
                              : `Your recorded activity for ${monthLabel(month)}.`}
                          </p>
                        </div>
                        {section === "overview" ? (
                          <button
                            className="text-link"
                            onClick={() => navigate("transactions")}
                          >
                            View all transactions <ArrowRight size={15} />
                          </button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => exportCSV()}
                          >
                            <Download size={15} />
                            Export CSV
                          </Button>
                        )}
                      </div>
                      <div className="table-toolbar">
                        <div className="segmented-control">
                          {["all", "income", "expense"].map((type) => (
                            <button
                              key={type}
                              className={typeFilter === type ? "selected" : ""}
                              aria-pressed={typeFilter === type}
                              onClick={() => setTypeFilter(type)}
                            >
                              {type === "all"
                                ? "All transactions"
                                : type === "income"
                                  ? "Income"
                                  : "Expenses"}
                            </button>
                          ))}
                        </div>
                        <div className="table-tools">
                          <label className="search-field">
                            <Search size={15} />
                            <input
                              aria-label="Search transactions"
                              placeholder="Search transactions…"
                              value={search}
                              onChange={(e) => setSearch(e.target.value)}
                            />
                            {search && (
                              <button
                                onClick={() => setSearch("")}
                                aria-label="Clear search"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </label>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-expanded={filters}
                            aria-controls="transaction-filters"
                            onClick={() => setFilters(!filters)}
                          >
                            <SlidersHorizontal size={15} />
                            Filters
                            {categoryFilter !== "all" && (
                              <span className="filter-active" />
                            )}
                          </Button>
                        </div>
                      </div>
                      {filters && (
                        <div className="filter-row" id="transaction-filters">
                          <label>
                            Category
                            <select
                              aria-label="Filter by category"
                              value={categoryFilter}
                              onChange={(e) =>
                                setCategoryFilter(e.target.value)
                              }
                            >
                              <option value="all">All categories</option>
                              {Array.from(
                                new Set(
                                  [
                                    ...configuration.income.categories,
                                    ...configuration.expense.categories,
                                  ]
                                    .map((e) => e.name)
                                    .concat(items.map((t) => t.category)),
                                ),
                              ).map((c) => (
                                <option key={c}>{c}</option>
                              ))}
                            </select>
                          </label>
                          {taxonomy && (
                            <label>
                              Subcategory
                              <select
                                aria-label="Filter by subcategory"
                                value={subcategoryFilter}
                                onChange={(e) =>
                                  setSubcategoryFilter(e.target.value)
                                }
                              >
                                <option value="all">All subcategories</option>
                                <option value="none">No subcategory</option>
                                {Array.from(
                                  new Map(
                                    items
                                      .filter(
                                        (t) =>
                                          t.subcategoryId &&
                                          (categoryFilter === "all" ||
                                            t.category === categoryFilter),
                                      )
                                      .map((t) => [
                                        t.subcategoryId!,
                                        {
                                          label: t.subcategoryLabel!,
                                          parent: t.category,
                                        },
                                      ]),
                                  ).entries(),
                                ).map(([id, c]) => (
                                  <option key={id} value={id}>
                                    {c.parent} → {c.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                          {taxonomy && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => exportCSV(true)}
                            >
                              Export CSV with subcategories
                            </Button>
                          )}
                          <button
                            className="text-link"
                            onClick={() => {
                              setCategoryFilter("all");
                              setSubcategoryFilter("all");
                              setTypeFilter("all");
                              setSearch("");
                            }}
                          >
                            Reset filters
                          </button>
                        </div>
                      )}
                      {hasFilters && (
                        <div
                          className="applied-filters"
                          aria-label="Applied filters"
                        >
                          {search && (
                            <button
                              onClick={() => setSearch("")}
                              aria-label="Remove search filter"
                            >
                              Search: {search.slice(0, 32)}
                              <X size={13} />
                            </button>
                          )}
                          {typeFilter !== "all" && (
                            <button
                              onClick={() => setTypeFilter("all")}
                              aria-label="Remove type filter"
                            >
                              Type: {typeFilter}
                              <X size={13} />
                            </button>
                          )}
                          {categoryFilter !== "all" && (
                            <button
                              onClick={() => setCategoryFilter("all")}
                              aria-label="Remove category filter"
                            >
                              Category: {categoryFilter}
                              <X size={13} />
                            </button>
                          )}
                          <button
                            className="clear-all-filters"
                            onClick={clearFilters}
                          >
                            Clear all
                          </button>
                          <span role="status">
                            {visibleItems.length} results · match all filters
                          </span>
                        </div>
                      )}
                      <TransactionList.Provider
                        value={{
                          state: { table },
                          actions: {
                            view: (entry) => {
                              detailRevision.current = revision;
                              setDetail(entry);
                            },
                            edit: (entry) => {
                              editRevision.current = revision;
                              setEditing(entry);
                              setEditorOpen(true);
                            },
                            remove: (entry) => {
                              editRevision.current = revision;
                              setDeleting(entry);
                            },
                          },
                          meta: { month },
                        }}
                      >
                        <TransactionList.SortControl />
                        <TransactionList.Desktop />
                        <TransactionList.Mobile />
                        {section === "transactions" && (
                          <TransactionList.Pagination />
                        )}
                      </TransactionList.Provider>
                      {!visibleItems.length && !error && (
                        <EmptyState
                          title={
                            hasFilters
                              ? "No matching transactions."
                              : "No transactions here, yet."
                          }
                          description={
                            hasFilters
                              ? "Your entries are still here. Clear the filters or try another search."
                              : `No entries recorded for ${monthLabel(month)}. Add one to start your month.`
                          }
                        >
                          {hasFilters ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={clearFilters}
                            >
                              Clear filters
                            </Button>
                          ) : (
                            <Button variant="outline" size="sm" onClick={add}>
                              <Plus size={15} />
                              Add a transaction
                            </Button>
                          )}
                        </EmptyState>
                      )}
                      <div className="table-footer">
                        <span>
                          Showing {displayedItems.length} of{" "}
                          {visibleItems.length} transactions
                        </span>
                        <span>
                          <span className="small-status-dot" /> Stored in this
                          browser only
                        </span>
                      </div>
                    </div>
                  )}
                  {section === "overview" && (
                    <div className="bottom-note">
                      <span>
                        <ShieldCheck size={15} /> Your pace. Your entries. No
                        bank connection.
                      </span>
                      <span>
                        Made for a little more peace of mind <Leaf size={14} />
                      </span>
                    </div>
                  )}
                </>
              )}
              <footer className="dashboard-footer">
                <span>© 2026 raas paisa</span>
                <span>Small steps toward a clearer tomorrow.</span>
              </footer>
            </main>
          </div>
          <nav
            className="mobile-bottom-nav"
            aria-label="Mobile workspace navigation"
          >
            {(
              [
                { key: "overview", label: "Home", icon: LayoutDashboard },
                { key: "transactions", label: "Activity", icon: ArrowDownLeft },
                {
                  key: "insights",
                  label: "Insights",
                  icon: ChartNoAxesCombined,
                },
                { key: "settings", label: "Settings", icon: Settings2 },
              ] as const
            ).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                aria-label={`Mobile ${key}`}
                aria-current={
                  section === key ||
                  (key === "settings" && section === "configuration")
                    ? "page"
                    : undefined
                }
                className={
                  section === key ||
                  (key === "settings" && section === "configuration")
                    ? "active"
                    : ""
                }
                onClick={() => navigate(key)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          {section !== "configuration" &&
            section !== "settings" &&
            section !== "budgets" &&
            section !== "wealth" && (
              <button
                className="mobile-quick-add"
                aria-label="Quick add transaction"
                onClick={add}
              >
                <Plus size={22} />
                <span>Add entry</span>
              </button>
            )}
          <TransactionDetails
            entry={detail}
            onClose={() => setDetail(null)}
            onEdit={(entry, returnTo) => {
              entryReturnFocus.current = returnTo;
              editRevision.current = detailRevision.current;
              setEditing(entry);
              setEditorOpen(true);
            }}
            onDelete={(entry, returnTo) => {
              entryReturnFocus.current = returnTo;
              editRevision.current = detailRevision.current;
              setDeleting(entry);
            }}
          />

          <Dialog
            open={!!deleting}
            onOpenChange={(open) => {
              if (!open) setDeleting(null);
            }}
          >
            <DialogContent onCloseAutoFocus={restoreEntryFocus}>
              <span className="modal-icon danger-soft">
                <Trash2 size={23} />
              </span>
              <DialogTitle>Delete this transaction?</DialogTitle>
              <DialogDescription>
                “{deleting?.title}” will be removed from this browser’s demo
                data. This can’t be undone.
              </DialogDescription>
              <div className="modal-actions">
                <Button variant="outline" onClick={() => setDeleting(null)}>
                  Keep transaction
                </Button>
                <Button
                  variant="danger"
                  disabled={persist.isPending || !writesAvailable}
                  onClick={async () => {
                    if (!deleting) return;
                    try {
                      await persist.mutateAsync(
                        items.filter((t) => t.id !== deleting.id),
                      );
                      setDeleting(null);
                      toast.success("Transaction deleted");
                    } catch {}
                  }}
                >
                  Delete transaction
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={resetOpen} onOpenChange={setResetOpen}>
            <DialogContent>
              <span className="modal-icon">
                <Sprout size={25} />
              </span>
              <DialogTitle>Start fresh with sample data?</DialogTitle>
              <DialogDescription>
                This replaces all your locally saved demo transactions with the
                original samples. Export any entries you want to keep first.
              </DialogDescription>
              <div className="modal-actions">
                <Button variant="outline" onClick={() => setResetOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={async () => {
                    try {
                      await persist.mutateAsync(
                        taxonomy
                          ? (
                              await import("@/lib/demo-workspace")
                            ).migrateTransactions(
                              structuredClone(SEED),
                              configuration,
                            )
                          : structuredClone(SEED),
                      );
                      setResetOpen(false);
                      toast.success("Sample data restored");
                    } catch {}
                  }}
                  disabled={persist.isPending || !writesAvailable}
                >
                  Reset sample data
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={help} onOpenChange={setHelp}>
            <DialogContent>
              <span className="modal-icon">
                <CircleHelp size={24} />
              </span>
              <DialogTitle>A little guidance to get started.</DialogTitle>
              <DialogDescription>
                This is an interactive local demo of raas paisa.
              </DialogDescription>
              <ol className="help-list">
                <li>
                  <strong>Start with an entry.</strong> Add income or an
                  expense, choose a category and set a date.
                </li>
                <li>
                  <strong>See the picture change.</strong> Dashboard totals and
                  charts update from your recorded entries.
                </li>
                <li>
                  <strong>Make it yours.</strong> Edit or delete entries, filter
                  by month and export transactions as CSV.
                </li>
              </ol>
              <div className="notice">
                Demo credentials aren’t verified. Data is saved to this browser,
                not an account or server. Don’t enter sensitive financial
                information.
              </div>
              <Button className="full-width" onClick={() => setHelp(false)}>
                Got it <Check size={16} />
              </Button>
            </DialogContent>
          </Dialog>
        </WorkspaceSidebar.Shell>
      </div>
      {editorOpen && (
        <TransactionEditor
          open={editorOpen}
          onOpenChange={setEditorOpen}
          transaction={editing}
          onSave={save}
          busy={persist.isPending}
          configuration={configuration}
          taxonomy={taxonomy}
          readOnly={!writesAvailable || !!error}
          onCloseAutoFocus={restoreEntryFocus}
        />
      )}
    </>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  detail,
  primary = false,
  type,
}: {
  label: string;
  value: string;
  icon: typeof Wallet;
  detail: string;
  primary?: boolean;
  type?: string;
}) {
  return (
    <div className={`stat-card ${primary ? "stat-primary" : ""}`}>
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${type || ""}`}>
          <Icon size={18} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-detail">
        {type === "income" ? (
          <ArrowDownLeft size={13} />
        ) : type === "expense" ? (
          <ArrowUpRight size={13} />
        ) : type === "savings" ? (
          <Sprout size={13} />
        ) : (
          <span className="mini-light-dot" />
        )}
        {detail}
      </div>
      {primary && <span className="stat-decoration" />}
    </div>
  );
}
function CashFlow({
  items,
  month,
  income,
  expense,
}: {
  items: Transaction[];
  month: string;
  income: number;
  expense: number;
}) {
  const [period, setPeriod] = useState("6");
  const months = Array.from({ length: Number(period) }, (_, i) => {
    const date = new Date(`${month}-01T12:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() - (Number(period) - 1 - i));
    return date.toISOString().slice(0, 7);
  });
  const values = months.map((m) => ({
    month: m,
    income: items
      .filter((t) => t.type === "income" && t.date.startsWith(m))
      .reduce((a, t) => a + t.amount, 0),
    expense: items
      .filter((t) => t.type === "expense" && t.date.startsWith(m))
      .reduce((a, t) => a + t.amount, 0),
  }));
  const max = Math.max(100000, ...values.flatMap((v) => [v.income, v.expense]));
  const ceiling = Math.ceil(max / 2000000) * 2000000;
  return (
    <div className="card cashflow-card">
      <div className="card-heading">
        <div>
          <h2>Money in, money out</h2>
          <p>Recorded income and expenses by month</p>
        </div>
        <label className="chart-period">
          <select
            aria-label="Cash flow period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="6">Last 6 months</option>
            <option value="3">Last 3 months</option>
          </select>
          <ChevronDown size={12} />
        </label>
      </div>
      <section
        className="chart-summary"
        aria-label="Selected reporting month totals"
      >
        <p>{monthLabel(month)} · recorded activity</p>
        <dl>
          <div>
            <dt>Income</dt>
            <dd>{money(income)}</dd>
          </div>
          <div>
            <dt>Expenses</dt>
            <dd>{money(expense)}</dd>
          </div>
        </dl>
      </section>
      <div className="cashflow-legend">
        <span>
          <i style={{ background: "var(--chart-income, #267d62)" }} />
          Income
        </span>
        <span>
          <i style={{ background: "var(--chart-expense, #d4e5d6)" }} />
          Expenses
        </span>
        <span className="chart-hint">Recorded activity</span>
      </div>
      <div
        className="bar-chart"
        role="img"
        aria-label={`Monthly income and expenses through ${monthLabel(month)}. Current month income ${money(income)}, expenses ${money(expense)}. Months without entries show zero.`}
      >
        <div className="y-axis">
          {[4, 3, 2, 1, 0].map((i) => (
            <span key={i}>
              {i ? `₹${Math.round(((ceiling / 100 / 1000) * i) / 4)}k` : "₹0"}
            </span>
          ))}
        </div>
        <div className="plot">
          <div className="chart-grid">
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} />
            ))}
          </div>
          <div className="chart-columns">
            {values.map((v) => (
              <div
                className={`month-column ${v.month === month ? "current-month" : ""}`}
                key={v.month}
              >
                <div
                  className="bar-pair"
                  title={`${monthLabel(v.month)}: income ${money(v.income)}, expenses ${money(v.expense)}`}
                >
                  <div
                    className="bar bar-income"
                    style={{ height: `${(v.income / ceiling) * 100}%` }}
                  />
                  <div
                    className="bar bar-expense"
                    style={{ height: `${(v.expense / ceiling) * 100}%` }}
                  />
                </div>
                <span>
                  {new Date(`${v.month}-01T12:00:00Z`).toLocaleDateString(
                    "en-IN",
                    { month: "short", timeZone: "Asia/Kolkata" },
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <details className="chart-data">
        <summary>View cash flow data</summary>
        <div
          className="chart-data-scroll"
          role="region"
          aria-label="Monthly cash flow data"
          tabIndex={0}
        >
          <table>
            <caption className="sr-only">
              Monthly cash flow in Indian rupees
            </caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Income</th>
                <th scope="col">Expenses</th>
              </tr>
            </thead>
            <tbody>
              {values.map((value) => (
                <tr key={value.month}>
                  <th scope="row">{monthLabel(value.month)}</th>
                  <td>{money(value.income, true)}</td>
                  <td>{money(value.expense, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="chart-footnote">
        <span className="small-status-dot" /> Empty months mean no recorded
        entries, not zero real-world activity.
      </p>
    </div>
  );
}
function Donut({
  categories,
  total,
}: {
  categories: [string, number][];
  total: number;
}) {
  let offset = 0;
  const segments = categories.map(([name, value], i) => {
    const percent = (value / total) * 100;
    const segment = {
      name,
      value,
      percent,
      offset,
      color: PALETTE[i % PALETTE.length],
    };
    offset += percent;
    return segment;
  });
  return (
    <div className="donut-wrap">
      <svg
        viewBox="0 0 180 180"
        className="donut"
        role="img"
        aria-label={`Total expenses ${money(total)}. ${categories.map(([name, value]) => `${name}: ${money(value)}`).join(". ")}`}
      >
        <circle
          cx="90"
          cy="90"
          r="72"
          fill="none"
          stroke="var(--chart-track, #eef1ec)"
          strokeWidth="20"
        />
        {segments.map((s) => (
          <circle
            key={`${s.name}-${s.offset}`}
            cx="90"
            cy="90"
            r="72"
            pathLength="100"
            fill="none"
            stroke={s.color}
            strokeWidth="20"
            strokeDasharray={`${Math.max(0, s.percent - 0.8)} ${100 - Math.max(0, s.percent - 0.8)}`}
            strokeDashoffset={-s.offset}
            transform="rotate(-90 90 90)"
          >
            <title>
              {s.name}: {money(s.value)}
            </title>
          </circle>
        ))}
      </svg>
      <div className="donut-label">
        <span>Total spent</span>
        <strong>{money(total)}</strong>
        <small>This month</small>
      </div>
    </div>
  );
}
function DemoAppDataPanel({
  viewer,
  reset,
  logout,
}: {
  viewer: Viewer;
  reset: () => void;
  logout: () => void;
}) {
  const [recoveryError, setRecoveryError] = useState("");
  async function exportRecovery() {
    try {
      const { recoveryBundle } = await import("@/lib/demo-workspace");
      const url = URL.createObjectURL(
        new Blob([recoveryBundle()], { type: "application/json" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "raas-paisa-demo-recovery.json";
      anchor.click();
      URL.revokeObjectURL(url);
      setRecoveryError("");
    } catch (error) {
      setRecoveryError(
        error instanceof Error
          ? error.message
          : "Could not export recovery copies.",
      );
    }
  }
  return (
    <div className="settings-grid">
      <section className="card settings-card">
        <h2>Demo data recovery</h2>
        <p className="settings-copy">
          Export retained browser-local copies before clearing data or resolving
          a conflict. These plain-text financial records are sensitive; store
          them privately. Exporting never restores or merges data.
        </p>
        <Button variant="outline" onClick={() => void exportRecovery()}>
          Export recovery copies
        </Button>
        {recoveryError && (
          <p className="config-form-error" role="alert">
            {recoveryError}
          </p>
        )}
      </section>
      <PwaSettings />
      <section className="card settings-card">
        <div className="card-heading">
          <div>
            <h2>Your workspace</h2>
            <p>Your demo profile and reporting defaults.</p>
          </div>
          <span className="avatar">{initials(viewer.name)}</span>
        </div>
        <dl className="settings-list">
          <div>
            <dt>Name</dt>
            <dd>{viewer.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{viewer.email}</dd>
          </div>
          <div>
            <dt>Currency</dt>
            <dd>Indian Rupee · INR (₹)</dd>
          </div>
          <div>
            <dt>Timezone</dt>
            <dd>Asia/Kolkata (IST)</dd>
          </div>
          <div>
            <dt>Opening demo balance</dt>
            <dd>{money(OPENING_BALANCE)}</dd>
          </div>
          <div>
            <dt>Authentication</dt>
            <dd>
              <span className="category-tag">
                Simulated · not secure authentication
              </span>
            </dd>
          </div>
        </dl>
        <Button variant="outline" onClick={logout}>
          <LogOut size={15} />
          Log out of demo
        </Button>
      </section>
      <section className="card settings-card">
        <span className="modal-icon">
          <ShieldCheck size={24} />
        </span>
        <h2>Your demo, explained.</h2>
        <p className="settings-copy">
          Entries are saved in this browser’s local storage, not in a real
          account or database. They are shared across demo logins on this
          browser. Clearing browser data removes your saved entries.
        </p>
        <p className="settings-copy">
          Signup and login are simulations. Passwords are never saved or
          verified, and password-reset emails are not sent. Use fictional
          details, not real credentials or sensitive financial records.
        </p>
        <div className="notice">
          This demo is not an authenticated account. The separate account area
          requires its own online Supabase connection; demo data is never
          uploaded automatically.
        </div>
        <Button variant="outline" onClick={reset}>
          <Sprout size={16} />
          Reset sample data
        </Button>
      </section>
    </div>
  );
}
