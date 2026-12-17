// Explicit, disposable LOCAL verification. Never accepts a URL/project reference.
// Requires the named Supabase CLI stack, psql/pg_dump/pg_restore and a production build.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { request } from "@playwright/test";
const exec = promisify(execFile);
if (process.argv.slice(2).join(" ") !== "--disposable-local")
  throw new Error(
    "Requires --disposable-local. No remote targets are supported.",
  );
assert.ok(
  !process.env.DOCKER_HOST ||
    process.env.DOCKER_HOST === "unix:///var/run/docker.sock",
);
assert.ok(
  !process.env.DOCKER_CONTEXT || process.env.DOCKER_CONTEXT === "default",
);
await mkdir(".cache/local-stack", { recursive: true });
const root = process.cwd(),
  stack = "supabase_db_raas_paisa",
  origin = "http://localhost:3003",
  api = "http://127.0.0.1:54321";
const databaseUrl = (db = "postgres") =>
  `postgresql://postgres:postgres@127.0.0.1:54322/${db}`;
const report = {
  applicationVersion: JSON.parse(await readFile("package.json", "utf8"))
    .version,
  scope:
    "Disposable local Supabase only; not hosted or production certification",
  checks: [],
  skippedServices: [
    "realtime",
    "storage",
    "imgproxy",
    "mailpit",
    "studio",
    "edge-runtime",
    "logflare",
    "vector",
    "supavisor",
  ],
  externalGatesSatisfied: false,
};
let app;
const contexts = [];
const temporaryDatabases = [];
const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
const run = async (file, args, options = {}) =>
  (await exec(file, args, { maxBuffer: 20 * 1024 * 1024, ...options })).stdout;
const sql = (query, db = "postgres") =>
  run("psql", [
    databaseUrl(db),
    "-X",
    "-qAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    query,
  ]);
const fileSql = (path, db = "postgres") =>
  run("psql", [
    databaseUrl(db),
    "-X",
    "-qAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-f",
    path,
  ]);
