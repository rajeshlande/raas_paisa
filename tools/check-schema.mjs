import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseVersion } from "./release.mjs";

/** Validate the single canonical SQL file without contacting a database. */
export function checkSchema(sql) {
  const version = sql.match(/^-- Schema-Version: (.+)$/m)?.[1];
  const revision = Number(sql.match(/^-- Schema-Revision: (\d+)$/m)?.[1]);
  parseVersion(version);
  if (!Number.isSafeInteger(revision) || revision < 1)
    throw new Error("Missing valid schema revision.");
  const blocks = [
    ...sql.matchAll(
      /^-- BEGIN SCHEMA STEP (\d+) VERSION ([^\n]+)\n([\s\S]*?)^-- END SCHEMA STEP \1$/gm,
    ),
  ];
  if (blocks.length !== revision)
    throw new Error(
      "Schema steps must be complete and consecutive from revision 1.",
    );
  let last = [-1, -1, -1];
  const steps = blocks.map((block, index) => {
    const n = index + 1,
      stepVersion = block[2],
      parts = parseVersion(stepVersion),
      wrapper = block[3];
    if (Number(block[1]) !== n)
      throw new Error("Schema steps must be ordered and consecutive.");
    const firstDiff = parts.findIndex((value, i) => value !== last[i]);
    if (firstDiff < 0 || parts[firstDiff] < last[firstDiff])
      throw new Error("Schema versions must increase with every step.");
    last = parts;
    const delimiter = `$raas_sql_${n}$`;
    const chunks = wrapper.split(delimiter);
    if (chunks.length !== 3)
      throw new Error(
        `Step ${n}: expected one uniquely dollar-quoted SQL payload.`,
      );
    const payload = chunks[1],
      checksum = createHash("sha256").update(payload, "utf8").digest("hex");
    const recorded = wrapper.match(
      /expected_checksum constant text := '([0-9a-f]{64})';/,
    )?.[1];
    if (
      recorded !== checksum ||
      !wrapper.includes(
        `-- Immutable once applied. Payload SHA-256: ${checksum}`,
      )
    )
      throw new Error(
        `Step ${n}: checksum mismatch. Applied payloads are immutable; append a new step.`,
      );
    if (
      !wrapper.includes(`where revision = ${n};`) ||
      !wrapper.includes(`installed.version <> '${stepVersion}'`) ||
      !wrapper.includes(`values(${n},'${stepVersion}',actual_checksum)`)
    )
      throw new Error(
        `Step ${n}: version ledger references do not agree with its metadata.`,
      );
    if (/\b(?:commit|rollback)\s*;/i.test(payload))
      throw new Error(
        `Step ${n}: payloads cannot commit/roll back the enclosing installation.`,
      );
    return { revision: n, version: stepVersion, checksum, payload };
  });
  if (steps.at(-1).version !== version)
    throw new Error("Schema header must name the latest step version.");
  if (
    !sql.includes(`where revision > ${revision})`) ||
    !sql.includes(`schema_versions) <> ${revision}`) ||
    !sql.includes(`where revision=${revision} and version='${version}'`)
  )
    throw new Error(
      "Update the file-version guard and final verification with the schema header.",
    );
  if (
    !sql.includes("pg_advisory_xact_lock(") ||
    !sql.includes(
      "alter table finance_private.schema_versions force row level security;",
    ) ||
    !sql.includes(
      "revoke all on finance_private.schema_versions from public, anon, authenticated;",
    )
  )
    throw new Error(
      "Missing installer serialization or administrator-only version-ledger controls.",
    );
  if (!/^begin;$/m.test(sql) || !/^commit;$/m.test(sql))
    throw new Error("Canonical schema must apply in an explicit transaction.");
  return { version, revision, steps };
}
export async function main(root = process.cwd()) {
  const result = checkSchema(
    await readFile(path.join(root, "supabase/schema.sql"), "utf8"),
  );
  const migrations = await readdir(path.join(root, "supabase/migrations"));
  if (migrations.some((file) => file.endsWith(".sql")))
    throw new Error(
      "Active CLI SQL migrations would compete with schema.sql. Keep historical files in supabase/archive instead.",
    );
  const config = await readFile(
    path.join(root, "supabase/config.jsonc"),
    "utf8",
  );
  if (!/"migrations"\s*:\s*\{[\s\S]*?"enabled"\s*:\s*false/.test(config))
    throw new Error(
      "CLI migrations must remain disabled for the single-file schema workflow.",
    );
  console.log(
    `Canonical schema valid: v${result.version}, revision ${result.revision}, ${result.steps.length} checksummed step(s).`,
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main().catch((error) => {
    console.error(`Schema check failed: ${error.message}`);
    process.exitCode = 1;
  });
}
