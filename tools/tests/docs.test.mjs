import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkDocs } from "../check-docs.mjs";
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "raas-docs-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const folder of ["docs", "supabase", ".github"])
    await mkdir(join(root, folder));
  for (const name of ["AGENTS.md", "CHANGELOG.md", "README.md", "SECURITY.md"])
    await writeFile(join(root, name), "# Test\n");
  await writeFile(join(root, "docs/README.md"), "[Guide](GUIDE.md)\n");
  await writeFile(join(root, "docs/GUIDE.md"), "[Root](../README.md)\n");
  return root;
}
test("current repository documentation layout and links pass", async () => {
  assert.equal((await checkDocs()).indexedGuides, 25);
});
test("rebased links work in a clean fixture", async (t) => {
  assert.equal((await checkDocs(await fixture(t))).localLinks, 2);
});
test("unindexed guides are rejected", async (t) => {
  const root = await fixture(t);
  await writeFile(join(root, "docs/HIDDEN.md"), "# Hidden\n");
  await assert.rejects(checkDocs(root), /missing from docs index/);
});
test("root-level guide clutter is rejected", async (t) => {
  const root = await fixture(t);
  await writeFile(join(root, "EXTRA.md"), "# Extra\n");
  await assert.rejects(checkDocs(root));
});
test("broken links and links to ignored evidence are rejected", async (t) => {
  const root = await fixture(t);
  await writeFile(join(root, "docs/GUIDE.md"), "[Missing](missing.md)\n");
  await assert.rejects(checkDocs(root), /ENOENT/);
  await writeFile(
    join(root, "docs/GUIDE.md"),
    "[Report](../reports/file.json)\n",
  );
  await assert.rejects(checkDocs(root), /ignored evidence/);
});

