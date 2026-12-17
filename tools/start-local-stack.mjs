// Start only a fresh disposable local stack. No remote/reset/project-link operations.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import http from "node:http";
import { setTimeout as delay } from "node:timers/promises";
const run = promisify(execFile);
if (process.argv.slice(2).join(" ") !== "--disposable-local")
  throw new Error(
    "Requires --disposable-local. Existing stacks are never replaced.",
  );
assert.ok(
  !process.env.DOCKER_HOST ||
    process.env.DOCKER_HOST === "unix:///var/run/docker.sock",
  "Only the local Unix Docker socket is supported",
);
assert.ok(
  !process.env.DOCKER_CONTEXT || process.env.DOCKER_CONTEXT === "default",
  "Remote Docker contexts are unsupported",
);
assert.match(
  await readFile("supabase/config.jsonc", "utf8"),
  /"project_id"\s*:\s*"raas_paisa"/,
  "Run from the canonical project root",
);
const names = ["supabase_kong_raas_paisa", "supabase_db_raas_paisa"];
for (const name of names) {
  let exists = false;
  try {
    await run("docker", ["inspect", name]);
    exists = true;
  } catch {}
  if (exists)
    throw new Error(
      "Named stack already exists. Inspect it; this tool never resets an existing stack.",
    );
}
function docker(method, path, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        socketPath: "/var/run/docker.sock",
        method,
        path: "/v1.45" + path,
        headers: body
          ? {
              "Content-Type": Buffer.isBuffer(body)
                ? "application/x-tar"
                : "application/json",
            }
          : {},
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const data = Buffer.concat(chunks);
          if (res.statusCode >= 400)
            reject(
              new Error(`Docker local operation failed (${res.statusCode})`),
            );
          else resolve(data);
        });
      },
    );
    req.on("error", reject);
    req.end(
      body ? (Buffer.isBuffer(body) ? body : JSON.stringify(body)) : undefined,
    );
  });
}
await run(
  "npx",
  [
    "--no-install",
    "supabase",
    "start",
    "--exclude",
    "realtime,storage-api,imgproxy,mailpit,studio,edge-runtime,logflare,vector,supavisor",
  ],
  { maxBuffer: 10 * 1024 * 1024 },
);
// CLI publishes wildcard ports explicitly, overriding dockerd's default IP.
// Recreate just the published containers with loopback mappings before use.
// Kong's CLI-injected files are retained as an in-memory tar (including ownership).
for (const name of names) {
  const info = JSON.parse((await run("docker", ["inspect", name])).stdout)[0];
  assert.equal(info.Config.Labels["com.supabase.cli.project"], "raas_paisa");
  const archive = name.includes("kong")
    ? await docker("GET", `/containers/${name}/archive?path=/home/kong`)
    : null;
  const config = {
    ...info.Config,
    HostConfig: info.HostConfig,
    NetworkingConfig: {
      EndpointsConfig: Object.fromEntries(
        Object.entries(info.NetworkSettings.Networks).map(
          ([network, value]) => [network, { Aliases: value.Aliases }],
        ),
      ),
    },
  };
  for (const bindings of Object.values(config.HostConfig.PortBindings))
    for (const binding of bindings) binding.HostIp = "127.0.0.1";
  await run("docker", ["stop", name]);
  await run("docker", ["rm", name]);
  await docker("POST", `/containers/create?name=${name}`, config);
  if (archive)
    await docker("PUT", `/containers/${name}/archive?path=/home`, archive);
  await run("docker", ["start", name]);
}
for (let n = 0; n < 60; n++) {
  try {
    await run("psql", [
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
      "-XAt",
      "-c",
      "select 1",
    ]);
    break;
  } catch {
    if (n === 59) throw new Error("Local database readiness failed");
    await delay(500);
  }
}
await run("docker", [
  "restart",
  "supabase_auth_raas_paisa",
  "supabase_rest_raas_paisa",
  "supabase_pg_meta_raas_paisa",
]);
const keys = JSON.parse(
  (await run("npx", ["--no-install", "supabase", "status", "--output", "json"]))
    .stdout,
);
let healthy = false;
for (let n = 0; n < 60; n++) {
  try {
    healthy = (
      await fetch("http://127.0.0.1:54321/auth/v1/health", {
        headers: { apikey: keys.PUBLISHABLE_KEY },
      })
    ).ok;
    if (healthy) break;
  } catch {}
  await delay(500);
}
assert.ok(healthy, "Local Auth readiness failed");
console.log(
  "Disposable local PostgreSQL/Auth/PostgREST/pg-meta ready. Published ports are loopback-only. No hosted operations.",
);
console.log(
  "CLI startup briefly uses wildcard bindings before remapping; run only in an isolated development sandbox. Do not use production credentials or data.",
);
