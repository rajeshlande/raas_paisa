import { databaseTest } from "./database-worker";
import { expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import {
  DEFAULT_CONFIGURATION,
  changeConfiguration,
} from "../lib/configuration";
const test = databaseTest("backend-database.spec");
const A = "11111111-1111-4111-8111-111111111111",
  B = "22222222-2222-4222-8222-222222222222";
let db: PGlite;
async function asUser<T>(user: string | null, action: () => Promise<T>) {
  await db.exec(`set role ${user ? "authenticated" : "anon"};`);
  await db.query(`select set_config('request.jwt.claim.sub',$1,false)`, [
    user || "",
  ]);
  try {
    return await action();
  } finally {
    await db.exec("reset role;");
  }
}
async function config(user: string) {
  await asUser(user, () =>
    db.query(
      "insert into public.finance_configuration(user_id,configuration) values($1,$2)",
      [user, JSON.stringify(DEFAULT_CONFIGURATION)],
    ),
  );
}
async function insert(
  user: string,
  id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  overrides: {
    category?: string;
    type?: string;
    amount?: number;
    date?: string;
    method?: string;
  } = {},
) {
  return asUser(user, () =>
    db.query(
      `insert into public.finance_transactions(id,user_id,title,type,amount,category,date,method,note) values($1,$2,'Test entry',$3,$4,$5,$6,$7,'Note') returning *`,
      [
        id,
        user,
        overrides.type || "expense",
        overrides.amount ?? 12345,
        overrides.category || "Shopping",
        overrides.date || "2026-12-07",
        overrides.method || "UPI",
      ],
    ),
  );
}
test.beforeEach(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated; insert into auth.users values('${A}'),('${B}');`,
  );
  await db.exec(await readFile("supabase/schema.sql", "utf8"));
  await config(A);
  await config(B);
});
test.afterEach(async () => {
  await db?.close();
});
test("database RLS denies anonymous access and isolates two account owners", async () => {
  await insert(A);
  await insert(B, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  const own = await asUser(A, () =>
    db.query<{ user_id: string }>("select * from public.finance_transactions"),
  );
  expect(own.rows).toHaveLength(1);
  expect(own.rows[0].user_id).toBe(A);
  await expect(
    asUser(null, () => db.query("select * from public.finance_transactions")),
  ).rejects.toThrow();
  const hidden = await asUser(B, () =>
    db.query(
      `update public.finance_transactions set title='Changed' where user_id=$1 returning id`,
      [A],
    ),
  );
  expect(hidden.rows).toHaveLength(0);
  const deleted = await asUser(B, () =>
    db.query(
      "delete from public.finance_transactions where user_id=$1 returning id",
      [A],
    ),
  );
  expect(deleted.rows).toHaveLength(0);
  const cfg = await asUser(A, () =>
    db.query<{ user_id: string }>(
      "select user_id from public.finance_configuration",
    ),
  );
  expect(cfg.rows.map((x) => x.user_id)).toEqual([A]);
});
test("database forbids owner reassignment and cross-account writes", async () => {
  await insert(A);
  await expect(
    asUser(A, () =>
      db.query("update public.finance_transactions set user_id=$1", [B]),
    ),
  ).rejects.toThrow();
  await expect(
    asUser(A, () =>
      db.query(
        `insert into public.finance_transactions(user_id,title,type,amount,category,date,method) values($1,'Foreign','expense',100,'Shopping','2026-12-07','UPI')`,
        [B],
      ),
    ),
  ).rejects.toThrow();
  await expect(
    asUser(A, () =>
      db.query("update public.finance_configuration set user_id=$1", [B]),
    ),
  ).rejects.toThrow();
  await expect(
    asUser(A, () => db.query("delete from public.finance_configuration")),
  ).rejects.toThrow();
});
test("database validates positive paise, real dates, categories and payment type", async () => {
  for (const overrides of [
    { amount: 0 },
    { amount: -1 },
    { amount: 10000000000 },
    { date: "2026-02-30" },
    { date: "2101-01-01" },
    { category: "Salary" },
    { category: "Not configured" },
    { method: "Not configured" },
  ])
    await expect(insert(A, undefined, overrides)).rejects.toThrow();
  const changed = changeConfiguration(
    DEFAULT_CONFIGURATION,
    {
      type: "income",
      kind: "methods",
      action: "add",
      name: "Income-only method",
    },
    [],
  );
  await asUser(A, () =>
    db.query(
      "update public.finance_configuration set configuration=$1 where user_id=$2",
      [JSON.stringify(changed), A],
    ),
  );
  await expect(
    insert(A, undefined, { method: "Income-only method" }),
  ).rejects.toThrow();
  await insert(A, "cccccccc-cccc-4ccc-8ccc-cccccccccccc", {
    type: "income",
    category: "Salary",
    method: "Income-only method",
  });
  const valid = await insert(A);
  expect(Number((valid.rows[0] as { amount: number }).amount)).toBe(12345);
});
test("database preserves historical labels and prevents deleting used configuration", async () => {
  await insert(A);
  const entry = DEFAULT_CONFIGURATION.expense.categories.find(
    (x) => x.name === "Shopping",
  )!;
  const renamed = changeConfiguration(
    DEFAULT_CONFIGURATION,
    {
      type: "expense",
      kind: "categories",
      action: "rename",
      id: entry.id,
      name: "Purchases",
    },
    [],
  );
  await asUser(A, () =>
    db.query(
      "update public.finance_configuration set configuration=$1 where user_id=$2",
      [JSON.stringify(renamed), A],
    ),
  );
  await asUser(A, () =>
    db.query(
      `update public.finance_transactions set title='Historic edit' where user_id=$1`,
      [A],
    ),
  );
  await expect(
    insert(A, "cccccccc-cccc-4ccc-8ccc-cccccccccccc"),
  ).rejects.toThrow();
  const removed = structuredClone(renamed);
  removed.expense.categories = removed.expense.categories.filter(
    (x) => x.id !== entry.id,
  );
  await expect(
    asUser(A, () =>
      db.query(
        "update public.finance_configuration set configuration=$1 where user_id=$2",
        [JSON.stringify(removed), A],
      ),
    ),
  ).rejects.toThrow();
  const noHistory = structuredClone(renamed);
  noHistory.expense.categories.find((x) => x.id === entry.id)!.previousNames =
    [];
  await expect(
    asUser(A, () =>
      db.query(
        "update public.finance_configuration set configuration=$1 where user_id=$2",
        [JSON.stringify(noHistory), A],
      ),
    ),
  ).rejects.toThrow();
});
test("database rejects malformed configuration, duplicate names and empty active lists", async () => {
  const duplicate = structuredClone(DEFAULT_CONFIGURATION);
  duplicate.expense.categories[1].name = duplicate.expense.categories[0].name;
  const inactive = structuredClone(DEFAULT_CONFIGURATION);
  inactive.income.methods.forEach((x) => (x.active = false));
  for (const config of [null, {}, [], duplicate, inactive])
    await expect(
      asUser(A, () =>
        db.query(
          "update public.finance_configuration set configuration=$1 where user_id=$2",
          [JSON.stringify(config), A],
        ),
      ),
    ).rejects.toThrow();
});
test("database revisions reject stale writes and summaries stay owner-scoped", async () => {
  const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  await insert(A, id, { amount: 5000 });
  await insert(B, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", { amount: 999999 });
  const updated = await asUser(A, () =>
    db.query<{ revision: number }>(
      `update public.finance_transactions set amount=6000,revision=999 where id=$1 and revision=1 returning revision`,
      [id],
    ),
  );
  expect(updated.rows[0].revision).toBe(2);
  const stale = await asUser(A, () =>
    db.query(
      `update public.finance_transactions set amount=7000 where id=$1 and revision=1 returning id`,
      [id],
    ),
  );
  expect(stale.rows).toHaveLength(0);
  const deleted = await asUser(A, () =>
    db.query(
      "delete from public.finance_transactions where id=$1 and revision=1 returning id",
      [id],
    ),
  );
  expect(deleted.rows).toHaveLength(0);
  const summary = await asUser(A, () =>
    db.query<{ value: { income: string; expense: string; balance: string } }>(
      `select public.finance_summary('2026-12-01') as value`,
    ),
  );
  expect(summary.rows[0].value).toEqual({
    income: "0",
    expense: "6000",
    balance: "-6000",
  });
  await expect(
    asUser(null, () => db.query(`select public.finance_summary('2026-12-01')`)),
  ).rejects.toThrow();
});
