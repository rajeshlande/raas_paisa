// Explicit operator action only; never invoked by builds, PRs or ordinary pushes.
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
    // Do not give the build process the deployment API token.
    const buildEnv = { ...process.env };
    delete buildEnv.CLOUDFLARE_API_TOKEN;
    run(
      "npx",
      ["--no-install", "opennextjs-cloudflare", "build", "--env", target],
      buildEnv,
    );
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
