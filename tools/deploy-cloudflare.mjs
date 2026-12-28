// Owner-authorized manual deployment, or quality-gated main-push production deployment.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { checkDeployment } from "./check-deployment.mjs";
export function deploymentRequest(args, env) {
  assert.ok(
    args.length === 3 && args[0] === "--env" && args[2] === "--confirm",
    "Use --env staging|production --confirm. No implicit deployment target.",
  );
  const target = args[1];
  assert.ok(
    ["staging", "production"].includes(target),
    "Unknown deployment target",
  );
  assert.equal(
    env.DEPLOYMENT_APPROVED,
    "true",
    "The owner must explicitly set DEPLOYMENT_APPROVED=true",
  );
  if (target === "production")
    assert.equal(
      env.RELEASE_GATES_APPROVED,
      "true",
      "Production requires owner-reviewed RELEASE_GATES_APPROVED=true; CI alone does not satisfy P8",
    );
  assert.match(
    env.CLOUDFLARE_ACCOUNT_ID ?? "",
    /^[a-f\d]{32}$/i,
    "Configure the real intended Cloudflare account ID",
  );
  assert.ok(
    env.CLOUDFLARE_API_TOKEN?.trim(),
    "Configure a scoped Cloudflare API token; never commit it",
  );
  return target;
}
export function sourceRevisionRequest(env) {
  if (env.GITHUB_ACTIONS !== "true" && !env.DEPLOY_SOURCE_SHA) return null;
  assert.match(
    env.DEPLOY_SOURCE_SHA ?? "",
    /^[a-f0-9]{40}$/i,
    "CI deployment requires the exact quality-verified source SHA",
  );
  assert.match(
    env.GITHUB_REPOSITORY ?? "",
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/,
    "CI deployment requires its repository identity",
  );
  const branch = env.DEPLOY_DEFAULT_BRANCH ?? "";
  assert.ok(
    /^[A-Za-z0-9][A-Za-z0-9._/-]{0,254}$/.test(branch) &&
      !branch.includes("..") &&
      !branch.includes("//") &&
      !branch.endsWith("/"),
    "CI deployment requires a valid default branch",
  );
  assert.ok(
    env.GH_TOKEN?.trim(),
    "A read-only GitHub token is required to recheck the source revision",
  );
  return {
    sha: env.DEPLOY_SOURCE_SHA,
    repository: env.GITHUB_REPOSITORY,
    branch,
  };
}
export function assertSourceRevision(request, localSha, currentMainSha) {
  assert.equal(
    localSha,
    request.sha,
    "Checkout differs from the quality-verified revision; no deployment",
  );
  assert.equal(
    currentMainSha,
    request.sha,
    "Default branch advanced; skip this stale deployment and wait for the new revision's quality run",
  );
}
export function verifySourceRevision(env = process.env) {
  const request = sourceRevisionRequest(env);
  if (!request) return;
  function read(command, args) {
    const result = spawnSync(command, args, {
      env,
      encoding: "utf8",
      timeout: 30000,
    });
    assert.ok(
      !result.error && result.status === 0,
      "Cannot verify deployment source revision; no upload. Check GitHub API access and checkout.",
    );
    return result.stdout.trim();
  }
  const local = read("git", ["rev-parse", "HEAD"]);
  const current = read("gh", [
    "api",
    "--hostname",
    "github.com",
    `repos/${request.repository}/commits/${encodeURIComponent(request.branch)}`,
    "--jq",
    ".sha",
  ]);
  assertSourceRevision(request, local, current);
}
function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { stdio: "inherit", env });
  if (result.error || result.status !== 0)
    throw new Error(
      "Deployment preparation/command failed; inspect output. No automatic retry.",
    );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const target = deploymentRequest(process.argv.slice(2), process.env);
    await checkDeployment();
    run(process.execPath, ["tools/release.mjs", "verify"]);
    verifySourceRevision();
    // Do not give the build process either provider token.
    const buildEnv = { ...process.env };
    delete buildEnv.CLOUDFLARE_API_TOKEN;
    delete buildEnv.GH_TOKEN;
    delete buildEnv.GITHUB_TOKEN;
    run(
      "npx",
      ["--no-install", "opennextjs-cloudflare", "build", "--env", target],
      buildEnv,
    );
    // A newer push may have completed while this build or environment approval waited.
    verifySourceRevision();
    run("npx", [
      "--no-install",
      "opennextjs-cloudflare",
      "deploy",
      "--env",
      target,
    ]);
  } catch (error) {
    console.error("Deployment stopped:", error.message);
    process.exitCode = 1;
  }
}
