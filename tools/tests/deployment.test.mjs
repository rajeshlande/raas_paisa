import { test } from "node:test";
import ts from "typescript";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import {
  validateDeploymentWorkflows,
  validateWorkerConfig,
  checkDeployment,
} from "../check-deployment.mjs";
import {
  deploymentRequest,
  sourceRevisionRequest,
  assertSourceRevision,
} from "../deploy-cloudflare.mjs";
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

test("CI source revision cannot be omitted, malformed or unbound to its repository", () => {
  const source = {
    GITHUB_ACTIONS: "true",
    DEPLOY_SOURCE_SHA: "a".repeat(40),
    GITHUB_REPOSITORY: "owner/project",
    DEPLOY_DEFAULT_BRANCH: "main",
    GH_TOKEN: "synthetic-read-only-test",
  };
  const valid = sourceRevisionRequest(source);
  assert.equal(valid.sha, source.DEPLOY_SOURCE_SHA);
  for (const key of [
    "DEPLOY_SOURCE_SHA",
    "GITHUB_REPOSITORY",
    "DEPLOY_DEFAULT_BRANCH",
    "GH_TOKEN",
  ]) {
    const bad = { ...source };
    delete bad[key];
    assert.throws(() => sourceRevisionRequest(bad));
  }
  for (const branch of [
    "../main",
    "main//other",
    "main/",
    "-main",
    "main\nother",
  ])
    assert.throws(() =>
      sourceRevisionRequest({ ...source, DEPLOY_DEFAULT_BRANCH: branch }),
    );
  assert.equal(sourceRevisionRequest({}), null);
});
test("deployment source must match both local checkout and current default branch", () => {
  const source = { sha: "a".repeat(40) };
  assert.doesNotThrow(() =>
    assertSourceRevision(source, source.sha, source.sha),
  );
  assert.throws(
    () => assertSourceRevision(source, "b".repeat(40), source.sha),
    /Checkout differs/,
  );
  assert.throws(
    () => assertSourceRevision(source, source.sha, "b".repeat(40)),
    /advanced/,
  );
  assert.throws(() => assertSourceRevision(source, source.sha, ""));
});
test("automatic deployment policy rejects missing gates, PR triggers and unpinned source", async () => {
  const manual = await readFile(".github/workflows/deploy.yml", "utf8");
  const quality = await readFile(".github/workflows/quality.yml", "utf8");
  assert.doesNotThrow(() => validateDeploymentWorkflows(manual, quality));
  for (const [from, to] of [
    ["  push:", "  workflow_dispatch:"],
    ["needs: [chromium, worker, mobile-webkit]", "needs: [worker]"],
    ["github.event_name == 'push'", "github.event_name == 'pull_request'"],
    ["github.ref == 'refs/heads/main'", "true"],
    ["environment: production", "environment: staging"],
    ["ref: ${{ github.sha }}", "ref: main"],
    ["cancel-in-progress: false", "cancel-in-progress: true"],
    ["RELEASE_GATES_APPROVED:", "REMOVED_APPROVAL:"],
    ["DEPLOY_SOURCE_SHA:", "REMOVED_SHA:"],
  ]) {
    assert.ok(quality.includes(from), from);
    assert.throws(
      () => validateDeploymentWorkflows(manual, quality.replace(from, to)),
      from,
    );
  }
});

test("all missing production settings are reported together without echoing supplied values", () => {
  const supplied = "synthetic-invalid-account-never-log";
  assert.throws(
    () =>
      deploymentRequest(["--env", "production", "--confirm"], {
        CLOUDFLARE_ACCOUNT_ID: supplied,
      }),
    (error) => {
      for (const name of [
        "DEPLOYMENT_APPROVED",
        "RELEASE_GATES_APPROVED",
        "CLOUDFLARE_ACCOUNT_ID",
        "CLOUDFLARE_API_TOKEN",
      ])
        assert.ok(error.message.includes(name), name);
      assert.ok(error.message.includes("GitHub"));
      assert.ok(!error.message.includes(supplied));
      return true;
    },
  );
});

test("malformed provider tokens fail safely instead of becoming request header values", () => {
  for (const token of [
    " ",
    "synthetic-token\nsecond-line",
    "synthetic-token\rsecond-line",
    "synthetic-token\t",
    "Bearer synthetic-token",
    '"synthetic-token"',
    '{"token":"synthetic-token"}',
    "synthetic-\u0000-token",
    "synthetic-\u007f-token",
    "synthetic-\u0100-token",
  ]) {
    assert.throws(
      () =>
        deploymentRequest(["--env", "staging", "--confirm"], {
          ...env,
          CLOUDFLARE_API_TOKEN: token,
        }),
      (error) => {
        assert.ok(error.message.includes("CLOUDFLARE_API_TOKEN"));
        if (token.trim()) assert.ok(!error.message.includes(token));
        return true;
      },
    );
  }
});

test("single-line token syntax permits common token characters without certifying provider validity", () => {
  assert.equal(
    deploymentRequest(["--env", "staging", "--confirm"], {
      ...env,
      CLOUDFLARE_API_TOKEN: "synthetic.not-real_~+/=-token",
    }),
    "staging",
  );
});
