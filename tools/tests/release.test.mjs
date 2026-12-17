import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  bumpVersion,
  validateHistory,
  prepareRelease,
  renderChangelog,
} from "../release.mjs";
const script = fileURLToPath(new URL("../release.mjs", import.meta.url));
const history = {
  unreleased: { Added: ["A useful improvement."], Changed: [], Fixed: [] },
  releases: [
    {
      version: "0.2.0",
      date: "2026-12-07",
      sections: { Added: ["Version baseline."] },
    },
  ],
};
const pkg = { name: "release-fixture", version: "0.2.0" };
const lock = {
  name: pkg.name,
  version: pkg.version,
  lockfileVersion: 3,
  packages: {
    "": { name: pkg.name, version: pkg.version },
    "node_modules/example": { version: "1.2.3" },
  },
};
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "raas-release-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, "lib"));
  for (const [file, value] of Object.entries({
    "package.json": pkg,
    "package-lock.json": lock,
    "lib/release-history.json": history,
  }))
    await fs.writeFile(
      path.join(root, file),
      JSON.stringify(value, null, 2) + "\n",
    );
  await fs.writeFile(path.join(root, "CHANGELOG.md"), renderChangelog(history));
  return root;
}
const cli = (root, ...args) =>
  spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: "utf8",
  });
const json = async (root, file) =>
  JSON.parse(await fs.readFile(path.join(root, file), "utf8"));
for (const [kind, expected] of [
  ["patch", "0.2.1"],
  ["minor", "0.3.0"],
  ["major", "1.0.0"],
])
  test(`${kind} follows semantic versioning`, () =>
    assert.equal(bumpVersion(pkg.version, kind), expected));
