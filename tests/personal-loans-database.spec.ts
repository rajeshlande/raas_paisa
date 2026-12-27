import { databaseTest } from "./database-worker";
import { expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { DEFAULT_CONFIGURATION } from "../lib/configuration";
import { schemaAtRevision } from "./schema-helper";
const test = databaseTest("personal-loans-database.spec");
const A = "11111111-1111-4111-8111-111111111111",
  B = "22222222-2222-4222-8222-222222222222";
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  PAY = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
let db: PGlite;
const payload = {
  contractVersion: 1,
  id: ID,
  direction: "lent",
  person: "Asha",
  relationship: "family",
  amountPaise: 100000,
  loanDate: "2026-01-01",
  dueDate: "2026-01-02",
  note: "",
};
async function as<T>(who: string | null, fn: () => Promise<T>) {
  await db.exec(`set role ${who ? "authenticated" : "anon"}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    who ?? "",
  ]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}
async function write(
  op: string,
  body: unknown,
  who: string | null = A,
  id = ID,
) {
  return as(who, () =>
    db.query("select public.finance_write_loan($1,$2,$3::jsonb) as value", [
      op,
      id,
      JSON.stringify(body),
    ]),
  );
}
async function detail(who = A) {
  return as(
    who,
    async () =>
      (
        await db.query<{ value: any }>(
          "select public.finance_loan_detail($1,1) as value",
          [ID],
        )
      ).rows[0].value,
  );
}
const repayment = (amountPaise = 25000, revision = 1, id = PAY) => ({
  contractVersion: 1,
  revision,
  id,
  amountPaise,
  date: "2026-01-02",
  note: "Cash received",
});
async function setup(sql: string) {
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;insert into auth.users values('${A}'),('${B}');`,
  );
  await db.exec(sql);
  for (const user of [A, B])
    await as(user, () =>
      db.query(
        "insert into public.finance_configuration(configuration) values($1)",
        [JSON.stringify(DEFAULT_CONFIGURATION)],
      ),
    );
}
test.beforeEach(async () =>
  setup(await readFile("supabase/schema.sql", "utf8")),
);
test.afterEach(async () => db?.close());
test("loans track exact partial repayments, settlement and retained void history without finance side effects", async () => {
  await write("create", payload);
  await write("repay", repayment());
  expect((await detail()).loan).toMatchObject({
    amountPaise: "100000",
    repaidPaise: "25000",
    outstandingPaise: "75000",
    status: "overdue",
    revision: 2,
  });
  await write(
    "repay",
    repayment(75000, 2, "cccccccc-cccc-4ccc-8ccc-cccccccccccc"),
  );
  expect((await detail()).loan).toMatchObject({
    outstandingPaise: "0",
    status: "settled",
    revision: 3,
  });
  await write("void", {
    contractVersion: 1,
    revision: 3,
    repaymentId: PAY,
    reason: "Entered twice",
  });
  const saved = await detail();
  expect(saved.loan.outstandingPaise).toBe("25000");
  expect(saved.repaymentCount).toBe(2);
  expect(saved.repayments.find((p: any) => p.id === PAY).voidReason).toBe(
    "Entered twice",
  );
  for (const table of [
    "finance_transactions",
    "finance_wealth_items",
    "finance_budgets",
  ])
    expect(
      (
        await db.query<{ n: number }>(
          `select count(*)::int n from public.${table}`,
        )
      ).rows[0].n,
    ).toBe(0);
});
test("owner-only RLS/read RPC, constrained writer and denied direct-table DML", async () => {
  await write("create", payload);
  await as(B, async () => {
    expect((await db.query("select * from public.finance_loans")).rows).toEqual(
      [],
    );
    await expect(
      db.query("select public.finance_loan_detail($1,1)", [ID]),
    ).rejects.toThrow(/not found/i);
  });
  await expect(write("repay", repayment(), B)).rejects.toThrow(/not found/i);
  await expect(
    write("create", { ...payload, id: crypto.randomUUID(), user_id: B }),
  ).rejects.toThrow(/fields/i);
  await expect(write("create", payload, null)).rejects.toThrow(
    /permission denied/i,
  );
  await as(A, async () => {
    await expect(
      db.query("update public.finance_loans set amount_paise=1 where id=$1", [
        ID,
      ]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.query("delete from public.finance_loan_repayments"),
    ).rejects.toThrow(/permission denied/);
  });
});
test("stale, duplicate, overpaid and pre-loan repayments fail atomically", async () => {
  await write("create", payload);
  await write("repay", repayment());
  for (const p of [
    repayment(1, 1, crypto.randomUUID()),
    repayment(75001, 2, crypto.randomUUID()),
    { ...repayment(1, 2, crypto.randomUUID()), date: "2025-12-31" },
    repayment(1, 2),
  ])
    await expect(write("repay", p)).rejects.toThrow();
  expect((await detail()).loan).toMatchObject({
    outstandingPaise: "75000",
    revision: 2,
  });
  expect((await detail()).repaymentCount).toBe(1);
});
test("loan edits preserve repaid floor, earliest repayment date and immutable direction", async () => {
  await write("create", payload);
  await write("repay", repayment());
  const { id, direction, ...edit } = payload;
  expect(id).toBe(ID);
  expect(direction).toBe("lent");
  for (const changes of [
    { amountPaise: 24999 },
    { loanDate: "2026-01-03", dueDate: null },
    { direction: "borrowed" },
  ])
    await expect(
      write("update", { ...edit, revision: 2, ...changes }),
    ).rejects.toThrow();
  await write("update", {
    ...edit,
    revision: 2,
    person: "Asha revised",
    amountPaise: 200000,
  });
  expect((await detail()).loan).toMatchObject({
    person: "Asha revised",
    outstandingPaise: "175000",
    revision: 3,
  });
});
test("delete requires matching revision and no repayment history, including voided rows", async () => {
  await write("create", payload);
  await expect(
    write("delete", { contractVersion: 1, revision: 2 }),
  ).rejects.toThrow();
  await write("repay", repayment());
  await write("void", {
    contractVersion: 1,
    revision: 2,
    repaymentId: PAY,
    reason: "Mistake",
  });
  await expect(
    write("delete", { contractVersion: 1, revision: 3 }),
  ).rejects.toThrow(/history/i);
  const id = crypto.randomUUID();
  await write("create", { ...payload, id }, A, id);
  await write("delete", { contractVersion: 1, revision: 1 }, A, id);
  expect(
    (await db.query("select id from public.finance_loans where id=$1", [id]))
      .rows,
  ).toEqual([]);
});
test("read totals are owner-wide, bounded, searchable and direction/status filtered", async () => {
  await write("create", payload);
  const id = crypto.randomUUID();
  await write(
    "create",
    {
      ...payload,
      id,
      direction: "borrowed",
      amountPaise: 333,
      person: "Uncle",
      dueDate: null,
    },
    A,
    id,
  );
  const r = await as(A, () =>
    db.query<{ value: any }>(
      "select public.finance_loans_list('borrowed','open','unc',1,null) value",
    ),
  );
  expect(r.rows[0].value.items).toHaveLength(1);
  expect(r.rows[0].value.totals).toMatchObject({
    lentOutstanding: "100000",
    borrowedOutstanding: "333",
    lentOverdue: "100000",
  });
  await as(A, () =>
    expect(
      db.query("select public.finance_loans_list('all','all','',101,null)"),
    ).rejects.toThrow(),
  );
});
test("strict database payloads reject invalid contracts, types, fields and dates", async () => {
  for (const change of [
    { contractVersion: 2 },
    { amountPaise: 0 },
    { amountPaise: 1.01 },
    { amountPaise: "100" },
    { amountPaise: 10000000000 },
    { loanDate: "2100-01-01" },
    { dueDate: "2025-12-31" },
    { person: " " },
    { relationship: "bank" },
    { direction: "income" },
  ])
    await expect(write("create", { ...payload, ...change })).rejects.toThrow();
  expect((await db.query("select * from public.finance_loans")).rows).toEqual(
    [],
  );
});
test("revision4 upgrade and replay preserve old rows and step checksums", async () => {
  await db.close();
  const sql = await readFile("supabase/schema.sql", "utf8");
  await setup(schemaAtRevision(sql, 4));
  await as(A, () =>
    db.exec(
      "insert into public.finance_transactions(title,type,amount,category,date,method) values('Keep me','expense',100,'Shopping','2026-01-01','UPI')",
    ),
  );
  const old = (
    await db.query(
      "select * from finance_private.schema_versions order by revision",
    )
  ).rows;
  await db.exec(sql);
  await write("create", payload);
  const before = await detail();
  await db.exec(sql);
  expect(
    (
      await db.query(
        "select * from finance_private.schema_versions where revision<=4 order by revision",
      )
    ).rows,
  ).toEqual(old);
  expect(await detail()).toEqual(before);
  expect(
    (await db.query("select amount from public.finance_transactions")).rows,
  ).toEqual([{ amount: 100 }]);
});
