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
    config.keep_names,
    false,
    "Do not inject Worker-only name helpers into serialized browser scripts",
  );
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
    assert.ok(
      settings.keep_names === undefined || settings.keep_names === false,
      `Name preservation must remain disabled for ${target}`,
    );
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
  assert.match(quality, /permissions:\n  contents: read/);
  assert.doesNotMatch(
    quality,
    /workflow_dispatch:|workflow_call:|pull_request_target:/,
  );
  assert.doesNotMatch(
    quality,
    /contents: write|environment:|secrets\.|vars\.|DEPLOYMENT_APPROVED|RELEASE_GATES_APPROVED|CLOUDFLARE_|GITHUB_READ_TOKEN|cloudflare-production|promote-cloudflare|cloudflare-native|cloudflare:deploy|opennextjs-cloudflare deploy/,
  );
  assert.doesNotMatch(quality, /wrangler deploy(?! --dry-run)/);
  const jobs = quality.slice(quality.indexOf("\njobs:\n") + 1);
  assert.deepEqual(
    [...jobs.matchAll(/^  ([a-z][a-z0-9-]*):/gm)].map((m) => m[1]),
    ["chromium", "worker", "mobile-webkit"],
    "GitHub must retain only the three non-publishing quality jobs",
  );
  assert.equal((quality.match(/persist-credentials: false/g) ?? []).length, 3);
  for (const required of [
    "npm run test:e2e",
    "npm run test:backend:http",
    "npm run test:performance",
    "npm run build:cloudflare -- --env staging",
    "wrangler deploy --dry-run --env staging",
    "npm run test:worker:account",
    "npm run test:mobile:webkit",
  ])
    assert.ok(quality.includes(required), `Missing quality check: ${required}`);
}
export function validateNativeScripts(pkg) {
  assert.equal(pkg.scripts["build:cloudflare"], "opennextjs-cloudflare build");
  assert.equal(
    pkg.scripts["cloudflare:build"],
    "opennextjs-cloudflare build --env production",
  );
  assert.equal(
    pkg.scripts["cloudflare:deploy"],
    "opennextjs-cloudflare deploy --env production",
  );
  assert.equal(
    pkg.scripts["deploy:cloudflare"],
    undefined,
    "Do not restore the old alternate deploy helper",
  );
  assert.doesNotMatch(
    JSON.stringify(pkg.scripts),
    /cloudflare-native|cloudflare-release|promote-cloudflare|DEPLOYMENT_APPROVED|RELEASE_GATES_APPROVED|WORKERS_CI/,
  );
  assert.equal(
    pkg.packageManager,
    "npm@12.2.3",
    "Keep the reviewed native build npm selection",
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
  for (const file of [
    "tools/deploy-cloudflare.mjs",
    "tools/promote-cloudflare.mjs",
    "tools/cloudflare-native.mjs",
    "tools/cloudflare-release.mjs",
  ])
    await assert.rejects(access(resolve(root, file)), { code: "ENOENT" });
  const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
  validateNativeScripts(pkg);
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
