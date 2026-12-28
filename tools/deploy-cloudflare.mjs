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
  // Diagnose all configuration problems at once. Never interpolate supplied values:
  // malformed credentials can otherwise leak through assertion or HTTP-header errors.
  const issues = [];
  if (env.DEPLOYMENT_APPROVED !== "true")
    issues.push(
      "Variable DEPLOYMENT_APPROVED must equal true after owner authorization.",
    );
  if (target === "production" && env.RELEASE_GATES_APPROVED !== "true")
    issues.push(
      "Variable RELEASE_GATES_APPROVED must equal true only after owner-reviewed production acceptance; CI alone does not satisfy P8.",
    );
  if (
    typeof env.CLOUDFLARE_ACCOUNT_ID !== "string" ||
    !/^[a-f\d]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID)
  )
    issues.push(
      "Variable CLOUDFLARE_ACCOUNT_ID must be the intended account's 32-character hexadecimal Account ID, not a Zone ID or URL.",
    );
  const token = env.CLOUDFLARE_API_TOKEN;
  if (typeof token !== "string" || !token.trim())
    issues.push(
      "Secret CLOUDFLARE_API_TOKEN is required: use a scoped Workers API token for the same account; never commit it.",
    );
  else if (!/^[A-Za-z0-9._~+/=-]+$/.test(token))
    issues.push(
      "Secret CLOUDFLARE_API_TOKEN must contain only the single-line token value, with no spaces, control characters, JSON, quotes or Bearer prefix. Replace it; do not paste credentials into logs or chat.",
    );
  if (issues.length)
    throw new Error(
      `Deployment settings are incomplete or invalid:\n${issues.map((issue) => "- " + issue).join("\n")}\nReview GitHub Settings > Environments > ${target}: variables and secrets are different. See docs/DEPLOYMENT.md#quick-setup-single-deployment-pipeline. Nothing was built or uploaded.`,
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
