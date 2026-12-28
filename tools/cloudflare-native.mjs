// The only application publisher. Called by Workers Builds, never GitHub/local CLI.
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  releaseSettings,
  requirePolicy,
  clients,
  verifyNative,
  childEnvironment,
  run,
} from "./cloudflare-release.mjs";
const stamp = ".cache/cloudflare-native-ready.json";
export async function nativeRelease(
  mode,
  env,
  {
    c,
    check = verifyNative,
    execute = run,
    files = { mkdir, readFile, writeFile, rm },
    nodeVersion = process.versions.node,
  } = {},
) {
  requirePolicy(
    ["build", "deploy"].includes(mode),
    "Use cloudflare:build or cloudflare:deploy in Workers Builds only; no alternate target.",
  );
  if (mode === "build") await files.rm(stamp, { force: true });
  releaseSettings(env, "native");
  requirePolicy(
    nodeVersion === "26.14.0",
    "Workers Builds must use pinned Node 26.14.0; no runtime fallback.",
  );
  requirePolicy(
    /^npm\/11\.21\.3(?: |$)/.test(env.npm_config_user_agent ?? ""),
    "Workers Builds must run these scripts through pinned npm 11.21.3.",
  );
  c ??= clients(env);
  if (mode === "build") {
    await check(c, env);
    // Workers auto-install MUST be off. Install scripts and app build get neither provider nor GitHub credentials.
    const clean = childEnvironment(env);
    await execute("npm", ["ci"], clean);
    await execute(process.execPath, ["tools/release.mjs", "verify"], clean);
    await execute("npm", ["run", "check:deployment"], clean);
    await execute(
      "npx",
      ["--no-install", "opennextjs-cloudflare", "build", "--env", "production"],
      clean,
    );
    await check(c, env);
    await files.mkdir(".cache", { recursive: true });
    await files.writeFile(
      stamp,
      JSON.stringify({
        sha: env.WORKERS_CI_COMMIT_SHA,
        build: env.WORKERS_CI_BUILD_UUID,
      }) + "\n",
      { mode: 0o600 },
    );
    console.log(
      "Native production build verified. Upload is a separate guarded native deploy phase.",
    );
  } else {
    let ready;
    try {
      ready = JSON.parse(await files.readFile(stamp, "utf8"));
    } catch {
      throw new Error(
        "No completed build for this native invocation. Cached or partial output cannot deploy.",
      );
    }
    requirePolicy(
      ready?.sha === env.WORKERS_CI_COMMIT_SHA &&
        ready.build === env.WORKERS_CI_BUILD_UUID,
      "Build stamp belongs to another SHA/invocation; no upload.",
    );
    await check(c, env);
    await files.rm(stamp, { force: true });
    await execute(
      "npx",
      [
        "--no-install",
        "opennextjs-cloudflare",
        "deploy",
        "--env",
        "production",
      ],
      childEnvironment(env, true),
    );
    console.log(
      "Native deploy command completed. Verify live runtime/acceptance separately.",
    );
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    requirePolicy(
      process.argv.length === 3,
      "Exactly one native phase is required; no deployment flags/targets.",
    );
    await nativeRelease(process.argv[2], process.env);
  } catch (error) {
    console.error("Native publication stopped:", error.message);
    process.exitCode = 1;
  }
}
