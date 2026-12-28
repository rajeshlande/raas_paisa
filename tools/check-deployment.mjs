import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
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
export function validateDeploymentWorkflows(quality) {
  assert.match(quality, /^on:\n  push:\n    branches: \[main\]/m);
  assert.match(quality, /^  pull_request:/m);
  assert.doesNotMatch(
    quality,
    /workflow_dispatch:|workflow_call:|pull_request_target:/,
  );
  assert.match(quality, /permissions:\n  contents: read/);
  const marker = "\n  promote-production:\n";
  assert.equal(
    quality.split(marker).length,
    2,
    "One production handoff job required",
  );
  const automatic = quality.split(marker)[1];
  assert.match(automatic, /needs: \[chromium, worker, mobile-webkit\]/);
  for (const value of [
    "github.event_name == 'push'",
    "github.ref == 'refs/heads/main'",
    "github.event.repository.default_branch == 'main'",
    "github.repository == 'rajeshlande/raas_paisa'",
    "environment: production",
    "group: cloudflare-deploy-production",
    "cancel-in-progress: false",
    "ref: ${{ github.sha }}",
    "persist-credentials: false",
    "contents: write",
    "DEPLOYMENT_APPROVED: ${{ vars.DEPLOYMENT_APPROVED }}",
    "RELEASE_GATES_APPROVED: ${{ vars.RELEASE_GATES_APPROVED }}",
    "CLOUDFLARE_ACCOUNT_ID: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}",
    "CLOUDFLARE_WORKER_TAG: ${{ vars.CLOUDFLARE_WORKER_TAG }}",
    "CLOUDFLARE_BUILDS_READ_TOKEN: ${{ secrets.CLOUDFLARE_BUILDS_READ_TOKEN }}",
    "GITHUB_TOKEN: ${{ github.token }}",
    "run: node tools/promote-cloudflare.mjs",
    "run: node tools/promote-cloudflare.mjs --authorize",
  ])
    assert.ok(automatic.includes(value), `Missing handoff guard ${value}`);
  const phases = automatic.split("      - name: ").slice(1);
  assert.equal(
    phases.length,
    2,
    "One authorization phase and one handoff phase required",
  );
  assert.ok(
    phases[0].startsWith(
      "Validate production authorization and release configuration\n",
    ),
  );
  assert.ok(
    phases[1].startsWith(
      "Hand off approved SHA; wait for Cloudflare-side build and deployment\n",
    ),
  );
  assert.match(
    phases[0],
    /run: node tools\/promote-cloudflare\.mjs --authorize\n/,
  );
  assert.match(phases[1], /run: node tools\/promote-cloudflare\.mjs\n/);
  for (const phase of phases)
    for (const binding of [
      "DEPLOYMENT_APPROVED: ${{ vars.DEPLOYMENT_APPROVED }}",
      "RELEASE_GATES_APPROVED: ${{ vars.RELEASE_GATES_APPROVED }}",
      "CLOUDFLARE_ACCOUNT_ID: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}",
      "CLOUDFLARE_WORKER_TAG: ${{ vars.CLOUDFLARE_WORKER_TAG }}",
      "CLOUDFLARE_BUILDS_READ_TOKEN: ${{ secrets.CLOUDFLARE_BUILDS_READ_TOKEN }}",
      "GITHUB_TOKEN: ${{ github.token }}",
    ])
      assert.ok(phase.includes(binding), `Missing phase binding ${binding}`);
  assert.doesNotMatch(
    automatic,
    /always\(\)|continue-on-error: true|npm ci|npm run build|npx|CLOUDFLARE_API_TOKEN/,
  );
  assert.doesNotMatch(
    quality,
    /deploy-production:|deploy:cloudflare|wrangler deploy(?! --dry-run)/,
  );
  assert.equal((quality.match(/contents: write/g) ?? []).length, 1);
  assert.doesNotMatch(quality.split(marker)[0], /secrets\.|contents: write/);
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
  const workflowFiles = (
    await readdir(resolve(root, ".github/workflows"))
  ).sort();
  assert.deepEqual(
    workflowFiles,
    ["quality.yml"],
    "Remove competing/manual publisher workflows",
  );
  const quality = await readFile(
    resolve(root, ".github/workflows/quality.yml"),
    "utf8",
  );
  validateDeploymentWorkflows(quality);
  await assert.rejects(access(resolve(root, "tools/deploy-cloudflare.mjs")), {
    code: "ENOENT",
  });
  const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
  assert.equal(pkg.scripts["deploy:cloudflare"], undefined);
  assert.equal(
    pkg.scripts["cloudflare:build"],
    "node tools/cloudflare-native.mjs build",
  );
  assert.equal(
    pkg.scripts["cloudflare:deploy"],
    "node tools/cloudflare-native.mjs deploy",
  );
  assert.equal(
    pkg.packageManager,
    "npm@11.21.3",
    "Workers Builds must not use its older default npm",
  );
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
