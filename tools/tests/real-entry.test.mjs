import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = (p) => readFileSync(p, "utf8");
test("public routes use server account redirects without mounting the demo", () => {
  assert.match(read("app/page.tsx"), /redirect\("\/account"\)/);
  const routes = read("app/[screen]/page.tsx");
  for (const path of [
    "/account/login",
    "/account/signup",
    "/account/forgot-password",
    "/account",
  ])
    assert.ok(routes.includes('"' + path + '"'));
  assert.doesNotMatch(
    read("app/page.tsx") + routes,
    /FinanceApp|sessionStorage|localStorage/,
  );
  assert.match(routes, /notFound\(\)/);
});
test("account setup/auth and offline page have no demo entry links", () => {
  for (const file of [
    "components/cloud/setup.tsx",
    "components/cloud/auth.tsx",
    "pwa/offline.html",
    "app/not-found.tsx",
    "app/error.tsx",
  ]) {
    const source = read(file);
    assert.doesNotMatch(
      source,
      /href="\/(?:login|signup|dashboard)"|Explore the demo|Open the separate demo|Separate demo|Open saved demo/,
    );
  }
});
test("installed app launches the real account flow", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.start_url, "/account");
  assert.equal(manifest.shortcuts[0].url, "/account");
  assert.doesNotMatch(manifest.description, /demo/i);
});
test("worker precache excludes all entry and private pages, keeps prior assets only", () => {
  const source = read("pwa/service-worker.js");
  const context = { self: { addEventListener() {} } };
  vm.runInNewContext(
    source
      .replace('"__PWA_VERSION__"', '"test"')
      .replace("__PWA_ASSETS__", '["/offline.html", "/_next/static/test.js"]') +
      ";globalThis.paths=PRECACHE;",
    context,
  );
  assert.deepEqual(Array.from(context.paths), [
    "/offline.html",
    "/_next/static/test.js",
  ]);
  assert.match(source, /\/account/);
  assert.doesNotMatch(source, /localStorage\.clear|indexedDB\.deleteDatabase/);
  assert.match(source, /request\.mode === "navigate"/);
});

test("offline entry aliases cannot revive cached demo HTML; private routes stay network-only", async () => {
  const listeners = {};
  let response;
  const context = {
    self: {
      location: { origin: "https://app.test" },
      addEventListener: (name, fn) => (listeners[name] = fn),
    },
    URL,
    caches: {
      open: async () => ({
        match: async (path) => {
          assert.equal(
            path,
            "/offline.html",
            "must not look up cached demo navigation",
          );
          return "safe offline notice";
        },
      }),
    },
    fetch: async () => {
      throw Error("offline");
    },
    Response: { error: () => "network error" },
  };
  vm.runInNewContext(
    read("pwa/service-worker.js")
      .replace('"__PWA_VERSION__"', '"test"')
      .replace("__PWA_ASSETS__", '["/offline.html"]'),
    context,
  );
  for (const path of [
    "/",
    "/login",
    "/signup",
    "/forgot-password",
    "/dashboard",
  ]) {
    response = undefined;
    listeners.fetch({
      request: {
        method: "GET",
        url: "https://app.test" + path,
        mode: "navigate",
        headers: { has: () => false },
      },
      respondWith: (promise) => (response = promise),
    });
    assert.equal(await response, "safe offline notice");
  }
  for (const path of [
    "/account",
    "/account/login",
    "/api/auth/session",
    "/api/finance/transactions",
  ]) {
    response = undefined;
    listeners.fetch({
      request: {
        method: "GET",
        url: "https://app.test" + path,
        mode: "navigate",
        headers: { has: () => false },
      },
      respondWith: (promise) => (response = promise),
    });
    assert.equal(
      response,
      undefined,
      "private routes must not have a worker cache fallback",
    );
  }
});
