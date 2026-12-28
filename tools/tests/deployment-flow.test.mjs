// Deterministic orchestration tests. No hosted requests, real uploads or waiting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  promote,
  authorizePromotion,
  releaseSettings,
  childEnvironment,
  verifyNative,
  validateTrigger,
  api,
  allBuilds,
  verifyQualityApproval,
} from "../cloudflare-release.mjs";
import { nativeRelease } from "../cloudflare-native.mjs";
import {
  sha,
  newer,
  uuid,
  promotionEnv,
  nativeEnv,
  build,
  fixture,
} from "./fixtures/cloudflare-release.mjs";

test("main quality/approval hands off one exact ref and waits for native terminal outcome", async () => {
  const { state, options } = fixture();
  await promote(promotionEnv, options);
  assert.deepEqual(state.writes, [
    ["git/refs", { ref: "refs/heads/cloudflare-production", sha }],
  ]);
  assert.equal(state.sleeps, 1);
  assert.ok(
    !state.calls.some(([, path]) => /upload|deployments|tokens/.test(path)),
  );
});
test("existing release ref updates fast-forward only, never forced", async () => {
  const { state, options } = fixture();
  state.branch = "c".repeat(40);
  await promote(promotionEnv, options);
  assert.deepEqual(state.writes, [
    ["git/refs/heads/cloudflare-production", { sha, force: false }],
  ]);
});
test("repeat successful SHA does not write another ref or start another build", async () => {
  const { state, options } = fixture();
  state.branch = sha;
  state.builds = [build("success")];
  await promote(promotionEnv, options);
  assert.equal(state.writes.length, 0);
  assert.equal(state.sleeps, 0);
});
test("missing/invalid settings aggregate without echoing values or invoking clients", async () => {
  const { state, options } = fixture();
  await assert.rejects(
    promote(
      {
        ...promotionEnv,
        DEPLOYMENT_APPROVED: "",
        RELEASE_GATES_APPROVED: "",
        CLOUDFLARE_ACCOUNT_ID: "do-not-echo-account",
        CLOUDFLARE_BUILDS_READ_TOKEN: "do-not-echo-token\nsecond",
      },
      options,
    ),
    (error) => {
      for (const name of [
        "DEPLOYMENT_APPROVED",
        "RELEASE_GATES_APPROVED",
        "CLOUDFLARE_ACCOUNT_ID",
        "CLOUDFLARE_BUILDS_READ_TOKEN",
      ])
        assert.ok(error.message.includes(name));
      assert.ok(!error.message.includes("do-not-echo"));
      return true;
    },
  );
  assert.equal(state.calls.length, 0);
});
test("multiline, whitespace, quoted/JSON and control tokens are rejected safely in both roles", () => {
  for (const token of [
    "",
    " ",
    "synthetic\nprivate",
    "synthetic\rprivate",
    "synthetic\t",
    "Bearer synthetic",
    '"synthetic"',
    '{"token":"synthetic"}',
    "synthetic\0",
    "synthetic\u007f",
    "synthetic\u0100",
  ]) {
    for (const [role, env, key] of [
      ["promote", promotionEnv, "GITHUB_TOKEN"],
      ["native", nativeEnv, "CLOUDFLARE_API_TOKEN"],
      ["native", nativeEnv, "GITHUB_READ_TOKEN"],
      ["promote", promotionEnv, "CLOUDFLARE_BUILDS_READ_TOKEN"],
    ])
      assert.throws(
        () => releaseSettings({ ...env, [key]: token }, role),
        (error) => {
          assert.ok(error.message.includes(key));
          if (token.trim()) assert.ok(!error.message.includes(token));
          return true;
        },
      );
  }
  assert.doesNotThrow(() =>
    releaseSettings(
      { ...promotionEnv, GITHUB_TOKEN: "synthetic.not-real_~+/=-token" },
      "promote",
    ),
  );
});
test("PR, fork, local, other branch and missing approval contexts cannot promote", async () => {
  for (const changed of [
    { GITHUB_ACTIONS: "" },
    { GITHUB_EVENT_NAME: "pull_request" },
    { GITHUB_REF: "refs/heads/other" },
    { GITHUB_REPOSITORY: "other/project" },
    { GITHUB_SHA: "" },
    { RELEASE_GATES_APPROVED: "false" },
    { DEPLOYMENT_APPROVED: "false" },
  ]) {
    const { state, options } = fixture();
    await assert.rejects(promote({ ...promotionEnv, ...changed }, options));
    assert.equal(state.calls.length, 0);
  }
});
test("stale checkout/current main/default-branch refuses before promotion", async () => {
  for (const changed of [
    { local: newer },
    { main: newer },
    { defaultBranch: "trunk" },
  ]) {
    const { state, options } = fixture();
    Object.assign(state, changed);
    await assert.rejects(promote(promotionEnv, options));
    assert.equal(state.writes.length, 0);
  }
});
test("main advancing between trigger validation and ref write cannot promote", async () => {
  const { state, options, c } = fixture();
  const cf = c.cf;
  c.cf = async (...args) => {
    const r = await cf(...args);
    state.main = newer;
    return r;
  };
  await assert.rejects(promote(promotionEnv, options), /advanced/);
  assert.equal(state.writes.length, 0);
});
test("a cancelled/orphaned native build blocks the next different release", async () => {
  const { state, options } = fixture();
  state.branch = newer;
  state.builds = [build()];
  await assert.rejects(promote(promotionEnv, options), /still active/);
  assert.equal(state.writes.length, 0);
});
test("failed/skipped/cancelled/unknown provider outcomes never report success", async () => {
  for (const outcome of [
    "fail",
    "skipped",
    "cancelled",
    "terminated",
    "unrecognized",
  ]) {
    const { state, options } = fixture();
    state.branch = sha;
    state.builds = [build(outcome)];
    await assert.rejects(promote(promotionEnv, options));
    assert.equal(state.writes.length, 0);
  }
});
test("missing build or an unrelated SHA times out without issuing a second trigger", async () => {
  const { state, options } = fixture();
  state.branch = sha;
  options.sleep = async () => {
    state.sleeps++;
  };
  await assert.rejects(promote(promotionEnv, options), /not confirmed/);
  assert.equal(state.writes.length, 0);
  assert.equal(state.sleeps, 3);
});
test("trigger rejects competing previews, wrong branches/commands/repository/root", () => {
  const { state } = fixture();
  const valid = state.triggers;
  assert.doesNotThrow(() => validateTrigger(valid));
  for (const mutate of [
    (a) => a.push(a[0]),
    (a) => (a[0].branch_includes = ["main"]),
    (a) => (a[0].branch_excludes = ["other"]),
    (a) => (a[0].build_command = "npm run build"),
    (a) => (a[0].deploy_command = "npx wrangler deploy"),
    (a) => (a[0].repo_connection.repo_name = "other"),
    (a) => (a[0].root_directory = "/other"),
  ]) {
    const bad = structuredClone(valid);
    mutate(bad);
    assert.throws(() => validateTrigger(bad));
  }
});
test("API errors/redirects/HTML never disclose response bodies or credential values", async () => {
  for (const fetcher of [
    async () => {
      throw new Error("private-synthetic-value");
    },
    async () => ({
      ok: false,
      status: 403,
      json: async () => ({ errors: "private-synthetic-value" }),
    }),
    async () => ({
      ok: true,
      json: async () => {
        throw new Error("private-synthetic-value");
      },
    }),
    async () => ({
      ok: true,
      json: async () => ({
        success: false,
        errors: ["private-synthetic-value"],
      }),
    }),
  ]) {
    await assert.rejects(
      api("https://example.invalid", "private-synthetic-value", {}, fetcher),
      (e) => {
        assert.ok(!e.message.includes("private-synthetic-value"));
        return true;
      },
    );
  }
  let opts;
  await api("https://example.invalid", "synthetic", {}, async (_, o) => {
    opts = o;
    return { ok: true, json: async () => ({ success: true }) };
  });
  assert.equal(opts.redirect, "error");
});
test("build history is paginated and an unreadable page fails closed", async () => {
  const calls = [];
  const c = {
    worker: "workers/test",
    cf: async (path) => {
      calls.push(path);
      return {
        result: path.includes("page=1&")
          ? Array(200).fill(build("success"))
          : [build()],
        result_info: { total_pages: 2 },
      };
    },
  };
  assert.equal((await allBuilds(c)).length, 201);
  assert.equal(calls.length, 2);
  c.cf = async () => ({ result: null });
  await assert.rejects(allBuilds(c));
});
function nativeFixture() {
  const f = fixture();
  f.state.branch = sha;
  f.state.builds = [build()];
  const memory = new Map(),
    calls = [];
  const options = {
    c: f.c,
    nodeVersion: "26.14.0",
    check: (c, env) => verifyNative(c, env, () => f.state.local),
    execute: async (command, args, env) => {
      calls.push({ command, args, env });
    },
    files: {
      rm: async (path) => {
        memory.delete(path);
      },
      mkdir: async () => {},
      writeFile: async (path, data) => {
        memory.set(path, data);
      },
      readFile: async (path) => {
        if (!memory.has(path)) throw new Error("missing");
        return memory.get(path);
      },
    },
  };
  return { ...f, options, memory, calls };
}
test("native build installs/builds without any credential and upload gets only Cloudflare deploy token", async () => {
  const f = nativeFixture();
  await nativeRelease(
    "build",
    {
      ...nativeEnv,
      OTHER_SECRET: "synthetic-extra",
      GH_TOKEN: "synthetic-extra",
    },
    f.options,
  );
  assert.equal(f.calls.length, 4);
  for (const call of f.calls)
    assert.ok(!Object.keys(call.env).some((k) => /TOKEN|SECRET/.test(k)));
  assert.deepEqual(f.calls[0].args, ["ci"]);
  assert.deepEqual(f.calls[3].args, [
    "--no-install",
    "opennextjs-cloudflare",
    "build",
    "--env",
    "production",
  ]);
  await nativeRelease("deploy", nativeEnv, f.options);
  assert.deepEqual(f.calls.at(-1).args, [
    "--no-install",
    "opennextjs-cloudflare",
    "deploy",
    "--env",
    "production",
  ]);
  assert.equal(
    f.calls.at(-1).env.CLOUDFLARE_API_TOKEN,
    nativeEnv.CLOUDFLARE_API_TOKEN,
  );
  assert.equal(f.calls.at(-1).env.GITHUB_READ_TOKEN, undefined);
  assert.equal(f.calls.at(-1).env.CLOUDFLARE_BUILDS_READ_TOKEN, undefined);
  assert.equal(f.memory.size, 0);
});
test("native context must be Cloudflare production branch, correct Node and guarded install", async () => {
  for (const changed of [
    { WORKERS_CI: "" },
    { WORKERS_CI_BRANCH: "main" },
    { WORKERS_CI_COMMIT_SHA: "" },
    { WORKERS_CI_BUILD_UUID: "" },
    { SKIP_DEPENDENCY_INSTALL: "" },
  ]) {
    const f = nativeFixture();
    await assert.rejects(
      nativeRelease("build", { ...nativeEnv, ...changed }, f.options),
    );
    assert.equal(f.calls.length, 0);
  }
  const f = nativeFixture();
  await assert.rejects(
    nativeRelease("build", nativeEnv, { ...f.options, nodeVersion: "24.0.0" }),
  );
  assert.equal(f.calls.length, 0);
});
test("native guards stale checkout/main/ref, unapproved quality and competing builds before install", async () => {
  for (const mutate of [
    (f) => (f.state.main = newer),
    (f) => (f.state.local = newer),
    (f) => (f.state.branch = newer),
    (f) => (f.state.gate = false),
    (f) => (f.state.quality = false),
    (f) => f.state.builds.push({ ...build(), build_uuid: "other" }),
    (f) => (f.state.builds[0].build_trigger_metadata.commit_hash = newer),
  ]) {
    const f = nativeFixture();
    mutate(f);
    await assert.rejects(nativeRelease("build", nativeEnv, f.options));
    assert.equal(f.calls.length, 0);
  }
});
test("native rechecks current source after build and again immediately before upload", async () => {
  const f = nativeFixture();
  const execute = f.options.execute;
  f.options.execute = async (...args) => {
    await execute(...args);
    if (args[1].includes("build")) f.state.main = newer;
  };
  await assert.rejects(
    nativeRelease("build", nativeEnv, f.options),
    /advanced/,
  );
  assert.equal(f.memory.size, 0);
  const g = nativeFixture();
  await nativeRelease("build", nativeEnv, g.options);
  g.state.main = newer;
  await assert.rejects(
    nativeRelease("deploy", nativeEnv, g.options),
    /advanced/,
  );
  assert.equal(g.calls.length, 4);
});
test("install/build failure cannot leave a deployable stamp", async () => {
  for (const failAt of [1, 4]) {
    const f = nativeFixture();
    let count = 0;
    f.options.execute = async () => {
      if (++count === failAt) throw new Error("synthetic failure");
    };
    await assert.rejects(nativeRelease("build", nativeEnv, f.options));
    await assert.rejects(
      nativeRelease("deploy", nativeEnv, f.options),
      /No completed build/,
    );
    assert.equal(f.memory.size, 0);
  }
});
test("separate deploy rejects missing/cached/wrong-SHA/wrong-invocation stamp", async () => {
  for (const ready of [
    null,
    { sha: newer, build: uuid },
    { sha, build: "other" },
  ]) {
    const f = nativeFixture();
    if (ready)
      f.memory.set(
        ".cache/cloudflare-native-ready.json",
        JSON.stringify(ready),
      );
    await assert.rejects(nativeRelease("deploy", nativeEnv, f.options));
    assert.equal(f.calls.length, 0);
  }
});
test("upload failure consumes stamp so a repeated command cannot silently retry", async () => {
  const f = nativeFixture();
  await nativeRelease("build", nativeEnv, f.options);
  f.options.execute = async () => {
    throw new Error("synthetic upload failure");
  };
  await assert.rejects(nativeRelease("deploy", nativeEnv, f.options));
  assert.equal(f.memory.size, 0);
  await assert.rejects(
    nativeRelease("deploy", nativeEnv, f.options),
    /No completed build/,
  );
});
test("both CLI entry points refuse unconfigured local invocation without any hosted operation", () => {
  for (const [path, args] of [
    ["tools/promote-cloudflare.mjs", []],
    ["tools/cloudflare-native.mjs", ["build"]],
    ["tools/cloudflare-native.mjs", ["deploy"]],
  ]) {
    const r = spawnSync(process.execPath, [path, ...args], {
      env: { PATH: process.env.PATH },
      encoding: "utf8",
      timeout: 5000,
    });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /configuration invalid/);
  }
});
test("child environment scrubs other conventional secret names too", () => {
  const clean = childEnvironment({
    CLOUDFLARE_API_TOKEN: "synthetic",
    PASSWORD: "synthetic",
    AUTHORIZATION: "synthetic",
    API_KEY: "synthetic",
    NODE_ENV: "production",
  });
  assert.deepEqual(clean, { NODE_ENV: "production" });
});

