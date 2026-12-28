/* TEST DOUBLE ONLY. Not imported by app code. Never point a deployed app here.
 * Exercises the SSR/HTTP contract; it is NOT Supabase Auth/PostgREST or an RLS test.
 * Real PostgreSQL policy/trigger tests live in backend-database.spec.ts.
 */
import http from "node:http";
import { lendingRpc } from "./loan-database.mjs";
import { createHash } from "node:crypto";
const users = [
  ["11111111-1111-4111-8111-111111111111", "alpha@example.test", "Alpha"],
  ["22222222-2222-4222-8222-222222222222", "beta@example.test", "Beta"],
  ["33333333-3333-4333-8333-333333333333", "legacy@example.test", "Legacy"],
].map(([id, email, name]) => ({
  id,
  email,
  role: "authenticated",
  aud: "authenticated",
  email_confirmed_at: "2026-12-01T00:00:00Z",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  user_metadata: { display_name: name },
  app_metadata: { provider: "email" },
  is_anonymous: false,
}));
const budgets = new Map();
const wealthItems = new Map(),
  wealthObservations = new Map();
const configs = new Map(),
  rows = new Map(),
  codes = new Map();
function session(user) {
  const payload = {
    sub: user.id,
    aud: "authenticated",
    role: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000),
    iss: "http://127.0.0.1:54330/auth/v1",
  };
  return {
    access_token: `${Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url")}.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.fixture-signature`,
    token_type: "bearer",
    expires_in: 3600,
    refresh_token: `fixture-${user.id}`,
    user,
  };
}
function identity(req) {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url"));
    if (!token.endsWith(".fixture-signature")) return null;
    return users.find((u) => u.id === payload.sub);
  } catch {
    return null;
  }
}
function reply(res, status, value, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(status === 204 ? undefined : JSON.stringify(value));
}
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1:54330");
      let body = "";
      for await (const chunk of req) body += chunk;
      const data = body ? JSON.parse(body) : {};
      const user = identity(req);
      if (url.pathname === "/auth/v1/user") {
        if (!user) return reply(res, 401, { msg: "Invalid token" });
        if (req.method === "PUT") return reply(res, 200, user);
        return reply(res, 200, user);
      }
      if (url.pathname === "/auth/v1/token") {
        let selected;
        if (url.searchParams.get("grant_type") === "password") {
          const candidate = users.find((u) => u.email === data.email);
          // Synthetic legacy credential: intentionally <12 and whitespace-sensitive.
          if (
            candidate &&
            data.password ===
              (candidate.email === "legacy@example.test"
                ? " old-pass "
                : "correct-horse-one")
          )
            selected = candidate;
        }
        if (url.searchParams.get("grant_type") === "refresh_token")
          selected = users.find(
            (u) => `fixture-${u.id}` === data.refresh_token,
          );
        if (url.searchParams.get("grant_type") === "pkce") {
          const item = codes.get(data.auth_code);
          const challenge = createHash("sha256")
            .update(data.code_verifier || "")
            .digest("base64url");
          if (item && item.challenge === challenge) {
            selected = item.user;
            codes.delete(data.auth_code);
          }
        }
        return selected
          ? reply(res, 200, session(selected))
          : reply(res, 400, {
              error_code: "invalid_credentials",
              msg: "Invalid credentials",
            });
      }
      if (
        url.pathname === "/auth/v1/signup" ||
        url.pathname === "/auth/v1/recover"
      ) {
        const selected = users.find((u) => u.email === data.email);
        if (selected && data.code_challenge)
          codes.set(
            `${url.pathname.endsWith("signup") ? "confirm" : "recover"}-${selected.email.split("@")[0]}`,
            { user: selected, challenge: data.code_challenge },
          );
        return reply(
          res,
          200,
          url.pathname.endsWith("signup") ? selected || {} : {},
        );
      }
      if (url.pathname === "/auth/v1/logout") return reply(res, 204, null);
      if (!user)
        return reply(res, 401, { message: "Not authenticated", code: "42501" });
      if (
        [
          "/rest/v1/rpc/finance_loans_list",
          "/rest/v1/rpc/finance_loan_detail",
          "/rest/v1/rpc/finance_write_loan",
        ].includes(url.pathname)
      ) {
        const result = await lendingRpc(user, url.pathname, data);
        return reply(res, result.status, result.value);
      }
      if (
        url.pathname.startsWith("/rest/v1/rpc/finance_wealth_") ||
        url.pathname === "/rest/v1/rpc/finance_write_wealth"
      ) {
        const own = [...wealthItems.values()].filter(
            (i) => i.user_id === user.id,
          ),
          observations = [...wealthObservations.values()].filter(
            (o) => o.user_id === user.id,
          );
        const byDate = (a, b) =>
          b.valuationDate.localeCompare(a.valuationDate) ||
          b.revision - a.revision;
        const history = (id) =>
          observations.filter((o) => o.itemId === id).sort(byDate);
        const fail = (code, message) => reply(res, 400, { code, message });
        const snapshot = (
          asOf,
          limit = 25,
          after = null,
          includeArchived = false,
        ) => {
          const valued = own.map((i) => {
            const o = history(i.id).find((o) => o.valuationDate <= asOf),
              ageDays = o
                ? Math.round(
                    (Date.parse(asOf) - Date.parse(o.valuationDate)) / 86400000,
                  )
                : null;
            const { user_id, ...item } = i;
            return {
              ...item,
              valuePaise: o?.amountPaise ?? null,
              valuationDate: o?.valuationDate ?? null,
              observationId: o?.observationId ?? null,
              observationRevisionId: o?.id ?? null,
              observationRevision: o?.revision ?? null,
              ageDays,
              stale: ageDays !== null && ageDays > 35,
            };
          });
          const sum = (kind, archivedOnly = false) =>
              valued
                .filter((i) => i.kind === kind && (!archivedOnly || i.archived))
                .reduce((n, i) => n + (i.valuePaise ?? 0), 0),
            knownCount = valued.filter((i) => i.valuePaise !== null).length;
          const page = valued
              .filter(
                (i) =>
                  (includeArchived || !i.archived) && (!after || i.id > after),
              )
              .sort((a, b) => a.id.localeCompare(b.id))
              .slice(0, limit + 1),
            items = page.slice(0, limit);
          return {
            contractVersion: 1,
            asOf,
            items,
            nextCursor: page.length > limit ? items.at(-1).id : null,
            totals: {
              assetsPaise: sum("asset"),
              liabilitiesPaise: sum("liability"),
              netWorthPaise: sum("asset") - sum("liability"),
              archivedAssetsPaise: sum("asset", true),
              archivedLiabilitiesPaise: sum("liability", true),
              itemCount: valued.length,
              knownCount,
              staleCount: valued.filter((i) => i.stale).length,
              incomplete: knownCount < valued.length,
            },
          };
        };
        if (url.pathname.endsWith("finance_wealth_snapshot"))
          return reply(
            res,
            200,
            snapshot(
              data.p_as_of,
              data.p_limit,
              data.p_after,
              data.p_include_archived,
            ),
          );
        if (url.pathname.endsWith("finance_wealth_trend")) {
          const [y, m] = data.p_end_month.split("-").map(Number),
            points = [];
          for (let n = data.p_count - 1; n >= 0; n--) {
            const asOf = new Date(Date.UTC(y, m - n, 0))
              .toISOString()
              .slice(0, 10);
            if (asOf >= "1900-01-01")
              points.push({ asOf, totals: snapshot(asOf).totals });
          }
          return reply(res, 200, { contractVersion: 1, points });
        }
        const item = own.find((i) => i.id === data.p_item_id);
        if (url.pathname.endsWith("finance_wealth_history")) {
          if (!item) return fail("P7104", "Not found");
          const all = history(item.id),
            page = all
              .filter(
                (o) =>
                  !data.p_before_date ||
                  o.valuationDate < data.p_before_date ||
                  (o.valuationDate === data.p_before_date &&
                    o.revision < data.p_before_revision),
              )
              .slice(0, data.p_limit + 1),
            visible = page.slice(0, data.p_limit);
          return reply(res, 200, {
            contractVersion: 1,
            itemId: item.id,
            itemRevision: item.revision,
            closedOn: item.closedOn,
            closeOperationId: item.closeOperationId,
            totalRevisions: all.length,
            totalDates: new Set(all.map((o) => o.observationId)).size,
            rows: visible.map((o) => {
              const { user_id, ...row } = o;
              return {
                ...row,
                currentRevision: !all.some(
                  (x) =>
                    x.observationId === o.observationId &&
                    x.revision > o.revision,
                ),
              };
            }),
            nextCursor:
              page.length > data.p_limit
                ? `${visible.at(-1).valuationDate}:${visible.at(-1).revision}`
                : null,
          });
        }
        const op = data.p_operation,
          p = data.p_payload,
          now = new Date().toISOString();
        if (op === "create") {
          if (
            wealthItems.has(data.p_item_id) ||
            wealthObservations.has(p.initialRevisionId)
          )
            return fail("23505", "Already exists");
          if (own.length >= 100 || observations.length >= 50000)
            return fail("23514", "Capacity");
          wealthItems.set(data.p_item_id, {
            id: data.p_item_id,
            user_id: user.id,
            kind: p.kind,
            group: p.group,
            name: p.name,
            currency: "INR",
            archived: false,
            closedOn: null,
            closeOperationId: null,
            revision: 1,
            createdAt: now,
            updatedAt: now,
          });
          wealthObservations.set(p.initialRevisionId, {
            id: p.initialRevisionId,
            user_id: user.id,
            observationId: p.initialObservationId,
            itemId: data.p_item_id,
            valuationDate: p.valuationDate,
            amountPaise: p.balancePaise,
            revision: 1,
            note: p.note,
            createdAt: now,
          });
          return reply(res, 200, {
            ok: true,
            itemId: data.p_item_id,
            observationId: p.initialObservationId,
            observationRevisionId: p.initialRevisionId,
          });
        }
        if (!item) return fail("P7104", "Not found");
        if ((op === "observe" ? p.itemRevision : p.revision) !== item.revision)
          return fail("P7102", "Item changed");
        if (op === "metadata") {
          Object.assign(item, {
            name: p.name,
            archived: p.archived,
            revision: item.revision + 1,
            updatedAt: now,
          });
          return reply(res, 200, { ok: true, itemId: item.id });
        }
        const all = history(item.id),
          day = op === "close" ? p.closedOn : p.valuationDate,
          amount = op === "close" ? 0 : p.balancePaise,
          rid = op === "close" ? p.observationRevisionId : p.id,
          prior = all.find((o) => o.valuationDate === day);
        if (op === "close" && (item.closedOn || day < all[0].valuationDate))
          return fail("23514", "Invalid closure");
        if (
          item.closedOn &&
          (day > item.closedOn || (day === item.closedOn && amount !== 0))
        )
          return fail("23514", "Closed valuation protected");
        if (
          p.expectedObservationRevision !== (prior?.revision ?? 0) ||
          (prior && p.observationId !== prior.observationId)
        )
          return fail("P7102", "Observation changed");
        if (wealthObservations.has(rid)) return fail("23505", "Already exists");
        if (
          observations.some(
            (o) =>
              o.observationId === p.observationId &&
              (o.itemId !== item.id || o.valuationDate !== day),
          )
        )
          return fail("23514", "Logical identity mismatch");
        if (observations.length >= 50000) return fail("23514", "Capacity");
        wealthObservations.set(rid, {
          id: rid,
          user_id: user.id,
          observationId: p.observationId,
          itemId: item.id,
          valuationDate: day,
          amountPaise: amount,
          revision: (prior?.revision ?? 0) + 1,
          note: op === "close" ? "Explicit zero-balance closure" : p.note,
          createdAt: now,
        });
        Object.assign(item, { revision: item.revision + 1, updatedAt: now });
        if (op === "close")
          Object.assign(item, {
            closedOn: day,
            closeOperationId: p.id,
            revision: item.revision + 1,
          });
        return reply(res, 200, {
          ok: true,
          itemId: item.id,
          observationId: p.observationId,
          observationRevisionId: rid,
        });
      }
      if (
        url.pathname.startsWith("/rest/v1/rpc/finance_budget_") ||
        url.pathname === "/rest/v1/rpc/finance_write_budget"
      ) {
        const config = configs.get(user.id);
        if (config?.contract_version !== 2)
          return reply(res, 400, {
            code: "P7001",
            message: "UPGRADE_REQUIRED",
          });
        const snapshot = (month) => {
          const categories = new Map();
          for (const r of rows.values())
            if (
              r.user_id === user.id &&
              r.type === "expense" &&
              r.date.startsWith(month)
            )
              categories.set(
                r.category_id ?? null,
                (categories.get(r.category_id ?? null) ?? 0) + r.amount,
              );
          return {
            contractVersion: 2,
            month,
            configurationRevision: config.revision,
            parents: config.configuration.expense.categories.map(
              ({ id, name, active }) => ({ id, name, active }),
            ),
            budget: budgets.get(`${user.id}/${month}`) ?? null,
            spending: {
              spentPaise: [...categories.values()].reduce((n, v) => n + v, 0),
              categories: [...categories].map(([categoryId, spentPaise]) => ({
                categoryId,
                spentPaise,
              })),
            },
          };
        };
        const previous = (month) => {
          const [y, m] = month.split("-").map(Number);
          return `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
        };
        if (url.pathname.endsWith("finance_budget_month"))
          return reply(res, 200, snapshot(data.p_month.slice(0, 7)));
        if (url.pathname.endsWith("finance_budget_copy_preview")) {
          const month = data.p_month.slice(0, 7);
          return reply(res, 200, {
            source: snapshot(previous(month)),
            target: snapshot(month),
          });
        }
        const fail = (code, message) => reply(res, 400, { code, message });
        if (data.p_configuration_revision !== config.revision)
          return fail("P7002", "Configuration changed");
        let target = [...budgets.entries()].find(
          ([key, b]) => key.startsWith(user.id + "/") && b.id === data.p_id,
        )?.[1];
        const month = data.p_month?.slice(0, 7) ?? target?.month;
        if (!month) return fail("P7004", "Not found");
        target = budgets.get(`${user.id}/${month}`);
        if (
          (data.p_operation === "create" && target) ||
          (target &&
            (target.id !== data.p_id || target.revision !== data.p_revision))
        )
          return fail("P7002", "Budget changed");
        if (["update", "delete"].includes(data.p_operation) && !target)
          return fail("P7004", "Not found");
        const today = new Intl.DateTimeFormat("en-CA", {
          year: "numeric",
          month: "2-digit",
          timeZone: "Asia/Kolkata",
        }).format(new Date());
        if (month < today && !data.p_confirm_past)
          return fail("23514", "Confirm past-month change");
        if (data.p_operation === "delete") {
          budgets.delete(`${user.id}/${month}`);
          return reply(res, 200, { ok: true });
        }
        let cap = data.p_limit,
          entries = data.p_allocations;
        if (data.p_operation === "copy") {
          const source = budgets.get(`${user.id}/${previous(month)}`);
          if (!source) return fail("P7004", "No source budget");
          if (
            source.id !== data.p_source_id ||
            source.revision !== data.p_source_revision
          )
            return fail("P7002", "Source changed");
          if (target && !data.p_replace)
            return fail("23514", "Confirm replacement");
          entries = source.allocations.filter((a) =>
            config.configuration.expense.categories.some(
              (p) => p.id === a.categoryId && p.active,
            ),
          );
          if (
            entries.length !== source.allocations.length &&
            !data.p_ack_excluded
          )
            return fail("23514", "Acknowledge exclusions");
          cap = source.limitPaise;
        }
        const allocations = [];
        for (const a of entries) {
          const parent = config.configuration.expense.categories.find(
            (p) => p.id === a.categoryId,
          );
          if (
            !parent ||
            (!parent.active &&
              !target?.allocations.some((x) => x.categoryId === a.categoryId))
          )
            return fail("P7003", "Archived or missing parent");
          allocations.push({
            ...a,
            categoryLabel:
              target?.allocations.find((x) => x.categoryId === a.categoryId)
                ?.categoryLabel ?? parent.name,
          });
        }
        budgets.set(`${user.id}/${month}`, {
          id: data.p_id,
          month,
          limitPaise: cap,
          allocations,
          revision: (target?.revision ?? 0) + 1,
          updatedAt: new Date().toISOString(),
        });
        return reply(res, 200, { ok: true, id: data.p_id });
      }
      if (url.pathname === "/rest/v1/rpc/finance_summary") {
        const own = [...rows.values()].filter((r) => r.user_id === user.id);
        const month = data.p_month.slice(0, 7);
        return reply(res, 200, {
          income: String(
            own
              .filter((r) => r.type === "income" && r.date.startsWith(month))
              .reduce((n, r) => n + r.amount, 0),
          ),
          expense: String(
            own
              .filter((r) => r.type === "expense" && r.date.startsWith(month))
              .reduce((n, r) => n + r.amount, 0),
          ),
          balance: String(
            own.reduce(
              (n, r) => n + (r.type === "income" ? r.amount : -r.amount),
              0,
            ),
          ),
        });
      }
      if (url.pathname === "/rest/v1/rpc/finance_usage") {
        const usage = {};
        for (const row of rows.values())
          if (row.user_id === user.id)
            for (const kind of ["categories", "methods"]) {
              const key = `${row.type}:${kind}:${kind === "categories" ? row.category : row.method}`;
              usage[key] = (usage[key] || 0) + 1;
            }
        for (const t of rows.values())
          if (t.user_id === user.id) {
            if (t.category_id)
              usage[`parent:${t.category_id}`] =
                (usage[`parent:${t.category_id}`] ?? 0) + 1;
            if (t.subcategory_id)
              usage[`subcategory:${t.subcategory_id}`] =
                (usage[`subcategory:${t.subcategory_id}`] ?? 0) + 1;
          }
        for (const [key, b] of budgets)
          if (key.startsWith(user.id + "/"))
            for (const a of b.allocations)
              usage[`budgetparent:${a.categoryId}`] =
                (usage[`budgetparent:${a.categoryId}`] ?? 0) + 1;
        return reply(res, 200, usage);
      }
      if (url.pathname === "/rest/v1/rpc/finance_taxonomy_breakdown") {
        const month = data.p_month.slice(0, 7),
          grouped = new Map();
        for (const t of rows.values())
          if (
            t.user_id === user.id &&
            t.type === "expense" &&
            t.date.startsWith(month)
          ) {
            const key = JSON.stringify([
                t.category_id ?? null,
                t.subcategory_id ?? null,
              ]),
              g = grouped.get(key) ?? {
                categoryId: t.category_id ?? null,
                subcategoryId: t.subcategory_id ?? null,
                amount: "0",
                count: 0,
              };
            g.amount = String(Number(g.amount) + t.amount);
            g.count++;
            grouped.set(key, g);
          }
        return reply(res, 200, [...grouped.values()]);
      }
      const isConfig = url.pathname === "/rest/v1/finance_configuration";
      if (!isConfig && url.pathname !== "/rest/v1/finance_transactions")
        return reply(res, 404, { message: "Unknown fixture path" });
      const store = isConfig ? configs : rows;
      if (req.method === "POST") {
        if (data.user_id !== user.id) return reply(res, 403, { code: "42501" });
        const key = isConfig ? data.user_id : data.id;
        if (store.has(key) && req.headers.prefer?.includes("ignore-duplicates"))
          return reply(res, 201, null);
        if (store.has(key)) return reply(res, 409, { code: "23505" });
        const row = {
          ...data,
          contract_version: data.contract_version ?? 1,
          category_id: data.category_id ?? null,
          subcategory_id: data.subcategory_id ?? null,
          subcategory_label: data.subcategory_label ?? null,
          revision: 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        store.set(key, row);
        return reply(
          res,
          201,
          req.headers.accept?.includes("object+json") ? row : [row],
        );
      }
      let matches = [...store.values()].filter(
        (row) => row.user_id === user.id,
      );
      for (const [key, condition] of url.searchParams) {
        if (["select", "order", "offset", "limit"].includes(key)) continue;
        const dot = condition.indexOf("."),
          op = condition.slice(0, dot),
          value = condition.slice(dot + 1);
        matches = matches.filter((row) =>
          op === "is"
            ? row[key] === null
            : op === "eq"
              ? String(row[key]) === value
              : op === "gte"
                ? row[key] >= value
                : op === "lt"
                  ? row[key] < value
                  : op === "ilike"
                    ? row[key].toLowerCase().includes(
                        value
                          .replace(/^%|%$/g, "")
                          .replace(/\\([\\%_])/g, "$1")
                          .toLowerCase(),
                      )
                    : false,
        );
      }
      if (req.method === "PATCH") {
        matches = matches.map((row) => {
          const next = { ...row, ...data, revision: row.revision + 1 };
          if (
            isConfig &&
            row.contract_version === 1 &&
            next.contract_version === 2
          ) {
            for (const [id, t] of rows)
              if (t.user_id === user.id) {
                const matches =
                  t.type === "expense"
                    ? next.configuration.expense.categories.filter((p) =>
                        [p.name, ...p.previousNames].some(
                          (n) => n.toLowerCase() === t.category.toLowerCase(),
                        ),
                      )
                    : [];
                rows.set(id, {
                  ...t,
                  contract_version: 2,
                  category_id: matches.length === 1 ? matches[0].id : null,
                  subcategory_id: null,
                  subcategory_label: null,
                  revision: t.revision + 1,
                });
              }
          }
          store.set(isConfig ? row.user_id : row.id, next);
          return next;
        });
      }
      if (req.method === "DELETE")
        for (const row of matches) store.delete(row.id);
      const count = matches.length;
      if (url.searchParams.has("order")) {
        const orders = url.searchParams
          .get("order")
          .split(",")
          .map((x) => x.split("."));
        matches.sort((a, b) => {
          for (const [key, direction] of orders) {
            const result =
              typeof a[key] === "number"
                ? a[key] - b[key]
                : String(a[key]).localeCompare(String(b[key]), "en-IN", {
                    numeric: true,
                  });
            if (result) return direction === "desc" ? -result : result;
          }
          return 0;
        });
      }
      const offset = Number(url.searchParams.get("offset") || 0),
        limit = Number(url.searchParams.get("limit") || count);
      matches = matches.slice(offset, offset + limit);
      if (req.headers.accept?.includes("object+json"))
        return matches.length === 1
          ? reply(res, 200, matches[0])
          : reply(res, 406, {
              code: "PGRST116",
              details: `The result contains ${matches.length} rows`,
              message: "Not a single object",
            });
      return reply(res, 200, matches, {
        "Content-Range": `${offset}-${offset + Math.max(0, matches.length - 1)}/${count}`,
      });
    } catch {
      reply(res, 500, { message: "Fixture failed" });
    }
  })
  .listen(54330, "127.0.0.1", () =>
    console.log("Test-only Supabase gateway listening on 54330"),
  );
