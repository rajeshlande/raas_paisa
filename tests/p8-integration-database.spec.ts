import { databaseTest } from "./database-worker";
import { expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { DEFAULT_CONFIGURATION } from "../lib/configuration";
import { schemaAtRevision } from "./schema-helper";
const test = databaseTest("p8-integration-database.spec");
const A = "11111111-1111-4111-8111-111111111111",
  B = "22222222-2222-4222-8222-222222222222",
  P = "expense-category-0",
  CHILD = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
let db: PGlite, sql: string;
async function own<T>(action: () => Promise<T>, owner: string | null = A) {
  await db.exec(`set role ${owner ? "authenticated" : "anon"}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    owner ?? "",
  ]);
  try {
    return await action();
  } finally {
    await db.exec("reset role");
  }
}
async function rpc(name: string, values: unknown[], owner: string | null = A) {
  return own(
    () =>
      db.query<{ x: any }>(
        `select public.${name}(${values.map((_, i) => "$" + (i + 1)).join(",")}) x`,
        values,
      ),
    owner,
  ).then((r) => r.rows[0].x);
}
async function config() {
  return (
    await own(() =>
      db.query<{
        configuration: typeof DEFAULT_CONFIGURATION;
        revision: number;
      }>("select configuration,revision from public.finance_configuration"),
    )
  ).rows[0];
}
async function upgrade() {
  const c = structuredClone(DEFAULT_CONFIGURATION);
  c.expense.categories.forEach((p) => (p.subcategories = []));
  c.expense.categories[0].subcategories = [
    { id: CHILD, name: "Groceries", active: true, previousNames: [] },
  ];
  await own(() =>
    db.query(
      "update public.finance_configuration set configuration=$1,contract_version=2",
      [JSON.stringify(c)],
    ),
  );
}
async function spend() {
  await own(() =>
    db.exec(
      `insert into public.finance_transactions(title,type,amount,category,date,method,contract_version,category_id,subcategory_id,subcategory_label) values('Child expense','expense',101,'Food & drinks','2020-01-07','UPI',2,'${P}','${CHILD}','Groceries'),('Parent expense','expense',202,'Food & drinks','2020-01-07','UPI',2,'${P}',null,null);insert into public.finance_transactions(title,type,amount,category,date,method,contract_version) values('Salary payment','income',100000,'Salary','2020-01-07','UPI',2);`,
    ),
  );
}
async function budget(
  month = "2020-01-01",
  operation = "create",
  patch: Record<string, unknown> = {},
) {
  const c = await config();
  const p = {
    id: crypto.randomUUID(),
    revision: 0,
    sourceId: null,
    sourceRevision: null,
    replace: false,
    excluded: false,
    ...patch,
  };
  await rpc("finance_write_budget", [
    operation,
    p.id,
    month,
    p.revision,
    10000,
    JSON.stringify([{ categoryId: P, limitPaise: 4000 }]),
    c.revision,
    true,
    p.sourceId,
    p.sourceRevision,
    p.replace,
    p.excluded,
  ]);
  return rpc("finance_budget_month", [month]);
}
async function wealth() {
  const b = {
    contractVersion: 1,
    id: crypto.randomUUID(),
    initialObservationId: crypto.randomUUID(),
    initialRevisionId: crypto.randomUUID(),
    kind: "asset",
    group: "cash_bank",
    name: "Manual savings",
    balancePaise: 50000,
    valuationDate: "2020-01-01",
    note: "",
  };
  await rpc("finance_write_wealth", ["create", b.id, JSON.stringify(b)]);
  return b;
}
test.beforeAll(
  async () => (sql = await readFile("supabase/schema.sql", "utf8")),
);
test.beforeEach(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid()to anon,authenticated;insert into auth.users values('${A}'),('${B}');`,
  );
  await db.exec(sql);
  for (const owner of [A, B])
    await own(
      () =>
        db.query(
          "insert into public.finance_configuration(configuration)values($1)",
          [JSON.stringify(DEFAULT_CONFIGURATION)],
        ),
      owner,
    );
});
test.afterEach(async () => await db.close());
test("P8 X01 full-scope transaction/taxonomy/budget reconciliation and independent wealth/archive/closure", async () => {
  await upgrade();
  await spend();
  const plan = await budget(),
    summary = await rpc("finance_summary", ["2020-01-01"]),
    breakdown = await rpc("finance_taxonomy_breakdown", ["2020-01-01"]);
  expect(Number(summary.expense)).toBe(303);
  expect(Number(summary.income)).toBe(100000);
  expect(Number(plan.spending.spentPaise)).toBe(303);
  expect(
    breakdown.reduce(
      (n: number, r: { amount: string }) => n + Number(r.amount),
      0,
    ),
  ).toBe(303);
  const tx = (
      await db.query<Record<string, unknown>>(
        "select * from public.finance_transactions order by id",
      )
    ).rows,
    cfg = await config();
  const i = await wealth();
  await rpc("finance_write_wealth", [
    "metadata",
    i.id,
    JSON.stringify({
      contractVersion: 1,
      revision: 1,
      name: "Archived savings",
      archived: true,
    }),
  ]);
  await rpc("finance_write_wealth", [
    "close",
    i.id,
    JSON.stringify({
      contractVersion: 1,
      id: crypto.randomUUID(),
      observationId: crypto.randomUUID(),
      observationRevisionId: crypto.randomUUID(),
      revision: 2,
      closedOn: "2020-02-01",
      expectedObservationRevision: 0,
    }),
  ]);
  const pre = await rpc("finance_wealth_snapshot", [
      "2020-01-31",
      1,
      null,
      false,
    ]),
    post = await rpc("finance_wealth_snapshot", ["2020-02-29", 1, null, true]);
  expect(pre.items).toHaveLength(0);
  expect(Number(pre.totals.archivedAssetsPaise)).toBe(50000);
  expect(Number(post.totals.assetsPaise)).toBe(0);
  expect(await rpc("finance_summary", ["2020-01-01"])).toEqual(summary);
  expect(await rpc("finance_budget_month", ["2020-01-01"])).toEqual(plan);
  expect(
    (
      await db.query<Record<string, unknown>>(
        "select * from public.finance_transactions order by id",
      )
    ).rows,
  ).toEqual(tx);
  expect(await config()).toEqual(cfg);
});
test("P8 X01 rename/archive/copy preserve recorded labels, source transactions and historical values", async () => {
  await upgrade();
  await spend();
  const source = await budget();
  await wealth();
  const before = (
      await db.query<Record<string, unknown>>(
        "select * from public.finance_transactions order by id",
      )
    ).rows,
    c = await config(),
    parent = c.configuration.expense.categories[0];
  parent.previousNames.push(parent.name);
  parent.name = "Meals";
  parent.active = false;
  await own(() =>
    db.query("update public.finance_configuration set configuration=$1", [
      JSON.stringify(c.configuration),
    ]),
  );
  const renamed = await rpc("finance_budget_month", ["2020-01-01"]);
  expect(renamed.budget.allocations[0].categoryLabel).toBe("Food & drinks");
  expect(renamed.parents[0]).toMatchObject({ name: "Meals", active: false });
  const copy = await budget("2020-02-01", "copy", {
    sourceId: source.budget.id,
    sourceRevision: source.budget.revision,
    excluded: true,
  });
  expect(copy.budget.allocations).toEqual([]);
  expect(Number(copy.budget.limitPaise)).toBe(10000);
  expect(Number(copy.spending.spentPaise)).toBe(0);
  expect(
    (
      await db.query<Record<string, unknown>>(
        "select * from public.finance_transactions order by id",
      )
    ).rows,
  ).toEqual(before);
  expect(
    Number(
      (await rpc("finance_wealth_snapshot", ["2020-01-31", 25, null, true]))
        .totals.assetsPaise,
    ),
  ).toBe(50000);
  const remove = await config();
  remove.configuration.expense.categories.shift();
  await expect(
    own(() =>
      db.query("update public.finance_configuration set configuration=$1", [
        JSON.stringify(remove.configuration),
      ]),
    ),
  ).rejects.toThrow();
});
test("P8 X04 all owner aggregates remain isolated together and failed cross-owner mutation leaves modules intact", async () => {
  await upgrade();
  await spend();
  await budget();
  const i = await wealth(),
    before = await rpc("finance_wealth_snapshot", [
      "2020-01-31",
      25,
      null,
      true,
    ]);
  expect(
    Number((await rpc("finance_summary", ["2020-01-01"], B)).expense),
  ).toBe(0);
  expect(
    (await rpc("finance_wealth_snapshot", ["2020-01-31", 25, null, true], B))
      .totals.itemCount,
  ).toBe(0);
  await expect(
    rpc(
      "finance_write_wealth",
      [
        "metadata",
        i.id,
        JSON.stringify({
          contractVersion: 1,
          revision: 1,
          name: "Foreign",
          archived: true,
        }),
      ],
      B,
    ),
  ).rejects.toThrow(/Not found/);
  await expect(
    rpc("finance_budget_month", ["2020-01-01"], null),
  ).rejects.toThrow(/permission denied/);
  expect(
    await rpc("finance_wealth_snapshot", ["2020-01-31", 25, null, true]),
  ).toEqual(before);
  expect(
    Number(
      (await rpc("finance_budget_month", ["2020-01-01"])).spending.spentPaise,
    ),
  ).toBe(303);
});
test("P8 X03 whole canonical v1-to-v4 failure/retry preserves original records before separate format opt-in", async () => {
  await db.close();
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid()to anon,authenticated;insert into auth.users values('${A}');`,
  );
  await db.exec(schemaAtRevision(sql, 1));
  await own(() =>
    db.query(
      "insert into public.finance_configuration(configuration)values($1)",
      [JSON.stringify(DEFAULT_CONFIGURATION)],
    ),
  );
  await own(() =>
    db.exec(
      "insert into public.finance_transactions(title,type,amount,category,date,method)values('Retained legacy','expense',101,'Food & drinks','2020-01-01','UPI')",
    ),
  );
  const tx = (
    await db.query<Record<string, unknown>>(
      "select * from public.finance_transactions",
    )
  ).rows[0];
  await expect(
    db.exec(
      sql.replace(
        "-- Append future complete versioned steps ABOVE",
        () =>
          "do $$begin raise exception 'integrated rollback';end$$;\n-- Append future complete versioned steps ABOVE",
      ),
    ),
  ).rejects.toThrow(/integrated rollback/);
  await db.exec("rollback");
  expect(
    (
      await db.query(
        "select max(revision)n from finance_private.schema_versions",
      )
    ).rows,
  ).toEqual([{ n: 1 }]);
  await db.exec(sql);
  let after = (
    await db.query<Record<string, unknown>>(
      "select * from public.finance_transactions",
    )
  ).rows[0];
  for (const k of Object.keys(tx)) expect(after[k]).toEqual(tx[k]);
  expect(after.contract_version).toBe(1);
  await upgrade();
  after = (
    await db.query<Record<string, unknown>>(
      "select * from public.finance_transactions",
    )
  ).rows[0];
  for (const k of [
    "id",
    "amount",
    "category",
    "date",
    "created_at",
    "note",
    "title",
  ])
    expect(after[k]).toEqual(tx[k]);
  expect(after.subcategory_id).toBeNull();
  await wealth();
  await budget();
  const versions = (
    await db.query(
      "select * from finance_private.schema_versions order by revision",
    )
  ).rows;
  await db.exec(sql);
  expect(
    (
      await db.query(
        "select * from finance_private.schema_versions order by revision",
      )
    ).rows,
  ).toEqual(versions);
  expect(
    Number(
      (await rpc("finance_budget_month", ["2020-01-01"])).spending.spentPaise,
    ),
  ).toBe(101);
});

test("P8 X02 1001-row mixed-child ledger totals reconcile beyond pages while wealth remains independent", async () => {
  await upgrade();
  await own(() =>
    db.exec(
      `insert into public.finance_transactions(title,type,amount,category,date,method,contract_version,category_id,subcategory_id,subcategory_label) select 'Large ledger '||n,'expense',999999999,'Food & drinks','2020-01-07','UPI',2,'${P}',case when n%2=0 then '${CHILD}'::uuid else null end,case when n%2=0 then 'Groceries' else null end from generate_series(1,1001)n`,
    ),
  );
  const plan = await budget(),
    summary = await rpc("finance_summary", ["2020-01-01"]),
    parts = await rpc("finance_taxonomy_breakdown", ["2020-01-01"]);
  const expected = 1001n * 999999999n;
  expect(BigInt(summary.expense)).toBe(expected);
  expect(BigInt(plan.spending.spentPaise)).toBe(expected);
  expect(
    parts.reduce(
      (n: bigint, r: { amount: string }) => n + BigInt(r.amount),
      0n,
    ),
  ).toBe(expected);
  expect(
    parts.reduce((n: number, r: { count: number }) => n + r.count, 0),
  ).toBe(1001);
  const item = await wealth();
  await rpc("finance_write_wealth", [
    "observe",
    item.id,
    JSON.stringify({
      contractVersion: 1,
      id: crypto.randomUUID(),
      observationId: crypto.randomUUID(),
      valuationDate: "2020-02-01",
      balancePaise: 9999999999999,
      note: "Exact upper bound",
      expectedObservationRevision: 0,
      itemRevision: 1,
    }),
  ]);
  expect(
    (await rpc("finance_wealth_snapshot", ["2020-02-29", 1, null, true])).totals
      .assetsPaise,
  ).toBe("9999999999999");
  expect(await rpc("finance_budget_month", ["2020-01-01"])).toEqual(plan);
  expect(await rpc("finance_summary", ["2020-01-01"])).toEqual(summary);
});
