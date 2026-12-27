"use client";
import {
  EditorSurface,
  EditorContent,
  EditorTitle,
  EditorDescription,
} from "@/components/ui/editor-surface";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Plus, RefreshCw, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

import { usePwa } from "@/components/pwa-provider";
import { money } from "@/lib/data";
import {
  createLoan,
  updateLoan,
  repayLoan,
  voidLoanRepayment,
  deleteLoan,
  loanToday,
  loanPaise,
  loanAmountInput,
  loanSnapshot,
  loanDetail,
  type PersonalLoan,
  type LoanSnapshot,
  type LoanDetail,
} from "@/lib/personal-loans";
import { request, AccountRequestError } from "./request";
import "./loans.css";
const message = (e: unknown) =>
  e instanceof z.ZodError
    ? (e.issues[0]?.message ?? "Check your input.")
    : e instanceof Error
      ? e.message
      : "Lending data is unavailable.";
const cash = (n: number) => money(n, true);
const statusName = { open: "Open", settled: "Settled", overdue: "Overdue" };
type Kind = "new" | "edit" | "repay" | "void" | "delete";
type Draft = {
  kind: Kind;
  id: string;
  loanId: string;
  repaymentId: string;
  revision: number;
  direction: "lent" | "borrowed";
  person: string;
  relationship: "friend" | "family" | "other";
  amount: string;
  loanDate: string;
  dueDate: string;
  date: string;
  note: string;
  reason: string;
};
const fetchDetail = async (id: string, page = 1, signal?: AbortSignal) =>
  loanDetail.parse(
    await request(
      `/api/finance/loans/${id}?page=${page}`,
      "GET",
      undefined,
      signal,
    ),
  );
