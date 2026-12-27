import { test } from "node:test";
import ts from "typescript";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { validateWorkerConfig, checkDeployment } from "../check-deployment.mjs";
import { deploymentRequest } from "../deploy-cloudflare.mjs";
const config = ts.parseConfigFileTextToJson(
  "wrangler.jsonc",
  await readFile("wrangler.jsonc", "utf8"),
).config;
// Synthetic strings for pure validation only; never passed to a provider.
const env = {
  DEPLOYMENT_APPROVED: "true",
  CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
  CLOUDFLARE_API_TOKEN: "synthetic-unit-test-only",
};
test("repository deployment policy passes for current files", async () => {
  assert.equal((await checkDeployment()).hostedVerified, false);
});
test("private routes must pass through the worker and dashboard vars survive", () => {
  for (const mutate of [
    (c) => (c.assets.run_worker_first = []),
    (c) => (c.keep_vars = false),
    (c) => (c.observability.redact_query_string = false),
  ]) {
    const c = structuredClone(config);
    mutate(c);
    assert.throws(() => validateWorkerConfig(c));
  }
});
test("separate targets and exact self-reference bindings are required", () => {
  for (const mutate of [
    (c) => (c.env.staging.name = c.env.production.name),
    (c) => (c.env.staging.services[0].service = "wrong-worker"),
  ]) {
    const c = structuredClone(config);
    mutate(c);
    assert.throws(() => validateWorkerConfig(c));
  }
});
test("runtime account settings cannot be committed in Wrangler vars", () => {
  const c = structuredClone(config);
  c.env.staging.vars = { SUPABASE_PUBLISHABLE_KEY: "not-allowed-here" };
  assert.throws(() => validateWorkerConfig(c));
});
test("deployment has no implicit target and rejects unknown flags", () => {
  for (const args of [
    [],
    ["--confirm"],
    ["--env", "production"],
    ["--env", "other", "--confirm"],
    ["--env", "staging", "--confirm", "--remote"],
  ])
    assert.throws(() => deploymentRequest(args, env));
});
test("deployment requires explicit owner approval and credentials", () => {
  for (const key of [
    "DEPLOYMENT_APPROVED",
    "CLOUDFLARE_ACCOUNT_ID",
    "CLOUDFLARE_API_TOKEN",
  ]) {
    const e = { ...env };
    delete e[key];
    assert.throws(() =>
      deploymentRequest(["--env", "staging", "--confirm"], e),
    );
  }
});
test("staging preflight accepts explicit approval without certifying production", () => {
  assert.equal(
    deploymentRequest(["--env", "staging", "--confirm"], env),
    "staging",
  );
});
test("production additionally requires owner-reviewed release gates", () => {
  assert.throws(() =>
    deploymentRequest(["--env", "production", "--confirm"], env),
  );
  assert.equal(
    deploymentRequest(["--env", "production", "--confirm"], {
      ...env,
      RELEASE_GATES_APPROVED: "true",
    }),
    "production",
  );
});

test("generated reports stay outside Git while CI retains downloadable artifacts", async () => {
  const ignore = await readFile(".gitignore", "utf8"),
    workflow = await readFile(".github/workflows/quality.yml", "utf8");
  assert.ok(ignore.split("\n").includes("/reports/"));
  for (const value of [
    "name: quality-reports",
    "name: worker-smoke-report",
    "reports/",
    "reports/cloudflare-smoke.json",
  ])
    assert.ok(workflow.includes(value));
  assert.equal((workflow.match(/retention-days: 14/g) ?? []).length, 3);
});

test("generated screenshots stay outside Git but remain available as CI artifacts", async () => {
  const ignore = await readFile(".gitignore", "utf8"),
    workflow = await readFile(".github/workflows/quality.yml", "utf8");
  assert.ok(ignore.split("\n").includes("/screenshots/"));
  assert.match(workflow, /path: \|[\s\S]*?screenshots\//);
});

test("quality jobs retain minifier/Edge build gates and configured local Worker smoke", async () => {
  const workflow = await readFile(".github/workflows/quality.yml", "utf8");
  assert.match(workflow, /npm run build\n\s+- run: npm run test:build-safety/);
  assert.match(
    workflow,
    /npm run build:cloudflare -- --env staging\n\s+- run: npm run test:build-safety/,
  );
  assert.match(
    workflow,
    /npm run test:worker\n\s+- run: npm run test:worker:account/,
  );
  assert.match(workflow, /reports\/p8-remediation\/worker-account\.json/);
});

test("dependency updates stay manual without scheduled Dependabot configuration", async () => {
  for (const file of [".github/dependabot.yml", ".github/dependabot.yaml"])
    await assert.rejects(access(file), { code: "ENOENT" });
  const policy = await readFile("SECURITY.md", "utf8");
  assert.match(policy, /Dependency updates are owner-reviewed and manual/);
  assert.match(policy, /Keep vulnerability alerts available for manual review/);
});
