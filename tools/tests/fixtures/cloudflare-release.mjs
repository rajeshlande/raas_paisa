// Synthetic network/filesystem doubles only; these never contact a provider.
import { policy } from "../../cloudflare-release.mjs";
export const sha = "a".repeat(40),
  newer = "b".repeat(40);
export const uuid = "12345678-1234-1234-1234-123456789abc";
export const promotionEnv = {
  GITHUB_ACTIONS: "true",
  GITHUB_EVENT_NAME: "push",
  GITHUB_REF: "refs/heads/main",
  GITHUB_REPOSITORY: policy.repository,
  GITHUB_SHA: sha,
  DEPLOYMENT_APPROVED: "true",
  RELEASE_GATES_APPROVED: "true",
  GITHUB_TOKEN: "synthetic-github-write-token",
  CLOUDFLARE_ACCOUNT_ID: "c".repeat(32),
  CLOUDFLARE_WORKER_TAG: "d".repeat(32),
  CLOUDFLARE_BUILDS_READ_TOKEN: "synthetic-provider-read-token",
};
export const nativeEnv = {
  npm_config_user_agent: "npm/11.21.3 node/v26.14.0 linux x64",
  WORKERS_CI: "1",
  WORKERS_CI_BRANCH: policy.branch,
  WORKERS_CI_COMMIT_SHA: sha,
  WORKERS_CI_BUILD_UUID: uuid,
  SKIP_DEPENDENCY_INSTALL: "1",
  CLOUDFLARE_ACCOUNT_ID: promotionEnv.CLOUDFLARE_ACCOUNT_ID,
  CLOUDFLARE_WORKER_TAG: promotionEnv.CLOUDFLARE_WORKER_TAG,
  CLOUDFLARE_BUILDS_READ_TOKEN: promotionEnv.CLOUDFLARE_BUILDS_READ_TOKEN,
  GITHUB_READ_TOKEN: "synthetic-github-read-token",
  CLOUDFLARE_API_TOKEN: "synthetic-native-upload-token",
};
export function build(outcome = null) {
  return {
    build_uuid: uuid,
    build_outcome: outcome,
    created_on: "2026-12-07T10:00:00Z",
    build_trigger_metadata: {
      branch: policy.branch,
      commit_hash: sha,
      provider_type: "github",
      provider_account_name: "rajeshlande",
      repo_name: "raas_paisa",
      build_command: policy.build,
      deploy_command: policy.deploy,
    },
  };
}
export function fixture() {
  const state = {
    main: sha,
    branch: null,
    local: sha,
    builds: [],
    calls: [],
    writes: [],
    sleeps: 0,
    gate: true,
    quality: true,
    defaultBranch: "main",
    triggers: [
      {
        branch_includes: [policy.branch],
        branch_excludes: [],
        path_includes: ["*"],
        path_excludes: [],
        build_command: policy.build,
        deploy_command: policy.deploy,
        root_directory: "/",
        repo_connection: {
          provider_type: "github",
          provider_account_name: "rajeshlande",
          repo_name: "raas_paisa",
        },
      },
    ],
  };
  const c = {
    worker: "workers/synthetic-tag",
    gh: async (path, options = {}) => {
      state.calls.push(["gh", path]);
      if (options.method) {
        state.writes.push([path, JSON.parse(options.body)]);
        state.branch = JSON.parse(options.body).sha;
        state.builds = [build()];
        return { object: { sha: state.branch } };
      }
      if (path === "") return { default_branch: state.defaultBranch };
      if (path === "git/ref/heads/main") return { object: { sha: state.main } };
      if (path === `git/ref/heads/${policy.branch}`)
        return state.branch ? { object: { sha: state.branch } } : null;
      if (path.startsWith("actions/workflows/"))
        return {
          workflow_runs: [
            {
              id: 12,
              run_attempt: 1,
              event: "push",
              head_sha: sha,
              head_branch: "main",
              path: ".github/workflows/quality.yml",
              repository: { full_name: policy.repository },
            },
          ],
        };
      if (path.startsWith("actions/runs/"))
        return {
          total_count: 4,
          jobs: [
            ...["chromium", "worker", "mobile-webkit"].map((name) => ({
              name,
              head_sha: sha,
              status: "completed",
              conclusion: state.quality ? "success" : "failure",
            })),
            {
              name: "Promote verified main to Cloudflare",
              head_sha: sha,
              status: "in_progress",
              steps: state.gate
                ? [
                    {
                      name: "Hand off approved SHA; wait for Cloudflare-side build and deployment",
                      status: "in_progress",
                      conclusion: null,
                      started_at: "2026-12-07T10:00:00Z",
                    },
                    {
                      name: "Validate production authorization and release configuration",
                      status: "completed",
                      conclusion: "success",
                    },
                  ]
                : [],
            },
          ],
        };
      throw new Error("Unexpected synthetic GitHub route");
    },
    cf: async (path) => {
      state.calls.push(["cf", path]);
      if (path === c.worker)
        return { result: { previews_enabled: state.previews ?? false } };
      if (path.endsWith("/triggers")) return { result: state.triggers };
      if (path.startsWith("builds/"))
        return { result: state.builds.find((b) => b.build_uuid === uuid) };
      if (path.includes("/builds?"))
        return { result: state.builds, result_info: { total_pages: 1 } };
      throw new Error("Unexpected synthetic Cloudflare route");
    },
  };
  const options = {
    c,
    getLocal: () => state.local,
    attempts: 3,
    sleep: async () => {
      state.sleeps++;
      if (state.builds.length) state.builds[0].build_outcome = "success";
    },
  };
  return { state, c, options };
}
