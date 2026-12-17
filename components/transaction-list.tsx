"use client";
import {
  createContext,
  useContext,
  useId,
  useState,
  type ReactNode,
} from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  type ColumnDef,
  type Table,
  type SortingState,
  type OnChangeFn,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  CreditCard,
  Heart,
  House,
  MoreHorizontal,
  Pencil,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
  FileText,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { dateLabel, monthLabel, money, type Transaction } from "@/lib/data";
const collator = new Intl.Collator("en-IN", {
  numeric: true,
  sensitivity: "base",
});
export const transactionColumns: ColumnDef<Transaction>[] = [
  {
    accessorKey: "title",
    header: "Transaction",
    sortingFn: (a, b) => collator.compare(a.original.title, b.original.title),
  },
  {
    accessorKey: "category",
    header: "Category",
    sortingFn: (a, b) =>
      collator.compare(a.original.category, b.original.category),
  },
  { accessorKey: "date", header: "Date", sortingFn: "basic" },
  {
    accessorKey: "method",
    header: "Payment method",
    sortingFn: (a, b) => collator.compare(a.original.method, b.original.method),
  },
  { accessorKey: "amount", header: "Amount", sortingFn: "basic" },
];
const icons: Record<string, typeof Wallet> = {
  "Food & drinks": Utensils,
  Shopping: ShoppingBag,
  Transport: ArrowUpRight,
  Subscriptions: CreditCard,
  "Bills & utilities": House,
  Health: Heart,
  Salary: BriefcaseBusiness,
  Freelance: ChartNoAxesCombined,
  Investments: TrendingUp,
};
export function useTransactionTable({
  data,
  sorting,
  onSortingChange,
  pageIndex,
  pageSize,
  onPageChange,
}: {
  data: Transaction[];
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  pageIndex: number;
  pageSize: number;
  onPageChange: (index: number) => void;
}) {
  return useReactTable({
    data,
    columns: transactionColumns,
    state: { sorting, pagination: { pageIndex, pageSize } },
    onSortingChange,
    onPaginationChange: (updater) => {
      const next =
        typeof updater === "function"
          ? updater({ pageIndex, pageSize })
          : updater;
      onPageChange(next.pageIndex);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getRowId: (row) => row.id,
    enableSortingRemoval: false,
    enableMultiSort: false,
    autoResetPageIndex: false,
  });
}
type ListContext = {
  state: { table: Table<Transaction> };
  actions: {
    view: (entry: Transaction) => void;
    edit: (entry: Transaction) => void;
    remove: (entry: Transaction) => void;
  };
  meta: { month: string };
};
const Context = createContext<ListContext | null>(null);
function useList() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("TransactionList requires its provider.");
  return ctx;
}
function Provider({
  value,
  children,
}: {
  value: ListContext;
  children: ReactNode;
}) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
function SortControl() {
  const {
    state: { table },
  } = useList();
  const sort = table.getState().sorting[0] || { id: "date", desc: true };
  return (
    <div className="transaction-sort">
      <label>
        Sort transactions
        <select
          aria-label="Sort transactions"
          value={`${sort.id}-${sort.desc ? "desc" : "asc"}`}
          onChange={(e) => {
            const [id, direction] = e.target.value.split("-");
            table.setSorting([{ id, desc: direction === "desc" }]);
          }}
        >
          <option value="date-desc">Date: newest first</option>
          <option value="date-asc">Date: oldest first</option>
          <option value="title-asc">Description: A to Z</option>
          <option value="title-desc">Description: Z to A</option>
          <option value="amount-desc">Amount: largest first</option>
          <option value="amount-asc">Amount: smallest first</option>
          <option value="category-asc">Category: A to Z</option>
          <option value="category-desc">Category: Z to A</option>
          <option value="method-asc">Payment method: A to Z</option>
          <option value="method-desc">Payment method: Z to A</option>
        </select>
      </label>
      <span id="transaction-sort-hint">
        Amounts sort by size, regardless of type.
      </span>
      <p role="status" className="sr-only">
        Sorted by {sort.id === "title" ? "description" : sort.id},{" "}
        {sort.desc ? "descending" : "ascending"}.{" "}
        {table.getPrePaginationRowModel().rows.length} matching transactions.
      </p>
    </div>
  );
}
function Desktop() {
  const {
    state: { table },
    meta,
  } = useList();
  return (
    <div
      className="table-scroll"
      role="region"
      aria-label="Transaction table"
      tabIndex={0}
    >
      <table>
        <caption className="sr-only">
          Transactions for {monthLabel(meta.month)}. Select a description to
          view details.
        </caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const direction = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={
                      direction === "asc"
                        ? "ascending"
                        : direction === "desc"
                          ? "descending"
                          : undefined
                    }
                    className={header.id === "amount" ? "amount-col" : ""}
                  >
                    <button
                      type="button"
                      className="column-sort"
                      aria-description="Sortable"
                      aria-describedby={
                        header.id === "amount"
                          ? "transaction-sort-hint"
                          : undefined
                      }
                      onClick={() =>
                        header.column.toggleSorting(
                          direction === "asc" ? true : false,
                        )
                      }
                    >
                      {String(header.column.columnDef.header)}
                      {direction === "asc" ? (
                        <ArrowUp size={13} aria-hidden="true" />
                      ) : direction === "desc" ? (
                        <ArrowDown size={13} aria-hidden="true" />
                      ) : (
                        <ArrowUpDown size={12} aria-hidden="true" />
                      )}
                    </button>
                  </th>
                );
              })}
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <TransactionRow key={row.id} entry={row.original} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
function TransactionRow({ entry: t }: { entry: Transaction }) {
  const { actions } = useList();
  const Icon = icons[t.category] || Wallet;
  return (
    <tr>
      <td>
        <div className="transaction-name">
          <span
            className={`transaction-icon ${t.type === "income" ? "tx-income" : t.category === "Food & drinks" ? "tx-food" : t.category === "Shopping" ? "tx-shopping" : "tx-neutral"}`}
          >
            <Icon size={18} aria-hidden="true" />
          </span>
          <span>
            <button
              className="entry-title-button"
              onClick={() => actions.view(t)}
              aria-label={`View details for ${t.title}`}
            >
              <strong>{t.title}</strong>
            </button>
            <small>{t.type === "income" ? "Money in" : "Money out"}</small>
          </span>
        </div>
      </td>
      <td>
        <span className="category-tag">{t.category}</span>
      </td>
      <td className="date-cell">
        <time dateTime={t.date}>{dateLabel(t.date)}</time>
      </td>
      <td>
        <span className="payment-method">
          {t.method === "Card" ? (
            <CreditCard size={13} aria-hidden="true" />
          ) : t.method === "Bank transfer" ? (
            <House size={13} aria-hidden="true" />
          ) : (
            <Wallet size={13} aria-hidden="true" />
          )}
          {t.method}
        </span>
      </td>
      <td
        className={`amount-col transaction-amount ${t.type === "income" ? "income-text" : ""}`}
      >
        {t.type === "income" ? "+" : "−"}
        {money(t.amount, true)}
      </td>
      <td className="row-actions">
        <RowActions entry={t} />
      </td>
    </tr>
  );
}
function RowActions({ entry }: { entry: Transaction }) {
  const { actions } = useList();
  const id = useId();
  const [position, setPosition] = useState({ top: 0, left: 0 });
  function run(action: () => void) {
    document.getElementById(id)?.hidePopover();
    requestAnimationFrame(action);
  }
  return (
    <>
      <button
        type="button"
        className="icon-button"
        popoverTarget={id}
        aria-label={`Actions for ${entry.title}`}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setPosition({
            top: Math.max(8, Math.min(innerHeight - 160, rect.bottom + 4)),
            left: Math.max(8, Math.min(innerWidth - 180, rect.right - 175)),
          });
        }}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      <div
        id={id}
        popover="auto"
        className="transaction-action-popover"
        style={{ top: position.top, left: position.left }}
      >
        <button onClick={() => run(() => actions.view(entry))}>
          <FileText size={14} aria-hidden="true" />
          View details
        </button>
        <button onClick={() => run(() => actions.edit(entry))}>
          <Pencil size={14} aria-hidden="true" />
          Edit transaction
        </button>
        <button
          className="delete-action"
          onClick={() => run(() => actions.remove(entry))}
        >
          <Trash2 size={14} aria-hidden="true" />
          Delete transaction
        </button>
      </div>
    </>
  );
}
function Mobile() {
  const {
    state: { table },
    actions,
  } = useList();
  return (
    <div className="mobile-transaction-list" aria-label="Mobile transactions">
      {table.getRowModel().rows.map(({ id, original: t }) => {
        const Icon = icons[t.category] || Wallet;
        return (
          <article className="mobile-transaction" key={id} aria-label={t.title}>
            <div className="mobile-tx-header">
              <span
                className={`transaction-icon ${t.type === "income" ? "tx-income" : "tx-neutral"}`}
              >
                <Icon size={19} aria-hidden="true" />
              </span>
              <div className="mobile-tx-name">
                <button
                  className="entry-title-button"
                  aria-label={`View details for ${t.title}`}
                  onClick={() => actions.view(t)}
                >
                  <strong>{t.title}</strong>
                </button>
                <span>{t.category}</span>
              </div>
              <strong
                className={`mobile-tx-amount ${t.type === "income" ? "income-text" : ""}`}
              >
                {t.type === "income" ? "+" : "−"}
                {money(t.amount, true)}
              </strong>
            </div>
            <div className="mobile-tx-footer">
              <div>
                <time dateTime={t.date}>{dateLabel(t.date)}</time>
                <span>{t.method}</span>
              </div>
              <div>
                <button
                  className="icon-button"
                  aria-label={`Edit ${t.title}`}
                  onClick={() => actions.edit(t)}
                >
                  <Pencil size={17} aria-hidden="true" />
                </button>
                <button
                  className="icon-button"
                  aria-label={`Delete ${t.title}`}
                  onClick={() => actions.remove(t)}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
function Pagination() {
  const {
    state: { table },
  } = useList();
  if (table.getPageCount() <= 1) return null;
  return (
    <nav className="list-pagination" aria-label="Transaction pages">
      <Button
        variant="outline"
        size="sm"
        disabled={!table.getCanPreviousPage()}
        onClick={() => table.previousPage()}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Previous
      </Button>
      <span role="status">
        Page {table.getState().pagination.pageIndex + 1} of{" "}
        {table.getPageCount()}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={!table.getCanNextPage()}
        onClick={() => table.nextPage()}
      >
        Next
        <ChevronRight size={16} aria-hidden="true" />
      </Button>
    </nav>
  );
}
export const TransactionList = {
  Provider,
  SortControl,
  Desktop,
  Mobile,
  Pagination,
};
