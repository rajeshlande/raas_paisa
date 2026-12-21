# Catalogue data and accounting review

Source: user's “Comprehensive Indian Financial Category Master” message, rows1–288. No third-party licence/source, investment product availability, tax treatment or legal accounting compliance is inferred. This is a general organizational reference, not professional advice.

## Confirmed decisions

User explicitly selected catalogue-first delivery, preserving Category → optional Subcategory. Main names are separate, not arbitrarily combined. Section and proposed transaction class are catalogue grouping metadata. Example subcategories are visible guidance only. Existing independent account/manual-wealth product boundaries remain.

## Source integrity

Rows104/136 repeat Travel Insurance;111/147 repeat Property Tax;122/250 repeat Loan Interest. Use one exact-name canonical item for each pair with all source numbers and source sections retained. Thus288source rows produce285canonical names. Vehicle Insurance/Motor Insurance and Commission/Commission Income stay separate: they are not exact duplicates, and semantic merging requires user review. SIP is a contribution method that overlaps fund categories; keep the proposed label as reference rather than incorrectly creating an instrument model.

## Gating policy

Only ordinary operating expense and earned income semantics are selectable for activation. Source group does not override meaning: property/vehicle acquisition, business inventory/equipment and capitalization context; gross investment redemption/sale proceeds; tax/credit treatment; cashback/reimbursements/refunds/claims; and foreign exchange are deferred with reasons. Loan Interest appears twice but is held for explicit principal/interest split support. Tax-payment source labels stay pending rather than pretending a new type exists. Penalties/fees still require user legal/accounting judgment; activating a label does not infer tax deductibility.

Current configuration has100retained categories per income/expense list (including archived),50children per parent,1000children total and64KiB v2 payload guard. Do not increase these limits or import all rows: selection is explicit one-at-a-time and quota checks remain in the existing domain/backend handlers. Renamed historical aliases must not be reused. Current custom-category forms remain possible: gating is specifically the curated catalogue, not a new claim that free-form names enforce accounting correctness.

## Implementation mechanics

Reuse actual installed Spec Kit create-feature/setup-plan/prerequisite scripts. No reinstall or shell slash-command simulation. Lazy-load data/browser only when requested; initial login/dashboard budgets must not increase materially. Existing ConfigurationPanel onBegin snapshots demo/account revisions before writes; pass through existing validateChange/onChange and respect current busy/unavailable state. Catalogue IDs are stable reference/source identifiers, not forged database/config IDs. Config IDs are created by existing handlers only.
