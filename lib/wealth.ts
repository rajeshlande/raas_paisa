import { assertDemoCompatibility } from "./demo-manifest";
import { z } from "zod";
import { validDate } from "./data";
import { FINANCE_LOCK, budgetWritesAvailable } from "./budgets";

export const WEALTH_KEY = "raas_paisa_demo_wealth_v1";
export const MAX_BALANCE = 9999999999999;
export const GROUPS = {
  asset: {
    cash_bank: "Cash & bank",
    investment: "Investments",
    property: "Property",
    other_asset: "Other asset",
  },
  liability: {
    credit_card: "Credit card",
    home_loan: "Home loan",
    personal_loan: "Personal loan",
    vehicle_loan: "Vehicle loan",
    other_liability: "Other liability",
  },
} as const;
const uuid = z.uuid();
const revision = z.number().int().min(1).max(2147483646);
const expected = z.number().int().min(0).max(2147483646);
const date = z
  .string()
  .refine(validDate, "Choose a real date between 1900 and 2100.");
const timestamp = z.string().refine((v) => {
  const d = new Date(v);
  return Number.isFinite(d.getTime()) && d.toISOString() === v;
});
const name = z
  .string()
  .trim()
  .min(1, "Enter an item name.")
  .max(80)
  .refine(
    (v) => !/[\u0000-\u001f\u007f-\u009f]/.test(v),
    "Control characters are not supported.",
  );
const kind = z.enum(["asset", "liability"]);
const group = z.enum([
  "cash_bank",
  "investment",
  "property",
  "other_asset",
  "credit_card",
  "home_loan",
  "personal_loan",
  "vehicle_loan",
  "other_liability",
]);
const note = z.string().max(240);
const itemSchema = z
  .object({
    id: uuid,
    kind,
    group,
    name,
    currency: z.literal("INR"),
    archived: z.boolean(),
    closedOn: date.nullable(),
    revision,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()
  .refine(
    (v) => v.group in GROUPS[v.kind],
    "Choose a group for this item type.",
  );
const observationSchema = z
  .object({
    id: uuid,
    observationId: uuid,
    itemId: uuid,
    valuationDate: date,
    amountPaise: z.number().int().min(0).max(MAX_BALANCE),
    revision,
    note,
    createdAt: timestamp,
  })
  .strict();
export type WealthItem = z.infer<typeof itemSchema>;
export type Observation = z.infer<typeof observationSchema>;
export type WealthStore = {
  schemaVersion: 1;
  revision: number;
  updatedAt: string | null;
  items: WealthItem[];
  observations: Observation[];
};
export const emptyWealth = (): WealthStore => ({
  schemaVersion: 1,
  revision: 0,
  updatedAt: null,
  items: [],
  observations: [],
});
const envelope = z
  .object({
    schemaVersion: z.literal(1),
    revision,
    updatedAt: timestamp,
    items: z.array(itemSchema).max(100),
    observations: z.array(observationSchema).max(50000),
  })
  .strict()
  .superRefine((value, ctx) => {
    const fail = () =>
      ctx.addIssue({
        code: "custom",
        message:
          "Wealth identities, observation revisions or closure history are inconsistent.",
      });
    const items = new Map(value.items.map((i) => [i.id, i]));
    if (items.size !== value.items.length) fail();
    const ids = new Set<string>();
    const logical = new Map<string, Observation>();
    const dates = new Map<string, string>();
    const latest = new Map<string, Observation>();
    for (const observation of value.observations) {
      const item = items.get(observation.itemId);
      const previous = logical.get(observation.observationId);
      const key = `${observation.itemId}/${observation.valuationDate}`;
      if (
        !item ||
        ids.has(observation.id) ||
        (item.closedOn && observation.valuationDate > item.closedOn) ||
        observation.revision !== (previous?.revision ?? 0) + 1 ||
        (previous &&
          (previous.itemId !== observation.itemId ||
            previous.valuationDate !== observation.valuationDate)) ||
        (dates.has(key) && dates.get(key) !== observation.observationId)
      )
        fail();
      ids.add(observation.id);
      logical.set(observation.observationId, observation);
      dates.set(key, observation.observationId);
      const last = latest.get(observation.itemId);
      if (
        !last ||
        observation.valuationDate > last.valuationDate ||
        (observation.valuationDate === last.valuationDate &&
          observation.revision > last.revision)
      )
        latest.set(observation.itemId, observation);
    }
    for (const item of value.items) {
      const last = latest.get(item.id);
      if (
        !last ||
        (item.closedOn &&
          (last.valuationDate !== item.closedOn || last.amountPaise !== 0))
      )
        fail();
    }
  });
export function kolkataToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((key) => parts.find((p) => p.type === key)!.value)
    .join("-");
}
export function calendarAge(from: string, to: string) {
  return (
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000
  );
}
export function parseWealthBalance(input: string) {
  if (!/^(?:0|[1-9]\d{0,10})(?:\.\d{1,2})?$/.test(input))
    throw new Error(
      "Enter a non-negative INR amount, without commas, up to 11 whole digits and 2 decimals.",
    );
  const [whole, fraction = ""] = input.split(".");
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(value) || value > MAX_BALANCE)
    throw new Error("Balance exceeds the supported limit.");
  return value;
}
export const balanceInput = (value: number) =>
  `${Math.trunc(value / 100)}.${String(value % 100).padStart(2, "0")}`;