const uuid = () => randomUUID();
async function check(name, fn) {
  const start = Date.now();
  try {
    await fn();
    report.checks.push({
      name,
      status: "pass",
      durationMs: Date.now() - start,
    });
    console.log(`PASS ${name}`);
  } catch (e) {
    report.checks.push({
      name,
      status: "fail",
      durationMs: Date.now() - start,
    });
    throw e;
  }
}
const raw = async (path, { method = "GET", body, token, key } = {}) => {
  const res = await fetch(api + path, {
    method,
    headers: {
      apikey: key ?? keys.PUBLISHABLE_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
};
let keys;
try {
  await check(
    "guard: named disposable stack and loopback-only published ports",
    async () => {
      for (const name of [stack, "supabase_kong_raas_paisa"]) {
        const info = JSON.parse(await run("docker", ["inspect", name]))[0];
        assert.equal(
          info.Config.Labels["com.supabase.cli.project"],
          "raas_paisa",
        );
        for (const binds of Object.values(info.HostConfig.PortBindings))
          for (const b of binds)
            assert.equal(
              b.HostIp,
              "127.0.0.1",
              "Refusing network-exposed default credentials",
            );
      }
      assert.equal(
        (await sql("select count(*) from auth.users")).trim(),
        "0",
        "Refusing a stack containing existing users; use a fresh disposable stack",
      );
      keys = JSON.parse(
        await run("npx", [
          "--no-install",
          "supabase",
          "status",
          "--output",
          "json",
        ]),
      );
      assert.equal(keys.API_URL, api);
      assert.ok(keys.PUBLISHABLE_KEY?.startsWith("sb_publishable_"));
      assert.ok(keys.SECRET_KEY?.startsWith("sb_secret_"));
    },
  );
  await check(
    "canonical installer replay and installed checksum ledger",
    async () => {
      await fileSql("supabase/schema.sql");
      const before = await sql(
        "select row_to_json(v) from finance_private.schema_versions v order by revision",
      );
      await fileSql("supabase/schema.sql");
      assert.equal(
        await sql(
          "select row_to_json(v) from finance_private.schema_versions v order by revision",
        ),
        before,
      );
      const source = await readFile("supabase/schema.sql", "utf8");
      for (const line of before.trim().split("\n")) {
        const row = JSON.parse(line);
        assert.ok(source.includes(`Payload SHA-256: ${row.checksum}`));
      }
      assert.equal(before.trim().split("\n").length, 4);
      report.schemaSha256 = createHash("sha256").update(source).digest("hex");
    },
  );
  await check(
    "real PostgreSQL v1-to-v4 upgrade, transaction rollback and replay preserve legacy records",
    async () => {
      const db = `rp_upgrade_${suffix}`;
      temporaryDatabases.push(db);
      await sql(`create database ${db}`);
      // Copy real Supabase Auth/extension definitions, not an emulated auth.uid().
      const bootstrap = `${root}/.cache/local-stack/auth-bootstrap.sql`;
      await run("pg_dump", [
        databaseUrl(),
        "--schema=auth",
        "--schema=extensions",
        "--no-owner",
        "--no-acl",
        `--file=${bootstrap}`,
      ]);
      await fileSql(bootstrap, db);
      const source = await readFile("supabase/schema.sql", "utf8");
      function revisionOne(s) {
        return s
          .replace(
            /^-- BEGIN SCHEMA STEP (\d+) VERSION [^\n]+\n[\s\S]*?^-- END SCHEMA STEP \1\n/gm,
            (block, n) => (Number(n) > 1 ? "" : block),
          )
          .replace(/^-- Schema-Version: .+$/m, "-- Schema-Version: 1.0.0")
          .replace(/^-- Schema-Revision: \d+$/m, "-- Schema-Revision: 1")
          .replace("where revision > 4)", "where revision > 1)")
          .replace("schema_versions) <> 4", "schema_versions) <> 1")
          .replace(
            "where revision=4 and version='1.3.0'",
            "where revision=1 and version='1.0.0'",
          );
      }
      const old = `${root}/.cache/local-stack/revision-one.sql`,
        bad = `${root}/.cache/local-stack/injected-rollback.sql`;
      await writeFile(old, revisionOne(source));
      await fileSql(old, db);
      const id = uuid();
      const legacyConfig = Object.fromEntries(
        ["income", "expense"].map((t) => [
          t,
          {
            categories: [
              {
                id: t + "-category-0",
                name: t === "income" ? "Salary" : "Food & drinks",
                active: true,
                previousNames: [],
              },
            ],
            methods: [
              {
                id: t + "-method-0",
                name: "UPI",
                active: true,
                previousNames: [],
              },
            ],
          },
        ]),
      );
      await sql(
        `insert into auth.users(id)values('${id}');select set_config('request.jwt.claim.sub','${id}',false);insert into public.finance_configuration(configuration)values('${JSON.stringify(legacyConfig)}');insert into public.finance_transactions(user_id,title,type,amount,category,date,method)values('${id}','Retained legacy','expense',101,'Food & drinks','2020-01-01','UPI')`,
        db,
      );
      const before = JSON.parse(
        (
          await sql(
            "select row_to_json(t) from public.finance_transactions t",
            db,
          )
        ).trim(),
      );
      await writeFile(
        bad,
        source.replace(
          "-- Append future complete versioned steps ABOVE",
          () =>
            "do $$begin raise exception 'deliberate local upgrade rollback';end$$;\n-- Append future complete versioned steps ABOVE",
        ),
      );
      let failed = false;
      try {
        await fileSql(bad, db);
      } catch {
        failed = true;
      }
      assert.ok(failed);
      assert.equal(
        (
          await sql(
            "select max(revision) from finance_private.schema_versions",
            db,
          )
        ).trim(),
        "1",
      );
      await fileSql("supabase/schema.sql", db);
      const after = JSON.parse(
        (
          await sql(
            "select row_to_json(t) from public.finance_transactions t",
            db,
          )
        ).trim(),
      );
      for (const k of Object.keys(before))
        assert.deepEqual(after[k], before[k]);
      assert.equal(after.contract_version, 1);
      const ledger = await sql(
        "select row_to_json(v) from finance_private.schema_versions v order by revision",
        db,
      );
      await fileSql("supabase/schema.sql", db);
      assert.equal(
        await sql(
          "select row_to_json(v) from finance_private.schema_versions v order by revision",
          db,
        ),
        ledger,
      );
    },
  );
  await check("generated public types match actual local schema", async () => {
    await run("node", ["tools/generate-database-types.mjs", "--check"]);
  });
  await check(
    "production account server starts against actual local Auth/PostgREST",
    async () => {
      app = spawn(
        process.execPath,
        [
          "node_modules/next/dist/bin/next",
          "start",
          "--hostname",
          "127.0.0.1",
          "--port",
          "3003",
        ],
        {
          stdio: "ignore",
          env: {
            ...process.env,
            SUPABASE_URL: api,
            SUPABASE_PUBLISHABLE_KEY: keys.PUBLISHABLE_KEY,
            APP_ORIGIN: origin,
          },
        },
      );
      for (let n = 0; n < 80; n++) {
        if (app.exitCode !== null)
          throw new Error("Local production server exited");
        try {
          if ((await fetch(origin + "/account/login")).ok) return;
        } catch {}
        await delay(200);
      }
      throw new Error("Local production server did not start");
    },
  );
  const password = `Local-${uuid()}-aA9!`,
    users = [];
  await check(
    "real Auth creates two confirmed owners and one unconfirmed test user",
    async () => {
      for (let n = 0; n < 3; n++) {
        const email = `local-${suffix}-${n}@example.test`;
        const response = await raw("/auth/v1/admin/users", {
          method: "POST",
          key: keys.SECRET_KEY,
          body: { email, password, email_confirm: n < 2 },
        });
        assert.equal(
          response.status,
          200,
          "Local admin test-user provisioning failed",
        );
        assert.ok(response.data.id);
        users.push({ id: response.data.id, email });
      }
    },
  );
  const a = await request.newContext({
      baseURL: origin,
      extraHTTPHeaders: { Origin: origin },
    }),
    b = await request.newContext({
      baseURL: origin,
      extraHTTPHeaders: { Origin: origin },
    }),
    guest = await request.newContext({
      baseURL: origin,
      extraHTTPHeaders: { Origin: origin },
    });
  contexts.push(a, b, guest);
  async function http(ctx, path, { method = "GET", body, status = 200 } = {}) {
    const r = await ctx.fetch(path, { method, data: body });
    assert.equal(
      r.status(),
      status,
      `${method} ${path}: unexpected status ${r.status()}`,
    );
    assert.match(r.headers()["cache-control"] ?? "", /no-store/);
    return r.status() === 204 ? null : r.json();
  }
  await check(
    "unconfirmed and anonymous sessions fail closed; confirmed sessions set HttpOnly cookies",
    async () => {
      await http(guest, "/api/finance/workspace", {
        method: "POST",
        status: 401,
      });
      await http(guest, "/api/auth/session", {
        method: "POST",
        body: { action: "login", email: users[2].email, password },
        status: 401,
      });
      for (const [ctx, user] of [
        [a, users[0]],
        [b, users[1]],
      ]) {
        await http(ctx, "/api/auth/session", {
          method: "POST",
          body: { action: "login", email: user.email, password },
        });
        const state = await ctx.storageState();
        assert.ok(
          state.cookies.some(
            (c) =>
              c.name.includes("auth-token") &&
              c.httpOnly &&
              c.sameSite === "Lax",
          ),
        );
        await http(ctx, "/api/finance/workspace", { method: "POST" });
      }
    },
  );
  let config,
    transactionId = uuid(),
    budgetId = uuid(),
    itemId = uuid(),
    observationId = uuid(),
    initialRevisionId = uuid();
  await check(
    "format opt-in and confirmed account transaction use actual database history guards",
    async () => {
      config = await http(a, "/api/finance/configuration");
      config.configuration.expense.categories.forEach(
        (p) => (p.subcategories = []),
      );
      await http(a, "/api/finance/configuration", {
        method: "PATCH",
        body: {
          contractVersion: 2,
          configuration: config.configuration,
          revision: config.revision,
        },
      });
      config = await http(a, "/api/finance/configuration");
      assert.equal(config.contractVersion, 2);
      await http(a, "/api/finance/transactions", {
        method: "POST",
        status: 201,
        body: {
          id: transactionId,
          contractVersion: 2,
          title: "Real local expense",
          type: "expense",
          amount: "12.34",
          category: "Food & drinks",
          categoryId: "expense-category-0",
          subcategoryId: null,
          subcategoryLabel: null,
          date: "2020-01-07",
          method: "UPI",
          note: "",
        },
      });
      assert.equal(
        (await http(a, "/api/finance/summary?month=2020-01")).expense,
        1234,
      );
      assert.equal(
        (await http(b, "/api/finance/summary?month=2020-01")).expense,
        0,
      );
    },
  );
  let initialBudget, initialSummary;
  await check(
    "budget create/update/delete scalar null arguments work through real PostgREST",
    async () => {
      const fields = {
        contractVersion: 2,
        configurationRevision: config.revision,
        confirmPastEdit: true,
      };
      await http(a, "/api/finance/budgets", {
        method: "POST",
        status: 201,
        body: {
          ...fields,
          id: budgetId,
          month: "2020-01",
          limit: "100.00",
          allocations: [{ categoryId: "expense-category-0", limit: "50.00" }],
        },
      });
      initialBudget = await http(a, "/api/finance/budgets?month=2020-01");
      assert.equal(initialBudget.spending.spentPaise, 1234);
      await http(a, `/api/finance/budgets/${budgetId}`, {
        method: "PATCH",
        body: {
          ...fields,
          revision: initialBudget.budget.revision,
          limit: "101.00",
          allocations: [],
        },
      });
      initialBudget = await http(a, "/api/finance/budgets?month=2020-01");
      assert.equal(initialBudget.budget.limitPaise, 10100);
      const extra = uuid();
      await http(a, "/api/finance/budgets", {
        method: "POST",
        status: 201,
        body: {
          ...fields,
          id: extra,
          month: "2020-02",
          limit: "10.00",
          allocations: [],
        },
      });
      await http(a, `/api/finance/budgets/${extra}`, {
        method: "DELETE",
        body: { ...fields, revision: 1 },
      });
      assert.equal(
        (await http(a, "/api/finance/budgets?month=2020-02")).budget,
        null,
      );
      initialSummary = await http(a, "/api/finance/summary?month=2020-01");
    },
  );
  await check(
    "wealth create and default-null snapshot/history paging work through real PostgREST",
    async () => {
      await http(a, "/api/finance/wealth/items", {
        method: "POST",
        status: 201,
        body: {
          contractVersion: 1,
          id: itemId,
          initialObservationId: observationId,
          initialRevisionId,
          kind: "asset",
          group: "cash_bank",
          name: "Disposable local savings",
          balance: "1000.01",
          valuationDate: "2020-01-01",
          note: "",
        },
      });
      const snapshot = await http(
        a,
        "/api/finance/wealth?asOf=2020-01-31&limit=1&includeArchived=true",
      );
      assert.equal(snapshot.totals.assetsPaise, 100001);
      const history = await http(
        a,
        `/api/finance/wealth/items/${itemId}/observations?limit=1`,
      );
      assert.equal(history.rows.length, 1);
      assert.equal(history.totalRevisions, 1);
      assert.equal(
        (await http(b, "/api/finance/wealth?asOf=2020-01-31")).totals.itemCount,
        0,
      );
      assert.deepEqual(
        await http(a, "/api/finance/summary?month=2020-01"),
        initialSummary,
      );
      assert.deepEqual(
        await http(a, "/api/finance/budgets?month=2020-01"),
        initialBudget,
      );
    },
  );
  let bearerA, bearerB;
  await check(
    "actual Auth password tokens and getUser validate separate owner JWTs",
    async () => {
      for (const [n, user] of users.slice(0, 2).entries()) {
        const r = await raw("/auth/v1/token?grant_type=password", {
          method: "POST",
          body: { email: user.email, password },
        });
        assert.equal(r.status, 200);
        assert.ok(r.data.access_token);
        if (n === 0) bearerA = r.data.access_token;
        else bearerB = r.data.access_token;
        const me = await raw("/auth/v1/user", { token: r.data.access_token });
        assert.equal(me.status, 200);
        assert.equal(me.data.id, user.id);
      }
    },
  );
  await check(
    "Data API RLS denies foreign reads/writes, anonymous RPCs, private ledger and identity changes",
    async () => {
      let r = await raw(`/rest/v1/finance_wealth_items?id=eq.${itemId}`, {
        token: bearerB,
      });
      assert.equal(r.status, 200);
      assert.deepEqual(r.data, []);
      r = await raw("/rest/v1/rpc/finance_write_wealth", {
        method: "POST",
        token: bearerB,
        body: {
          p_operation: "metadata",
          p_item_id: itemId,
          p_payload: {
            contractVersion: 1,
            revision: 1,
            name: "Foreign",
            archived: true,
          },
        },
      });
      assert.equal(r.status, 400);
      assert.equal(r.data.code, "P7104");
      r = await raw("/rest/v1/rpc/finance_wealth_snapshot", {
        method: "POST",
        body: { p_as_of: "2020-01-31" },
      });
      assert.ok([401, 403].includes(r.status));
      r = await raw("/rest/v1/schema_versions", { token: bearerA });
      assert.equal(r.status, 404);
      r = await raw(`/rest/v1/finance_transactions?id=eq.${transactionId}`, {
        method: "PATCH",
        token: bearerA,
        body: { user_id: users[1].id },
      });
      assert.ok(r.status >= 400);
      assert.equal(
        (await http(a, "/api/finance/wealth?asOf=2020-01-31")).items[0].name,
        "Disposable local savings",
      );
    },
  );
  await check(
    "separate PostgreSQL connections contend on the supported owner lock",
    async () => {
      const holder = spawn(
        "psql",
        [databaseUrl(), "-XAt", "-v", "ON_ERROR_STOP=1"],
        { stdio: ["pipe", "pipe", "pipe"] },
      );
      // Separate input commands keep the transaction open at a real barrier;
      // a multi-statement -c command buffers results until the entire command ends.
      holder.stdin.write(
        `begin;select user_id from public.finance_configuration where user_id='${users[0].id}' for update;\n\\echo LOCK_HELD\n`,
      );
      try {
        let output = "";
        await Promise.race([
          new Promise((resolve, reject) => {
            holder.stdout.on("data", (chunk) => {
              output += chunk;
              if (output.includes("LOCK_HELD")) resolve();
            });
            holder.once("exit", () =>
              reject(new Error("Lock holder exited before barrier")),
            );
          }),
          delay(5000).then(() => {
            throw new Error("Owner-lock barrier timed out");
          }),
        ]);
        const calls = [
          `select public.finance_write_wealth('metadata','${itemId}','${JSON.stringify({ contractVersion: 1, revision: 1, name: "Blocked writer", archived: false })}'::jsonb)`,
          `select public.finance_write_budget('update','${budgetId}',null,${initialBudget.budget.revision},10000,'[]'::jsonb,${config.revision},true,null,null,false,false)`,
        ];
        const results = await Promise.all(
          calls.map(async (call) => {
            try {
              await run("psql", [
                databaseUrl(),
                "-XAt",
                "-v",
                "ON_ERROR_STOP=1",
                "-v",
                "VERBOSITY=verbose",
                "-c",
                `begin;set local role authenticated;set local lock_timeout='200ms';select set_config('request.jwt.claim.sub','${users[0].id}',true);${call};rollback;`,
              ]);
              return false;
            } catch (error) {
              return /55P03/.test(error.stderr ?? "");
            }
          }),
        );
        assert.deepEqual(
          results,
          [true, true],
          "Both independent connections must fail on the held lock, not mutate state",
        );
      } finally {
        holder.stdin.end("rollback;\n");
        await Promise.race([
          new Promise((resolve) => {
            if (holder.exitCode !== null) resolve();
            else holder.once("exit", resolve);
          }),
          delay(3000),
        ]);
        if (holder.exitCode === null) holder.kill("SIGKILL");
      }
      assert.equal(
        (await http(a, "/api/finance/wealth?asOf=2020-01-31")).items[0]
          .revision,
        1,
      );
    },
  );
  await check(
    "local catalog enforces RLS on finance tables and denies anonymous RPC execute",
    async () => {
      const rows = JSON.parse(
        (
          await sql(
            `select jsonb_agg(jsonb_build_object('table',c.relname,'rls',c.relrowsecurity,'forced',c.relforcerowsecurity)) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and ((n.nspname='public' and c.relname like 'finance_%') or(n.nspname='finance_private' and c.relname='schema_versions'))`,
          )
        ).trim(),
      );
      assert.equal(rows.length, 7);
      assert.ok(rows.every((r) => r.rls && r.forced));
      assert.equal(
        (
          await sql(
            `select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'finance_%' and has_function_privilege('anon',p.oid,'EXECUTE')`,
          )
        ).trim(),
        "0",
      );
      report.localRlsCatalog = rows;
    },
  );
  await check(
    "real concurrent supported wealth RPC writes commit once and reject stale item revision",
    async () => {
      const responses = await Promise.all(
        ["First writer", "Second writer"].map((name) =>
          raw("/rest/v1/rpc/finance_write_wealth", {
            method: "POST",
            token: bearerA,
            body: {
              p_operation: "metadata",
              p_item_id: itemId,
              p_payload: {
                contractVersion: 1,
                revision: 1,
                name,
                archived: false,
              },
            },
          }),
        ),
      );
      assert.equal(responses.filter((r) => r.status === 200).length, 1);
      assert.equal(responses.filter((r) => r.data?.code === "P7102").length, 1);
      const item = (await http(a, "/api/finance/wealth?asOf=2020-01-31"))
        .items[0];
      assert.equal(item.revision, 2);
      assert.ok(["First writer", "Second writer"].includes(item.name));
    },
  );
  await check(
    "real concurrent budget updates serialize under owner lock and reject stale revision",
    async () => {
      const body = {
        p_operation: "update",
        p_id: budgetId,
        p_month: null,
        p_revision: initialBudget.budget.revision,
        p_limit: 11000,
        p_allocations: [],
        p_configuration_revision: config.revision,
        p_confirm_past: true,
        p_source_id: null,
        p_source_revision: null,
        p_replace: false,
        p_ack_excluded: false,
      };
      const responses = await Promise.all(
        [11000, 12000].map((cap) =>
          raw("/rest/v1/rpc/finance_write_budget", {
            method: "POST",
            token: bearerA,
            body: { ...body, p_limit: cap },
          }),
        ),
      );
      assert.equal(responses.filter((r) => r.status === 200).length, 1);
      assert.equal(responses.filter((r) => r.data?.code === "P7002").length, 1);
      assert.equal(
        (await http(a, "/api/finance/budgets?month=2020-01")).budget.revision,
        initialBudget.budget.revision + 1,
      );
    },
  );
  await check(
    "correction retains original revision, explicit zero closure preserves totals and earlier history",
    async () => {
      await http(a, `/api/finance/wealth/items/${itemId}/observations`, {
        method: "POST",
        status: 201,
        body: {
          contractVersion: 1,
          id: uuid(),
          observationId,
          itemRevision: 2,
          expectedObservationRevision: 1,
          valuationDate: "2020-01-01",
          balance: "1001.01",
          note: "Correction",
        },
      });
      const h = await http(
        a,
        `/api/finance/wealth/items/${itemId}/observations?limit=25`,
      );
      assert.equal(h.totalRevisions, 2);
      assert.equal(h.rows[1].amountPaise, 100001);
      await http(a, `/api/finance/wealth/items/${itemId}/close`, {
        method: "POST",
        body: {
          contractVersion: 1,
          id: uuid(),
          observationId: uuid(),
          observationRevisionId: uuid(),
          revision: 3,
          expectedObservationRevision: 0,
          closedOn: "2020-02-01",
        },
      });
      assert.equal(
        (await http(a, "/api/finance/wealth?asOf=2020-01-31")).totals
          .assetsPaise,
        100101,
      );
      assert.equal(
        (await http(a, "/api/finance/wealth?asOf=2020-02-29")).totals
          .assetsPaise,
        0,
      );
      assert.deepEqual(
        await http(a, "/api/finance/summary?month=2020-01"),
        initialSummary,
      );
    },
  );
  await check(
    "local logical backup restores into isolated database with owner/history/ledger reconciliation",
    async () => {
      const db = `rp_restore_${suffix}`,
        backup = `${root}/.cache/local-stack/local-verification.dump`;
      temporaryDatabases.push(db);
      await run("pg_dump", [
        databaseUrl(),
        "--format=custom",
        `--file=${backup}`,
      ]);
      await sql(`create database ${db}`);
      await run("docker", ["cp", backup, `${stack}:/tmp/rp-verification.dump`]);
      await run("docker", [
        "exec",
        stack,
        "pg_restore",
        "-U",
        "supabase_admin",
        "--dbname",
        db,
        "--disable-triggers",
        "--exit-on-error",
        "/tmp/rp-verification.dump",
      ]);
      await run("docker", ["exec", stack, "rm", "/tmp/rp-verification.dump"]);
      for (const table of [
        "auth.users",
        "public.finance_configuration",
        "public.finance_transactions",
        "public.finance_budgets",
        "public.finance_budget_allocations",
        "public.finance_wealth_items",
        "public.finance_wealth_observations",
        "finance_private.schema_versions",
      ]) {
        const q = `select coalesce(jsonb_agg(j order by j::text),'[]'::jsonb)::text from (select to_jsonb(t)j from ${table} t)s`;
        assert.equal(await sql(q, db), await sql(q));
      }
      const totals = `begin;set local role authenticated;select set_config('request.jwt.claim.sub','${users[0].id}',true);select public.finance_wealth_snapshot('2020-01-31',25,null,true);select public.finance_summary('2020-01-01');rollback;`;
      assert.equal(await sql(totals, db), await sql(totals));
    },
  );
  await check(
    "confirmed local logout invalidates app cookie access",
    async () => {
      await http(a, "/api/auth/session", {
        method: "POST",
        body: { action: "logout" },
      });
      await http(a, "/api/finance/summary?month=2020-01", { status: 401 });
    },
  );
  report.status = "pass";
} catch (e) {
  report.status = "fail";
  report.failure =
    e instanceof assert.AssertionError
      ? e.message
      : "Local verification failed; inspect the named stage without exposing credentials.";
  console.error(report.failure);
  if (e.stderr)
    console.error(
      e.stderr.replace(/postgresql:\/\/[^@]+@/g, "postgresql://[redacted]@"),
    );
  process.exitCode = 1;
} finally {
  for (const ctx of contexts) await ctx.dispose();
  if (app) {
    app.kill("SIGTERM");
    await Promise.race([new Promise((r) => app.once("exit", r)), delay(3000)]);
    if (app.exitCode === null) app.kill("SIGKILL");
  }
  for (const db of temporaryDatabases) {
    try {
      await sql(`drop database if exists ${db} with(force)`);
    } catch {
      report.cleanupFailed = true;
      process.exitCode = 1;
    }
  }
  // Whole stack remains disposable; stop with --no-backup after evidence collection.
  report.completedChecks = report.checks.filter(
    (c) => c.status === "pass",
  ).length;
  await mkdir("reports/p8-local-stack", { recursive: true });
  await writeFile(
    "reports/p8-local-stack/verification.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(
    `Local stack verification: ${report.status}; ${report.completedChecks} passed stages. No hosted operations.`,
  );
}
