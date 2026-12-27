import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
const tool = resolve("tools/generate-database-types.mjs");
const fixture =
  "export type Database={public:{Tables:{finance_transactions:{Row:{id:string}};finance_configuration:{Row:{}};finance_budgets:{};finance_budget_allocations:{};finance_wealth_items:{};finance_wealth_observations:{};finance_loans:{};finance_loan_repayments:{}};Functions:{finance_write_budget:{};finance_write_wealth:{};finance_write_loan:{};finance_loans_list:{};finance_loan_detail:{}}}}";
async function sandbox(action) {
  const root = await mkdtemp(join(tmpdir(), "raas-types-"));
  try {
    await mkdir(join(root, "bin"));
    await mkdir(join(root, "lib/supabase"), { recursive: true });
    await writeFile(
      join(root, "bin/npx"),
      '#!/usr/bin/env node\nprocess.stdout.write(process.env.TYPEGEN_OUTPUT||"");process.exitCode=Number(process.env.TYPEGEN_EXIT||0);\n',
      { mode: 0o755 },
    );
    const file = join(root, "lib/supabase/database.types.ts");
    await writeFile(file, "retained contract\n");
    const run = (args = [], env = {}) =>
      spawnSync(process.execPath, [tool, ...args], {
        cwd: root,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: join(root, "bin") + ":" + process.env.PATH,
          TYPEGEN_OUTPUT: fixture,
          ...env,
        },
      });
    await action({ root, file, run });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
test("typegen writes formatted generated output with retained row aliases", () =>
  sandbox(async ({ file, run }) => {
    const r = run();
    assert.equal(r.status, 0, r.stderr);
    const text = await readFile(file, "utf8");
    assert.match(text, /Generated from the local Supabase stack/);
    assert.match(text, /export type TransactionRow/);
    assert.match(text, /export type ConfigurationRow/);
    assert.match(text, /finance_write_wealth/);
  }));
test("typegen --check matches generated output without rewriting bytes", () =>
  sandbox(async ({ file, run }) => {
    assert.equal(run().status, 0);
    const before = await readFile(file, "utf8");
    assert.equal(run(["--check"]).status, 0);
    assert.equal(await readFile(file, "utf8"), before);
  }));
test("typegen --check rejects drift without overwriting the existing contract", () =>
  sandbox(async ({ file, run }) => {
    assert.equal(run(["--check"]).status, 1);
    assert.equal(await readFile(file, "utf8"), "retained contract\n");
  }));
test("failed typegen cannot replace the retained contract", () =>
  sandbox(async ({ file, run }) => {
    assert.equal(run([], { TYPEGEN_EXIT: "1" }).status, 1);
    assert.equal(await readFile(file, "utf8"), "retained contract\n");
  }));
test("empty or incomplete local schema cannot replace the retained contract", () =>
  sandbox(async ({ file, run }) => {
    for (const output of ["", "export type Database = {}"]) {
      assert.equal(run([], { TYPEGEN_OUTPUT: output }).status, 1);
      assert.equal(await readFile(file, "utf8"), "retained contract\n");
    }
  }));
test("typegen rejects remote and unknown arguments before generation", () =>
  sandbox(async ({ file, run }) => {
    for (const arg of ["--remote", "--project-id=x", "--check --check"])
      assert.notEqual(run(arg.split(" ")).status, 0);
    assert.equal(await readFile(file, "utf8"), "retained contract\n");
  }));
