import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
export function validateWorkerConfig(config) {
  assert.equal(config.main, ".open-next/worker.js");
  assert.equal(config.assets?.directory, ".open-next/assets");
  assert.equal(config.assets?.binding, "ASSETS");
  assert.equal(config.assets?.html_handling, "none");
  assert.equal(config.assets?.not_found_handling, "none");
  assert.ok(config.compatibility_flags?.includes("nodejs_compat"));
  assert.equal(
    config.keep_vars,
    true,
    "Dashboard runtime vars must survive deployment",
  );
  assert.equal(
    config.observability?.redact_query_string,
    true,
    "Auth callback queries must not enter platform request logs",
  );
  for (const route of ["/account", "/account/*", "/api/*"])
    assert.ok(
      config.assets.run_worker_first?.includes(route),
      `Missing private worker-first route: ${route}`,
    );
  for (const [target, settings] of [
    ["default", config],
    ...Object.entries(config.env ?? {}),
  ]) {
    assert.ok(settings.name, `Missing Worker name for ${target}`);
    assert.equal(
      settings.services?.find((s) => s.binding === "WORKER_SELF_REFERENCE")
        ?.service,
      settings.name,
      `Self-reference must match ${target} Worker`,
    );
    for (const key of [
      "SUPABASE_URL",
      "SUPABASE_PUBLISHABLE_KEY",
      "APP_ORIGIN",
    ])
      assert.ok(
        !(key in (settings.vars ?? {})),
        `${key} belongs in owner-configured runtime settings, not committed vars`,
      );
  }
  assert.ok(
    config.env?.staging && config.env?.production,
    "Both deployment targets are required",
  );
  assert.notEqual(
    config.env.staging.name,
    config.env.production.name,
    "Staging must not overwrite production",
  );
  return {
    targets: {
      staging: config.env.staging.name,
      production: config.env.production.name,
    },
    hostedVerified: false,
  };
}
export function validateDeploymentWorkflows(workflow, quality) {
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(
    workflow,
    /^\s+(?:push|pull_request|pull_request_target):/m,
  );
  assert.match(workflow, /needs: \[authorize, quality\]/);
  assert.match(workflow, /contents: read/);
  assert.match(workflow, /environment: \$\{\{ inputs.target \}\}/);
  for (const text of [
    "DEPLOYMENT_APPROVED",
    "RELEASE_GATES_APPROVED",
    "CLOUDFLARE_API_TOKEN",
    "CLOUDFLARE_ACCOUNT_ID",
    "github.event.repository.default_branch",
  ])
    assert.ok(workflow.includes(text), `Missing deployment guard ${text}`);
  assert.match(workflow, /ref: \$\{\{ github\.sha \}\}/);
  assert.match(workflow, /group: cloudflare-deploy-\$\{\{ inputs.target \}\}/);
  assert.match(quality, /^on:\n  push:/m);
  assert.match(quality, /^  pull_request:/m);
  assert.match(quality, /^  workflow_call:/m);
  assert.match(quality, /permissions:\n  contents: read/);
  assert.doesNotMatch(quality, /pull_request_target:/);
  const marker = "\n  deploy-production:\n";
  assert.equal(
    quality.split(marker).length,
    2,
    "Exactly one automatic production job is required",
  );
  const automatic = quality.split(marker)[1];
  assert.match(automatic, /needs: \[chromium, worker, mobile-webkit\]/);
  assert.ok(automatic.includes("github.event_name == 'push'"));
  assert.ok(automatic.includes("github.ref == 'refs/heads/main'"));
  assert.ok(
    automatic.includes("github.event.repository.default_branch == 'main'"),
  );
  assert.match(automatic, /environment: production/);
  assert.match(automatic, /persist-credentials: false/);
  assert.match(automatic, /group: cloudflare-deploy-production/);
  assert.match(automatic, /cancel-in-progress: false/);
  assert.match(automatic, /ref: \$\{\{ github\.sha \}\}/);
  assert.match(
    automatic,
    /npm run deploy:cloudflare -- --env production --confirm/,
  );
  assert.doesNotMatch(automatic, /always\(\)|continue-on-error: true/);
  for (const content of [workflow, automatic])
    for (const required of [
      "DEPLOY_SOURCE_SHA: ${{ github.sha }}",
      "DEPLOY_DEFAULT_BRANCH: ${{ github.event.repository.default_branch }}",
      "GH_TOKEN: ${{ github.token }}",
      "DEPLOYMENT_APPROVED: ${{ vars.DEPLOYMENT_APPROVED }}",
      "RELEASE_GATES_APPROVED: ${{ vars.RELEASE_GATES_APPROVED }}",
      "CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}",
      "CLOUDFLARE_ACCOUNT_ID: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}",
    ])
      assert.ok(
        content.includes(required),
        `Missing deployment guard ${required}`,
      );
}
export async function checkDeployment(root = process.cwd()) {
  const text = await readFile(resolve(root, "wrangler.jsonc"), "utf8");
  const parsed = ts.parseConfigFileTextToJson("wrangler.jsonc", text);
  assert.ok(!parsed.error, "Invalid Wrangler JSONC");
  const result = validateWorkerConfig(parsed.config);
  const ignore = await readFile(resolve(root, ".gitignore"), "utf8");
  for (const pattern of [
    ".dev.vars",
    ".dev.vars.*",
    "!.dev.vars.example",
    ".env*",
    "!.env.example",
    ".cache/",
    ".open-next/",
    "node_modules/",
    "/reports/",
    "/screenshots/",
  ])
    assert.ok(
      ignore.split("\n").includes(pattern),
      `Missing ignore rule: ${pattern}`,
    );
  const workflow = await readFile(
    resolve(root, ".github/workflows/deploy.yml"),
    "utf8",
  );
  const quality = await readFile(
    resolve(root, ".github/workflows/quality.yml"),
    "utf8",
  );
  validateDeploymentWorkflows(workflow, quality);
  const headers = await readFile(resolve(root, "public/_headers"), "utf8");
  assert.match(headers, /\/_next\/static\/\*/);
  assert.match(headers, /immutable/);
  assert.match(headers, /\/sw\.js[\s\S]*?no-cache, no-store/);
  return result;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const result = await checkDeployment();
    console.log("Repository deployment configuration checks pass.", result);
  } catch (error) {
    console.error("Deployment configuration check failed:", error.message);
    process.exitCode = 1;
  }
}
