"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Configuration, ConfigChange } from "@/lib/configuration";
import {
  INDIAN_CATEGORY_MASTER,
  INDIAN_CATALOGUE_SOURCE_ROWS,
  catalogueAction,
  type IndianCategory,
} from "@/lib/indian-category-master";

const sections = [
  ...new Set(INDIAN_CATEGORY_MASTER.flatMap((item) => item.sections)),
];
const classifications = [
  ...new Set(INDIAN_CATEGORY_MASTER.map((item) => item.classification)),
];
const PAGE_SIZE = 10;
export default function IndianCategoryCatalogue({
  config,
  busy,
  unavailable,
  onBegin,
  onChange,
  validateChange,
}: {
  config: Configuration;
  busy: boolean;
  unavailable: boolean;
  onBegin?: () => void;
  onChange: (change: ConfigChange) => Promise<void>;
  validateChange?: (change: ConfigChange) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [section, setSection] = useState("");
  const [classification, setClassification] = useState("");
  const [support, setSupport] = useState("");
  const [page, setPage] = useState(0);
  const [working, setWorking] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const query = search.trim().toLocaleLowerCase("en-IN");
  const matches = INDIAN_CATEGORY_MASTER.filter(
    (item) =>
      (!query ||
        [
          item.name,
          item.examples ?? "",
          ...item.sections,
          ...item.sourceNumbers.map(String),
        ].some((value) => value.toLocaleLowerCase("en-IN").includes(query))) &&
      (!section || item.sections.includes(section)) &&
      (!classification || item.classification === classification) &&
      (!support ||
        (support === "supported"
          ? !!item.activationType
          : !item.activationType)),
  );
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = matches.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE,
  );
  function reset() {
    setSearch("");
    setSection("");
    setClassification("");
    setSupport("");
    setPage(0);
  }
  async function activate(item: IndianCategory) {
    if (inFlight.current || busy || unavailable) return;
    const action = catalogueAction(item, config);
    if (!action.change) return;
    inFlight.current = true;
    setWorking(true);
    setError("");
    setMessage("");
    try {
      onBegin?.();
      await validateChange?.(action.change);
      await onChange(action.change);
      setMessage(
        `${item.name} ${action.change.action === "restore" ? "restored" : "added"} in ${item.activationType} categories. No transaction was created.`,
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not activate this category. Reload configuration and try again.",
      );
    } finally {
      inFlight.current = false;
      setWorking(false);
    }
  }
  return (
    <section
      className="indian-catalogue"
      aria-label="Indian financial category master"
    >
      <h2>Indian financial category master</h2>
      <p>
        {INDIAN_CATEGORY_MASTER.length} catalogue entries from{" "}
        {INDIAN_CATALOGUE_SOURCE_ROWS} supplied rows. Three exact repeated names
        share their source numbers; similar names remain separate.
      </p>
      <p>
        <strong>
          Reference catalogue — choose categories, not a bulk import.
        </strong>{" "}
        Activation adds one supported Income or Expense category to this
        workspace. Investments, transfers, savings, loan principal, refunds and
        accounting-dependent items are reference only—not ordinary spending or
        new transaction types.
      </p>
      <p>
        Keep Category → optional Subcategory. Sections are browsing groups, not
        extra category levels. Suggested subcategories are examples only.
        Existing categories and recorded labels are never replaced.
      </p>
      <p>
        Retained category capacity (including archived): Expense{" "}
        {config.expense.categories.length}/100 · Income{" "}
        {config.income.categories.length}/100. Archive/restore and custom
        category management remain in Configuration.
      </p>
      <div className="config-search-bar">
        <label className="config-search-field">
          Search Indian category master
          <input
            type="search"
            value={search}
            placeholder="Name, example or source number"
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Catalogue section
          <select
            aria-label="Catalogue section"
            value={section}
            onChange={(e) => {
              setSection(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All sections</option>
            {sections.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Financial classification
          <select
            aria-label="Financial classification"
            value={classification}
            onChange={(e) => {
              setClassification(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All classifications</option>
            {classifications.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Catalogue support
          <select
            aria-label="Catalogue support"
            value={support}
            onChange={(e) => {
              setSupport(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All entries</option>
            <option value="supported">Supported Income/Expense names</option>
            <option value="pending">Reference only / accounting pending</option>
          </select>
        </label>
        <Button variant="outline" onClick={reset}>
          Clear catalogue filters
        </Button>
      </div>
      {unavailable && (
        <p role="status">
          Configuration is unavailable or read-only. Activation is disabled; no
          change will be queued.
        </p>
      )}
      {error && (
        <p role="alert" className="config-form-error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <p role="status">
        {matches.length} matching catalogue entries · Page {currentPage + 1} of{" "}
        {pageCount}
      </p>
      {!matches.length && (
        <p>
          No catalogue entries match. Clear the filters to see the complete
          reference.
        </p>
      )}
      <ul className="catalogue-results">
        {visible.map((item) => {
          const action = catalogueAction(item, config);
          return (
            <li key={item.id}>
              <h3>{item.name}</h3>
              <p>
                {item.classification} · {item.sections.join(" / ")} · Source{" "}
                {item.sourceNumbers.join(", ")}
              </p>
              {item.examples && (
                <p>Example subcategories (not added): {item.examples}</p>
              )}
              <p>{action.reason}</p>
              {action.change ? (
                <Button
                  variant="outline"
                  disabled={busy || unavailable || working}
                  onClick={() => void activate(item)}
                  aria-label={`${action.label}: ${item.name}`}
                >
                  {working
                    ? "Saving…"
                    : `${action.label} (${item.activationType})`}
                </Button>
              ) : (
                <strong>{action.label}</strong>
              )}
            </li>
          );
        })}
      </ul>
      <nav className="taxonomy-actions" aria-label="Catalogue pagination">
        <Button
          variant="outline"
          disabled={currentPage === 0}
          onClick={() => setPage(currentPage - 1)}
        >
          Previous catalogue page
        </Button>
        <Button
          variant="outline"
          disabled={currentPage >= pageCount - 1}
          onClick={() => setPage(currentPage + 1)}
        >
          Next catalogue page
        </Button>
      </nav>
      <p>
        Based on your supplied Indian master list, not tax or investment advice.
        Activating a label does not enforce accounting treatment, establish tax
        eligibility, link an account or classify past entries. Existing custom
        categories still require your judgment.
      </p>
    </section>
  );
}
