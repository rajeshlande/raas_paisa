import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
const json = async (path) => JSON.parse(await readFile(path, "utf8"));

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
