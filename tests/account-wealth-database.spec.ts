import { databaseTest } from "./database-worker";
import { expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { DEFAULT_CONFIGURATION } from "../lib/configuration";
import {
  accountWealthSnapshot,
  accountWealthHistory,
  accountWealthTrend,
} from "../lib/account-wealth";
import { schemaAtRevision } from "./schema-helper";
const test = databaseTest("account-wealth-database.spec");
const A = "11111111-1111-4111-8111-111111111111",
  B = "22222222-2222-4222-8222-222222222222";
let db: PGlite, sql: string;
async function asUser<T>(user: string | null, action: () => Promise<T>) {
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    user ?? "",
  ]);
  try {
    return await action();
  } finally {
    await db.exec("reset role");
  }
}
async function rpc(name: string, args: unknown[], user: string | null = A) {
  return asUser(user, () =>
    db.query<{ data: any }>(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) data`,
      args,
    ),
  ).then((r) => r.rows[0].data);
}
async function write(
  operation: string,
  id: string,
  payload: Record<string, unknown>,
  user = A,
) {
  return rpc(
    "finance_write_wealth",
    [operation, id, JSON.stringify(payload)],
    user,
  );
}
const initial = (patch: Record<string, unknown> = {}) => ({
  contractVersion: 1,
  id: crypto.randomUUID(),
  initialObservationId: crypto.randomUUID(),
  initialRevisionId: crypto.randomUUID(),
  kind: "asset",
  group: "cash_bank",
  name: "Savings",
  balancePaise: 100000,
  valuationDate: "2020-01-01",
  note: "Opening value",
  ...patch,
});
async function create(patch: Record<string, unknown> = {}, user = A) {
  const body = initial(patch);
  await write("create", body.id, body, user);
  return body;
}
async function snapshot(
  date = "2020-03-01",
  limit = 100,
  after: string | null = null,
  archived = true,
  user = A,
) {
  return accountWealthSnapshot.parse(
    await rpc("finance_wealth_snapshot", [date, limit, after, archived], user),
  );
}
async function history(
  id: string,
  limit = 25,
  beforeDate: string | null = null,
  beforeRevision: number | null = null,
  user = A,
) {
  return accountWealthHistory.parse(
    await rpc(
      "finance_wealth_history",
      [id, limit, beforeDate, beforeRevision],
      user,
    ),
  );
}
async function observe(
  id: string,
  patch: Record<string, unknown> = {},
  user = A,
) {
  const h = await history(id, 25, null, null, user),
    same = h.rows.find(
      (r) => r.valuationDate === (patch.valuationDate ?? "2020-02-01"),
    );
  const body = {
    contractVersion: 1,
    id: crypto.randomUUID(),
    observationId: same?.observationId ?? crypto.randomUUID(),
    itemRevision: h.itemRevision,
    expectedObservationRevision: same?.revision ?? 0,
    valuationDate: "2020-02-01",
    balancePaise: 200000,
    note: "New valuation",
    ...patch,
  };
  await write("observe", id, body, user);
  return body;
}
async function close(id: string, patch: Record<string, unknown> = {}) {
  const h = await history(id),
    day = patch.closedOn ?? "2020-02-01",
    same = h.rows.find((r) => r.valuationDate === day);
  const body = {
    contractVersion: 1,
    id: crypto.randomUUID(),
    observationId: same?.observationId ?? crypto.randomUUID(),
    observationRevisionId: crypto.randomUUID(),
    revision: h.itemRevision,
    expectedObservationRevision: same?.revision ?? 0,
    closedOn: day,
    ...patch,
  };
  await write("close", id, body);
  return body;
}
async function bootstrap() {
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;insert into auth.users values('${A}'),('${B}');`,
  );
}
async function seed() {
  for (const user of [A, B])
    await asUser(user, () =>
      db.query(
        "insert into public.finance_configuration(configuration)values($1)",
        [JSON.stringify(DEFAULT_CONFIGURATION)],
      ),
    );
}
test.beforeAll(
  async () => (sql = await readFile("supabase/schema.sql", "utf8")),
);
test.beforeEach(async () => {
  db = new PGlite();
  await bootstrap();
  await db.exec(sql);
  await seed();
});
test.afterEach(async () => await db.close());
test("P7 wealth atomic initial creation, separate positive liability and zero/negative net worth, no finance side effects", async () => {
  const before = (
    await db.query(
      "select * from public.finance_configuration order by user_id",
    )
  ).rows;
  const item = await create();
  await expect(
    create({ initialRevisionId: item.initialRevisionId }),
  ).rejects.toThrow();
  await create({
    kind: "liability",
    group: "credit_card",
    balancePaise: 150000,
  });
  const s = await snapshot();
  expect(s.totals).toMatchObject({
    assetsPaise: 100000,
    liabilitiesPaise: 150000,
    netWorthPaise: -50000,
    itemCount: 2,
    knownCount: 2,
  });
  expect(s.items.find((r) => r.id === item.id)?.revision).toBe(1);
  expect((await history(item.id)).rows[0]).toMatchObject({
    observationId: item.initialObservationId,
    amountPaise: 100000,
    revision: 1,
    currentRevision: true,
  });
  expect(
    (
      await db.query(
        "select * from public.finance_configuration order by user_id",
      )
    ).rows,
  ).toEqual(before);
  for (const table of [
    "finance_transactions",
    "finance_budgets",
    "finance_budget_allocations",
  ])
    expect((await db.query(`select * from public.${table}`)).rows).toEqual([]);
});
test("P7 wealth corrections append revisions, preserve logical date, select latest date not insertion or sum", async () => {
  const i = await create();
  await observe(i.id);
  await observe(i.id, { valuationDate: "2020-01-01", balancePaise: 300000 });
  const h = await history(i.id);
  expect(h.totalDates).toBe(2);
  expect(h.totalRevisions).toBe(3);
  expect(h.rows.filter((r) => !r.currentRevision)).toHaveLength(1);
  expect((await snapshot()).items[0].valuePaise).toBe(200000);
  expect((await snapshot("2020-01-20")).items[0].valuePaise).toBe(300000);
  expect(h.rows.find((r) => r.id === i.initialRevisionId)?.amountPaise).toBe(
    100000,
  );
});
test("P7 wealth unknown before first date and >35 calendar-day staleness relative to as-of", async () => {
  await create();
  const s = await snapshot("2019-12-31");
  expect(s.totals).toMatchObject({
    assetsPaise: 0,
    incomplete: true,
    knownCount: 0,
    itemCount: 1,
  });
  expect(s.items[0]).toMatchObject({
    valuePaise: null,
    valuationDate: null,
    stale: false,
    ageDays: null,
  });
  expect((await snapshot("2020-02-05")).items[0]).toMatchObject({
    ageDays: 35,
    stale: false,
  });
  expect((await snapshot("2020-02-06")).items[0]).toMatchObject({
    ageDays: 36,
    stale: true,
  });
});
test("P7 wealth metadata CAS/immutable classification, archived values stay in all-page totals/history", async () => {
  const i = await create();
  await write("metadata", i.id, {
    contractVersion: 1,
    revision: 1,
    name: "Archived savings",
    archived: true,
  });
  const s = await snapshot("2020-01-01", 1, null, false);
  expect(s.items).toHaveLength(0);
  expect(s.totals).toMatchObject({
    assetsPaise: 100000,
    archivedAssetsPaise: 100000,
    knownCount: 1,
  });
  await expect(
    write("metadata", i.id, {
      contractVersion: 1,
      revision: 1,
      name: "Stale",
      archived: false,
    }),
  ).rejects.toThrow(/changed/);
  await expect(
    asUser(A, () =>
      db.query(
        "update public.finance_wealth_items set kind='liability',item_group='credit_card' where id=$1",
        [i.id],
      ),
    ),
  ).rejects.toThrow(/immutable/);
  expect((await history(i.id)).totalRevisions).toBe(1);
});
test("P7 wealth observation/item CAS and duplicate stable IDs roll back rather than silently appending", async () => {
  const i = await create(),
    b = await observe(i.id);
  const before = await history(i.id);
  await expect(write("observe", i.id, b)).rejects.toThrow(/changed/);
  await expect(observe(i.id, { itemRevision: 1 })).rejects.toThrow(/changed/);
  await expect(
    observe(i.id, { expectedObservationRevision: 0 }),
  ).rejects.toThrow(/changed/);
  await expect(
    observe(i.id, { observationId: crypto.randomUUID() }),
  ).rejects.toThrow(/changed/);
  await expect(observe(i.id, { id: i.initialRevisionId })).rejects.toThrow();
  expect(await history(i.id)).toEqual(before);
  await expect(write("create", i.id, i)).rejects.toThrow();
});
test("P7 wealth zero close appends existing-date correction atomically, pre-close corrections retained and no reopen", async () => {
  const i = await create();
  await observe(i.id);
  const h = await history(i.id),
    closeBody = await close(i.id);
  expect((await snapshot()).items[0]).toMatchObject({
    valuePaise: 0,
    closedOn: "2020-02-01",
    closeOperationId: closeBody.id,
  });
  expect((await snapshot("2020-01-31")).items[0].valuePaise).toBe(100000);
  const after = await history(i.id);
  expect(after.totalDates).toBe(h.totalDates);
  expect(after.totalRevisions).toBe(h.totalRevisions + 1);
  expect(after.rows[0]).toMatchObject({
    amountPaise: 0,
    observationId: h.rows[0].observationId,
    revision: 2,
  });
  await expect(write("close", i.id, closeBody)).rejects.toThrow(
    /changed|closed/,
  );
  await expect(observe(i.id, { valuationDate: "2020-02-02" })).rejects.toThrow(
    /Closed/,
  );
  await expect(
    observe(i.id, { valuationDate: "2020-02-01", balancePaise: 1 }),
  ).rejects.toThrow(/Closed/);
  await observe(i.id, { valuationDate: "2020-01-01", balancePaise: 123 });
  expect((await snapshot("2020-01-31")).items[0].valuePaise).toBe(123);
  expect((await snapshot()).items[0].valuePaise).toBe(0);
  await expect(
    asUser(A, () =>
      db.query(
        "update public.finance_wealth_items set closed_on=null,close_operation_id=null where id=$1",
        [i.id],
      ),
    ),
  ).rejects.toThrow(/reopen/);
});
test("P7 wealth absent-date closure creates zero and IDs; invalid stale/early closure rolls back everything", async () => {
  const i = await create();
  const before = await history(i.id);
  await expect(close(i.id, { closedOn: "2019-12-31" })).rejects.toThrow(
    /precedes/,
  );
  await expect(close(i.id, { expectedObservationRevision: 1 })).rejects.toThrow(
    /changed/,
  );
  expect(await history(i.id)).toEqual(before);
  const c = await close(i.id);
  const after = await history(i.id);
  expect(after.rows[0]).toMatchObject({
    id: c.observationRevisionId,
    observationId: c.observationId,
    amountPaise: 0,
  });
  expect(after.totalDates).toBe(2);
});
for (const [name, patch] of Object.entries({
  negative: { balancePaise: -1 },
  overMax: { balancePaise: 10000000000000 },
  fraction: { balancePaise: 0.1 },
  stringMoney: { balancePaise: "100" },
  future: { valuationDate: "2100-12-31" },
  invalidDay: { valuationDate: "2020-02-30" },
  oldYear: { valuationDate: "1899-01-01" },
  classification: { group: "credit_card" },
  emptyName: { name: "" },
  controlName: { name: "Bad\u0001" },
  longNote: { note: "x".repeat(241) },
  forgedOwner: { user_id: B },
  nullDate: { valuationDate: null },
  oldVersion: { contractVersion: 2 },
}))
  test(`P7 wealth SQL rejects ${name} with no partial initial item/history`, async () => {
    const body = initial(patch);
    await expect(write("create", body.id, body)).rejects.toThrow();
    expect(
      (await db.query("select * from public.finance_wealth_items")).rows,
    ).toHaveLength(0);
    expect(
      (await db.query("select * from public.finance_wealth_observations")).rows,
    ).toHaveLength(0);
  });
