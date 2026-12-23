# Feature009 tasks

- [x] T001 Run Spec Kit scaffolding and document approved separation, boundaries and release hold.
- [x] T002 Add and reproduce ownership/navigation/no-financial-write tests before implementation.
- [x] T003 Separate summary and analysis rendering; remove stale disclosure state/styles and self-link.
- [x] T004 Update existing chart/mobile tests to the approved destination without weakening data assertions.
- [x] T005 Run build, Chromium/WebKit, accessibility, offline/theme/configuration and original performance checks; inspect final views. Functional checks pass; lab TBT fails at242ms versus200ms cap. See convergence; do not claim a full performance pass.
- [x] T006 Record results/index/tracker/Unreleased notes and restart preview; keep release hold, with no remote or SQL/archive actions.
- [x] T007 Owner lifted the hold and approved21December2026 as the history label; one controlled minor **v0.18.0** release and final release verification pass. Historical dates and guards are preserved.

- [x] T008 Re-verify the original lab gate on the final release build: three finite-metric samples, medianTBT44.5ms≤200, LCP954.93ms, CLS0, performance1.00. The earlier242ms failure is retained as historical evidence; no code optimization or attribution is invented.
- [ ] T009 Separate follow-up: harden the maintained checker against incomplete/missing numerical lab samples. This release used an explicit finite-metric check before applying the unchanged budgets; no maintained-checker fix is claimed.
