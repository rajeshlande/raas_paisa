// One-shot local fixture test runner; no hosted services or credentials used.
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
const children = [];
function run(args, env = {}) {
  const child = spawn(process.execPath, args, {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
  children.push(child);
  return child;
}
async function ready(url, child) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null)
      throw new Error("Test server exited before startup.");
    try {
      await fetch(url);
      return;
    } catch {}
    await delay(200);
  }
  throw new Error(`Test server did not start: ${url}`);
}
let code = 1;
try {
  const gateway = run(["tests/fixtures/supabase-gateway.mjs"]);
  await ready("http://127.0.0.1:54330/auth/v1/user", gateway);
  const app = run(
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3002",
    ],
    {
      SUPABASE_URL: "http://127.0.0.1:54330",
      SUPABASE_PUBLISHABLE_KEY:
        "sb_publishable_local_fixture_key_not_a_real_project",
      APP_ORIGIN: "http://localhost:3002",
    },
  );
  await ready("http://localhost:3002/account/login", app);
  const tests = run([
    "node_modules/@playwright/test/cli.js",
    "test",
    "--config",
    "playwright.backend.config.ts",
    ...process.argv.slice(2),
  ]);
  code = await new Promise((resolve) =>
    tests.on("exit", (value) => resolve(value ?? 1)),
  );
} finally {
  for (const child of children.reverse())
    if (child.exitCode === null) child.kill("SIGTERM");
}
process.exitCode = code;
