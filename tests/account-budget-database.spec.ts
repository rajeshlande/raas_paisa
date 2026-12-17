import { databaseTest } from "./database-worker";
import { expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import {
  DEFAULT_CONFIGURATION,
  type Configuration,
} from "../lib/configuration";
import { schemaAtRevision } from "./schema-helper";
const test = databaseTest("account-budget-database.spec");
const A = "11111111-1111-4111-8111-111111111111",
  B = "22222222-2222-4222-8222-222222222222",
  P = "expense-category-0",
  Q = "expense-category-1";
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
async function config(user = A) {
  return (
    await asUser(user, () =>
      db.query<{ configuration: Configuration; revision: number }>(
        "select configuration,revision from public.finance_configuration",
      ),
    )
  ).rows[0];
}
async function month(month = "2026-12", user = A) {
  return (
    await asUser(user, () =>
      db.query<{ data: any }>("select public.finance_budget_month($1) data", [
        `${month}-01`,
      ]),
    )
  ).rows[0].data;
}
async function write(changes: Record<string, unknown> = {}, user = A) {
  const c = await config(user);
  const p = {
    operation: "create",
    id: crypto.randomUUID(),
    month: "2026-12-01",
    revision: 0,
    limit: 100000,
    allocations: [{ categoryId: P, limitPaise: 50000 }],
    configurationRevision: c.revision,
    confirmPast: true,
    sourceId: null,
    sourceRevision: null,
    replace: false,
    excluded: false,
    ...changes,
  };
  return asUser(user, () =>
    db.query(
      "select public.finance_write_budget($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
      [
        p.operation,
        p.id,
        p.month,
        p.revision,
        p.limit,
        JSON.stringify(p.allocations),
        p.configurationRevision,
        p.confirmPast,
        p.sourceId,
        p.sourceRevision,
        p.replace,
        p.excluded,
      ],
    ),
  );
}
async function create(
  monthValue = "2026-12",
  allocations: unknown = [{ categoryId: P, limitPaise: 50000 }],
) {
  await write({ month: `${monthValue}-01`, allocations });
  return (await month(monthValue)).budget;
}
async function updateConfig(fn: (c: Configuration) => void, user = A) {
  const c = await config(user);
  fn(c.configuration);
  await asUser(user, () =>
    db.query(
      "update public.finance_configuration set configuration=$1 where user_id=$2",
      [JSON.stringify(c.configuration), user],
    ),
  );
}
async function bootstrap() {
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;insert into auth.users values('${A}'),('${B}');`,
  );
}
async function seed() {
  for (const user of [A, B]) {
    const c = structuredClone(DEFAULT_CONFIGURATION);
    c.expense.categories.forEach((p) => (p.subcategories = []));
    await asUser(user, () =>
      db.query(
        "insert into public.finance_configuration(configuration,contract_version) values($1,2)",
        [JSON.stringify(c)],
      ),
    );
  }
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
test("P7 budget atomic create/update/delete and exact zero allocations leave transactions/config intact", async () => {
  const before = await config();
  const b = await create("2026-12", [
    { categoryId: P, limitPaise: 0 },
    { categoryId: Q, limitPaise: 100001 },
  ]).catch(() => null);
  expect(b).toBeNull();
  expect((await month()).budget).toBeNull();
  const saved = await create("2026-12", [
    { categoryId: P, limitPaise: 0 },
    { categoryId: Q, limitPaise: 99999 },
  ]);
  expect(saved.allocations[0]).toBeDefined();
  expect(saved.revision).toBeGreaterThan(1);
  await write({
    operation: "update",
    id: saved.id,
    revision: saved.revision,
    limit: 9999999999,
    allocations: [{ categoryId: P, limitPaise: 9999999999 }],
  });
  const next = (await month()).budget;
  expect(next.limitPaise).toBe("9999999999");
  await write({ operation: "delete", id: next.id, revision: next.revision });
  expect((await month()).budget).toBeNull();
  expect(
    (await db.query("select * from public.finance_budget_allocations")).rows,
  ).toHaveLength(0);
  expect(await config()).toEqual(before);
  expect(
    (await db.query("select * from public.finance_transactions")).rows,
  ).toHaveLength(0);
});
test("P7 budget owner RLS, cross-owner FK and anonymous RPC/table denial", async () => {
  const b = await create();
  expect((await month("2026-12", B)).budget).toBeNull();
  await expect(
    write({ operation: "update", id: b.id, revision: b.revision }, B),
  ).rejects.toThrow(/Not found/);
  expect(
    (
      await asUser(B, () =>
        db.query(
          "delete from public.finance_budgets where id=$1 returning id",
          [b.id],
        ),
      )
    ).rows,
  ).toHaveLength(0);
  await expect(
    asUser(B, () =>
      db.query(
        "insert into public.finance_budget_allocations(budget_id,category_id,category_label,limit_paise) values($1,$2,'Forged',1)",
        [b.id, P],
      ),
    ),
  ).rejects.toThrow();
  await expect(
    asUser(null, () =>
      db.query("select public.finance_budget_month('2026-12-01')"),
    ),
  ).rejects.toThrow(/permission denied/);
  await expect(
    asUser(null, () => db.query("select * from public.finance_budgets")),
  ).rejects.toThrow(/permission denied/);
  await expect(
    asUser(A, () =>
      db.query("update public.finance_budgets set user_id=$1", [B]),
    ),
  ).rejects.toThrow();
});
for (const [name, patch] of Object.entries({
  zero: { limit: 0 },
  negative: { limit: -1 },
  overMax: { limit: 10000000000 },
  badMonth: { month: "2026-12-02" },
  oldYear: { month: "1899-12-01" },
  futureYear: { month: "2101-01-01" },
  duplicate: {
    allocations: [
      { categoryId: P, limitPaise: 1 },
      { categoryId: P, limitPaise: 1 },
    ],
  },
  sum: { limit: 1, allocations: [{ categoryId: P, limitPaise: 2 }] },
  missingParent: { allocations: [{ categoryId: "missing", limitPaise: 1 }] },
  fraction: { allocations: [{ categoryId: P, limitPaise: 1.5 }] },
  negativeAllocation: { allocations: [{ categoryId: P, limitPaise: -1 }] },
  extra: { allocations: [{ categoryId: P, limitPaise: 1, other: true }] },
  capacity: {
    allocations: Array.from({ length: 101 }, (_, i) => ({
      categoryId: `P${i}`,
      limitPaise: 0,
    })),
  },
})) {
  test(`P7 budget SQL rejects ${name} without partial rows`, async () => {
    await expect(write(patch)).rejects.toThrow();
    expect((await month()).budget).toBeNull();
    expect(
      (await db.query("select * from public.finance_budget_allocations")).rows,
    ).toHaveLength(0);
  });
}
test("P7 budget SQL deferred constraints block partial direct over-allocation and cap reductions", async () => {
  const b = await create();
  await expect(
    asUser(A, () =>
      db.query(
        "insert into public.finance_budget_allocations(budget_id,category_id,category_label,limit_paise) values($1,$2,'ignored',60000)",
        [b.id, Q],
      ),
    ),
  ).rejects.toThrow(/Allocations exceed/);
  expect((await month()).budget).toEqual(b);
  await expect(
    asUser(A, () =>
      db.query("update public.finance_budgets set limit_paise=1 where id=$1", [
        b.id,
      ]),
    ),
  ).rejects.toThrow(/Allocations exceed/);
  expect((await month()).budget).toEqual(b);
});
test("P7 budget CAS guards target, config and direct allocation edits; month identity is immutable", async () => {
  const b = await create();
  await expect(
    write({ operation: "update", id: b.id, revision: b.revision - 1 }),
  ).rejects.toThrow(/changed/);
  await expect(
    write({
      operation: "update",
      id: b.id,
      revision: b.revision,
      configurationRevision: 0,
    }),
  ).rejects.toThrow(/changed/);
  await asUser(A, () =>
    db.query(
      "update public.finance_budget_allocations set limit_paise=40000 where budget_id=$1",
      [b.id],
    ),
  );
  expect((await month()).budget.revision).toBeGreaterThan(b.revision);
  await expect(
    write({ operation: "delete", id: b.id, revision: b.revision }),
  ).rejects.toThrow(/changed/);
  await expect(
    asUser(A, () =>
      db.query(
        "update public.finance_budgets set month='2026-11-01' where id=$1",
        [b.id],
      ),
    ),
  ).rejects.toThrow(/immutable/);
});
test("P7 budget referenced zero allocation blocks parent deletion, archive/rename preserve ID and recorded label", async () => {
  const b = await create("2026-12", [{ categoryId: P, limitPaise: 0 }]);
  await expect(
    updateConfig((c) => c.expense.categories.shift()),
  ).rejects.toThrow(/referenced/);
  await updateConfig((c) => {
    const p = c.expense.categories[0];
    p.previousNames.push(p.name);
    p.name = "Meals";
    p.active = false;
  });
  const s = await month();
  expect(s.parents[0]).toMatchObject({ id: P, name: "Meals", active: false });
  expect(s.budget.allocations[0]).toMatchObject({
    categoryId: P,
    categoryLabel: "Food & drinks",
    limitPaise: "0",
  });
  await write({
    operation: "update",
    id: b.id,
    revision: b.revision,
    allocations: [{ categoryId: P, limitPaise: 1000 }],
  });
  await expect(
    write({
      month: "2026-11-01",
      allocations: [{ categoryId: P, limitPaise: 0 }],
    }),
  ).rejects.toThrow(/Archived/);
  const usage = (
    await asUser(A, () =>
      db.query<{ data: Record<string, number> }>(
        "select public.finance_usage() data",
      ),
    )
  ).rows[0].data;
  expect(usage[`budgetparent:${P}`]).toBe(1);
});
test("P7 budget past-month acknowledgement required at SQL mutation time for create/update/delete", async () => {
  await expect(
    write({ month: "1900-01-01", confirmPast: false }),
  ).rejects.toThrow(/Confirm past/);
  const b = await create("1900-01");
  await expect(
    write({
      operation: "update",
      id: b.id,
      revision: b.revision,
      confirmPast: false,
    }),
  ).rejects.toThrow(/Confirm past/);
  await expect(
    write({
      operation: "delete",
      id: b.id,
      revision: b.revision,
      confirmPast: false,
    }),
  ).rejects.toThrow(/Confirm past/);
});
test("P7 budget copy is limits-only, confirmed and atomic with archived exclusions and source/target fences", async () => {
  const source = await create("2026-11", [
    { categoryId: P, limitPaise: 40000 },
    { categoryId: Q, limitPaise: 30000 },
  ]);
  await updateConfig((c) => (c.expense.categories[1].active = false));
  await expect(
    write({
      operation: "copy",
      sourceId: source.id,
      sourceRevision: source.revision,
    }),
  ).rejects.toThrow(/Acknowledge/);
  expect((await month()).budget).toBeNull();
  await write({
    operation: "copy",
    sourceId: source.id,
    sourceRevision: source.revision,
    excluded: true,
  });
  const target = (await month()).budget;
  expect(target.limitPaise).toBe("100000");
  expect(target.allocations).toHaveLength(1);
  expect(target.allocations[0].categoryId).toBe(P);
  await expect(
    write({
      operation: "copy",
      id: target.id,
      revision: target.revision,
      sourceId: source.id,
      sourceRevision: source.revision,
      excluded: true,
    }),
  ).rejects.toThrow(/Confirm replacement/);
  await expect(
    write({
      operation: "copy",
      id: target.id,
      revision: target.revision,
      sourceId: source.id,
      sourceRevision: source.revision - 1,
      excluded: true,
      replace: true,
    }),
  ).rejects.toThrow(/Source changed/);
  await write({
    operation: "copy",
    id: target.id,
    revision: target.revision,
    sourceId: source.id,
    sourceRevision: source.revision,
    excluded: true,
    replace: true,
  });
  expect((await month()).budget.id).toBe(target.id);
  expect(
    (await db.query("select * from public.finance_transactions")).rows,
  ).toHaveLength(0);
  expect((await month("2026-11")).budget).toEqual(source);
});
test("P7 budget read covers all expenses beyond paging, children once, income excluded, unmapped explicit", async () => {
  await asUser(A, () =>
    db.exec(
      `insert into public.finance_transactions(title,type,amount,category,date,method,contract_version,category_id) select 'Expense record','expense',101,'Food & drinks','2026-12-07','UPI',2,'${P}' from generate_series(1,40);insert into public.finance_transactions(title,type,amount,category,date,method,contract_version) values('Income entry','income',999999,'Salary','2026-12-07','UPI',2);`,
    ),
  );
  const read = await month();
  expect(read.spending.spentPaise).toBe("4040");
  expect(read.spending.categories).toEqual([
    { categoryId: P, spentPaise: "4040" },
  ]);
  expect(read.budget).toBeNull();
});
test("P7 budget canonical revision-2 upgrade and replay preserve existing taxonomy; injected failure rolls back tables/ledger", async () => {
  await db.close();
  db = new PGlite();
  await bootstrap();
  await db.exec(schemaAtRevision(sql, 2));
  await seed();
  const before = await config();
  await expect(
    db.exec(
      sql.replace(
        "-- Append future complete versioned steps ABOVE",
        () =>
          "do $$begin raise exception 'rollback probe';end$$;\n-- Append future complete versioned steps ABOVE",
      ),
    ),
  ).rejects.toThrow(/rollback probe/);
  await db.exec("rollback");
  expect(
    (await db.query("select to_regclass('public.finance_budgets') x")).rows,
  ).toEqual([{ x: null }]);
  expect(
    (
      await db.query(
        "select max(revision) n from finance_private.schema_versions",
      )
    ).rows,
  ).toEqual([{ n: 2 }]);
  await db.exec(sql);
  expect(await config()).toEqual(before);
  const b = await create();
  await db.exec(sql);
  expect((await month()).budget).toEqual(b);
});
