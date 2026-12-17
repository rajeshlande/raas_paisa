import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  MAX_BALANCE,
  WEALTH_KEY,
  applyWealthCommand,
  balanceInput,
  currentWealth,
  emptyWealth,
  kolkataToday,
  observationOn,
  parseWealthBalance,
  readWealthStore,
  type WealthCommand,
  type WealthStore,
} from "../lib/wealth";
const now = new Date("2026-12-07T12:00:00Z");
const create = (changes: Partial<WealthCommand> = {}): WealthCommand =>
  ({
    kind: "create",
    expectedStoreRevision: 0,
    itemId: randomUUID(),
    id: randomUUID(),
    observationId: randomUUID(),
    itemKind: "asset",
    group: "cash_bank",
    name: "Bank balance",
    balance: "1000.01",
    valuationDate: "2026-12-07",
    note: "Initial manual value",
    ...changes,
  }) as WealthCommand;
function balance(
  store: WealthStore,
  value: string,
  date = "2026-12-07",
  itemId = store.items[0].id,
): WealthCommand {
  const item = store.items.find((i) => i.id === itemId)!;
  const previous = observationOn(store, itemId, date);
  return {
    kind: "balance",
    expectedStoreRevision: store.revision,
    itemId,
    itemRevision: item.revision,
    id: randomUUID(),
    observationId: previous?.observationId ?? randomUUID(),
    valuationDate: date,
    expectedObservationRevision: previous?.revision ?? 0,
    balance: value,
    note: "Correction",
  };
}
function close(store: WealthStore, date = "2026-12-07"): WealthCommand {
  const b = balance(store, "0", date);
  const {
    balance: _,
    kind: __,
    ...rest
  } = b as Extract<WealthCommand, { kind: "balance" }>;
  return { ...rest, kind: "close", confirmClose: true };
}
for (const [value, expected] of [
  ["0", 0],
  ["0.01", 1],
  ["100.10", 10010],
  ["99999999999.99", MAX_BALANCE],
] as const)
  test(`W02 exact non-negative balance ${value}`, () => {
    expect(parseWealthBalance(value)).toBe(expected);
    expect(parseWealthBalance(balanceInput(expected))).toBe(expected);
  });
for (const value of [
  "-1",
  "+1",
  "1,000",
  ".5",
  "01",
  "1e3",
  "NaN",
  "Infinity",
  "1.001",
  "100000000000",
  " 1",
  "1 ",
  "",
])
  test(`W02 rejects invalid balance ${JSON.stringify(value)}`, () =>
    expect(() => parseWealthBalance(value)).toThrow());
