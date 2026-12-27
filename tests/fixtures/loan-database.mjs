/* TEST ONLY: synthetic gateway delegates lending RPCs to a local PGlite database.
 * Real canonical SQL/RLS is exercised, but this is NOT hosted Auth/PostgREST certification.
 * All work is serialized across role/claim changes in this single embedded session.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
let ready;
let queue = Promise.resolve();
async function database() {
  if (!ready)
    ready = (async () => {
      const db = new PGlite();
      await db.exec(
        `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid()to anon,authenticated;`,
      );
      await db.exec(
        await readFile(
          new URL("../../supabase/schema.sql", import.meta.url),
          "utf8",
        ),
      );
      const item = (id, name) => ({
        id,
        name,
        active: true,
        previousNames: [],
      });
      const config = {
        income: {
          categories: [item("income-category-fixture", "Salary")],
          methods: [item("income-method-fixture", "UPI")],
        },
        expense: {
          categories: [item("expense-category-fixture", "Shopping")],
          methods: [item("expense-method-fixture", "UPI")],
        },
      };
      for (const id of [
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ]) {
        await db.query("insert into auth.users values($1)", [id]);
        await db.exec("set role authenticated");
        await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
          id,
        ]);
        await db.query(
          "insert into public.finance_configuration(configuration) values($1::jsonb)",
          [JSON.stringify(config)],
        );
        await db.exec("reset role");
      }
      return db;
    })();
  return ready;
}
export function lendingRpc(user, path, input) {
  const run = queue.then(async () => {
    const db = await database();
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      user.id,
    ]);
    try {
      let result;
      if (path.endsWith("/finance_loans_list"))
        result = await db.query(
          "select public.finance_loans_list($1,$2,$3,$4,$5) value",
          [
            input.p_direction ?? "all",
            input.p_status ?? "all",
            input.p_search ?? "",
            input.p_limit ?? 25,
            input.p_after ?? null,
          ],
        );
      else if (path.endsWith("/finance_loan_detail"))
        result = await db.query(
          "select public.finance_loan_detail($1,$2) value",
          [input.p_loan_id, input.p_page ?? 1],
        );
      else
        result = await db.query(
          "select public.finance_write_loan($1,$2,$3::jsonb) value",
          [input.p_operation, input.p_loan_id, JSON.stringify(input.p_payload)],
        );
      return { status: 200, value: result.rows[0].value };
    } catch (e) {
      return {
        status: 400,
        value: { code: e.code ?? "XX000", message: e.message },
      };
    } finally {
      await db.exec("reset role");
    }
  });
  queue = run.catch(() => {});
  return run;
}
