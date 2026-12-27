# 012 — Personal lending and borrowing

Owner approved: interest-free personal loans, partial repayments and a separate account ledger. Name + Friend/Family/Other, Lent/Borrowed, positive INR amount, loan date, optional due date and notes. No contact access, invitations, messages, interest, transactions/net-worth linkage, demo feature or automatic import.

## Acceptance

- Real account section with People owe you / You owe people totals, direction/status/person filters, bounded list and repayment history. Amounts integer paise; INR/Asia-Kolkata dates. Separate from income/expenses and manual net worth, including repayment entries.
- Create and edit loan details; direction immutable. Positive partial repayments cannot exceed outstanding or predate the loan. Full repayment settles automatically; voiding a mistaken repayment with a reason preserves history and reopens the correct balance. No automatic retry or duplicate financial submission.
- Expected loan revision on every mutation. Explicit Save/Cancel, confirmed delete/void. Loan deletion only if it has no repayment history (even voided history is retained). No offline queuing or browser financial persistence. Conflict/error retains draft; explicit saved-state refresh before retry.
- Owner isolation in RLS/read RPC and constrained write RPC; strict inputs, CSRF, verified account, no-store. Anonymous/cross-owner queries and writes fail closed. Atomic per-owner then per-loan locks protect repayment totals and revisions. No unrestricted table writes from API roles.
- Append schema1.4.0/revision5 without editing steps1–4; replay and revision4 upgrade preserve old data. No hosted execution. Generated types stay intact until real local-stack generation is possible; reviewed additive RPC contracts documented separately.
- Mobile-friendly forms/history, keyboard focus, readable status text and automated accessibility checks. No standalone UI prototype.

## Limits

500 loans/owner;1000 repayment history entries/loan;25 records/page; loan/repayment amounts₹0.01–₹9,99,99,999.99. Loan and repayment dates1900–2100, not future IST; due date optional, on/after loan date, may be future. No third-level accounting or bank connection. This is manual tracking, not payment processing or legal collection advice.
