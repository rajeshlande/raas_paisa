// Shared policy for one publishing lane: approved GitHub ref -> Workers Builds.
// Built-ins only: the GitHub promotion job never installs or builds this app.
import { spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
export const policy = Object.freeze({
  repository: "rajeshlande/raas_paisa",
  branch: "cloudflare-production",
  build: "npm run cloudflare:build",
  deploy: "npm run cloudflare:deploy",
});
export const isSha = (s) => typeof s === "string" && /^[a-f0-9]{40}$/.test(s);
export const isToken = (s) =>
  typeof s === "string" && /^[A-Za-z0-9._~+/=-]+$/.test(s);
export function requirePolicy(ok, message) {
  if (!ok) throw new Error(message);
}
export function releaseSettings(env, role) {
  requirePolicy(["promote", "native"].includes(role), "Unknown release role");
  const issues = [];
  function need(ok, name) {
    if (!ok) issues.push(name);
  }
  need(
    /^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID ?? ""),
    "CLOUDFLARE_ACCOUNT_ID (32 hexadecimal characters)",
  );
  need(
    /^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_WORKER_TAG ?? ""),
    "CLOUDFLARE_WORKER_TAG (immutable 32-hex Worker tag, not Worker name)",
  );
  need(
    isToken(env.CLOUDFLARE_BUILDS_READ_TOKEN),
    "CLOUDFLARE_BUILDS_READ_TOKEN (single token value; Builds read access only)",
  );
  if (role === "promote") {
    need(
      env.GITHUB_ACTIONS === "true" &&
        env.GITHUB_EVENT_NAME === "push" &&
        env.GITHUB_REF === "refs/heads/main" &&
        env.GITHUB_REPOSITORY === policy.repository,
      "GitHub main-push context for the approved repository",
    );
    need(
      env.DEPLOYMENT_APPROVED === "true",
      "DEPLOYMENT_APPROVED=true (owner authorization)",
    );
    need(
      env.RELEASE_GATES_APPROVED === "true",
      "RELEASE_GATES_APPROVED=true (actual owner-reviewed production acceptance; not CI/P8 inference)",
    );
    need(isSha(env.GITHUB_SHA), "GITHUB_SHA (exact tested commit)");
    need(
      isToken(env.GITHUB_TOKEN),
      "GITHUB_TOKEN (built-in, production job only)",
    );
  } else {
    need(
      env.WORKERS_CI === "1" && env.WORKERS_CI_BRANCH === policy.branch,
      "Workers Builds context on cloudflare-production (no local/manual target)",
    );
    need(isSha(env.WORKERS_CI_COMMIT_SHA), "WORKERS_CI_COMMIT_SHA");
    need(
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(
        env.WORKERS_CI_BUILD_UUID ?? "",
      ),
      "WORKERS_CI_BUILD_UUID",
    );
    need(
      env.SKIP_DEPENDENCY_INSTALL === "1",
      "SKIP_DEPENDENCY_INSTALL=1 (install is guarded and token-free)",
    );
    need(
      isToken(env.GITHUB_READ_TOKEN),
      "GITHUB_READ_TOKEN (repository Contents + Actions read only)",
    );
    need(
      isToken(env.CLOUDFLARE_API_TOKEN),
      "CLOUDFLARE_API_TOKEN (Cloudflare-managed build/deploy credential)",
    );
  }
  requirePolicy(
    !issues.length,
    `Release configuration invalid:\n${issues.map((v) => "- " + v).join("\n")}\nNo supplied values logged. See docs/DEPLOYMENT.md. No automatic approval or credential repair.`,
  );
  return {
    account: env.CLOUDFLARE_ACCOUNT_ID,
    tag: env.CLOUDFLARE_WORKER_TAG,
    sha: role === "promote" ? env.GITHUB_SHA : env.WORKERS_CI_COMMIT_SHA,
  };
}
export function childEnvironment(env, upload = false) {
  const copy = { ...env };
  for (const key of Object.keys(copy))
    if (/TOKEN|SECRET|PASSWORD|API_KEY|AUTHORIZATION/i.test(key))
      delete copy[key];
  if (upload) copy.CLOUDFLARE_API_TOKEN = env.CLOUDFLARE_API_TOKEN;
  return copy;
}
export function run(command, args, env) {
  const result = spawnSync(command, args, { env, stdio: "inherit" });
  requirePolicy(
    !result.error && result.status === 0,
    "Release subprocess failed. No automatic upload/retry; inspect redacted output.",
  );
}
export function localSha(env) {
  const r = spawnSync("git", ["rev-parse", "HEAD"], {
    env: childEnvironment(env),
    encoding: "utf8",
    timeout: 30000,
  });
  requirePolicy(
    !r.error && r.status === 0 && isSha(r.stdout.trim()),
    "Cannot verify local checkout; release refused.",
  );
  return r.stdout.trim();
}
// Never include URL, headers, response bodies or caught provider errors in diagnostics.
export async function api(url, token, options = {}, fetcher = fetch) {
  let response, body;
  try {
    response = await fetcher(url, {
      ...options,
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "raas-release",
        ...options.headers,
      },
    });
    if (options.allowMissing && response.status === 404) return null;
    requirePolicy(response.ok, "not ok");
    body = await response.json();
  } catch {
    throw new Error(
      "Release API request failed (response redacted). Check account permissions, configuration and connectivity; no automatic retry of writes.",
    );
  }
  requirePolicy(
    body && body.success !== false,
    "Release API declined the request (response redacted).",
  );
  return body;
}
export function clients(env, fetcher = fetch) {
  const { account, tag } = releaseSettings(
    env,
    env.GITHUB_ACTIONS === "true" ? "promote" : "native",
  );
  const ghToken =
    env.GITHUB_ACTIONS === "true" ? env.GITHUB_TOKEN : env.GITHUB_READ_TOKEN;
  return {
    gh: (path, options) =>
      api(
        `https://api.github.com/repos/${policy.repository}/${path}`,
        ghToken,
        options,
        fetcher,
      ),
    cf: (path) =>
      api(
        `https://api.cloudflare.com/client/v4/accounts/${account}/builds/${path}`,
        env.CLOUDFLARE_BUILDS_READ_TOKEN,
        {},
        fetcher,
      ),
    worker: `workers/${tag}`,
  };
}
export async function verifyMain(c, sha) {
  const repo = await c.gh("");
  requirePolicy(
    repo.default_branch === "main",
    "Default branch changed; release refused.",
  );
  const current = await c.gh("git/ref/heads/main");
  requirePolicy(
    current?.object?.sha === sha,
    "Main advanced or cannot be verified; stale release refused.",
  );
}
export function validateTrigger(list) {
  requirePolicy(
    Array.isArray(list) && list.length === 1,
    "Exactly one Cloudflare build trigger is required; disable previews and competing triggers.",
  );
  const t = list[0];
  requirePolicy(
    JSON.stringify(t.branch_includes) === JSON.stringify([policy.branch]) &&
      Array.isArray(t.branch_excludes) &&
      !t.branch_excludes.length &&
      JSON.stringify(t.path_includes) === JSON.stringify(["*"]) &&
      Array.isArray(t.path_excludes) &&
      !t.path_excludes.length &&
      t.build_command === policy.build &&
      t.deploy_command === policy.deploy &&
      ["", "/", "."].includes(t.root_directory ?? "/") &&
      t.repo_connection?.provider_type === "github" &&
      t.repo_connection?.provider_account_name === "rajeshlande" &&
      t.repo_connection?.repo_name === "raas_paisa",
    "Cloudflare trigger differs from the single approved branch/repository/root/command policy. Review docs/DEPLOYMENT.md.",
  );
  return t;
}
export async function verifyTrigger(c) {
  const configuration = await c.cf(c.worker);
  requirePolicy(
    configuration.result?.previews_enabled === false,
    "Cloudflare preview builds must be explicitly disabled; no competing branch publisher.",
  );
  const r = await c.cf(`${c.worker}/triggers`);
  return validateTrigger(r.result);
}
const outcomes = new Set([
  "success",
  "fail",
  "skipped",
  "cancelled",
  "terminated",
]);
export function isActive(build) {
  requirePolicy(
    build && (build.build_outcome == null || outcomes.has(build.build_outcome)),
    "Unrecognized Cloudflare build outcome; release refused.",
  );
  return build.build_outcome == null;
}
export async function allBuilds(c) {
  const builds = [];
  for (let page = 1; page <= 100; page++) {
    const r = await c.cf(`${c.worker}/builds?page=${page}&per_page=200`);
    requirePolicy(
      Array.isArray(r.result),
      "Cannot enumerate Cloudflare builds; release refused.",
    );
    builds.push(...r.result);
    if (
      r.result.length < 200 &&
      (!r.result_info?.total_pages || page >= r.result_info.total_pages)
    )
      return builds;
  }
  throw new Error(
    "Cloudflare build history exceeds safe pagination limit; release refused.",
  );
}
export function verifyBuildIdentity(b, sha) {
  const m = b?.build_trigger_metadata;
  requirePolicy(
    m?.branch === policy.branch &&
      m.commit_hash === sha &&
      m.provider_type === "github" &&
      m.provider_account_name === "rajeshlande" &&
      m.repo_name === "raas_paisa" &&
      m.build_command === policy.build &&
      m.deploy_command === policy.deploy,
    "Cloudflare build identity/commands differ from the approved source; release refused.",
  );
}
export async function verifyQualityApproval(c, sha) {
  const r = await c.gh(
    `actions/workflows/quality.yml/runs?head_sha=${sha}&event=push&per_page=100`,
  );
  requirePolicy(
    Array.isArray(r.workflow_runs),
    "Cannot inspect GitHub quality evidence; release refused.",
  );
  for (const run of r.workflow_runs) {
    if (
      run.head_sha !== sha ||
      run.head_branch !== "main" ||
      run.event !== "push" ||
      run.path !== ".github/workflows/quality.yml" ||
      run.repository?.full_name !== policy.repository ||
      !/^\d+$/.test(String(run.id)) ||
      !/^\d+$/.test(String(run.run_attempt))
    )
      continue;
    const result = await c.gh(
      `actions/runs/${run.id}/attempts/${run.run_attempt}/jobs?per_page=100`,
    );
    requirePolicy(
      Array.isArray(result.jobs) && result.total_count <= 100,
      "Cannot inspect all quality jobs; release refused.",
    );
    const jobs = result.jobs;
    const passed = ["chromium", "worker", "mobile-webkit"].every((name) =>
      jobs.some(
        (j) =>
          j.name === name &&
          j.head_sha === sha &&
          j.status === "completed" &&
          j.conclusion === "success",
      ),
    );
    const gate = jobs.find(
      (j) =>
        j.name === "Promote verified main to Cloudflare" &&
        j.head_sha === sha &&
        ["in_progress", "completed"].includes(j.status) &&
        j.steps?.some(
          (step) =>
            step.name ===
              "Validate production authorization and release configuration" &&
            step.status === "completed" &&
            step.conclusion === "success",
        ) &&
        j.steps?.some(
          (step) =>
            step.name ===
              "Hand off approved SHA; wait for Cloudflare-side build and deployment" &&
            ["in_progress", "completed"].includes(step.status) &&
            step.conclusion !== "skipped" &&
            step.started_at,
        ),
    );
    if (passed && gate) return;
  }
  throw new Error(
    "No exact-SHA successful quality/authorization steps and started protected promotion step found; unapproved build refused.",
  );
}
export async function verifyNative(c, env, getLocal = localSha) {
  const sha = env.WORKERS_CI_COMMIT_SHA;
  requirePolicy(
    getLocal(env) === sha,
    "Checkout differs from Cloudflare commit; release refused.",
  );
  await verifyMain(c, sha);
  const ref = await c.gh(`git/ref/heads/${policy.branch}`);
  requirePolicy(
    ref?.object?.sha === sha,
    "Approved release ref advanced or is missing; stale/unapproved build refused.",
  );
  await verifyTrigger(c);
  await verifyQualityApproval(c, sha);
  const own = await c.cf(`builds/${env.WORKERS_CI_BUILD_UUID}`);
  verifyBuildIdentity(own.result, sha);
  requirePolicy(
    own.result.build_uuid === env.WORKERS_CI_BUILD_UUID && isActive(own.result),
    "Build is not the active Cloudflare invocation; release refused.",
  );
  const builds = await allBuilds(c);
  requirePolicy(
    !builds.some(
      (b) => isActive(b) && b.build_uuid !== env.WORKERS_CI_BUILD_UUID,
    ),
    "Another Worker build is active; overlapping publication refused. Wait for it to finish.",
  );
  // Metadata/history inspection may take time: current-main is the final network check.
  await verifyMain(c, sha);
}
export async function authorizePromotion(
  env,
  { c = clients(env), getLocal = localSha } = {},
) {
  const { sha } = releaseSettings(env, "promote");
  requirePolicy(
    getLocal(env) === sha,
    "Checkout differs from tested source; promotion refused.",
  );
  await verifyMain(c, sha);
  await verifyTrigger(c);
  const ref = await c.gh(`git/ref/heads/${policy.branch}`, {
    allowMissing: true,
  });
  const history = await allBuilds(c);
  requirePolicy(
    ref?.object?.sha === sha || !history.some(isActive),
    "A native build is still active. No new release ref was written; wait and rerun failed GitHub job.",
  );
  return { sha, ref };
}
export async function promote(
  env,
  { c = clients(env), getLocal = localSha, sleep = delay, attempts = 120 } = {},
) {
  const { sha, ref } = await authorizePromotion(env, { c, getLocal });
  if (ref?.object?.sha !== sha) {
    await verifyMain(c, sha);
    if (ref)
      await c.gh(`git/refs/heads/${policy.branch}`, {
        method: "PATCH",
        body: JSON.stringify({ sha, force: false }),
      });
    else
      await c.gh("git/refs", {
        method: "POST",
        body: JSON.stringify({ ref: `refs/heads/${policy.branch}`, sha }),
      });
    console.log(
      "Approved release ref advanced. Cloudflare owns build and upload; waiting for native outcome.",
    );
  }
  // Keep the GitHub concurrency lease until the provider is terminal, not just queued.
  // If this job is cancelled, the next one still refuses any active native build.
  for (let attempt = 0; attempt < attempts; attempt++) {
    const builds = (await allBuilds(c)).filter(
      (b) =>
        b.build_trigger_metadata?.branch === policy.branch &&
        b.build_trigger_metadata?.commit_hash === sha,
    );
    for (const b of builds) verifyBuildIdentity(b, sha);
    if (builds.length && !builds.some(isActive)) {
      requirePolicy(
        builds.every((b) => Number.isFinite(Date.parse(b.created_on))),
        "Missing native build timestamps; release outcome unknown.",
      );
      builds.sort(
        (a, b) => Date.parse(b.created_on) - Date.parse(a.created_on),
      );
      requirePolicy(
        builds[0].build_outcome === "success",
        "Cloudflare build/deployment did not succeed. Inspect native build history; retry only the same guarded native path.",
      );
      await verifyMain(c, sha);
      await verifyTrigger(c);
      console.log(
        "Cloudflare reports successful native build/deployment for the approved SHA. Live acceptance is not inferred.",
      );
      return;
    }
    await sleep(15000);
  }
  throw new Error(
    "Native build outcome not confirmed in time. Promotion may already exist; inspect Cloudflare history. No automatic ref rewind, second trigger or upload.",
  );
}
