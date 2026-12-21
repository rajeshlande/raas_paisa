"use client";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Check,
} from "lucide-react";
import Brand from "@/components/brand";
import { ThemeMenu } from "@/components/appearance-settings";
import { Button } from "@/components/ui/button";
import {
  configuredTransactionSchema,
  activeNames,
  editorOptions,
  type Configuration,
} from "@/lib/configuration";
import type { Transaction, TransactionInput } from "@/lib/data";
export default function TransactionEditor({
  open,
  onOpenChange,
  transaction,
  onSave,
  busy,
  configuration,
  onCloseAutoFocus,
  taxonomy = false,
  readOnly = false,
  workspaceLabel = "Demo workspace",
  storageNotice = "Demo data stays in this browser. No bank account is connected.",
}: {
  workspaceLabel?: string;
  taxonomy?: boolean;
  readOnly?: boolean;
  storageNotice?: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  transaction: Transaction | null;
  onSave: (v: TransactionInput) => Promise<void>;
  busy: boolean;
  configuration: Configuration;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const [childId, setChildId] = useState<string>("");
  const [explicitParent, setExplicitParent] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState("");
  const screenRef = useRef<HTMLElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const latest = useRef({ busy, onOpenChange, onCloseAutoFocus });
  latest.current = { busy, onOpenChange, onCloseAutoFocus };
  useEffect(() => {
    const remember = (event: FocusEvent) => {
      if (!open && event.target instanceof HTMLElement)
        previousFocus.current = event.target;
    };
    document.addEventListener("focusin", remember);
    return () => document.removeEventListener("focusin", remember);
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const previousTitle = document.title;
    const marker = crypto.randomUUID();
    const previousState = history.state;
    document.title = `${transaction ? "Edit" : "Add"} transaction | raas paisa`;
    history.pushState(
      { ...previousState, raasTransactionScreen: marker },
      "",
      transaction ? "#edit-transaction" : "#add-transaction",
    );
    window.scrollTo({ top: 0, behavior: "instant" });
    screenRef.current
      ?.querySelector<HTMLInputElement>('[aria-label="Description"]')
      ?.focus({ preventScroll: true });
    const pop = () => {
      if (history.state?.raasTransactionScreen === marker) return;
      if (latest.current.busy) {
        history.pushState(
          { ...previousState, raasTransactionScreen: marker },
          "",
          transaction ? "#edit-transaction" : "#add-transaction",
        );
        return;
      }
      latest.current.onOpenChange(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !latest.current.busy
      ) {
        event.preventDefault();
        latest.current.onOpenChange(false);
      }
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", escape);
      if (history.state?.raasTransactionScreen === marker) {
        // Remove the screen entry on Save/Cancel so Back doesn't reopen a submitted form.
        history.back();
      }
      document.title = previousTitle;
      const event = new Event("transaction-screen-close", { cancelable: true });
      latest.current.onCloseAutoFocus(event);
      requestAnimationFrame(() => {
        if (!event.defaultPrevented && previousFocus.current?.isConnected)
          previousFocus.current.focus({ preventScroll: true });
        window.scrollTo({ top: scrollY, behavior: "instant" });
      });
    };
    // The screen lifecycle is independent of changing form values and save state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    getValues,
    setFocus,
    formState: { errors: rawErrors, isSubmitted },
  } = useForm<TransactionInput>({
    mode: "onTouched",
    shouldFocusError: false,
    resolver: zodResolver(
      configuredTransactionSchema(configuration, transaction),
    ),
    defaultValues: {
      title: "",
      type: "expense",
      amount: "",
      category: activeNames(configuration, "expense", "categories")[0] || "",
      date: "2026-12-07",
      method: activeNames(configuration, "expense", "methods")[0] || "",
      note: "",
    },
  });
  const errors = Object.fromEntries(
    Object.entries(rawErrors).filter(
      ([name]) =>
        isSubmitted ||
        String(getValues(name as keyof TransactionInput) ?? "").trim() !== "",
    ),
  ) as typeof rawErrors;
  const errorSummary = useRef<HTMLDivElement>(null);
  const previousConfiguration = useRef<Configuration | null>(null);
  const [choicesNotice, setChoicesNotice] = useState("");
  useEffect(() => {
    if (!open) {
      previousConfiguration.current = null;
      setChoicesNotice("");
      return;
    }
    if (
      previousConfiguration.current &&
      previousConfiguration.current !== configuration
    )
      setChoicesNotice(
        "Saved choices updated. Your inputs are kept. A changed workspace may require reopening before saving.",
      );
    previousConfiguration.current = configuration;
  }, [open, configuration]);
  const type = watch("type");
  const category = watch("category");
  const parent =
    type === "expense"
      ? configuration.expense.categories.find(
          (p) =>
            p.id === explicitParent ||
            (!explicitParent &&
              (transaction?.type === "expense" &&
              transaction.category === category
                ? p.id === transaction.categoryId
                : p.name === category)),
        )
      : undefined;
  const historicalParent =
    transaction?.type === "expense" &&
    transaction.category === category &&
    !explicitParent;
  const childOptions = (parent?.active ? (parent.subcategories ?? []) : [])
    .filter((c) => c.active)
    .map((c) => ({ name: c.name, value: c.id, historical: false }));
  if (
    historicalParent &&
    transaction?.subcategoryId &&
    !childOptions.some(
      (c) =>
        c.value === transaction.subcategoryId &&
        c.name === transaction.subcategoryLabel,
    )
  ) {
    const index = childOptions.findIndex(
      (c) => c.value === transaction.subcategoryId,
    );
    if (index >= 0) childOptions.splice(index, 1);
    childOptions.unshift({
      name: transaction.subcategoryLabel!,
      value: transaction.subcategoryId,
      historical: true,
    });
  }
  useLayoutEffect(() => {
    if (open) {
      setSubmitError("");
      setChildId(transaction?.subcategoryId ?? "");
      setExplicitParent(null);
      reset(
        transaction
          ? { ...transaction, amount: (transaction.amount / 100).toFixed(2) }
          : {
              title: "",
              type: "expense",
              amount: "",
              category:
                activeNames(configuration, "expense", "categories")[0] || "",
              date: new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Kolkata",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
              }).format(new Date()),
              method: activeNames(configuration, "expense", "methods")[0] || "",
              note: "",
            },
      );
    }
    // Keep unsaved input when another tab refreshes configuration; Save validates the retained revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, transaction, reset]);
  if (!open) return null;
  return (
    <div className="transaction-screen" data-transaction-screen>
      <header className="transaction-screen-header">
        <div className="transaction-screen-header-inner">
          <Button
            variant="outline"
            onClick={() => {
              if (!busy) onOpenChange(false);
            }}
            disabled={busy}
            aria-label="Back to transactions"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back
          </Button>
          <Brand />
          <ThemeMenu />
        </div>
      </header>
      <main
        ref={screenRef}
        className="transaction-screen-main"
        aria-labelledby="transaction-screen-title"
      >
        <div className="transaction-screen-intro">
          <p className="transaction-screen-eyebrow">YOUR MONEY, RECORDED</p>
          <h1 id="transaction-screen-title">
            {transaction ? "Edit transaction" : "Add transaction"}
          </h1>
          <p>
            {transaction
              ? "Update the fields below, then save your changes."
              : "Record your money in or out. Choose a category, date and payment method."}
          </p>
        </div>
        <section
          className="transaction-screen-card"
          aria-label="Transaction entry"
        >
          <form
            data-protect-draft
            onSubmit={handleSubmit(
              async (v) => {
                setSubmitError("");
                try {
                  await onSave(
                    taxonomy
                      ? {
                          ...v,
                          categoryId: explicitParent,
                          subcategoryId:
                            type === "expense" ? childId || null : null,
                        }
                      : v,
                  );
                } catch (error) {
                  setSubmitError(
                    `Your entry couldn’t be saved. Your inputs are kept below. ${error instanceof Error ? error.message : "Check your connection or storage and try again."}`,
                  );
                }
              },
              () => requestAnimationFrame(() => errorSummary.current?.focus()),
            )}
            noValidate
          >
            {isSubmitted && Object.keys(errors).length > 0 && (
              <div
                className="error-banner validation-summary"
                role="alert"
                ref={errorSummary}
                tabIndex={-1}
                aria-labelledby="entry-errors-heading"
              >
                <h2 id="entry-errors-heading">Check your entry</h2>
                <ul>
                  {Object.entries(errors)
                    .filter(([name]) =>
                      [
                        "title",
                        "amount",
                        "date",
                        "category",
                        "method",
                        "note",
                      ].includes(name),
                    )
                    .map(([name, error]) => (
                      <li key={name}>
                        <a
                          href={`#entry-${name}`}
                          onClick={(event) => {
                            event.preventDefault();
                            setFocus(name as keyof TransactionInput);
                          }}
                        >
                          {
                            (
                              {
                                title: "Description",
                                amount: "Amount",
                                date: "Date",
                                category: "Category",
                                method: "Payment method",
                                note: "Note",
                              } as Record<string, string>
                            )[name]
                          }
                          : {error?.message}
                        </a>
                      </li>
                    ))}
                </ul>
              </div>
            )}
            <p className="choice-context">
              {workspaceLabel} ·{" "}
              {watch("type") === "income" ? "Income" : "Expense"} ·{" "}
              {activeNames(configuration, watch("type"), "categories").length}{" "}
              active categories ·{" "}
              {activeNames(configuration, watch("type"), "methods").length}{" "}
              active payment methods. Manage saved lists in Configuration.
            </p>
            {choicesNotice && (
              <p role="status" className="choice-context">
                {choicesNotice}
              </p>
            )}
            {readOnly && (
              <p className="error-banner" role="status">
                This workspace is read-only until browser compatibility or
                saved-data errors are resolved. You can close this form without
                changing data.
              </p>
            )}
            {submitError && (
              <div className="error-banner" role="alert">
                {submitError}
              </div>
            )}
            <p className="required-hint">
              {taxonomy
                ? "Subcategory and note are optional."
                : "All fields are required except the note."}
            </p>
            <div className="type-picker">
              {(["expense", "income"] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={type === t}
                  className={type === t ? `selected ${t}` : ""}
                  onClick={() => {
                    setValue("type", t);
                    setChildId("");
                    setExplicitParent(null);
                    setValue(
                      "category",
                      editorOptions(
                        configuration,
                        t,
                        "categories",
                        transaction,
                      )[0]?.name || "",
                    );
                    setValue(
                      "method",
                      editorOptions(configuration, t, "methods", transaction)[0]
                        ?.name || "",
                    );
                  }}
                >
                  {t === "income" ? (
                    <ArrowDownLeft size={16} />
                  ) : (
                    <ArrowUpRight size={16} />
                  )}{" "}
                  {t === "income" ? "Income" : "Expense"}
                </button>
              ))}
            </div>
            <label className="field-label">
              Description
              <input
                aria-label="Description"
                aria-invalid={!!errors.title}
                placeholder="e.g. Coffee with a friend"
                required
                aria-describedby={
                  errors.title ? "entry-title-error" : undefined
                }
                id="entry-title"
                {...register("title")}
              />
              {errors.title && (
                <span id="entry-title-error" className="field-error">
                  {errors.title.message}
                </span>
              )}
            </label>
            <div className="form-grid">
              <label className="field-label">
                Amount (INR)
                <div className="input-with-icon amount-input">
                  <span>₹</span>
                  <input
                    aria-label="Amount (INR)"
                    aria-invalid={!!errors.amount}
                    inputMode="decimal"
                    placeholder="0.00"
                    required
                    aria-describedby={
                      errors.amount ? "entry-amount-error" : undefined
                    }
                    id="entry-amount"
                    {...register("amount")}
                  />
                </div>
                {errors.amount && (
                  <span id="entry-amount-error" className="field-error">
                    {errors.amount.message}
                  </span>
                )}
              </label>
              <label className="field-label">
                Date
                <input
                  type="date"
                  aria-label="Date"
                  aria-invalid={!!errors.date}
                  min="1900-01-01"
                  max="2100-12-31"
                  required
                  aria-describedby={
                    errors.date ? "entry-date-error" : undefined
                  }
                  id="entry-date"
                  {...register("date")}
                />
                {errors.date && (
                  <span id="entry-date-error" className="field-error">
                    {errors.date.message}
                  </span>
                )}
              </label>
              <div className="field-label">
                <Controller
                  name="category"
                  control={control}
                  render={({ field }) => (
                    <SearchableSelect
                      key={`${type}-category`}
                      {...field}
                      inputId="entry-category"
                      label="Category"
                      onChange={(value) => {
                        if (value !== field.value) setChildId("");
                        field.onChange(value);
                        const selected = configuration.expense.categories.find(
                          (p) => p.active && p.name === value,
                        );
                        setExplicitParent(
                          type === "expense" ? (selected?.id ?? null) : null,
                        );
                      }}
                      options={editorOptions(
                        configuration,
                        type,
                        "categories",
                        transaction,
                      )}
                      invalid={!!errors.category}
                      describedBy={
                        errors.category ? "entry-category-error" : undefined
                      }
                      disabled={busy}
                    />
                  )}
                />
                {errors.category && (
                  <span id="entry-category-error" className="field-error">
                    {errors.category.message}
                  </span>
                )}
              </div>
              {taxonomy && type === "expense" && (
                <div className="field-label">
                  <SearchableSelect
                    label="Subcategory (optional)"
                    name="subcategory"
                    value={childId}
                    options={[
                      { name: "No subcategory", value: "" },
                      ...childOptions,
                    ]}
                    onChange={setChildId}
                    onBlur={() => {}}
                    required={false}
                    disabled={
                      busy ||
                      (historicalParent &&
                        !transaction?.categoryId &&
                        !explicitParent)
                    }
                    describedBy="subcategory-hint"
                  />
                  <small id="subcategory-hint">
                    {historicalParent &&
                    !transaction?.categoryId &&
                    !explicitParent
                      ? "Unmapped legacy category. Choose an active Category explicitly to classify this entry."
                      : !childOptions.length
                        ? "No active children here. No subcategory is fine; add children in Configuration when useful."
                        : "Optional. Recorded labels stay unchanged when you keep the original selection."}
                  </small>
                </div>
              )}
              <div className="field-label">
                <Controller
                  name="method"
                  control={control}
                  render={({ field }) => (
                    <SearchableSelect
                      key={`${type}-method`}
                      {...field}
                      inputId="entry-method"
                      label="Payment method"
                      options={editorOptions(
                        configuration,
                        type,
                        "methods",
                        transaction,
                      )}
                      invalid={!!errors.method}
                      describedBy={
                        errors.method ? "entry-method-error" : undefined
                      }
                      disabled={busy}
                    />
                  )}
                />
                {errors.method && (
                  <span id="entry-method-error" className="field-error">
                    {errors.method.message}
                  </span>
                )}
              </div>
            </div>
            <label className="field-label">
              A little note <span className="optional">(optional)</span>
              <textarea
                rows={2}
                maxLength={240}
                placeholder="Anything you’d like to remember"
                aria-describedby={errors.note ? "entry-note-error" : undefined}
                id="entry-note"
                {...register("note")}
              />
              {errors.note && (
                <span id="entry-note-error" className="field-error">
                  {errors.note.message}
                </span>
              )}
            </label>
            <div className="editor-note">
              <ShieldCheck size={14} /> {storageNotice}
            </div>
            <div className="modal-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy || readOnly}>
                {busy
                  ? "Saving…"
                  : transaction
                    ? "Save changes"
                    : "Add transaction"}
                <Check size={16} />
              </Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
