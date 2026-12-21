# Audit and research

## Unslop audit / selected direction

Method adapted from **Unslop by Damir Sokolovsky**, CC BY 4.0: https://github.com/heydamir/unslop (revision 896748a3220f50b16070b065941d9abba9e9b4f3). Read skill/signs/tokens and inspected rendered 390/1440 login/dashboard, source and actual hit areas. This is **light polish**, not a purple-gradient/emoji-heavy app: retain green identity, chart semantics and information architecture.

| Finding / location                                                                                                  | Priority  | Recommendation                                                                                |
| ------------------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------- |
| Reporting month and cash-flow period select hit boxes 17px high despite larger wrappers                             | P1        | Actual select target >=44px, not just surrounding label                                       |
| Four equal mobile stat cards, tiny 8–11px explanatory text, brand headline competes with money                      | P1        | Full-width recorded balance, readable quiet secondary figures, shorter section-specific title |
| Card/chart borders/tints and uppercase tracked labels compete; mobile list meta text 10px                           | P2        | System UI text, 4/8px rhythm, neutral chrome; colour means money series/status/action         |
| Account section nav wraps in content, install help mostly demo-only                                                 | P1        | Persistent four-item labelled mobile account nav and entry-point install control              |
| PWA install guide globally says everything is demo, including account routes; accepted prompt marks installed early | P1        | Explicit demo vs online account capability and wait for appinstalled/standalone               |
| Offline update opens installation help rather than explaining connectivity                                          | P1        | Keep update waiting; announce reconnect action without reload                                 |
| Physical Safari/Android install/keyboard/accessibility evidence absent                                              | Open gate | Real-device checklist; emulation is supporting evidence only                                  |

Baseline audit: zero Axe violations and no horizontal overflow on sampled login/dashboard at 390/1440. Baseline observed gzip: login JS234583 B / dashboard JS284706 B; fixed caps245760/286720 B. Preserve rather than inflate these caps. Artifacts: ignored reports/mobile-before-audit.json and external evidence screenshots at handoff.

Five-line direction approved by user:

- Product: everyday INR income/expense tracking with separated demo and account workspaces.
- Character: calm, exact, reassuring.
- World: a pocket ledger—quiet page, deliberate green ink, aligned rupee figures.
- Moments: recorded balance and meaningful income/expense chart series; no decorative hero illustration required.
- Signature: tabular Indian-number money aligned to a simple ledger rule, not gradient/glow chrome.

## Guidance applicability and tooling provenance

- GitHub Spec Kit https://github.com/github/spec-kit at revision 3a826c9955458c7f76d9b330153a88ffd7854954, CLI1.5.2.dev0. Initialized a disposable scaffold using actual CLI, copied generated .specify workflow/scripts/templates and generic command definitions, used create-new-feature and setup-plan. No remote/commit/deployment. Feature state is local .specify/feature.json; portable commands pass SPECIFY_FEATURE_DIRECTORY=docs/specs/001-mobile-first-pwa. Upstream license retained in docs/tooling/spec-kit/LICENSE.
- Modern Web Guidance1.0.5 search before UI edits: mobile viewport keyboard → form-factor-adaptation, responsive-design, forms, accessibility. Used Node22 CLI directly after environment wrapper errors (Node20 fallback rejected); retrieved guides saved as ignored research artifacts. Guidance: real control targets, natural responsive flow, dynamic viewport/safe areas, labelled form controls; no unnecessary polyfill or animation dependency.
- All five named user attachments reviewed: Changesets, Modern Web Guidance, Spec Kit, UI Design Resources and UI/UX Patterns. Website Standards was additionally present and treated as reference. Relevant: mobile-first layout, >=44px touch, >=16px inputs, accessible dialogs, native dates, form feedback, safe areas, reduced motion and system type. Existing private noindex finance app is not a marketing/blog site: no analytics, cookie banner without tracking, unrelated contact/referral pages, public account sitemap or aggressive SEO added.
- Changesets guide explicitly permits private app-only repos to omit it; keep existing mandated release governance, no publish/token workflow or package-manager migration.
- Visual resources used for principles, not copied component animations/materials. No paid image generation, external fonts, sparkle decoration, motion library or third-party scripts are required.

## Recommended follow-ups (not automatically implemented)

Actual iPhone Safari/Home Screen and mid-range Android Chrome installations; VoiceOver/TalkBack, text enlargement/keyboard and background/resume checks. Hosted Auth and intended-origin Worker security remain acceptance gates. Consider a separate account-first manifest only after hosted sign-in/redirect/session behaviour is verified; do not cache account pages to make them appear offline-capable.
