import { databaseTest } from "./database-worker";
import { expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
const test = databaseTest("schema-file.spec");
function checkSchema(sql: string) {
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'import{checkSchema}from"./tools/check-schema.mjs";import fs from"node:fs";try{console.log(JSON.stringify(checkSchema(fs.readFileSync(0,"utf8"))))}catch(error){console.error(error.message);process.exitCode=1}',
    ],
    { input: sql, encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(result.stderr);
  return JSON.parse(result.stdout);
}
import { DEFAULT_CONFIGURATION } from "../lib/configuration";
const A = "11111111-1111-4111-8111-111111111111";
let db: PGlite;
let sql: string;
async function setup() {
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;insert into auth.users values('${A}');`,
  );
}
async function seed() {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${A}',false);`,
  );
  await db.query(
    "insert into public.finance_configuration(configuration) values($1)",
    [JSON.stringify(DEFAULT_CONFIGURATION)],
  );
  await db.exec(
    `insert into public.finance_transactions(title,type,amount,category,date,method) values('Keep this entry','expense',12345,'Shopping','2026-12-07','UPI');reset role;`,
  );
}
async function rejectScript(script: string, message: RegExp) {
  await expect(db.exec(script)).rejects.toThrow(message);
  await db.exec("rollback;");
}
test.beforeAll(async () => {
  sql = await readFile("supabase/schema.sql", "utf8");
});
test.afterEach(async () => {
  await db?.close();
});
test("canonical metadata and immutable payload checksum agree; drift fails validation", async () => {
  const parsed = checkSchema(sql);
  expect(parsed.version).toBe("1.4.0");
  expect(parsed.revision).toBe(5);
  expect(parsed.steps).toHaveLength(5);
  expect(
    parsed.steps.slice(0, 3).map((step: { checksum: string }) => step.checksum),
  ).toEqual([
    "ed19f02a2b3e59e7470ff8d0ba5f52436348fcb5f86ac917ce7b8d45f7b84f15",
    "007a039c7032d35ba4fed04ac6dcd94c38cb20e5576686b86b0782442d2ee10c",
    "fe8de8d07f3375978dd09eaf2f9f155b4f4f24dfb8eec7cadd748713f2c457ea",
  ]);
  const legacy = await readFile(
    "supabase/archive/20261216065556_finance_backend.sql",
    "utf8",
  );
  expect(parsed.steps[0].payload).toBe(
    legacy
      .slice(legacy.indexOf("create schema"), legacy.lastIndexOf("commit;"))
      .trim() + "\n",
  );
  expect(() =>
    checkSchema(
      sql.replace("amount bigint not null", "amount numeric not null"),
    ),
  ).toThrow(/checksum/);
  expect(() =>
    checkSchema(
      sql.replace("-- Schema-Version: 1.4.0", "-- Schema-Version: 1.5.0"),
    ),
  ).toThrow(/latest/);
  expect(() =>
    checkSchema(sql.replace("where revision > 5)", "where revision > 6)")),
  ).toThrow(/guard/);
});
test("same file can be rerun without changing entries, revisions or version timestamps", async () => {
  await setup();
  await db.exec(sql);
  await seed();
  const before = await db.query("select * from public.finance_transactions");
  const configuration = await db.query(
    "select * from public.finance_configuration",
  );
  const versions = await db.query(
    "select * from finance_private.schema_versions",
  );
  await db.exec(sql);
  await db.exec(sql);
  expect(
    (await db.query("select * from public.finance_transactions")).rows,
  ).toEqual(before.rows);
  expect(
    (await db.query("select * from public.finance_configuration")).rows,
  ).toEqual(configuration.rows);
  expect(
    (await db.query("select * from finance_private.schema_versions")).rows,
  ).toEqual(versions.rows);
});
test("edited payloads and a mismatched installed checksum fail without rewriting saved data", async () => {
  await setup();
  await db.exec(sql);
  await seed();
  await rejectScript(
    sql.replace("amount bigint not null", "amount numeric not null"),
    /checksum mismatch/,
  );
  await db.exec(
    `update finance_private.schema_versions set checksum=repeat('0',64) where revision=1;`,
  );
  await rejectScript(sql, /differs from this file/);
  expect(
    (await db.query("select amount from public.finance_transactions")).rows,
  ).toEqual([{ amount: 12345 }]);
});
test("newer recorded schema blocks an older file and preserves data", async () => {
  await setup();
  await db.exec(sql);
  await seed();
  await db.exec(
    `insert into finance_private.schema_versions(revision,version,checksum) values(6,'1.5.0',repeat('a',64));`,
  );
  await rejectScript(sql, /newer than this file/);
  expect(
    (
      await db.query(
        "select count(*)::int as n from public.finance_transactions",
      )
    ).rows,
  ).toEqual([{ n: 1 }]);
});
test("fresh install requires Supabase Auth prerequisites and leaves no partial schema on error", async () => {
  db = new PGlite();
  await rejectScript(sql, /prerequisites are missing/);
  expect(
    (
      await db.query(
        `select to_regclass('finance_private.schema_versions') as ledger`,
      )
    ).rows,
  ).toEqual([{ ledger: null }]);
});
test("legacy unversioned application is never silently adopted or reset", async () => {
  await setup();
  await db.exec(
    await readFile(
      "supabase/archive/20261216065556_finance_backend.sql",
      "utf8",
    ),
  );
  await seed();
  await rejectScript(sql, /Unversioned raas paisa objects already exist/);
  expect(
    (await db.query("select amount from public.finance_transactions")).rows,
  ).toEqual([{ amount: 12345 }]);
  expect(
    (
      await db.query(
        `select to_regclass('finance_private.schema_versions') as ledger`,
      )
    ).rows,
  ).toEqual([{ ledger: null }]);
});
test("version ledger cannot be read or forged by anonymous or signed-in API roles", async () => {
  await setup();
  await db.exec(sql);
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role};`);
    await expect(
      db.exec("select * from finance_private.schema_versions"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.exec(
        `insert into finance_private.schema_versions(revision,version,checksum) values(99,'99.0.0',repeat('a',64))`,
      ),
    ).rejects.toThrow(/permission denied/);
    await db.exec("reset role;");
  }
  expect(
    (await db.query("select revision from finance_private.schema_versions"))
      .rows,
  ).toEqual([
    { revision: 1 },
    { revision: 2 },
    { revision: 3 },
    { revision: 4 },
    { revision: 5 },
  ]);
});
test("an appended upgrade step preserves existing rows and a failed upgrade rolls back as a unit", async () => {
  await setup();
  await db.exec(sql);
  await seed();
  const payload =
    "create table finance_private.schema_upgrade_probe(id integer primary key);";
  const checksum = createHash("sha256").update(payload).digest("hex");
  const block = `do $upgrade$ begin if not exists(select 1 from finance_private.schema_versions where revision=6) then execute $payload$${payload}$payload$;insert into finance_private.schema_versions(revision,version,checksum) values(6,'1.5.0','${checksum}');end if;end $upgrade$;\n`;
  const upgraded = sql
    .replace("where revision > 5)", "where revision > 6)")
    .replace("schema_versions) <> 5", "schema_versions) <> 6")
    .replace(
      "where revision=5 and version='1.4.0'",
      "where revision=6 and version='1.5.0'",
    )
    .replace(
      "-- Append future complete versioned steps ABOVE",
      block + "-- Append future complete versioned steps ABOVE",
    );
  await rejectScript(
    upgraded.replace(
      block,
      block +
        `do $fail$ begin raise exception 'Upgrade fixture failure';end $fail$;`,
    ),
    /Upgrade fixture failure/,
  );
  expect(
    (
      await db.query(
        `select to_regclass('finance_private.schema_upgrade_probe') as probe`,
      )
    ).rows,
  ).toEqual([{ probe: null }]);
  expect(
    (
      await db.query(
        "select count(*)::int as n from finance_private.schema_versions",
      )
    ).rows,
  ).toEqual([{ n: 5 }]);
  await db.exec(upgraded);
  expect(
    (await db.query("select amount from public.finance_transactions")).rows,
  ).toEqual([{ amount: 12345 }]);
  expect(
    (
      await db.query(
        "select max(revision) as v from finance_private.schema_versions",
      )
    ).rows,
  ).toEqual([{ v: 6 }]);
  await rejectScript(sql, /newer than this file/);
});
