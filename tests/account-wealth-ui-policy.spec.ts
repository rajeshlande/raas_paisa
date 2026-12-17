import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import {
  wealthAmountInput,
  lastWealthMonth,
  wealthDateContext,
  observationAllowed,
  defaultWealthGroup,
} from "../lib/account-wealth-ui";
import type { AccountWealthItem } from "../lib/account-wealth-ui";
import type { AccountWealthHistory } from "../lib/account-wealth";
const id = crypto.randomUUID(),
  rid = crypto.randomUUID(),
  oid = crypto.randomUUID();
const base = { id, revision: 5 } as AccountWealthItem;
const h = {
  itemId: id,
  itemRevision: 5,
  closedOn: null,
  rows: [
    {
      id: rid,
      observationId: oid,
      valuationDate: "2020-01-01",
      revision: 1,
      currentRevision: true,
      amountPaise: 123,
    },
  ],
} as AccountWealthHistory;
test("P7 account wealth UI exact amount input and completed-month default boundaries", () => {
  expect(wealthAmountInput(0)).toBe("0.00");
  expect(wealthAmountInput(101)).toBe("1.01");
  expect(wealthAmountInput(9999999999999)).toBe("99999999999.99");
  expect(lastWealthMonth("2027-01-01")).toBe("2026-12");
  expect(lastWealthMonth("1900-01-01")).toBeNull();
  expect(defaultWealthGroup("liability")).toBe("credit_card");
});
test("P7 account wealth UI date context captures opening item/date revisions, never silently rebases", () => {
  expect(
    wealthDateContext(base, h, h, "2020-01-01").observation?.observationId,
  ).toBe(oid);
  expect(wealthDateContext(base, h, h, "2020-01-02").observation).toBeNull();
  for (const [a, b] of [
    [{ ...h, itemRevision: 6 }, h],
    [h, { ...h, itemRevision: 6 }],
    [{ ...h, itemId: crypto.randomUUID() }, h],
  ])
    expect(() => wealthDateContext(base, a, b, "2020-01-01")).toThrow(
      /changed/,
    );
});
test("P7 account wealth UI closure guards earlier corrections but never a nonzero closing/late value", () => {
  expect(observationAllowed(null, "2020-02-01", 100)).toBe(true);
  expect(observationAllowed("2020-02-01", "2020-01-31", 100)).toBe(true);
  expect(observationAllowed("2020-02-01", "2020-02-01", 0)).toBe(true);
  expect(observationAllowed("2020-02-01", "2020-02-01", 1)).toBe(false);
  expect(observationAllowed("2020-02-01", "2020-02-02", 0)).toBe(false);
});
test("P7 account wealth UI dependency boundary never imports demo persistence or writes browser finance storage", async () => {
  for (const path of [
    "lib/account-wealth-ui.ts",
    "components/cloud/wealth.tsx",
    "components/cloud/wealth-form.tsx",
    "components/cloud/wealth-client.ts",
  ]) {
    const s = await readFile(path, "utf8");
    expect(s).not.toMatch(
      /from\s+["'][^"']*(?:\/wealth["']|demo-|\/budgets["']|\/repository)/,
    );
    expect(s).not.toMatch(
      /(?:localStorage|sessionStorage)\.(?:getItem|setItem)|indexedDB/,
    );
  }
  const workspace = await readFile("components/cloud/workspace.tsx", "utf8");
  expect(workspace).toContain('dynamic(() => import("./wealth")');
});