export default function PersonalLoans({
  refresh,
  onBusy,
}: {
  refresh: number;
  onBusy: (value: boolean) => void;
}) {
  const { offline } = usePwa();
  const [data, setData] = useState<LoanSnapshot | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [tick, setTick] = useState(0);
  const [direction, setDirection] = useState("all"),
    [status, setStatus] = useState("all"),
    [search, setSearch] = useState(""),
    [searchDraft, setSearchDraft] = useState(""),
    [cursors, setCursors] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null),
    [detail, setDetail] = useState<LoanDetail | null>(null),
    [detailPage, setDetailPage] = useState(1),
    [detailLoading, setDetailLoading] = useState(false),
    [detailError, setDetailError] = useState("");
  const [form, setForm] = useState<Draft | null>(null),
    [writing, setWriting] = useState(false),
    [reviewing, setReviewing] = useState(false),
    [needsReview, setNeedsReview] = useState(false),
    [formError, setFormError] = useState(""),
    [notice, setNotice] = useState("");
  const checking = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null),
    saving = useRef(false),
    detailHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    onBusy(!!form || writing);
    return () => onBusy(false);
  }, [form, writing, onBusy]);
  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);
  const formId = form?.id;
  useEffect(() => {
    if (!formId) return;
    const previous = location.href;
    const mark = () =>
      history.pushState(
        { ...history.state, personalLoanDraft: formId },
        "",
        "#account-loans/form",
      );
    mark();
    const back = () => {
      if (history.state?.personalLoanDraft === formId) return;
      if (saving.current || checking.current) {
        mark();
        return;
      }
      setForm(null);
    };
    const before = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    addEventListener("popstate", back);
    addEventListener("beforeunload", before);
    return () => {
      removeEventListener("popstate", back);
      removeEventListener("beforeunload", before);
      if (history.state?.personalLoanDraft === formId)
        history.replaceState(
          { ...history.state, personalLoanDraft: undefined },
          "",
          location.hash === "#account-loans/form" ? previous : location.href,
        );
    };
  }, [formId]);
  const after = cursors.at(-1);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const q = new URLSearchParams({
      direction,
      status,
      search,
      limit: "25",
      ...(after ? { after } : {}),
    });
    request(`/api/finance/loans?${q}`, "GET", undefined, controller.signal)
      .then((raw) => {
        if (!controller.signal.aborted) setData(loanSnapshot.parse(raw));
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [direction, status, search, after, refresh, tick]);
  useEffect(() => {
    if (!selected) {
      setDetail(null);
      return;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError("");
    fetchDetail(selected, detailPage, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setDetail(value);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setDetailError(message(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [selected, detailPage, tick, refresh]);
  const show = (id: string) => {
    setSelected(id);
    setDetail(null);
    setDetailPage(1);
    setTimeout(() => detailHeading.current?.focus(), 0);
  };
  const open = (kind: Kind, loan?: PersonalLoan, repaymentId = "") => {
    const id = crypto.randomUUID();
    setForm({
      kind,
      id,
      loanId: loan?.id ?? id,
      repaymentId,
      revision: loan?.revision ?? 1,
      direction: loan?.direction ?? "lent",
      person: loan?.person ?? "",
      relationship: loan?.relationship ?? "friend",
      amount:
        kind === "repay" ? "" : loan ? loanAmountInput(loan.amountPaise) : "",
      loanDate: loan?.loanDate ?? loanToday(),
      dueDate: loan?.dueDate ?? "",
      date: loanToday(),
      note: kind === "repay" ? "" : (loan?.note ?? ""),
      reason: "",
    });
    setFormError("");
    setNeedsReview(false);
    setNotice("");
  };
  const change = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setForm((d) => (d ? { ...d, [key]: value } : d));
  const close = () => {
    if (saving.current || checking.current) return;
    if (form && history.state?.personalLoanDraft === form.id) history.back();
    else setForm(null);
  };
  const checkSaved = async () => {
    if (!form || offline) return;
    checking.current = true;
    setReviewing(true);
    try {
      const saved = await fetchDetail(form.loanId);
      setSelected(form.loanId);
      setDetail(saved);
      setDetailPage(1);
      setTick((n) => n + 1);
      if (form.kind === "new") {
        setFormError(
          "A loan with this draft ID is already saved. Close this form and review it; do not create another copy.",
        );
        return;
      }
      if (
        form.kind === "repay" &&
        saved.repayments.some((r) => r.id === form.id)
      ) {
        setFormError(
          "This repayment is already saved. Close this form and review the history; do not add it again.",
        );
        return;
      }
      setForm((d) => (d ? { ...d, revision: saved.loan.revision } : d));
      setNeedsReview(false);
      setFormError(
        "Saved balance and revision loaded. Review the loan and history before saving again.",
      );
    } catch (e) {
      if (
        e instanceof AccountRequestError &&
        e.status === 404 &&
        form.kind === "new"
      ) {
        setNeedsReview(false);
        setFormError(
          "This draft ID is not saved. Review your input before retrying with the same ID.",
        );
      } else if (
        e instanceof AccountRequestError &&
        e.status === 404 &&
        form.kind === "delete"
      ) {
        setFormError(
          "This loan is no longer available. Close this form and refresh the list.",
        );
        setTick((n) => n + 1);
      } else setFormError(message(e));
    } finally {
      checking.current = false;
      setReviewing(false);
    }
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || saving.current || needsReview || reviewing) return;
    if (offline) {
      setFormError(
        "Reconnect before saving. No lending changes are queued offline.",
      );
      return;
    }
    let body: unknown,
      url = `/api/finance/loans/${form.loanId}`,
      method = "POST";
    try {
      const common = { contractVersion: 1 as const };
      const fields = {
        person: form.person,
        relationship: form.relationship,
        amount: form.amount,
        loanDate: form.loanDate,
        dueDate: form.dueDate || null,
        note: form.note,
      };
      if (form.kind === "new") {
        url = "/api/finance/loans";
        body = createLoan.parse({
          ...common,
          ...fields,
          id: form.id,
          direction: form.direction,
        });
      } else if (form.kind === "edit") {
        method = "PATCH";
        body = updateLoan.parse({
          ...common,
          ...fields,
          revision: form.revision,
        });
        if (detail && loanPaise(form.amount) < detail.loan.repaidPaise)
          throw Error("Loan amount cannot be less than active repayments.");
      } else if (form.kind === "repay") {
        url += "/repayments";
        body = repayLoan.parse({
          ...common,
          revision: form.revision,
          id: form.id,
          amount: form.amount,
          date: form.date,
          note: form.note,
        });
        if (
          detail &&
          (loanPaise(form.amount) > detail.loan.outstandingPaise ||
            form.date < detail.loan.loanDate)
        )
          throw Error(
            "Repayment must fit the outstanding balance and be on or after the loan date.",
          );
      } else if (form.kind === "void") {
        url += `/repayments/${form.repaymentId}/void`;
        body = voidLoanRepayment.parse({
          ...common,
          revision: form.revision,
          reason: form.reason,
        });
      } else {
        method = "DELETE";
        body = deleteLoan.parse({ ...common, revision: form.revision });
      }
    } catch (e) {
      setFormError(message(e));
      return;
    }
    saving.current = true;
    setWriting(true);
    setFormError("");
    try {
      await request(url, method, body);
      setForm(null);
      setCursors([]);
      setDetailPage(1);
      setTick((n) => n + 1);
      if (form.kind === "delete") {
        setSelected(null);
        setDetail(null);
      } else setSelected(form.loanId);
      setNotice(
        form.kind === "void"
          ? "Repayment voided. Its history is retained."
          : form.kind === "delete"
            ? "Loan deleted."
            : "Saved to your account. Transactions and net worth were not changed.",
      );
    } catch (e) {
      setNeedsReview(true);
      setFormError(
        message(e) +
          " Your input is kept. Check saved state before retrying; an interrupted response may still have committed.",
      );
    } finally {
      saving.current = false;
      setWriting(false);
    }
  };
  const current = detail?.loan.id === selected ? detail : null;
  const blocked =
    offline || writing || detailLoading || !!detailError || !current;
  const reset = () => {
    setDirection("all");
    setStatus("all");
    setSearch("");
    setSearchDraft("");
    setCursors([]);
  };
  const loanFields = form && (form.kind === "new" || form.kind === "edit");
  const title = form
    ? {
        new: "New lending or borrowing",
        edit: "Edit loan details",
        repay: "Record repayment",
        void: "Void this repayment?",
        delete: "Delete this loan?",
      }[form.kind]
    : "";
  return (
    <section className="personal-loans" aria-labelledby="loans-heading">
      <div className="loan-heading">
        <div>
          <span className="eyebrow">PERSONAL LOANS · INTEREST-FREE</span>
          <h2 id="loans-heading">Lending & borrowing</h2>
          <p>Keep track of money shared with friends and family.</p>
        </div>
        <Button
          disabled={offline || loading || !!error || !data}
          onClick={() => open("new")}
        >
          <Plus size={17} aria-hidden="true" />
          Add loan
        </Button>
      </div>
      <p className="notice">
        A separate manual ledger. Loans and repayments do not create
        income/expenses or change net worth. No contacts are accessed and no
        messages are sent.
      </p>
      <div className="loan-toolbar">
        <Button
          variant="outline"
          disabled={writing || loading || offline}
          onClick={() => setTick((n) => n + 1)}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh lending
        </Button>
        {data && <small>All-record totals · as of {data.asOf} (IST)</small>}
      </div>
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="error-banner">
          Lending unavailable: {error} Existing records have not been replaced.
          Check schema setup and use Refresh lending.
        </p>
      )}
      {loading && <p role="status">Loading saved lending records…</p>}
      {data && (
        <div
          className="loan-totals"
          aria-label="Lending balances"
          aria-busy={loading}
        >
          {(
            [
              ["People owe you", data.totals.lentOutstanding],
              ["You owe people", data.totals.borrowedOutstanding],
              ["Overdue to you", data.totals.lentOverdue],
              ["Overdue by you", data.totals.borrowedOverdue],
            ] as const
          ).map(([label, value]) => (
            <section className="card" key={label}>
              <h3>{label}</h3>
              <strong>{cash(value)}</strong>
            </section>
          ))}
        </div>
      )}
      <form
        className="loan-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(searchDraft.trim());
          setCursors([]);
        }}
      >
        <label>
          Direction
          <select
            value={direction}
            onChange={(e) => {
              setDirection(e.target.value);
              setCursors([]);
            }}
          >
            <option value="all">All loans</option>
            <option value="lent">Lent by me</option>
            <option value="borrowed">Borrowed by me</option>
          </select>
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setCursors([]);
            }}
          >
            <option value="all">All statuses</option>
            <option value="open">Open (not overdue)</option>
            <option value="overdue">Overdue</option>
            <option value="settled">Settled</option>
          </select>
        </label>
        <label>
          Find a person
          <input
            type="search"
            maxLength={80}
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
          />
        </label>
        <Button type="submit" variant="outline" disabled={loading}>
          Search
        </Button>
        <Button type="button" variant="ghost" onClick={reset}>
          Clear filters
        </Button>
      </form>
      {data && !error && (
        <>
          {data.items.length === 0 ? (
            <p className="empty-state">
              {data.count === 0 &&
              direction === "all" &&
              status === "all" &&
              !search
                ? "No lending or borrowing yet. Add your first loan."
                : "No matching loans. Try clearing filters."}
            </p>
          ) : (
            <ul className="loan-list">
              {data.items.map((loan) => (
                <li key={loan.id} className="card">
                  <button
                    className="loan-open"
                    disabled={loading}
                    onClick={() => show(loan.id)}
                    aria-label={`View ${loan.person} ${loan.direction} loan`}
                  >
                    <span className="loan-person">
                      {loan.direction === "lent" ? (
                        <ArrowUpRight size={20} aria-hidden="true" />
                      ) : (
                        <ArrowDownLeft size={20} aria-hidden="true" />
                      )}
                      <span>
                        {loan.direction === "lent"
                          ? "Lent to"
                          : "Borrowed from"}{" "}
                        <strong>{loan.person}</strong>
                        <small>
                          {loan.relationship} · {loan.loanDate}
                          {loan.dueDate ? ` · Due ${loan.dueDate}` : ""}
                        </small>
                      </span>
                    </span>
                    <span className="loan-balance">
                      <strong>{cash(loan.outstandingPaise)}</strong>
                      <small>Remaining · {statusName[loan.status]}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="loan-pages">
            <span>{data.count} matching loans</span>
            <Button
              variant="outline"
              disabled={!cursors.length || loading}
              onClick={() => setCursors((v) => v.slice(0, -1))}
            >
              Previous loans
            </Button>
            <Button
              variant="outline"
              disabled={!data.nextCursor || loading}
              onClick={() =>
                setCursors((v) =>
                  data.nextCursor ? [...v, data.nextCursor] : v,
                )
              }
            >
              Next loans
            </Button>
          </div>
        </>
      )}
      {selected && (
        <section
          className="card loan-detail"
          aria-labelledby="loan-detail-title"
        >
          <div className="loan-heading">
            <h3 id="loan-detail-title" tabIndex={-1} ref={detailHeading}>
              Loan details & repayments
            </h3>
            <Button
              variant="ghost"
              onClick={() => {
                setSelected(null);
                setDetail(null);
              }}
            >
              Close loan details
            </Button>
          </div>
          {detailLoading && <p role="status">Loading repayment history…</p>}
          {detailError && (
            <p role="alert" className="error-banner">
              {detailError} Saved actions are unavailable until refreshed.
            </p>
          )}
          {current && (
            <>
              <h4>
                {current.loan.direction === "lent"
                  ? "Lent to"
                  : "Borrowed from"}{" "}
                {current.loan.person}
              </h4>
              <dl className="loan-facts">
                <div>
                  <dt>Original amount</dt>
                  <dd>{cash(current.loan.amountPaise)}</dd>
                </div>
                <div>
                  <dt>Repaid</dt>
                  <dd>{cash(current.loan.repaidPaise)}</dd>
                </div>
                <div>
                  <dt>Remaining</dt>
                  <dd>{cash(current.loan.outstandingPaise)}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{statusName[current.loan.status]}</dd>
                </div>
                <div>
                  <dt>Loan date</dt>
                  <dd>{current.loan.loanDate}</dd>
                </div>
                <div>
                  <dt>Due date</dt>
                  <dd>{current.loan.dueDate ?? "Not set"}</dd>
                </div>
              </dl>
              <p className="loan-note">{current.loan.note}</p>
              <div className="loan-actions">
                <Button
                  disabled={
                    blocked ||
                    current.loan.outstandingPaise === 0 ||
                    current.repaymentCount >= 1000
                  }
                  onClick={() => open("repay", current.loan)}
                >
                  Record repayment
                </Button>
                <Button
                  variant="outline"
                  disabled={blocked}
                  onClick={() => open("edit", current.loan)}
                >
                  Edit loan
                </Button>
                <Button
                  variant="danger"
                  disabled={blocked || current.repaymentCount > 0}
                  onClick={() => open("delete", current.loan)}
                >
                  Delete loan
                </Button>
              </div>
              <p className="cloud-caption">
                Repayments are{" "}
                {current.loan.direction === "lent"
                  ? "money you received back"
                  : "money you paid back"}
                . Loans with any repayment history cannot be deleted; void
                mistakes to retain their history.
              </p>
              <h4>Repayment history</h4>
              {current.repayments.length === 0 ? (
                <p>No repayments recorded.</p>
              ) : (
                <ol className="loan-history">
                  {current.repayments.map((r) => (
                    <li key={r.id}>
                      <div>
                        <strong>{cash(r.amountPaise)}</strong> · {r.date}
                        <small>
                          {r.voidedAt ? "Voided — " + r.voidReason : "Recorded"}
                          {r.note ? " · " + r.note : ""}
                        </small>
                      </div>
                      {!r.voidedAt && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={blocked}
                          onClick={() => open("void", current.loan, r.id)}
                        >
                          Void repayment
                        </Button>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              <div className="loan-pages">
                <span>
                  {current.repaymentCount} history records · Page {detailPage}
                </span>
                <Button
                  variant="outline"
                  disabled={detailPage <= 1 || detailLoading}
                  onClick={() => setDetailPage((v) => v - 1)}
                >
                  Previous repayments
                </Button>
                <Button
                  variant="outline"
                  disabled={
                    detailPage * 25 >= current.repaymentCount || detailLoading
                  }
                  onClick={() => setDetailPage((v) => v + 1)}
                >
                  Next repayments
                </Button>
              </div>
            </>
          )}
        </section>
      )}
      <EditorSurface
        screen={
          form?.kind === "new" ||
          form?.kind === "edit" ||
          form?.kind === "repay"
        }
        busy={writing || reviewing}
        manageHistory={false}
        open={!!form}
        onOpenChange={(v) => {
          if (!v) close();
        }}
      >
        <EditorContent
          className="loan-dialog"
          onEscapeKeyDown={(e) => {
            if (writing || reviewing) e.preventDefault();
          }}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            if (form?.kind === "void" || form?.kind === "delete") {
              e.preventDefault();
              document.getElementById("loan-cancel")?.focus();
            }
          }}
        >
          <EditorTitle>{title}</EditorTitle>
          <EditorDescription>
            {form?.kind === "delete"
              ? "Only loans without repayment history can be deleted. This permanently removes the loan after you confirm."
              : form?.kind === "void"
                ? "Confirm that this repayment was a mistake. It will stay in history, stop reducing the loan balance and may reopen a settled loan."
                : "Saved online to your account only. No automatic transaction or net-worth changes. Cancel discards this unsaved draft."}
          </EditorDescription>
          {form && (
            <form
              className="loan-form"
              noValidate
              data-protect-draft
              onSubmit={save}
              aria-describedby={formError ? "loan-form-error" : undefined}
            >
              <fieldset disabled={writing || reviewing}>
                {loanFields && (
                  <>
                    {form.kind === "new" && (
                      <label>
                        Loan direction
                        <select
                          value={form.direction}
                          onChange={(e) =>
                            change(
                              "direction",
                              e.target.value as Draft["direction"],
                            )
                          }
                        >
                          <option value="lent">I lent money</option>
                          <option value="borrowed">I borrowed money</option>
                        </select>
                      </label>
                    )}
                    <label>
                      Person’s name
                      <input
                        autoComplete="off"
                        required
                        maxLength={80}
                        value={form.person}
                        onChange={(e) => change("person", e.target.value)}
                      />
                    </label>
                    <label htmlFor="loan-relationship">
                      Relationship
                      <select
                        id="loan-relationship"
                        value={form.relationship}
                        onChange={(e) =>
                          change(
                            "relationship",
                            e.target.value as Draft["relationship"],
                          )
                        }
                      >
                        <option value="friend">Friend</option>
                        <option value="family">Family</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                    <label>
                      Loan amount (INR)
                      <input
                        inputMode="decimal"
                        required
                        value={form.amount}
                        onChange={(e) => change("amount", e.target.value)}
                      />
                    </label>
                    <label>
                      Loan date
                      <input
                        type="date"
                        min="1900-01-01"
                        max={loanToday()}
                        required
                        value={form.loanDate}
                        onChange={(e) => change("loanDate", e.target.value)}
                      />
                    </label>
                    <label>
                      Due date (optional)
                      <input
                        type="date"
                        min={form.loanDate}
                        max="2100-12-31"
                        value={form.dueDate}
                        onChange={(e) => change("dueDate", e.target.value)}
                      />
                    </label>
                  </>
                )}
                {form.kind === "repay" && (
                  <>
                    <p>
                      Record money{" "}
                      {form.direction === "lent"
                        ? "received back from"
                        : "paid back to"}{" "}
                      <strong>{form.person}</strong>.{" "}
                      {current
                        ? `Remaining: ${cash(current.loan.outstandingPaise)}.`
                        : ""}
                    </p>
                    <label>
                      Repayment amount (INR)
                      <input
                        inputMode="decimal"
                        required
                        value={form.amount}
                        onChange={(e) => change("amount", e.target.value)}
                      />
                    </label>
                    <label>
                      Repayment date
                      <input
                        type="date"
                        min={form.loanDate}
                        max={loanToday()}
                        required
                        value={form.date}
                        onChange={(e) => change("date", e.target.value)}
                      />
                    </label>
                  </>
                )}
                {(loanFields || form.kind === "repay") && (
                  <label>
                    Notes (optional)
                    <textarea
                      maxLength={240}
                      value={form.note}
                      onChange={(e) => change("note", e.target.value)}
                    />
                  </label>
                )}
                {form.kind === "void" && (
                  <label>
                    Reason for voiding
                    <input
                      required
                      maxLength={240}
                      value={form.reason}
                      onChange={(e) => change("reason", e.target.value)}
                    />
                  </label>
                )}
                {form.kind === "delete" && (
                  <p>
                    Delete{" "}
                    {form.direction === "lent"
                      ? "lending to"
                      : "borrowing from"}{" "}
                    <strong>{form.person}</strong>?
                  </p>
                )}
              </fieldset>
              {formError && (
                <p
                  role="alert"
                  id="loan-form-error"
                  ref={errorRef}
                  tabIndex={-1}
                  className="error-banner"
                >
                  {formError}
                </p>
              )}
              {needsReview && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={writing || reviewing || offline}
                  onClick={checkSaved}
                >
                  {reviewing ? "Checking…" : "Check saved loan before retry"}
                </Button>
              )}
              <div className="loan-actions">
                <Button
                  id="loan-cancel"
                  type="button"
                  variant="outline"
                  disabled={writing || reviewing}
                  onClick={close}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={
                    form.kind === "delete" || form.kind === "void"
                      ? "danger"
                      : "default"
                  }
                  disabled={offline || writing || reviewing || needsReview}
                >
                  {writing
                    ? "Saving…"
                    : form.kind === "delete"
                      ? "Confirm delete loan"
                      : form.kind === "void"
                        ? "Confirm void repayment"
                        : form.kind === "repay"
                          ? "Save repayment"
                          : "Save loan"}
                </Button>
              </div>
            </form>
          )}
        </EditorContent>
      </EditorSurface>
    </section>
  );
}
