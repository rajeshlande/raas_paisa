// LOCAL workerd + synthetic Auth/Data API double, never real Supabase or deployment.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { request } from "@playwright/test";
const origin = "http://localhost:8789";
const headers = { Origin: origin };
for (const key of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "APP_ORIGIN"])
  assert.ok(!process.env[key], "Only synthetic local settings are accepted");
for (const path of [
  ".env",
  ".env.local",
  ".env.production",
  ".env.production.local",
  ".dev.vars",
  ".dev.vars.staging",
]) {
  let exists = false;
  try {
    await access(path);
    exists = true;
  } catch {}
  assert.ok(!exists, "Refusing environment/secret files");
}
// Refuse an occupied fixture port instead of testing an unknown service.
for (const url of ["http://127.0.0.1:54330/auth/v1/user", `${origin}/login`]) {
  let occupied = false;
  try {
    await fetch(url);
    occupied = true;
  } catch {}
  assert.ok(!occupied, "A local test port is already occupied");
}
const env = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "true" };
delete env.CLOUDFLARE_API_TOKEN;
delete env.CLOUDFLARE_ACCOUNT_ID;
const children = [];
const contexts = [];
let logs = "";
function run(args) {
  const child = spawn(process.execPath, args, {
    env,
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  children.push(child);
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      logs = (logs + chunk).slice(-12000);
    });
  return child;
}
async function ready(url, child) {
  for (let i = 0; i < 160; i++) {
    if (child.exitCode !== null)
      throw new Error("Local test service exited before readiness");
    try {
      await fetch(url);
      return;
    } catch {}
    await delay(250);
  }
  throw new Error("Local test service readiness timed out");
}
async function context(options = {}) {
  const c = await request.newContext({ baseURL: origin, ...options });
  contexts.push(c);
  return c;
}
const report = {
  applicationVersion: JSON.parse(await readFile("package.json", "utf8"))
    .version,
  scope:
    "Loopback-only workerd with synthetic Auth gateway; not hosted Auth or real Supabase",
  checks: [],
  hostedOperations: false,
};
async function check(name, fn) {
  await fn();
  report.checks.push({ name, status: "pass" });
  console.log("PASS", name);
}
try {
  const gateway = run(["tests/fixtures/supabase-gateway.mjs"]);
  await ready("http://127.0.0.1:54330/auth/v1/user", gateway);
  const worker = run([
    "node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--local",
    "--env",
    "staging",
    "--ip",
    "127.0.0.1",
    "--port",
    "8789",
    "--var",
    "SUPABASE_URL:http://127.0.0.1:54330",
    "--var",
    "SUPABASE_PUBLISHABLE_KEY:sb_publishable_local_fixture_key_not_a_real_project",
    "--var",
    `APP_ORIGIN:${origin}`,
  ]);
  await ready(`${origin}/login`, worker);
  const client = await context();
  await check(
    "compiled account middleware uses Edge, with no Node Proxy path",
    async () => {
      const manifest = JSON.parse(
        await readFile(".next/server/middleware-manifest.json", "utf8"),
      );
      assert.ok(
        manifest.middleware["/"]?.matchers.some(
          (m) => m.originalSource === "/account/:path*",
        ),
      );
    },
  );
  await check(
    "anonymous account SSR redirects privately without demo fallback",
    async () => {
      const r = await client.get("/account", { maxRedirects: 0 });
      assert.equal(r.status(), 307);
      assert.match(r.headers().location, /\/account\/login$/);
      assert.match(r.headers()["cache-control"], /no-store/);
      assert.equal(r.headers()["cdn-cache-control"], "no-store");
    },
  );
  await check(
    "synthetic login writes HttpOnly same-site account cookies",
    async () => {
      const r = await client.post("/api/auth/session", {
        headers,
        data: {
          action: "login",
          email: "alpha@example.test",
          password: "correct-horse-one",
        },
      });
      assert.equal(r.status(), 200);
      const cookies = (await client.storageState()).cookies.filter((c) =>
        c.name.includes("auth-token"),
      );
      assert.ok(cookies.length > 0);
      assert.ok(
        cookies.every(
          (c) => c.httpOnly && c.sameSite === "Lax" && c.path === "/",
        ),
      );
    },
  );
  await check(
    "authenticated SSR receives the account identity and stays private",
    async () => {
      const r = await client.get("/account");
      assert.equal(r.status(), 200);
      assert.match(await r.text(), /alpha@example\.test/);
      assert.match(r.headers()["cache-control"], /no-store/);
      assert.equal(r.headers()["cdn-cache-control"], "no-store");
    },
  );
  await check(
    "Edge refresh forwards the session and writes refreshed HttpOnly cookies",
    async () => {
      const state = await client.storageState();
      const cookie = state.cookies.find((c) => c.name.endsWith("auth-token"));
      assert.ok(
        cookie?.value.startsWith("base64-"),
        "Expected single synthetic session cookie",
      );
      const session = JSON.parse(
        Buffer.from(cookie.value.slice(7), "base64url").toString(),
      );
      // Only synthetic session metadata is made stale; no real token is modified.
      session.expires_at = Math.floor(Date.now() / 1000) - 60;
      cookie.value =
        "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
      const stale = await context({ storageState: state });
      const r = await stale.get("/account");
      assert.equal(r.status(), 200);
      assert.match(await r.text(), /alpha@example\.test/);
      const setCookies = r
        .headersArray()
        .filter((h) => h.name.toLowerCase() === "set-cookie");
      assert.ok(
        setCookies.some((h) => /HttpOnly/i.test(h.value)),
        "Refresh must return HttpOnly cookies, not just render with an in-memory session",
      );
      const updated = (await stale.storageState()).cookies.find(
        (c) => c.name === cookie.name,
      );
      assert.ok(updated?.httpOnly && updated.sameSite === "Lax");
      const fresh = JSON.parse(
        Buffer.from(updated.value.slice(7), "base64url").toString(),
      );
      assert.ok(fresh.expires_at > Math.floor(Date.now() / 1000));
      assert.match(r.headers()["cache-control"], /no-store/);
    },
  );
  await check(
    "Edge refresh clears obsolete chunks and preserves the new session cookie",
    async () => {
      const state = await client.storageState();
      const cookie = state.cookies.find((c) => c.name.endsWith("auth-token"));
      assert.ok(cookie?.value.startsWith("base64-"));
      const session = JSON.parse(
        Buffer.from(cookie.value.slice(7), "base64url").toString(),
      );
      session.expires_at = Math.floor(Date.now() / 1000) - 60;
      session.fixture_padding = "x".repeat(5000);
      const value =
        "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
      state.cookies = state.cookies.filter((c) => c !== cookie);
      for (
        let offset = 0, index = 0;
        offset < value.length;
        offset += 3000, index++
      )
        state.cookies.push({
          ...cookie,
          name: `${cookie.name}.${index}`,
          value: value.slice(offset, offset + 3000),
        });
      const chunked = await context({ storageState: state });
      const r = await chunked.get("/account");
      assert.equal(r.status(), 200);
      assert.match(await r.text(), /alpha@example\.test/);
      const cookies = (await chunked.storageState()).cookies;
      assert.ok(
        cookies.some((c) => c.name === cookie.name && c.httpOnly && c.value),
      );
      assert.ok(
        !cookies.some((c) => c.name.startsWith(cookie.name + ".") && c.value),
      );
      assert.match(r.headers()["cache-control"], /no-store/);
    },
  );
  await check(
    "cross-origin account writes are rejected in workerd",
    async () => {
      const r = await client.post("/api/auth/session", {
        headers: { Origin: "http://untrusted.invalid" },
        data: { action: "logout" },
      });
      assert.equal(r.status(), 403);
      assert.match(r.headers()["cache-control"], /no-store/);
    },
  );
  await check(
    "logout clears account access and anonymous API access fails closed",
    async () => {
      const r = await client.post("/api/auth/session", {
        headers,
        data: { action: "logout" },
      });
      assert.equal(r.status(), 200);
      const page = await client.get("/account", { maxRedirects: 0 });
      assert.equal(page.status(), 307);
      const api = await client.get("/api/finance/summary?month=2026-12");
      assert.equal(api.status(), 401);
      assert.match(api.headers()["cache-control"], /no-store/);
    },
  );
  report.status = "pass";
} catch (error) {
  report.status = "fail";
  report.failure = error.message;
  console.error(error.message);
  // Runtime logs can include synthetic cookies; never persist them to reports.
  console.error(logs.replace(/sb-[^\s]+/g, "[synthetic-cookie-redacted]"));
  process.exitCode = 1;
} finally {
  for (const c of contexts) await c.dispose();
  for (const child of children.reverse()) {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {}
    await Promise.race([
      new Promise((resolve) =>
        child.exitCode !== null ? resolve() : child.once("exit", resolve),
      ),
      delay(2000),
    ]);
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {}
  }
  await mkdir("reports/p8-remediation", { recursive: true });
  await writeFile(
    "reports/p8-remediation/worker-account.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(
    `Local configured Worker: ${report.status}; ${report.checks.length} checks. Synthetic gateway only.`,
  );
}
