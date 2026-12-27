# 011 — Real account entry

## Owner decision

Remove demo entry screens/links; make real account sign-in the default. Do not remove underlying demo functionality or browser-local records, and never import them automatically. User selected this narrower scope over full demo removal.

## Acceptance

- Root and legacy dashboard enter `/account`, whose existing verified-user gate decides workspace versus real sign-in/setup.
- Legacy login/signup/forgot-password URLs server-redirect to matching account routes; unknown screens stay404.
- No demo login, signup or Explore/Open demo links on public/account entry or offline pages.
- Missing/invalid Supabase configuration stays explicitly disabled, not simulated.
- Stored demo identity cannot select the public entry flow; financial browser storage remains untouched.
- Installed app launch/shortcut uses account; new worker caches public static assets only, never redirected private HTML, account/API responses or financial records.
- Old service-worker versions may still control already-open tabs until the existing user-approved update flow completes. Do not force activation or clear local storage.

## Out of scope

Underlying demo/domain removal, account UI redesign, importing/exporting local records through new UI, SQL changes, Node-version migration, hosted Supabase operations, automatic push/deployment and unrelated performance-checker repair.

## Release history label

Patch adjustment, no finance/API/schema format change. Owner initially requested today's date. The current conversation date is2026-12-07 while existing latest history is labelled2026-12-21; the controlled dry-run correctly rejected the earlier date. After this conflict was explained explicitly, the owner selected **Use21December as a label**. Use2026-12-21 for this patch as a history label, not a claim about today. Preserve all earlier entries.
