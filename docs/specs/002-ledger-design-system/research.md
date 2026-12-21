# Inspiration scan and original-design translation

Scanned the profile https://dribbble.com/venom191992 and visually inspected the full images on these three shots, not just page descriptions:

1. [XELA mobile app templates](https://dribbble.com/shots/21526269-XELA-Design-System-Mobile-App-Templates): white phone surfaces, strong headline figures, quiet rows, compact outlined choices. Includes crypto/music/notifications concepts unrelated to this app.
2. [XELA customizable dashboard](https://dribbble.com/shots/22118533-Xela-Customizable-Adjustable-dashboard-design-system): modular rounded panels, a shared component vocabulary, subtle separators and clear typographic groups. Includes project/team/calendar concepts, not finance requirements.
3. [XELA chart templates](https://dribbble.com/shots/21526136-XELA-Design-System-Chart-Templates): headline value with small context, compact period controls, muted axes and colour legends. Several colourful decorative treatments are inappropriate for a calm financial ledger.

Author/source credit: Alexander.G for Setproduct, XELA, linked from the user-supplied Dribbble profile. The pages promote a licensed UI kit; public screenshots do not grant permission to reuse its source/templates/assets. We use high-level principles and implement original CSS/markup. No kit was purchased, downloaded, copied, redistributed or represented as ours. Reference images are retained only in ignored research cache; no third-party screenshot is embedded in the app/source handoff.

## Adopt / adapt / reject

| Observation                                                          | Decision for raas paisa                                                                              |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Rounded modular components and repeated spacing                      | Adopt through named radius/space/surface/border tokens, not unrelated one-off values                 |
| Strong numbers above charts                                          | Adapt: label actual selected-month income/expense using existing amounts and Indian formatting       |
| Soft background + white panels                                       | Adapt in light/dark theme roles; no hardcoded white panel in dark mode                               |
| Compact segmented controls                                           | Adapt to existing labelled controls, retain44px phone targets; never shrink to screenshot density    |
| Bright blue/purple/pink chart palette                                | Reject rebrand; retain meaningful green income and lighter expense series, existing category colours |
| Crypto balances, portfolio deltas, avatars, arbitrary progress rings | Reject unrelated functionality, fake people/data and fabricated growth claims                        |
| Tiny gray labels and icon-only phone controls                        | Reject if readability/contrast/target requirements fail                                              |
| Isometric promotional composition                                    | Reject as app layout; implement practical vertical phone flow                                        |

## Existing product comparison

v0.13.0 already provides mobile balance hierarchy, safe areas, standalone/install fallbacks, explicit offline boundaries and account phone tabs. Do not replace or duplicate these. Main remaining opportunities: clearer shared component tokens, chart context/values, later activity-filter density and consistent budget/wealth states. Preserve the existing progressive disclosure of exact chart tables and stable named navigation.

## Spec Kit process

Use the already installed project Spec Kit workflow (https://github.github.com/spec-kit/): Specify → Plan → Tasks → Implement → scoped review/convergence. Actual create-new-feature/setup-plan/prerequisite scripts used with SPECIFY_FEATURE_DIRECTORY=docs/specs/002-ledger-design-system. No CLI reinstall, Git branching, push or deployment. Artifacts authored/reviewed by the agent; slash commands are agent workflows, not shell commands.

Modern Web Guidance form-factor/responsive/forms/accessibility reference was consulted from the earlier retrieved source: actual touch targets, readable text, theme-aware surfaces and no gesture-only behaviour. Attachment guidance from the mobile-PWA request still informs safeguards. No new component or animation library required.
