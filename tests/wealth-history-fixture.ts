import { randomUUID } from "node:crypto";
import {
  applyWealthCommand,
  emptyWealth,
  observationOn,
  type WealthStore,
  type WealthCommand,
} from "../lib/wealth";
export const TODAY = "2026-12-07";
export const NOW = new Date(`${TODAY}T12:00:00Z`);
export function addItem(
  store: WealthStore,
  name = "Bank",
  date = "2026-09-01",
  balance = "1000.01",
  liability = false,
) {
  return applyWealthCommand(
    store,
    {
      kind: "create",
      expectedStoreRevision: store.revision,
      itemId: randomUUID(),
      id: randomUUID(),
      observationId: randomUUID(),
      itemKind: liability ? "liability" : "asset",
      group: liability ? "credit_card" : "cash_bank",
      name,
      balance,
      valuationDate: date,
      note: "Initial valuation",
    },
    NOW,
  );
}
export function valuation(
  store: WealthStore,
  id: string,
  date: string,
  balance: string,
  closing = false,
) {
  const previous = observationOn(store, id, date),
    item = store.items.find((i) => i.id === id)!;
  const common = {
    expectedStoreRevision: store.revision,
    itemId: id,
    itemRevision: item.revision,
    id: randomUUID(),
    observationId: previous?.observationId ?? randomUUID(),
    valuationDate: date,
    expectedObservationRevision: previous?.revision ?? 0,
    note: closing ? "Explicit closing zero" : "Reviewed correction",
  };
  const command: WealthCommand = closing
    ? { ...common, kind: "close", confirmClose: true }
    : { ...common, kind: "balance", balance };
  return applyWealthCommand(store, command, NOW);
}
export function historyFixture() {
  let store = addItem(emptyWealth());
  const bank = store.items[0].id;
  store = valuation(store, bank, "2026-09-01", "1200.02");
  store = valuation(store, bank, "2026-10-15", "1500.03");
  store = valuation(store, bank, "2026-11-20", "1800.04");
  store = addItem(store, "Card", "2026-09-01", "500.01", true);
  const card = store.items[1].id;
  store = valuation(store, card, "2026-11-30", "0", true);
  store = addItem(store, "Savings", "2026-11-01", "200.02");
  store = applyWealthCommand(
    store,
    {
      kind: "metadata",
      expectedStoreRevision: store.revision,
      itemId: bank,
      itemRevision: store.items[0].revision,
      name: "Bank",
      archived: true,
    },
    NOW,
  );
  return { store, bank, card, savings: store.items[2].id };
}