test("W01 assets minus positive debt, negative net worth and zero values", () => {
  let store = applyWealthCommand(
    emptyWealth(),
    create({ balance: "10.01" }),
    now,
  );
  store = applyWealthCommand(
    store,
    create({
      expectedStoreRevision: store.revision,
      name: "Loan",
      itemKind: "liability",
      group: "personal_loan",
      balance: "20.02",
    }),
    now,
  );
  expect(currentWealth(store, "2026-12-07")).toMatchObject({
    assetsPaise: 1001,
    liabilitiesPaise: 2002,
    netWorthPaise: -1001,
    incomplete: false,
  });
  store = applyWealthCommand(store, balance(store, "0"), now);
  expect(currentWealth(store, "2026-12-07").netWorthPaise).toBe(-2002);
});
test("W03 creates item and first observation atomically, invalid inputs leave source unchanged", () => {
  const source = emptyWealth();
  const command = create();
  const saved = applyWealthCommand(source, command, now);
  expect(source).toEqual(emptyWealth());
  expect(saved.items).toHaveLength(1);
  expect(saved.observations).toHaveLength(1);
  expect(saved.observations[0].itemId).toBe(saved.items[0].id);
  for (const input of [
    create({ balance: "-1" }),
    create({ itemKind: "asset", group: "personal_loan" }),
    create({ valuationDate: "2026-02-30" }),
    create({ valuationDate: "2026-12-08" }),
  ])
    expect(() => applyWealthCommand(source, input, now)).toThrow();
  expect(source).toEqual(emptyWealth());
});
test("W04 same-date correction is append-only and earlier dates never replace a later current value", () => {
  const initial = applyWealthCommand(emptyWealth(), create(), now);
  const corrected = applyWealthCommand(
    initial,
    balance(initial, "2000.02"),
    now,
  );
  expect(corrected.observations).toHaveLength(2);
  expect(corrected.observations[0]).toEqual(initial.observations[0]);
  expect(corrected.observations[1]).toMatchObject({
    observationId: initial.observations[0].observationId,
    revision: 2,
  });
  const earlier = applyWealthCommand(
    corrected,
    balance(corrected, "500", "2026-12-01"),
    now,
  );
  expect(currentWealth(earlier, "2026-12-07").assetsPaise).toBe(200002);
  expect(currentWealth(earlier, "2026-12-02").assetsPaise).toBe(50000);
  expect(currentWealth(earlier, "2026-11-30")).toMatchObject({
    incomplete: true,
    assetsPaise: 0,
  });
  expect(currentWealth(earlier, "2026-11-30").rows[0].value).toBeNull();
});
test("W05 staleness is >35 calendar days; historical age is as-of, not today", () => {
  const saved = applyWealthCommand(
    emptyWealth(),
    create({ valuationDate: "2026-11-02" }),
    now,
  );
  expect(currentWealth(saved, "2026-12-07").rows[0].stale).toBe(false);
  expect(currentWealth(saved, "2026-12-08").rows[0].stale).toBe(true);
  expect(kolkataToday(new Date("2026-11-30T18:29:59Z"))).toBe("2026-11-30");
  expect(kolkataToday(new Date("2026-11-30T18:30:00Z"))).toBe("2026-12-01");
});
test("W05 archive hides no money; closure is dated zero, retains history, rejects future/before-latest/reopen", () => {
  let store = applyWealthCommand(
    emptyWealth(),
    create({ valuationDate: "2026-12-06" }),
    now,
  );
  store = applyWealthCommand(
    store,
    {
      kind: "metadata",
      itemId: store.items[0].id,
      itemRevision: 1,
      expectedStoreRevision: 1,
      name: "Renamed bank",
      archived: true,
    },
    now,
  );
  expect(currentWealth(store, "2026-12-07").assetsPaise).toBe(100001);
  expect(() =>
    applyWealthCommand(store, close(store, "2026-12-05"), now),
  ).toThrow(/on or after/);
  expect(() =>
    applyWealthCommand(
      store,
      { ...close(store), confirmClose: false } as WealthCommand,
      now,
    ),
  ).toThrow(/Confirm/);
  expect(() =>
    applyWealthCommand(store, close(store, "2026-12-08"), now),
  ).toThrow(/future/);
  const closed = applyWealthCommand(store, close(store), now);
  expect(currentWealth(closed, "2026-12-07").assetsPaise).toBe(0);
  expect(currentWealth(closed, "2026-12-06").assetsPaise).toBe(100001);
  expect(() => applyWealthCommand(closed, balance(closed, "99"), now)).toThrow(
    /closed/,
  );
  const corrected = applyWealthCommand(
    closed,
    balance(closed, "25", "2026-12-06"),
    now,
  );
  expect(currentWealth(corrected, "2026-12-06").assetsPaise).toBe(2500);
  expect(currentWealth(corrected, "2026-12-07").assetsPaise).toBe(0);
});
test("W05 same-day closure appends a zero correction without erasing the initial balance", () => {
  const saved = applyWealthCommand(emptyWealth(), create(), now);
  const closed = applyWealthCommand(saved, close(saved), now);
  expect(closed.observations).toHaveLength(2);
  expect(closed.observations[1]).toMatchObject({
    amountPaise: 0,
    revision: 2,
    observationId: saved.observations[0].observationId,
  });
  expect(closed.observations[0].amountPaise).toBe(100001);
});
test("W06 stale envelope/item/observation revisions, retry IDs and wrong logical identities fail closed", () => {
  const saved = applyWealthCommand(emptyWealth(), create(), now);
  const command = balance(saved, "50");
  const next = applyWealthCommand(saved, command, now);
  expect(() => applyWealthCommand(next, command, now)).toThrow(/changed/);
  expect(() =>
    applyWealthCommand(
      saved,
      { ...command, itemRevision: 2 } as WealthCommand,
      now,
    ),
  ).toThrow(/changed/);
  expect(() =>
    applyWealthCommand(
      saved,
      { ...command, expectedObservationRevision: 0 } as WealthCommand,
      now,
    ),
  ).toThrow(/changed/);
  expect(() =>
    applyWealthCommand(
      saved,
      { ...command, observationId: randomUUID() } as WealthCommand,
      now,
    ),
  ).toThrow(/changed/);
  expect(() =>
    applyWealthCommand(
      saved,
      { ...command, id: saved.observations[0].id } as WealthCommand,
      now,
    ),
  ).toThrow(/changed/);
});
test("W06 strict saved data rejects corrupt/newer/orphan/gapped/duplicate histories without resetting", () => {
  const saved = applyWealthCommand(emptyWealth(), create(), now);
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null };
  expect(readWealthStore(storage)).toEqual(emptyWealth());
  for (const raw of [
    "broken",
    "null",
    JSON.stringify({ ...saved, schemaVersion: 2 }),
    JSON.stringify({ ...saved, items: [] }),
    JSON.stringify({ ...saved, observations: [] }),
    JSON.stringify({
      ...saved,
      observations: [saved.observations[0], saved.observations[0]],
    }),
    JSON.stringify({
      ...saved,
      observations: [{ ...saved.observations[0], revision: 2 }],
    }),
  ]) {
    values.set(WEALTH_KEY, raw);
    expect(() => readWealthStore(storage)).toThrow();
    expect(values.get(WEALTH_KEY)).toBe(raw);
  }
  values.set(WEALTH_KEY, JSON.stringify(saved));
  expect(readWealthStore(storage)).toEqual(saved);
  values.set("raas_paisa_demo_data_manifest_v1", "{}");
  expect(() => readWealthStore(storage)).toThrow(/another version/);
});
test("W06 item and observation capacity/revision limits never trim existing history", () => {
  let store = emptyWealth();
  for (let i = 0; i < 100; i++)
    store = applyWealthCommand(
      store,
      create({
        expectedStoreRevision: store.revision,
        balance: "99999999999.99",
      }),
      now,
    );
  expect(currentWealth(store, "2026-12-07").assetsPaise).toBe(
    MAX_BALANCE * 100,
  );
  expect(() =>
    applyWealthCommand(
      store,
      create({ expectedStoreRevision: store.revision }),
      now,
    ),
  ).toThrow(/100 retained/);
  const full = {
    ...store,
    observations: Array.from({ length: 50000 }, () => store.observations[0]),
  };
  expect(() => applyWealthCommand(full, balance(full, "1"), now)).toThrow(
    /capacity/,
  );
  const max = { ...store, revision: 2147483646 };
  expect(() => applyWealthCommand(max, balance(max, "1"), now)).toThrow(
    /revision capacity/,
  );
  expect(store.items).toHaveLength(100);
  expect(store.observations).toHaveLength(100);
});
