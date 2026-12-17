/** Derive an older canonical installer in memory for upgrade fixtures; never a maintained SQL source. */
export function schemaAtRevision(sql: string, revision: number) {
  const latest = Number(sql.match(/^-- Schema-Revision: (\d+)$/m)?.[1]),
    current = sql.match(/^-- Schema-Version: (.+)$/m)?.[1];
  const version = sql.match(
    new RegExp(`-- BEGIN SCHEMA STEP ${revision} VERSION ([^\\n]+)`),
  )?.[1];
  if (!version || !current || revision > latest)
    throw new Error("Unknown canonical revision");
  return sql
    .replace(
      /^-- BEGIN SCHEMA STEP (\d+) VERSION [^\n]+\n[\s\S]*?^-- END SCHEMA STEP \1\n/gm,
      (block, n) => (Number(n) > revision ? "" : block),
    )
    .replace(/^-- Schema-Version: .+$/m, `-- Schema-Version: ${version}`)
    .replace(/^-- Schema-Revision: \d+$/m, `-- Schema-Revision: ${revision}`)
    .replace(`where revision > ${latest})`, `where revision > ${revision})`)
    .replace(`schema_versions) <> ${latest}`, `schema_versions) <> ${revision}`)
    .replace(
      `where revision=${latest} and version='${current}'`,
      `where revision=${revision} and version='${version}'`,
    );
}
