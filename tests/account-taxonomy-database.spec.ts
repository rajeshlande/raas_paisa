import { databaseTest } from "./database-worker";
import { schemaAtRevision } from "./schema-helper";
import { expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import {
  DEFAULT_CONFIGURATION,
  type Configuration,
} from "../lib/configuration";
import { changeAccountChild, changeAccountParent } from "../lib/taxonomy";
const test = databaseTest("account-taxonomy-database.spec");
const A = "11111111-1111-4111-8111-111111111111",
  B = "22222222-2222-4222-8222-222222222222",
  CHILD = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
let db: PGlite;
let sql: string;
const v2 = () => {
  const c = structuredClone(DEFAULT_CONFIGURATION);
  c.expense.categories.forEach((p) => (p.subcategories = []));
  return c;
};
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
async function cfg(user = A) {
  return (
    await asUser(user, () =>
      db.query<{
        configuration: Configuration;
        revision: number;
        contract_version: number;
      }>("select * from public.finance_configuration"),
    )
  ).rows[0];
}
async function configure(
  c: Configuration,
  user = A,
  version = 2,
  revision?: number,
) {
  const rev = revision ?? (await cfg(user)).revision;
  return asUser(user, () =>
    db.query(
      "update public.finance_configuration set configuration=$1,contract_version=$2 where user_id=$3 and revision=$4 returning *",
      [JSON.stringify(c), version, user, rev],
    ),
  );
}
async function upgrade(user = A) {
  await configure(v2(), user);
}
async function children(user = A) {
  await upgrade(user);
  const c = (await cfg(user)).configuration;
  c.expense.categories[0].subcategories = [
    { id: CHILD, name: "Groceries", active: true, previousNames: [] },
  ];
  await configure(c, user);
  return c;
}
async function insert(user = A, fields: Record<string, unknown> = {}) {
  const f = {
    type: "expense",
    category: "Food & drinks",
    contract: 2,
    parent: "expense-category-0",
    child: CHILD,
    label: "Groceries",
    amount: 12345,
    ...fields,
  };
  return asUser(user, () =>
    db.query<{ id: string }>(
      "insert into public.finance_transactions(title,type,amount,category,date,method,contract_version,category_id,subcategory_id,subcategory_label) values('Account entry',$1,$2,$3,'2026-12-07','UPI',$4,$5,$6,$7) returning id",
      [f.type, f.amount, f.category, f.contract, f.parent, f.child, f.label],
    ),
  );
}
test.beforeAll(
  async () => (sql = await readFile("supabase/schema.sql", "utf8")),
);
test.beforeEach(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;insert into auth.users values('${A}'),('${B}');`,
  );
  await db.exec(sql);
  for (const user of [A, B])
    await asUser(user, () =>
      db.query(
        "insert into public.finance_configuration(configuration) values($1)",
        [JSON.stringify(DEFAULT_CONFIGURATION)],
      ),
    );
});
test.afterEach(async () => await db.close());
test("P7 taxonomy explicit upgrade is atomic, keeps recorded values and maps unique aliases only", async () => {
  await insert(A, { contract: 1, parent: null, child: null, label: null });
  const before = (
    await asUser(A, () =>
      db.query<Record<string, unknown>>(
        "select * from public.finance_transactions",
      ),
    )
  ).rows[0];
  const c = v2();
  c.expense.categories[0].previousNames = ["Food & drinks"];
  c.expense.categories[0].name = "Meals";
  await configure(c);
  const after = (
    await asUser(A, () =>
      db.query<Record<string, unknown>>(
        "select * from public.finance_transactions",
      ),
    )
  ).rows[0];
  for (const key of [
    "id",
    "amount",
    "category",
    "date",
    "method",
    "note",
    "title",
    "created_at",
  ])
    expect(after[key]).toEqual(before[key]);
  expect(after).toMatchObject({
    contract_version: 2,
    category_id: "expense-category-0",
    subcategory_id: null,
    subcategory_label: null,
    revision: 2,
  });
  expect((await cfg(B)).contract_version).toBe(1);
});
test("P7 taxonomy schema v1 upgrade preserves configuration and records until account opts in", async () => {
  const old = schemaAtRevision(sql, 1);
  await db.close();
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;insert into auth.users values('${A}');`,
  );
  await db.exec(old);
  await asUser(A, () =>
    db.query(
      "insert into public.finance_configuration(configuration) values($1)",
      [JSON.stringify(DEFAULT_CONFIGURATION)],
    ),
  );
  await asUser(A, () =>
    db.query(
      "insert into public.finance_transactions(title,type,amount,category,date,method) values('Legacy value','expense',12345,'Food & drinks','2026-12-07','UPI')",
    ),
  );
  const before = (
    await db.query(
      "select amount,category,date,revision from public.finance_transactions",
    )
  ).rows;
  const failed = sql.replace(
    "-- Append future complete versioned steps ABOVE",
    () =>
      "do $$begin raise exception 'rollback probe';end$$;\n-- Append future complete versioned steps ABOVE",
  );
  await expect(db.exec(failed)).rejects.toThrow(/rollback probe/);
  await db.exec("rollback");
  expect(
    (
      await db.query(
        "select max(revision) v from finance_private.schema_versions",
      )
    ).rows,
  ).toEqual([{ v: 1 }]);
  expect(
    (
      await db.query(
        "select count(*)::int n from information_schema.columns where table_name='finance_transactions' and column_name='subcategory_id'",
      )
    ).rows,
  ).toEqual([{ n: 0 }]);
  await db.exec(sql);
  expect(
    (
      await db.query(
        "select amount,category,date,revision from public.finance_transactions",
      )
    ).rows,
  ).toEqual(before);
  expect((await cfg()).contract_version).toBe(1);
  await db.exec(sql);
});
test("P7 taxonomy two-owner and anonymous isolation covers new identity columns and aggregates", async () => {
  await children(A);
  await children(B);
  await insert(A);
  await insert(B, { amount: 99999 });
  const a = await asUser(A, () =>
    db.query<{ body: unknown }>(
      "select public.finance_taxonomy_breakdown('2026-12-01') body",
    ),
  );
  expect(a.rows[0].body).toEqual([
    {
      categoryId: "expense-category-0",
      subcategoryId: CHILD,
      amount: "12345",
      count: 1,
    },
  ]);
  await expect(
    asUser(null, () =>
      db.query("select public.finance_taxonomy_breakdown('2026-12-01')"),
    ),
  ).rejects.toThrow(/permission denied/);
  expect(
    (
      await asUser(A, () =>
        db.query(
          "select category_id,subcategory_id from public.finance_transactions where user_id=$1",
          [B],
        ),
      )
    ).rows,
  ).toHaveLength(0);
  expect(
    (
      await asUser(B, () =>
        db.query(
          "update public.finance_transactions set subcategory_id=null,subcategory_label=null where user_id=$1 returning id",
          [A],
        ),
      )
    ).rows,
  ).toHaveLength(0);
});
for (const [name, fields] of Object.entries({
  "legacy writer": { contract: 1 },
  "wrong parent": { parent: "expense-category-1" },
  "foreign/missing child": { child: "dddddddd-dddd-4ddd-8ddd-dddddddddddd" },
  "forged label": { label: "Wrong label" },
  "income identity": { type: "income", category: "Salary" },
  "orphan label": { child: null },
  "orphan child": { label: null },
  "unknown parent": { parent: null },
})) {
  test(`P7 taxonomy database rejects ${name}`, async () => {
    await children();
    await expect(insert(A, fields)).rejects.toThrow();
    expect(
      (
        await asUser(A, () =>
          db.query("select id from public.finance_transactions"),
        )
      ).rows,
    ).toHaveLength(0);
  });
}
test("P7 taxonomy recorded child labels survive rename/archive; no arbitrary historical choice for new entries", async () => {
  let c = await children();
  const id = (await insert()).rows[0].id;
  c = changeAccountChild(c, {
    parentId: "expense-category-0",
    id: CHILD,
    action: "rename",
    name: "Food shop",
  });
  await configure(c);
  await expect(insert(A, { label: "Groceries" })).rejects.toThrow();
  await insert(A, { label: "Food shop" });
  c = changeAccountChild(c, {
    parentId: "expense-category-0",
    id: CHILD,
    action: "archive",
  });
  await configure(c);
  await expect(insert(A, { label: "Food shop" })).rejects.toThrow();
  await asUser(A, () =>
    db.query(
      "update public.finance_transactions set note='Retain old child' where id=$1",
      [id],
    ),
  );
  expect(
    (
      await asUser(A, () =>
        db.query(
          "select subcategory_label from public.finance_transactions where id=$1",
          [id],
        ),
      )
    ).rows,
  ).toEqual([{ subcategory_label: "Groceries" }]);
});
test("P7 taxonomy database guards used child deletion, parent deletion, reparenting and alias removal", async () => {
  const c = await children();
  await insert();
  const deleted = structuredClone(c);
  deleted.expense.categories[0].subcategories = [];
  await expect(configure(deleted)).rejects.toThrow(/used/);
  const parentDeleted = structuredClone(c);
  parentDeleted.expense.categories.shift();
  await expect(configure(parentDeleted)).rejects.toThrow();
  const moved = structuredClone(c);
  moved.expense.categories[1].subcategories =
    moved.expense.categories[0].subcategories;
  moved.expense.categories[0].subcategories = [];
  await expect(configure(moved)).rejects.toThrow(/immutable/);
  const renamed = changeAccountChild(c, {
    parentId: "expense-category-0",
    id: CHILD,
    action: "rename",
    name: "Food shop",
  });
  await configure(renamed);
  renamed.expense.categories[0].subcategories![0].previousNames = [];
  await expect(configure(renamed)).rejects.toThrow(/historical/);
});
test("P7 taxonomy rejects direct old-client child erasure/downgrade; CAS keeps newer configuration", async () => {
  await children();
  await expect(
    configure(structuredClone(DEFAULT_CONFIGURATION), A, 1),
  ).rejects.toThrow(/UPGRADE_REQUIRED/);
  await expect(
    configure(structuredClone(DEFAULT_CONFIGURATION), A, 2),
  ).rejects.toThrow(/Invalid/);
  const c = await cfg();
  const next = changeAccountParent(c.configuration, {
    type: "expense",
    kind: "categories",
    action: "rename",
    id: "expense-category-0",
    name: "Meals",
  });
  expect((await configure(next, A, 2, c.revision)).rows).toHaveLength(1);
  expect(
    (await configure(c.configuration, A, 2, c.revision)).rows,
  ).toHaveLength(0);
});
for (const mode of [
  "duplicate child ID",
  "duplicate child alias",
  "nested children",
  "over 50 children",
  "missing arrays",
  "income children",
  "over byte limit",
]) {
  test(`P7 taxonomy SQL rejects ${mode}`, async () => {
    const c = await children();
    const parent = c.expense.categories[0];
    switch (mode) {
      case "duplicate child ID":
        c.expense.categories[1].subcategories = [
          { ...parent.subcategories![0] },
        ];
        break;
      case "duplicate child alias":
        parent.subcategories!.push({
          ...parent.subcategories![0],
          id: crypto.randomUUID(),
          name: "groceries",
        });
        break;
      case "nested children":
        parent.subcategories![0].subcategories = [];
        break;
      case "over 50 children":
        parent.subcategories = Array.from({ length: 51 }, (_, i) => ({
          id: crypto.randomUUID(),
          name: `Child ${i}`,
          active: true,
          previousNames: [],
        }));
        break;
      case "missing arrays":
        delete parent.subcategories;
        break;
      case "income children":
        c.income.categories[0].subcategories = [];
        break;
      case "over byte limit":
        for (const p of c.expense.categories)
          p.subcategories = Array.from({ length: 50 }, (_, i) => ({
            id: crypto.randomUUID(),
            name: `Child ${i}`,
            active: true,
            previousNames: Array.from(
              { length: 20 },
              (_, j) => `Reserved ${i} ${j}`,
            ),
          }));
        break;
    }
    await expect(configure(c)).rejects.toThrow(/Invalid/);
  });
}
test("P7 taxonomy usage and full-month sums include more than one transaction page exactly once", async () => {
  await children();
  await asUser(A, () =>
    db.exec(
      `insert into public.finance_transactions(title,type,amount,category,date,method,contract_version,category_id,subcategory_id,subcategory_label) select 'Many entries','expense',100,'Food & drinks','2026-12-07','UPI',2,'expense-category-0','${CHILD}','Groceries' from generate_series(1,40);insert into public.finance_transactions(title,type,amount,category,date,method,contract_version,category_id) values('No child','expense',123,'Food & drinks','2026-12-10','UPI',2,'expense-category-0');`,
    ),
  );
  const totals = (
    await asUser(A, () =>
      db.query<{ data: { amount: string }[] }>(
        "select public.finance_taxonomy_breakdown('2026-12-01') data",
      ),
    )
  ).rows[0].data;
  expect(totals.reduce((n, r) => n + Number(r.amount), 0)).toBe(4123);
  const usage = (
    await asUser(A, () =>
      db.query<{ data: Record<string, number> }>(
        "select public.finance_usage() data",
      ),
    )
  ).rows[0].data;
  expect(usage[`subcategory:${CHILD}`]).toBe(40);
  expect(usage["parent:expense-category-0"]).toBe(41);
});
