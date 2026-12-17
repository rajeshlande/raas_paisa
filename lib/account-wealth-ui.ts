/** Storage-free account presentation/context rules; never imports the demo ledger. */
import {
  accountWealthDate,
  ACCOUNT_WEALTH_GROUPS,
  type AccountWealthSnapshot,
  type AccountWealthHistory,
} from "./account-wealth";
export type AccountWealthItem = AccountWealthSnapshot["items"][number];
export type AccountWealthObservation = AccountWealthHistory["rows"][number];
export const WEALTH_GROUP_LABELS: Record<string, string> = {
  cash_bank: "Cash & bank",
  investment: "Investments",
  property: "Property",
  other_asset: "Other asset",
  credit_card: "Credit card",
  home_loan: "Home loan",
  personal_loan: "Personal loan",
  vehicle_loan: "Vehicle loan",
  other_liability: "Other liability",
};
export function wealthAmountInput(paise: number) {
  return `${Math.trunc(paise / 100)}.${String(paise % 100).padStart(2, "0")}`;
}
export function lastWealthMonth(today: string) {
  accountWealthDate.parse(today);
  const [y, m] = today.split("-").map(Number);
  return y === 1900 && m === 1
    ? null
    : `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
}
export function wealthDateContext(
  base: AccountWealthItem,
  latest: AccountWealthHistory,
  selected: AccountWealthHistory,
  date: string,
) {
  accountWealthDate.parse(date);
  if (
    latest.itemId !== base.id ||
    selected.itemId !== base.id ||
    latest.itemRevision !== base.revision ||
    selected.itemRevision !== base.revision
  )
    throw new Error(
      "This item changed. Your input is kept; explicitly reload the saved version before saving.",
    );
  const row = selected.rows.find(
    (o) => o.valuationDate === date && o.currentRevision,
  );
  return {
    itemRevision: base.revision,
    observation: row ?? null,
    latestDate: latest.rows[0]?.valuationDate ?? null,
    closedOn: latest.closedOn,
  };
}
export function observationAllowed(
  closedOn: string | null,
  date: string,
  paise: number,
) {
  return !closedOn || date < closedOn || (date === closedOn && paise === 0);
}
export function defaultWealthGroup(kind: "asset" | "liability") {
  return ACCOUNT_WEALTH_GROUPS[kind][0];
}
