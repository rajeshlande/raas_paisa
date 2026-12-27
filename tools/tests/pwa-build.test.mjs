import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  copyFile,
  readFile,
  writeFile,
  rm,
  access,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const project = process.cwd();
async function fixture(t, source = true) {
  const root = await mkdtemp(path.join(tmpdir(), "raas-pwa-build-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const dir of ["pwa", "tools", ".next/static/chunks"])
    await mkdir(path.join(root, dir), { recursive: true });
  for (const file of [
    "tools/build-pwa.mjs",
    "pwa/service-worker.js",
    ...(source ? ["pwa/offline.html"] : []),
  ])
    await copyFile(path.join(project, file), path.join(root, file));
  await writeFile(path.join(root, ".next/BUILD_ID"), "clean-fixture");
  await writeFile(
    path.join(root, ".next/static/chunks/example.js"),
    "/* public asset */",
  );
  return root;
}
function build(root) {
  return execFileSync(process.execPath, ["tools/build-pwa.mjs"], {
    cwd: root,
    encoding: "utf8",
    stdio: "pipe",
  });
}

test("clean PWA build creates the ignored offline shell from maintained source", async (t) => {
  const root = await fixture(t);
  await assert.rejects(access(path.join(root, "public/offline.html")));
  build(root);
  assert.equal(
    await readFile(path.join(root, "public/offline.html"), "utf8"),
    await readFile(path.join(root, "pwa/offline.html"), "utf8"),
  );
  assert.match(
    await readFile(path.join(root, "public/offline.html"), "utf8"),
    /Try your account again/,
  );
});

test("repeated PWA builds replace stale offline output rather than relying on it", async (t) => {
  const root = await fixture(t);
  build(root);
  await writeFile(path.join(root, "public/offline.html"), "STALE");
  build(root);
  assert.equal(
    await readFile(path.join(root, "public/offline.html"), "utf8"),
    await readFile(path.join(root, "pwa/offline.html"), "utf8"),
  );
});

test("missing maintained offline source fails the PWA build instead of emitting a broken worker", async (t) => {
  const root = await fixture(t, false);
  assert.throws(() => build(root));
  await assert.rejects(access(path.join(root, "public/sw.js")));
});

test("generated worker has resolved placeholders and only public precache paths", async (t) => {
  const root = await fixture(t);
  build(root);
  const source = await readFile(path.join(root, "public/sw.js"), "utf8");
  assert.doesNotMatch(source, /__PWA_(?:VERSION|ASSETS)__/);
  const context = { self: { addEventListener() {} } };
  vm.runInNewContext(source + ";globalThis.paths = PRECACHE;", context, {
    timeout: 1000,
  });
  assert.ok(context.paths.includes("/offline.html"));
  assert.ok(context.paths.includes("/_next/static/chunks/example.js"));
  assert.ok(
    context.paths.every(
      (p) =>
        p.startsWith("/") &&
        !p.startsWith("//") &&
        !/^\/(?:account|api)(?:\/|$)/.test(p) &&
        !p.includes("?"),
    ),
  );
});
