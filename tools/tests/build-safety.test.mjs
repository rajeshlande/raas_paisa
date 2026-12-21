import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { createRequire } from "node:module";
import vm from "node:vm";
import { terser } from "@node-minify/terser";
const json = async (path) => JSON.parse(await readFile(path, "utf8"));

test("the minifier override is scoped, patched and lockfile-resolved", async () => {
  const pkg = await json("package.json");
  const version = pkg.overrides["@node-minify/terser"].terser;
  const [major, minor, patch] = version.split(".").map(Number);
  assert.ok(major === 5 && (minor > 51 || (minor === 51 && patch >= 3)));
  assert.deepEqual(Object.keys(pkg.overrides), ["@node-minify/terser"]);
  const lock = await json("package-lock.json");
  assert.equal(lock.packages["node_modules/terser"].version, version);
  const require = createRequire(import.meta.url);
  const wrapperRequire = createRequire(require.resolve("@node-minify/terser"));
  assert.equal(
    (await json(wrapperRequire.resolve("terser/package.json"))).version,
    version,
  );
});

test("the existing minifier wrapper retains functional output with patched Terser", async () => {
  const result = await terser({
    settings: { options: { compress: true, mangle: true } },
    content: "globalThis.answer = [1, 2, 3].map(value => value * 2).join(',');",
  });
  assert.equal(typeof result.code, "string");
  const context = {};
  vm.runInNewContext(result.code, context, { timeout: 1000 });
  assert.equal(context.answer, "2,4,6");
});

test("account refresh uses the Edge middleware convention, not experimental Node Proxy", async () => {
  const source = await readFile("middleware.ts", "utf8");
  assert.match(source, /export async function middleware\(/);
  assert.doesNotMatch(
    source,
    /runtime:\s*["'](?:nodejs|experimental-edge)["']/,
  );
  assert.match(source, /matcher: \["\/account\/:path\*"\]/);
  assert.match(source, /await supabase\.auth\.getUser\(\)/);
  assert.match(source, /httpOnly: true/);
  assert.match(source, /PRIVATE_HEADERS/);
  await assert.rejects(access("proxy.ts"));
});

test("the compiled account middleware is in the Edge manifest", async () => {
  const manifest = await json(".next/server/middleware-manifest.json");
  const middleware = manifest.middleware["/"];
  assert.ok(
    middleware,
    "Expected built Edge middleware; build before this check",
  );
  assert.equal(middleware.name, "middleware");
  assert.ok(
    middleware.matchers.some((m) => m.originalSource === "/account/:path*"),
  );
  assert.ok(middleware.files.length > 0);
});