test("P7 wealth owner and anonymous isolation plus append-only/no-delete grants and security invoker metadata", async () => {
  const i = await create();
  expect(
    (await snapshot("2020-03-01", 100, null, true, B)).totals.itemCount,
  ).toBe(0);
  await expect(history(i.id, 25, null, null, B)).rejects.toThrow(/Not found/);
  await expect(
    write(
      "metadata",
      i.id,
      { contractVersion: 1, revision: 1, name: "Other", archived: false },
      B,
    ),
  ).rejects.toThrow(/Not found/);
  await expect(
    asUser(B, () =>
      db.query(
        "insert into public.finance_wealth_observations(id,observation_id,item_id,valuation_date,amount_paise,revision)values($1,$2,$3,'2020-01-02',0,1)",
        [crypto.randomUUID(), crypto.randomUUID(), i.id],
      ),
    ),
  ).rejects.toThrow(/Not found/);
  for (const table of ["finance_wealth_items", "finance_wealth_observations"]) {
    await expect(
      asUser(null, () => db.query(`select * from public.${table}`)),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asUser(A, () => db.query(`delete from public.${table}`)),
    ).rejects.toThrow(/permission denied/);
  }
  await expect(
    asUser(A, () =>
      db.query("update public.finance_wealth_observations set amount_paise=0"),
    ),
  ).rejects.toThrow(/permission denied/);
  for (const [name, args] of [
    ["finance_wealth_snapshot", ["2020-01-01", 25, null, false]],
    ["finance_wealth_history", [i.id, 25, null, null]],
    ["finance_wealth_trend", ["2020-01-01", 12]],
    ["finance_write_wealth", ["create", i.id, JSON.stringify(i)]],
  ] as [string, unknown[]][])
    await expect(rpc(name, args, null)).rejects.toThrow(/permission denied/);
  expect(
    (
      await db.query(
        "select prosecdef from pg_proc where proname in('finance_wealth_snapshot','finance_wealth_history','finance_wealth_trend','finance_write_wealth')",
      )
    ).rows,
  ).toEqual(Array.from({ length: 4 }, () => ({ prosecdef: false })));
});
test("P7 wealth direct integrity rejects initial item without valuation and invalid closed state", async () => {
  await expect(
    asUser(A, () =>
      db.query(
        "insert into public.finance_wealth_items(id,kind,item_group,name)values($1,'asset','cash_bank','Empty')",
        [crypto.randomUUID()],
      ),
    ),
  ).rejects.toThrow(/initial valuation/);
  const i = await create();
  await expect(
    asUser(A, () =>
      db.query(
        "update public.finance_wealth_items set closed_on='2020-01-01',close_operation_id=$1 where id=$2",
        [crypto.randomUUID(), i.id],
      ),
    ),
  ).rejects.toThrow(/closing zero/);
  await expect(
    observe(i.id, { observationId: i.initialObservationId }),
  ).rejects.toThrow(/immutable/);
});
test("P7 wealth history keyset pages corrections exactly once and totals ignore cursor", async () => {
  const i = await create();
  for (let n = 0; n < 4; n++)
    await observe(i.id, { valuationDate: "2020-02-01", balancePaise: n });
  let h = await history(i.id, 2),
    ids = h.rows.map((r) => r.id);
  expect(h.totalRevisions).toBe(5);
  expect(h.totalDates).toBe(2);
  expect(h.rows[0].currentRevision).toBe(true);
  while (h.nextCursor) {
    const [d, r] = h.nextCursor.split(":");
    h = await history(i.id, 2, d, Number(r));
    ids.push(...h.rows.map((r) => r.id));
    expect(h.totalRevisions).toBe(5);
  }
  expect(new Set(ids).size).toBe(5);
  expect(ids).toHaveLength(5);
});
test("P7 wealth full-owner totals independent of item page, maximum balance and immutable cursors", async () => {
  for (let n = 0; n < 3; n++) await create({ balancePaise: 9999999999999 });
  let s = await snapshot("2020-01-01", 1);
  expect(s.totals.assetsPaise).toBe(29999999999997);
  const ids = s.items.map((r) => r.id);
  while (s.nextCursor) {
    s = await snapshot("2020-01-01", 1, s.nextCursor);
    ids.push(...s.items.map((r) => r.id));
    expect(s.totals.assetsPaise).toBe(29999999999997);
  }
  expect(new Set(ids).size).toBe(3);
});
test("P7 wealth completed-month trends reconcile as-of, unknown, leap day, archives and closing zero", async () => {
  const i = await create({ valuationDate: "2020-02-01" });
  await observe(i.id, { valuationDate: "2020-02-29", balancePaise: 200000 });
  await close(i.id, { closedOn: "2020-03-01" });
  const t = accountWealthTrend.parse(
    await rpc("finance_wealth_trend", ["2020-03-01", 3]),
  );
  expect(t.points.map((p) => p.asOf)).toEqual([
    "2020-01-31",
    "2020-02-29",
    "2020-03-31",
  ]);
  expect(t.points.map((p) => p.totals.assetsPaise)).toEqual([0, 200000, 0]);
  expect(t.points[0].totals.incomplete).toBe(true);
  for (const point of t.points)
    expect((await snapshot(point.asOf)).totals).toEqual(point.totals);
});
test("P7 wealth query bounds reject invalid/future snapshots, oversized pages, invalid cursor pairs and unfinished trends", async () => {
  const i = await create();
  for (const args of [
    ["2100-12-31", 25, null, false],
    ["2020-01-01", 101, null, false],
    ["2020-01-01", 0, null, false],
  ])
    await expect(rpc("finance_wealth_snapshot", args)).rejects.toThrow();
  for (const args of [
    [i.id, 25, "2020-01-01", null],
    [i.id, 101, null, null],
    [i.id, 25, "2020-01-01", 0],
  ])
    await expect(rpc("finance_wealth_history", args)).rejects.toThrow();
  for (const args of [
    ["2100-01-01", 12],
    ["2020-02-02", 12],
    ["2020-01-01", 25],
  ])
    await expect(rpc("finance_wealth_trend", args)).rejects.toThrow();
});
test("P7 wealth canonical revision-3 upgrade/replay preserve budgets/taxonomy; failed step4 rolls back ledger and new tables", async () => {
  await db.close();
  db = new PGlite();
  await bootstrap();
  await db.exec(schemaAtRevision(sql, 3));
  await seed();
  const upgraded = structuredClone(DEFAULT_CONFIGURATION);
  upgraded.expense.categories.forEach((p) => (p.subcategories = []));
  await asUser(A, () =>
    db.query(
      "update public.finance_configuration set configuration=$1,contract_version=2",
      [JSON.stringify(upgraded)],
    ),
  );
  const config = (
    await db.query<{ revision: number }>(
      "select revision from public.finance_configuration where user_id=$1",
      [A],
    )
  ).rows[0];
  await rpc("finance_write_budget", [
    "create",
    crypto.randomUUID(),
    "2020-01-01",
    0,
    100000,
    JSON.stringify([{ categoryId: "expense-category-0", limitPaise: 50000 }]),
    config.revision,
    true,
    null,
    null,
    false,
    false,
  ]);
  const budgetBefore = (await db.query("select * from public.finance_budgets"))
      .rows,
    allocationsBefore = (
      await db.query("select * from public.finance_budget_allocations")
    ).rows;
  const before = (
    await db.query(
      "select * from public.finance_configuration order by user_id",
    )
  ).rows;
  await expect(
    db.exec(
      sql.replace(
        "-- Append future complete versioned steps ABOVE",
        () =>
          "do $$begin raise exception 'wealth rollback';end$$;\n-- Append future complete versioned steps ABOVE",
      ),
    ),
  ).rejects.toThrow(/wealth rollback/);
  await db.exec("rollback");
  expect(
    (await db.query("select to_regclass('public.finance_wealth_items') x"))
      .rows,
  ).toEqual([{ x: null }]);
  expect(
    (
      await db.query(
        "select max(revision)n from finance_private.schema_versions",
      )
    ).rows,
  ).toEqual([{ n: 3 }]);
  await db.exec(sql);
  const i = await create(),
    h = await history(i.id);
  await db.exec(sql);
  expect(await history(i.id)).toEqual(h);
  expect((await db.query("select * from public.finance_budgets")).rows).toEqual(
    budgetBefore,
  );
  expect(
    (await db.query("select * from public.finance_budget_allocations")).rows,
  ).toEqual(allocationsBefore);
  expect(
    (
      await db.query(
        "select * from public.finance_configuration order by user_id",
      )
    ).rows,
  ).toEqual(before);
});

