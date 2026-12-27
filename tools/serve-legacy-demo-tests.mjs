// TEST HARNESS ONLY. Never imported by app routes or included in deployment.
// Keeps retained demo component regressions executable without a public demo entry.
import { cp, mkdir, rm, symlink, readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
const root = process.cwd();
const target = path.join(root, ".cache/legacy-demo-test-app");
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
for (const item of [
  "app",
  "components",
  "lib",
  "public",
  "pwa",
  "tools",
  "supabase",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next.config.ts",
  "postcss.config.mjs",
  "next-env.d.ts",
  "CHANGELOG.md",
])
  await cp(path.join(root, item), path.join(target, item), { recursive: true });
await symlink(
  path.join(root, "node_modules"),
  path.join(target, "node_modules"),
  process.platform === "win32" ? "junction" : "dir",
);
for (const [source, destination] of Object.entries({
  "home.tsx": "app/page.tsx",
  "screen.tsx": "app/[screen]/page.tsx",
  "service-worker.js": "pwa/service-worker.js",
  "offline.html": "pwa/offline.html",
  "manifest.webmanifest": "public/manifest.webmanifest",
}))
  await cp(
    path.join(root, "tests/fixtures/legacy-demo", source),
    path.join(target, destination),
  );
// Label this isolated fixture honestly; its legacy worker still has five demo routes.
const fixturePwaBuilder = path.join(target, "tools/build-pwa.mjs");
await writeFile(
  fixturePwaBuilder,
  (await readFile(fixturePwaBuilder, "utf8")).replace(
    "+0 navigation routes.",
    "+5 test-only demo routes.",
  ),
);
// Keep dependency symlinks inside the explicit Turbopack workspace root.
const fixtureConfig = path.join(target, "next.config.ts");
await writeFile(
  fixtureConfig,
  (await readFile(fixtureConfig, "utf8")).replace(
    "const config: NextConfig = {",
    `const config: NextConfig = { outputFileTracingRoot: ${JSON.stringify(root)}, turbopack: {root: ${JSON.stringify(root)}},`,
  ),
);
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
for (const key of [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "APP_ORIGIN",
  "CLOUDFLARE_API_TOKEN",
  "CLOUDFLARE_ACCOUNT_ID",
])
  delete env[key];
let child;
function run(args) {
  return new Promise((resolve, reject) => {
    child = spawn(process.execPath, args, {
      cwd: target,
      env,
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`Legacy test fixture exited ${code}`)),
    );
  });
}
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    child?.kill(signal);
    process.exit(0);
  });
await run([path.join(root, "node_modules/next/dist/bin/next"), "build"]);
await run([path.join(target, "tools/build-pwa.mjs")]);
console.log(
  "TEST ONLY: retained demo components on loopback port3001; production routes are unchanged.",
);
await run([
  path.join(root, "node_modules/next/dist/bin/next"),
  "start",
  "--hostname",
  "127.0.0.1",
  "--port",
  "3001",
]);
