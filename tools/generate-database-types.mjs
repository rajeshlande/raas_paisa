// Local stack only. Never adds --remote or accepts a project reference.
import { spawnSync } from "node:child_process";
import { readFile, writeFile, rename, rm } from "node:fs/promises";
import { format } from "prettier";
const check = process.argv.slice(2);
if (check.some((arg) => arg !== "--check") || check.length > 1)
  throw new Error(
    "Only --check is accepted. This tool targets the local stack only.",
  );
const result = spawnSync(
  "npx",
  [
    "--no-install",
    "supabase",
    "gen",
    "types",
    "--lang",
    "typescript",
    "--schema",
    "public",
  ],
  { encoding: "utf8" },
);
const required = [
  "finance_transactions",
  "finance_configuration",
  "finance_budgets",
  "finance_budget_allocations",
  "finance_wealth_items",
  "finance_wealth_observations",
  "finance_write_budget",
  "finance_write_wealth",
  "finance_loans",
  "finance_loan_repayments",
  "finance_write_loan",
  "finance_loans_list",
  "finance_loan_detail",
];
if (
  result.status !== 0 ||
  !result.stdout?.includes("export type Database") ||
  required.some((name) => !result.stdout.includes(name))
) {
  process.stderr.write(
    "Local type generation failed or the application schema is incomplete; existing contract was not changed.\n",
  );
  process.exitCode = 1;
} else {
  const aliases =
    '\nexport type TransactionRow = Database["public"]["Tables"]["finance_transactions"]["Row"];\nexport type ConfigurationRow = Database["public"]["Tables"]["finance_configuration"]["Row"];\n';
  const output = await format(
    "// Generated from the local Supabase stack. Review and typecheck before committing.\n" +
      result.stdout +
      aliases,
    { parser: "typescript", printWidth: 80 },
  );
  const path = "lib/supabase/database.types.ts";
  if (check.length) {
    if ((await readFile(path, "utf8")) !== output) {
      console.error(
        "Generated local database types differ. Regenerate and review the diff.",
      );
      process.exitCode = 1;
    } else
      console.log("Generated local database types match the installed schema.");
  } else {
    const temporary = `${path}.${process.pid}.tmp`;
    try {
      await writeFile(temporary, output, { flag: "wx" });
      await rename(temporary, path);
    } finally {
      await rm(temporary, { force: true });
    }
    console.log(
      "Updated the local database type contract. Run npm run typecheck.",
    );
  }
}