test("invalid versions and unknown increments are rejected", () => {
  for (const version of [
    "01.2.3",
    "1.2",
    "v1.2.3",
    "1.2.3-beta",
    "1.2.3+build",
    "1.2.3x",
    "-1.0.0",
    "9007199254740992.0.0",
  ])
    assert.throws(() => bumpVersion(version, "patch"));
  assert.throws(() => bumpVersion("1.2.3", "minor-ish"));
});
test("preparation synchronizes all versions, preserves dependencies and consumes Unreleased once", () => {
  const result = prepareRelease(pkg, lock, history, "minor", "2026-12-08");
  assert.equal(result.pkg.version, "0.3.0");
  assert.equal(result.lock.version, "0.3.0");
  assert.equal(result.lock.packages[""].version, "0.3.0");
  assert.deepEqual(
    result.lock.packages["node_modules/example"],
    lock.packages["node_modules/example"],
  );
  assert.deepEqual(result.history.releases[0].sections, history.unreleased);
  assert.deepEqual(result.history.unreleased, {
    Added: [],
    Changed: [],
    Fixed: [],
  });
  assert.equal(history.releases.length, 1);
  assert.equal(pkg.version, "0.2.0");
});
test("dates, lock drift, empty notes, duplicate versions and ordering fail closed", () => {
  for (const date of ["2026-02-30", "2026-13-01", "wrong", "2026-12-06"])
    assert.throws(() => prepareRelease(pkg, lock, history, "patch", date));
  assert.throws(() =>
    prepareRelease(
      pkg,
      { ...lock, version: "9.9.9" },
      history,
      "patch",
      "2026-12-08",
    ),
  );
  const empty = structuredClone(history);
  empty.unreleased = { Added: [] };
  assert.throws(() => prepareRelease(pkg, lock, empty, "patch", "2026-12-08"));
  const duplicate = structuredClone(history);
  duplicate.releases.push(duplicate.releases[0]);
  assert.throws(() => validateHistory(duplicate, pkg.version));
  assert.throws(() => validateHistory(history, "0.3.0"));
});
test("malformed notes, multiline markup and unsupported groups are rejected", () => {
  for (const sections of [
    { Added: [""] },
    { Added: ["one\ntwo"] },
    { Added: ["<script>"] },
    { Surprise: ["hello"] },
    { Added: "not a list" },
  ])
    assert.throws(() =>
      validateHistory({ ...history, unreleased: sections }, pkg.version),
    );
});
test("dry run never modifies files; explicit write updates package, lock, history and changelog", async (t) => {
  const root = await fixture(t);
  const before = await fs.readFile(path.join(root, "package.json"), "utf8");
  let result = cli(root, "minor", "--date=2026-12-08");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Dry run/);
  assert.equal(
    await fs.readFile(path.join(root, "package.json"), "utf8"),
    before,
  );
  result = cli(root, "minor", "--write", "--date=2026-12-08");
  assert.equal(result.status, 0, result.stderr);
  assert.equal((await json(root, "package.json")).version, "0.3.0");
  assert.equal(
    (await json(root, "package-lock.json")).packages[""].version,
    "0.3.0",
  );
  assert.equal(
    (await json(root, "lib/release-history.json")).releases[0].version,
    "0.3.0",
  );
  assert.match(
    await fs.readFile(path.join(root, "CHANGELOG.md"), "utf8"),
    /\[0.3.0\] — 2026-12-08/,
  );
  assert.equal(cli(root, "check").status, 0);
  result = cli(root, "patch", "--write", "--date=2026-12-09");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unreleased/);
  assert.equal((await json(root, "package.json")).version, "0.3.0");
});
test("drift is detected and notes regeneration does not bump the version", async (t) => {
  const root = await fixture(t);
  await fs.appendFile(path.join(root, "CHANGELOG.md"), "manual drift\n");
  assert.notEqual(cli(root, "check").status, 0);
  assert.notEqual(cli(root, "patch", "--write").status, 0);
  assert.equal(cli(root, "notes").status, 0);
  assert.equal(cli(root, "check").status, 0);
  assert.equal((await json(root, "package.json")).version, "0.2.0");
});
test("invalid flags and concurrent writers cannot mutate the release", async (t) => {
  const root = await fixture(t);
  for (const flags of [
    ["patch", "--write", "--dry-run"],
    ["patch", "--unknown"],
    ["notes", "--dry-run"],
    ["patch", "--date=2026-12-08", "--date=2026-12-09"],
  ])
    assert.notEqual(cli(root, ...flags).status, 0);
  await fs.writeFile(path.join(root, ".release.lock"), "fixture");
  const result = cli(root, "patch", "--write");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Another release/);
  assert.equal((await json(root, "package.json")).version, "0.2.0");
});
test("local tags require own clean committed Git repository and reject duplicates; never push", async (t) => {
  const root = await fixture(t);
  assert.notEqual(cli(root, "tag", "--write").status, 0);
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "--quiet");
  git("config", "user.name", "Local test fixture");
  git("config", "user.email", "fixture@example.invalid");
  git("add", ".");
  git("commit", "--quiet", "-m", "Fixture release");
  // The writer lock is deliberately ignored in real projects too.
  await fs.writeFile(path.join(root, ".gitignore"), ".release.lock\n");
  git("add", ".gitignore");
  git("commit", "--quiet", "-m", "Ignore transient lock");
  let result = cli(root, "tag");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(git("tag", "--list"), "");
  await fs.writeFile(path.join(root, "dirty.txt"), "unreviewed");
  assert.notEqual(cli(root, "tag", "--write").status, 0);
  await fs.rm(path.join(root, "dirty.txt"));
  result = cli(root, "tag", "--write");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(git("tag", "--list"), "v0.2.0");
  assert.equal(git("cat-file", "-t", "v0.2.0"), "tag");
  assert.notEqual(cli(root, "tag", "--write").status, 0);
  assert.equal(git("remote"), "");
});

test("handoff verification rejects pending work and passes after an explicit version bump", async (t) => {
  const root = await fixture(t);
  const pending = cli(root, "verify");
  assert.notEqual(pending.status, 0);
  assert.match(pending.stderr, /Unreleased notes/);
  assert.equal(cli(root, "check").status, 0);
  assert.notEqual(cli(root, "verify", "--write").status, 0);
  const prepared = cli(root, "patch", "--write", "--date=2026-12-08");
  assert.equal(prepared.status, 0, prepared.stderr);
  const verified = cli(root, "verify");
  assert.equal(verified.status, 0, verified.stderr);
  assert.match(verified.stdout, /v0.2.1/);
});
