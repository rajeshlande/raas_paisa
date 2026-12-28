import { test } from "node:test";
import ts from "typescript";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import {
  validateDeploymentWorkflows,
  validateWorkerConfig,
  checkDeployment,
} from "../check-deployment.mjs";
const config = ts.parseConfigFileTextToJson(
  "wrangler.jsonc",
  await readFile("wrangler.jsonc", "utf8"),
).config;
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

test("only the quality-gated main handoff exists, without GitHub builds/uploads or credentials", async () => {
  const quality = await readFile(".github/workflows/quality.yml", "utf8");
  assert.doesNotThrow(() => validateDeploymentWorkflows(quality));
  for (const [from, to] of [
    ["branches: [main]", "branches: ['**']"],
    ["needs: [chromium, worker, mobile-webkit]", "needs: [worker]"],
    ["github.event_name == 'push'", "github.event_name == 'pull_request'"],
    ["github.ref == 'refs/heads/main'", "true"],
    ["environment: production", "environment: staging"],
    ["ref: ${{ github.sha }}", "ref: main"],
    ["cancel-in-progress: false", "cancel-in-progress: true"],
    ["RELEASE_GATES_APPROVED:", "REMOVED_APPROVAL:"],
    ["run: node tools/promote-cloudflare.mjs", "run: npm ci"],
    ["contents: write", "contents: read"],
  ]) {
    assert.ok(quality.includes(from));
    assert.throws(() => validateDeploymentWorkflows(quality.replace(from, to)));
  }
  for (const file of [
    ".github/workflows/deploy.yml",
    "tools/deploy-cloudflare.mjs",
  ])
    await assert.rejects(access(file), { code: "ENOENT" });
});
