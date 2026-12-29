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
  assert.equal((await checkDocs()).indexedGuides, 26);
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

test("deployment guide describes implemented native publishing without custom guard credentials", async () => {
  const { readFile } = await import("node:fs/promises");
  const guide = await readFile("docs/DEPLOYMENT.md", "utf8");
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  const quality = await readFile(".github/workflows/quality.yml", "utf8");
  for (const text of [
    "9785715ac48df963fd6584e04ecda9425ef955bb",
    "npm run cloudflare:build",
    "npm run cloudflare:deploy",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "APP_ORIGIN",
    "does **not** wait",
    ".open-next/worker.js",
    ".open-next/assets",
    "no custom build secrets",
  ])
    assert.ok(guide.includes(text), `Missing deployment explanation: ${text}`);
  assert.equal(
    pkg.scripts["cloudflare:build"],
    "opennextjs-cloudflare build --env production",
  );
  assert.equal(
    pkg.scripts["cloudflare:deploy"],
    "opennextjs-cloudflare deploy --env production",
  );
  assert.doesNotMatch(quality, /promote-production|environment:|secrets\./);
  assert.doesNotMatch(
    guide,
    /Documentation-only update|not yet implemented by this documentation change/,
  );
});

test("deployment guide keeps setup/troubleshooting anchors and no-upload local checks", async () => {
  const { readFile } = await import("node:fs/promises");
  const guide = await readFile("docs/DEPLOYMENT.md", "utf8");
  assert.match(guide, /^## Quick setup: single deployment pipeline$/m);
  assert.match(guide, /^## Toolchain warnings and troubleshooting$/m);
  assert.ok(guide.includes("wrangler deploy --dry-run --env staging"));
  assert.ok(guide.includes("No bundles or shell handoff helpers"));
});