test("native quality evidence cannot come from wrong workflow/ref/repository, failed jobs or skipped approval", async () => {
  for (const mutate of [
    (r) => (r.workflow_runs[0].path = ".github/workflows/other.yml"),
    (r) => (r.workflow_runs[0].head_sha = newer),
    (r) => (r.workflow_runs[0].head_branch = "cloudflare-production"),
    (r) => (r.workflow_runs[0].event = "pull_request"),
    (r) => (r.workflow_runs[0].repository.full_name = "other/repo"),
  ]) {
    const { c } = fixture(),
      gh = c.gh;
    c.gh = async (path, options) => {
      const r = await gh(path, options);
      if (path.startsWith("actions/workflows/")) mutate(r);
      return r;
    };
    await assert.rejects(verifyQualityApproval(c, sha), /unapproved/);
  }
  for (const mutate of [
    (r) => (r.jobs[0].head_sha = newer),
    (r) => (r.jobs[0].conclusion = "failure"),
    (r) => (r.jobs[3].steps[0].status = "queued"),
    (r) => (r.jobs[3].steps[0].conclusion = "skipped"),
    (r) => (r.jobs[3].steps[0].started_at = null),
    (r) => (r.jobs[3].steps[1].conclusion = "failure"),
    (r) => (r.jobs[3].steps[1].status = "queued"),
    (r) => (r.total_count = 101),
  ]) {
    const { c } = fixture(),
      gh = c.gh;
    c.gh = async (path, options) => {
      const r = await gh(path, options);
      if (path.startsWith("actions/runs/")) mutate(r);
      return r;
    };
    await assert.rejects(verifyQualityApproval(c, sha));
  }
});
test("native checks current main after metadata inspection, immediately before returning to upload", async () => {
  const f = nativeFixture(),
    cf = f.c.cf;
  f.c.cf = async (...args) => {
    const r = await cf(...args);
    if (args[0].includes("/builds?")) f.state.main = newer;
    return r;
  };
  await assert.rejects(
    nativeRelease("build", nativeEnv, f.options),
    /advanced/,
  );
  assert.equal(f.calls.length, 0);
});
test("unknown tooling, watch-path filtering, missing metadata and read failures never write or upload", async () => {
  const f = nativeFixture();
  await assert.rejects(
    nativeRelease(
      "build",
      { ...nativeEnv, npm_config_user_agent: "npm/10.9.2" },
      f.options,
    ),
    /pinned npm/,
  );
  assert.equal(f.calls.length, 0);
  const preview = nativeFixture();
  preview.state.previews = true;
  await assert.rejects(
    nativeRelease("build", nativeEnv, preview.options),
    /preview builds/,
  );
  assert.equal(preview.calls.length, 0);
  const { state } = fixture();
  state.triggers[0].path_excludes = ["docs/*"];
  assert.throws(() => validateTrigger(state.triggers));
  for (const service of ["gh", "cf"]) {
    const g = fixture();
    g.c[service] = async () => {
      throw new Error("Synthetic read failure");
    };
    await assert.rejects(promote(promotionEnv, g.options));
    assert.equal(g.state.writes.length, 0);
  }
});
test("failed native rebuild invalidates the old completed stamp even when settings are now invalid", async () => {
  const f = nativeFixture();
  await nativeRelease("build", nativeEnv, f.options);
  assert.equal(f.memory.size, 1);
  await assert.rejects(
    nativeRelease(
      "build",
      { ...nativeEnv, CLOUDFLARE_API_TOKEN: "" },
      f.options,
    ),
  );
  assert.equal(f.memory.size, 0);
});

test("authorization phase validates exact approvals/configuration without writing a release ref", async () => {
  const { state, options } = fixture();
  const result = await authorizePromotion(promotionEnv, options);
  assert.equal(result.sha, sha);
  assert.equal(state.writes.length, 0);
  assert.equal(state.sleeps, 0);
});