test("P7 wealth 100 retained item capacity includes archived/closed records and rejects atomically", async () => {
  for (let n = 0; n < 100; n++) await create({ name: `Item ${n}` });
  const ids = (await snapshot("2020-01-01")).items;
  await write("metadata", ids[0].id, {
    contractVersion: 1,
    revision: ids[0].revision,
    name: "Archived",
    archived: true,
  });
  await expect(create()).rejects.toThrow(/capacity/);
  expect((await snapshot("2020-01-01")).totals.itemCount).toBe(100);
  expect(
    (
      await db.query(
        "select count(*)::int n from public.finance_wealth_observations",
      )
    ).rows,
  ).toEqual([{ n: 100 }]);
});
test("P7 wealth 50000 retained revision fixture stays bounded on reads; capacity never trims history", async () => {
  const i = await create();
  /* Administrator-only synthetic capacity fixture, not a 50k-write throughput test. */ await db.exec(
    "alter table public.finance_wealth_observations disable trigger user",
  );
  await db.query(
    "insert into public.finance_wealth_observations(id,user_id,observation_id,item_id,valuation_date,amount_paise,revision,note) select gen_random_uuid(),$1,$2,$3,'2020-01-01',n,n,'' from generate_series(2,50000)n",
    [A, i.initialObservationId, i.id],
  );
  await db.exec(
    "alter table public.finance_wealth_observations enable trigger user",
  );
  const h = await history(i.id, 25);
  expect(h.totalRevisions).toBe(50000);
  expect(h.totalDates).toBe(1);
  expect(h.rows).toHaveLength(25);
  expect(h.rows[0].revision).toBe(50000);
  await expect(observe(i.id, { valuationDate: "2020-02-01" })).rejects.toThrow(
    /capacity/,
  );
  expect((await history(i.id, 1)).totalRevisions).toBe(50000);
  expect((await snapshot()).items[0].valuePaise).toBe(50000);
});