export function readWealthStore(
  storage: Pick<Storage, "getItem"> = localStorage,
): WealthStore {
  assertDemoCompatibility(storage);
  const raw = storage.getItem(WEALTH_KEY);
  if (raw === null) return emptyWealth();
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    throw new Error(
      "Saved net-worth data could not be read. It has not been overwritten. Preserve browser data for recovery.",
    );
  }
  const result = envelope.safeParse(decoded);
  if (!result.success)
    throw new Error(
      "Saved net-worth data is invalid or from another version. It has not been overwritten. Use the matching app version for recovery.",
    );
  return result.data;
}
export function observationOn(
  store: WealthStore,
  itemId: string,
  valuationDate: string,
) {
  let latest: Observation | null = null;
  for (const o of store.observations)
    if (
      o.itemId === itemId &&
      o.valuationDate === valuationDate &&
      (!latest || o.revision > latest.revision)
    )
      latest = o;
  return latest;
}
export function currentWealth(store: WealthStore, asOf = kolkataToday()) {
  date.parse(asOf);
  const latest = new Map<string, Observation>();
  for (const o of store.observations) {
    if (o.valuationDate > asOf) continue;
    const last = latest.get(o.itemId);
    if (
      !last ||
      o.valuationDate > last.valuationDate ||
      (o.valuationDate === last.valuationDate && o.revision > last.revision)
    )
      latest.set(o.itemId, o);
  }
  let assetsPaise = 0,
    liabilitiesPaise = 0;
  const rows = store.items.map((item) => {
    const value = latest.get(item.id) ?? null;
    if (value) {
      if (item.kind === "asset") assetsPaise += value.amountPaise;
      else liabilitiesPaise += value.amountPaise;
      if (
        !Number.isSafeInteger(assetsPaise) ||
        !Number.isSafeInteger(liabilitiesPaise)
      )
        throw new Error(
          "Totals exceed the safe display range. No zero estimate is shown.",
        );
    }
    return {
      item,
      value,
      stale: !!value && calendarAge(value.valuationDate, asOf) > 35,
    };
  });
  const netWorthPaise = assetsPaise - liabilitiesPaise;
  if (!Number.isSafeInteger(netWorthPaise))
    throw new Error("Net worth exceeds the safe display range.");
  return {
    rows,
    assetsPaise,
    liabilitiesPaise,
    netWorthPaise,
    incomplete: rows.some((r) => !r.value),
    staleCount: rows.filter((r) => r.stale).length,
  };
}
const common = { expectedStoreRevision: expected };
const dated = { id: uuid, observationId: uuid, valuationDate: date, note };
const existing = { ...common, itemId: uuid, itemRevision: revision };
const commandSchema = z.discriminatedUnion("kind", [
  z
    .object({
      ...common,
      ...dated,
      kind: z.literal("create"),
      itemId: uuid,
      itemKind: kind,
      group,
      name,
      balance: z.string(),
    })
    .strict(),
  z
    .object({
      ...existing,
      ...dated,
      kind: z.literal("balance"),
      expectedObservationRevision: expected,
      balance: z.string(),
    })
    .strict(),
  z
    .object({
      ...existing,
      kind: z.literal("metadata"),
      name,
      archived: z.boolean(),
    })
    .strict(),
  z
    .object({
      ...existing,
      ...dated,
      kind: z.literal("close"),
      expectedObservationRevision: expected,
      confirmClose: z.boolean(),
    })
    .strict(),
]);
export type WealthCommand = z.infer<typeof commandSchema>;
export class WealthConflict extends Error {
  constructor() {
    super(
      "Net-worth data changed in another tab or this request already committed. Your input is kept. Reload the saved version and review before retrying.",
    );
  }
}
export function applyWealthCommand(
  store: WealthStore,
  input: WealthCommand,
  now = new Date(),
): WealthStore {
  const command = commandSchema.parse(input);
  if (store.revision !== command.expectedStoreRevision)
    throw new WealthConflict();
  if (store.revision >= 2147483646)
    throw new Error(
      "Net-worth revision capacity reached; preserve data for recovery.",
    );
  const at = now.toISOString();
  const today = kolkataToday(now);
  let items = [...store.items];
  let observations = [...store.observations];
  const item = items.find((i) => i.id === command.itemId);
  if (command.kind === "create") {
    if (item) throw new WealthConflict();
    if (!(command.group in GROUPS[command.itemKind]))
      throw new Error("Choose a group for this item type.");
    if (items.length >= 100)
      throw new Error(
        "The 100 retained-item limit is reached. No item or history was removed.",
      );
    items.push({
      id: command.itemId,
      kind: command.itemKind,
      group: command.group,
      name: command.name,
      currency: "INR",
      archived: false,
      closedOn: null,
      revision: 1,
      createdAt: at,
      updatedAt: at,
    });
  } else {
    if (!item || item.revision !== command.itemRevision)
      throw new WealthConflict();
    if (item.revision >= 2147483646)
      throw new Error("Item revision capacity reached; no change was saved.");
    if (command.kind === "metadata") {
      items = items.map((i) =>
        i.id === item.id
          ? {
              ...i,
              name: command.name,
              archived: command.archived,
              revision: i.revision + 1,
              updatedAt: at,
            }
          : i,
      );
    }
  }
  if (command.kind !== "metadata") {
    if (command.valuationDate > today)
      throw new Error(
        "Valuation dates cannot be in the future in Asia/Kolkata.",
      );
    if (observations.length >= 50000)
      throw new Error(
        "Observation capacity reached. History has not been trimmed; preserve data for recovery.",
      );
    if (observations.some((o) => o.id === command.id))
      throw new WealthConflict();
    const previous = observationOn(
      store,
      command.itemId,
      command.valuationDate,
    );
    if (
      command.kind !== "create" &&
      ((previous?.revision ?? 0) !== command.expectedObservationRevision ||
        (previous && previous.observationId !== command.observationId))
    )
      throw new WealthConflict();
    if (
      observations.some(
        (o) =>
          o.observationId === command.observationId &&
          (o.itemId !== command.itemId ||
            o.valuationDate !== command.valuationDate),
      )
    )
      throw new WealthConflict();
    const amountPaise =
      command.kind === "close" ? 0 : parseWealthBalance(command.balance);
    if (previous && previous.revision >= 2147483646)
      throw new Error("Observation revision capacity reached.");
    if (
      item?.closedOn &&
      (command.kind === "close" || command.valuationDate >= item.closedOn)
    )
      throw new Error(
        "This item is closed. Only corrections dated before closure are allowed; reopening is not supported.",
      );
    if (command.kind === "close") {
      if (!command.confirmClose)
        throw new Error("Confirm the dated-zero closure explicitly.");
      const lastDate = store.observations
        .filter((o) => o.itemId === command.itemId)
        .reduce(
          (last, o) => (o.valuationDate > last ? o.valuationDate : last),
          "1900-01-01",
        );
      if (command.valuationDate < lastDate)
        throw new Error(
          "Closure must be on or after the latest valuation date.",
        );
    }
    observations.push({
      id: command.id,
      observationId: previous?.observationId ?? command.observationId,
      itemId: command.itemId,
      valuationDate: command.valuationDate,
      amountPaise,
      revision: (previous?.revision ?? 0) + 1,
      note: command.note,
      createdAt: at,
    });
    if (item)
      items = items.map((i) =>
        i.id === item.id
          ? {
              ...i,
              closedOn:
                command.kind === "close" ? command.valuationDate : i.closedOn,
              revision: i.revision + 1,
              updatedAt: at,
            }
          : i,
      );
  }
  return envelope.parse({
    schemaVersion: 1,
    revision: store.revision + 1,
    updatedAt: at,
    items,
    observations,
  });
}
export const wealthWritesAvailable = budgetWritesAvailable;
export async function writeWealthCommand(command: WealthCommand) {
  if (!wealthWritesAvailable())
    throw new Error(
      "Net-worth editing needs a secure browser with Web Locks. Existing values remain read-only.",
    );
  return navigator.locks.request(FINANCE_LOCK, () => {
    const next = applyWealthCommand(readWealthStore(), command);
    localStorage.setItem(WEALTH_KEY, JSON.stringify(next));
    return next;
  });
}
