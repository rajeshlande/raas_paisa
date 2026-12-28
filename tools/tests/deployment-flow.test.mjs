// Local subprocess doubles only. Never contacts GitHub or Cloudflare.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
const entry = resolve("tools/deploy-cloudflare.mjs");
const sha = "a".repeat(40),
  newer = "b".repeat(40);
async function scenario(t, flags = {}, overrides = {}) {
  const root = await mkdtemp(join(tmpdir(), "raas-deploy-flow-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const dir of ["bin", "tools", ".github/workflows", "public"])
    await mkdir(join(root, dir), { recursive: true });
  for (const file of [
    "wrangler.jsonc",
    ".gitignore",
    ".github/workflows/deploy.yml",
    ".github/workflows/quality.yml",
    "public/_headers",
  ])
    await writeFile(join(root, file), await readFile(file));
  // Release validation/build/upload are replaced ONLY in this subprocess fixture.
  await writeFile(join(root, "tools/release.mjs"), "process.exit(0);\n");
  const statePath = join(root, "state.json");
  await writeFile(
    statePath,
    JSON.stringify({ calls: [], remote: sha, ...flags }),
  );
  const stub = `#!${process.execPath}
const fs=require('node:fs');
const path=require('node:path');
const file=process.env.MOCK_STATE;
const s=JSON.parse(fs.readFileSync(file));
const command=path.basename(process.argv[1]),args=process.argv.slice(2);
s.calls.push({command,args,cloudToken:!!process.env.CLOUDFLARE_API_TOKEN,githubToken:!!process.env.GH_TOKEN});
function done(text='',code=0){fs.writeFileSync(file,JSON.stringify(s));if(text)console.log(text);process.exit(code);}
if(command==='git')done(s.local??'${sha}');
if(command==='gh')done(s.remote,s.apiFailure?1:0);
if(command==='npx'&&args.includes('build')){if(s.advance)s.remote='${newer}';done('',s.buildFailure?1:0);}
if(command==='npx'&&args.includes('deploy'))done();
done('Unexpected mock command',9);
`;
  for (const command of ["git", "gh", "npx"])
    await writeFile(join(root, "bin", command), stub, { mode: 0o755 });
  const env = {
    ...process.env,
    PATH: join(root, "bin") + ":" + process.env.PATH,
    MOCK_STATE: statePath,
    GITHUB_ACTIONS: "true",
    GITHUB_REPOSITORY: "owner/project",
    DEPLOY_SOURCE_SHA: sha,
    DEPLOY_DEFAULT_BRANCH: "main",
    DEPLOYMENT_APPROVED: "true",
    RELEASE_GATES_APPROVED: "true",
    CLOUDFLARE_ACCOUNT_ID: "c".repeat(32),
    CLOUDFLARE_API_TOKEN: "synthetic-test-only-never-a-provider-token",
    GH_TOKEN: "synthetic-read-only-test-only",
    ...overrides,
  };
  const result = spawnSync(
    process.execPath,
    [entry, "--env", "production", "--confirm"],
    {
      cwd: root,
      env,
      encoding: "utf8",
      timeout: 30000,
    },
  );
  const state = JSON.parse(await readFile(statePath, "utf8"));
  return {
    result,
    state,
    builds: state.calls.filter(
      (c) => c.command === "npx" && c.args.includes("build"),
    ),
    uploads: state.calls.filter(
      (c) => c.command === "npx" && c.args.includes("deploy"),
    ),
  };
}
test("verified current source deploys only after a token-free build and a second source check", async (t) => {
  const { result, state, builds, uploads } = await scenario(t);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(builds.length, 1);
  assert.equal(uploads.length, 1);
  assert.equal(builds[0].cloudToken, false);
  assert.equal(builds[0].githubToken, false);
  assert.equal(uploads[0].cloudToken, true);
  const commands = state.calls.map(
    (c) => c.command + (c.command === "npx" ? ":" + c.args[2] : ""),
  );
  assert.deepEqual(commands, [
    "git",
    "gh",
    "npx:build",
    "git",
    "gh",
    "npx:deploy",
  ]);
});
test("source already stale refuses before build or upload", async (t) => {
  const r = await scenario(t, { remote: newer });
  assert.notEqual(r.result.status, 0);
  assert.equal(r.builds.length, 0);
  assert.equal(r.uploads.length, 0);
});
test("main advancing during build refuses the upload", async (t) => {
  const r = await scenario(t, { advance: true });
  assert.notEqual(r.result.status, 0);
  assert.equal(r.builds.length, 1);
  assert.equal(r.uploads.length, 0);
  assert.match(r.result.stderr, /advanced/);
});
test("wrong checkout and unreadable GitHub state fail closed", async (t) => {
  for (const flags of [{ local: newer }, { apiFailure: true }]) {
    const r = await scenario(t, flags);
    assert.notEqual(r.result.status, 0);
    assert.equal(r.builds.length, 0);
    assert.equal(r.uploads.length, 0);
  }
});
test("failed build never invokes upload", async (t) => {
  const r = await scenario(t, { buildFailure: true });
  assert.notEqual(r.result.status, 0);
  assert.equal(r.builds.length, 1);
  assert.equal(r.uploads.length, 0);
});
test("missing production approval and missing CI source cannot reach build or upload", async (t) => {
  for (const overrides of [
    { RELEASE_GATES_APPROVED: "" },
    { DEPLOY_SOURCE_SHA: "" },
    { GH_TOKEN: "" },
  ]) {
    const r = await scenario(t, {}, overrides);
    assert.notEqual(r.result.status, 0);
    assert.equal(r.builds.length, 0);
    assert.equal(r.uploads.length, 0);
  }
});

test("all configuration errors are listed before any source, build or upload subprocess", async (t) => {
  const r = await scenario(
    t,
    {},
    {
      DEPLOYMENT_APPROVED: "",
      RELEASE_GATES_APPROVED: "",
      CLOUDFLARE_ACCOUNT_ID: "synthetic-bad-account",
      CLOUDFLARE_API_TOKEN: "",
    },
  );
  assert.notEqual(r.result.status, 0);
  assert.deepEqual(r.state.calls, []);
  for (const name of [
    "DEPLOYMENT_APPROVED",
    "RELEASE_GATES_APPROVED",
    "CLOUDFLARE_ACCOUNT_ID",
    "CLOUDFLARE_API_TOKEN",
  ])
    assert.ok(r.result.stderr.includes(name), name);
  assert.ok(!r.result.stderr.includes("synthetic-bad-account"));
});

test("multiline provider token never reaches a subprocess or appears in diagnostic output", async (t) => {
  const token = "synthetic-private-first-line\nsynthetic-private-second-line";
  const r = await scenario(t, {}, { CLOUDFLARE_API_TOKEN: token });
  assert.notEqual(r.result.status, 0);
  assert.deepEqual(r.state.calls, []);
  assert.match(r.result.stderr, /CLOUDFLARE_API_TOKEN/);
  assert.ok(!r.result.stderr.includes("synthetic-private-first-line"));
  assert.ok(!r.result.stderr.includes("synthetic-private-second-line"));
});
