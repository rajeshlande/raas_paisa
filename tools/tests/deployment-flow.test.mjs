// Native deployment policy fixtures only: no provider requests or uploads.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  copyFile,
  readFile,
  writeFile,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { checkDeployment } from "../check-deployment.mjs";
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "raas-native-policy-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const folder of [".github/workflows", "public", "tools"])
    await mkdir(join(root, folder), { recursive: true });
  for (const file of [
    "wrangler.jsonc",
    ".gitignore",
    "package.json",
    ".github/workflows/quality.yml",
    "public/_headers",
  ])
    await copyFile(file, join(root, file));
  return root;
}
test("native configuration checks need no approval variables, worker tag, provider read token or GitHub token", () => {
  const result = spawnSync(process.execPath, ["tools/check-deployment.mjs"], {
    env: { PATH: process.env.PATH },
    encoding: "utf8",
    timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /hostedVerified: false/);
});
test("a clean source fixture validates without reading hosted settings or contacting a provider", async (t) => {
  assert.equal((await checkDeployment(await fixture(t))).hostedVerified, false);
});
test("a competing GitHub publisher workflow is rejected", async (t) => {
  const root = await fixture(t);
  await writeFile(
    join(root, ".github/workflows/deploy.yml"),
    "name: Unwanted publisher\n",
  );
  await assert.rejects(checkDeployment(root), /competing\/manual/);
});
test("restoring any legacy promotion/native helper is rejected", async (t) => {
  const root = await fixture(t);
  for (const file of [
    "tools/deploy-cloudflare.mjs",
    "tools/promote-cloudflare.mjs",
    "tools/cloudflare-native.mjs",
    "tools/cloudflare-release.mjs",
  ]) {
    await writeFile(join(root, file), "// Synthetic marker; never executed.\n");
    await assert.rejects(checkDeployment(root));
    await rm(join(root, file));
  }
});
test("native script changes cannot introduce an implicit or staging deployment target", async (t) => {
  const root = await fixture(t),
    file = join(root, "package.json");
  const pkg = JSON.parse(await readFile(file, "utf8"));
  for (const script of [
    "opennextjs-cloudflare deploy",
    "opennextjs-cloudflare deploy --env staging",
    "node tools/cloudflare-native.mjs deploy",
  ]) {
    await writeFile(
      file,
      JSON.stringify({
        ...pkg,
        scripts: { ...pkg.scripts, "cloudflare:deploy": script },
      }),
    );
    await assert.rejects(checkDeployment(root));
  }
});
test("runtime values cannot be committed, and private Worker routes cannot be removed", async (t) => {
  const root = await fixture(t),
    file = join(root, "wrangler.jsonc");
  // Parse with the same JSONC reader used by production configuration checks.
  const ts = (await import("typescript")).default;
  const original = ts.parseConfigFileTextToJson(
    "wrangler.jsonc",
    await readFile(file, "utf8"),
  ).config;
  for (const mutate of [
    (c) => {
      c.env.production.vars = {
        SUPABASE_PUBLISHABLE_KEY: "synthetic-not-a-real-key",
      };
    },
    (c) => {
      c.assets.run_worker_first = [];
    },
  ]) {
    const config = structuredClone(original);
    mutate(config);
    await writeFile(file, JSON.stringify(config));
    await assert.rejects(checkDeployment(root));
  }
});
