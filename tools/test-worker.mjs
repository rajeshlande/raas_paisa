// Brief local workerd smoke run; no tokens, hosted services or deployment.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, mkdir, writeFile, readdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
const origin = "http://127.0.0.1:8788";
for (const key of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "APP_ORIGIN"])
  assert.ok(!process.env[key], "Worker smoke expects an unconfigured app");
for (const path of [
  ".dev.vars",
  ".dev.vars.staging",
  ".env",
  ".env.local",
  ".env.production",
  ".env.production.local",
]) {
  let exists = false;
  try {
    await readFile(path);
    exists = true;
  } catch {}
  assert.ok(!exists, "Worker smoke refuses local environment/secret files");
}
const processEnv = {
  ...process.env,
  WRANGLER_SEND_METRICS: "false",
  CI: "true",
};
delete processEnv.CLOUDFLARE_API_TOKEN;
delete processEnv.CLOUDFLARE_ACCOUNT_ID;
const child = spawn(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--local",
    "--env",
    "staging",
    "--ip",
    "127.0.0.1",
    "--port",
    "8788",
  ],
  { env: processEnv, stdio: ["ignore", "pipe", "pipe"], detached: true },
);
let logs = "";
for (const stream of [child.stdout, child.stderr])
  stream.on("data", (chunk) => {
    logs = (logs + chunk).slice(-14000);
  });
const report = {
  applicationVersion: JSON.parse(await readFile("package.json", "utf8"))
    .version,
  scope:
    "Local workerd smoke, unconfigured accounts only; no hosted or real Auth runtime certification",
  checks: [],
};
async function check(name, fn) {
  await fn();
  report.checks.push({ name, status: "pass" });
  console.log("PASS", name);
}
try {
  let ready = false;
  for (let i = 0; i < 240; i++) {
    if (child.exitCode !== null)
      throw new Error("Local Wrangler exited before readiness");
    try {
      ready = (await fetch(origin + "/login")).ok;
      if (ready) break;
    } catch {}
    await delay(250);
  }
  assert.ok(ready, "Local workerd did not become ready");
  await check(
    "legacy login redirects to the real account entry in workerd",
    async () => {
      const r = await fetch(origin + "/login");
      assert.equal(r.status, 200);
      assert.equal(new URL(r.url).pathname, "/account/login");
      assert.match(await r.text(), /Cloud accounts aren’t connected yet/);
    },
  );
  await check(
    "unconfigured account page renders privately in workerd",
    async () => {
      const r = await fetch(origin + "/account");
      assert.equal(r.status, 200);
      assert.match(r.headers.get("cache-control") ?? "", /no-store/);
      assert.match(
        await r.text(),
        /no project is configured in this environment/i,
      );
    },
  );
  await check(
    "finance API fails closed with private CDN/cache headers",
    async () => {
      const r = await fetch(origin + "/api/finance/summary?month=2020-01");
      assert.equal(r.status, 503);
      assert.match(r.headers.get("cache-control") ?? "", /no-store/);
      assert.equal(r.headers.get("cdn-cache-control"), "no-store");
      assert.match((await r.json()).error, /not configured/);
    },
  );
  await check(
    "unconfigured Auth callback fails closed instead of redirecting externally",
    async () => {
      const r = await fetch(
        origin + "/api/auth/callback?code=invalid&next=https://example.invalid",
        { redirect: "manual" },
      );
      assert.equal(r.status, 503);
      assert.match(r.headers.get("cache-control") ?? "", /no-store/);
      assert.equal(r.headers.get("location"), null);
    },
  );
  await check(
    "served PWA worker equals production build and has no-store headers",
    async () => {
      const r = await fetch(origin + "/sw.js");
      assert.equal(r.status, 200);
      assert.match(r.headers.get("cache-control") ?? "", /no-store/);
      assert.equal(await r.text(), await readFile("public/sw.js", "utf8"));
      assert.equal(
        await readFile(".open-next/assets/sw.js", "utf8"),
        await readFile("public/sw.js", "utf8"),
      );
    },
  );
  await check(
    "versioned public static scripts retain immutable caching",
    async () => {
      async function script(dir) {
        for (const entry of await readdir(dir, { withFileTypes: true })) {
          const p = dir + "/" + entry.name;
          if (entry.isDirectory()) {
            const match = await script(p);
            if (match) return match;
          } else if (entry.name.endsWith(".js")) return p;
        }
      }
      const path = await script(".open-next/assets/_next/static");
      assert.ok(path);
      const r = await fetch(origin + path.replace(".open-next/assets", ""));
      assert.equal(r.status, 200);
      assert.match(r.headers.get("cache-control") ?? "", /immutable/);
    },
  );
  report.status = "pass";
} catch (error) {
  report.status = "fail";
  report.failure = error.message;
  console.error(error.message);
  console.error(logs);
  process.exitCode = 1;
} finally {
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {}
  await Promise.race([
    new Promise((resolve) => {
      if (child.exitCode !== null) resolve();
      else child.once("exit", resolve);
    }),
    delay(3000),
  ]);
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {}
  await mkdir("reports", { recursive: true });
  await writeFile(
    "reports/cloudflare-smoke.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(
    `Local Worker smoke: ${report.status}; ${report.checks.length} passed checks. No deployment.`,
  );
}
