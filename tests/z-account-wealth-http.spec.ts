// Production HTTP against a local gateway double, not actual Auth/PostgREST/RLS certification.
import { test, expect, type APIRequestContext } from "@playwright/test";
const origin = "http://localhost:3002",
  headers = { Origin: origin };
async function login(r: APIRequestContext, email = "alpha@example.test") {
  expect(
    (
      await r.post("/api/auth/session", {
        headers,
        data: { action: "login", email, password: "correct-horse-one" },
      })
    ).status(),
  ).toBe(200);
  expect((await r.post("/api/finance/workspace", { headers })).status()).toBe(
    200,
  );
}
const body = (patch: Record<string, unknown> = {}) => ({
  contractVersion: 1,
  id: crypto.randomUUID(),
  initialObservationId: crypto.randomUUID(),
  initialRevisionId: crypto.randomUUID(),
  kind: "asset",
  group: "cash_bank",
  name: "HTTP wealth",
  balance: "1000.01",
  valuationDate: "2020-01-01",
  note: "Manual value",
  ...patch,
});
async function create(
  r: APIRequestContext,
  patch: Record<string, unknown> = {},
) {
  const b = body(patch),
    res = await r.post("/api/finance/wealth/items", { headers, data: b });
  expect(res.status()).toBe(201);
  expect(await res.json()).toMatchObject({
    ok: true,
    itemId: b.id,
    observationId: b.initialObservationId,
    observationRevisionId: b.initialRevisionId,
  });
  return b;
}
async function history(r: APIRequestContext, id: string, query = "") {
  const res = await r.get(
    `/api/finance/wealth/items/${id}/observations${query}`,
  );
  expect(res.status()).toBe(200);
  return res.json();
}
test("P7 wealth HTTP no-session/origin/no-store/strict/version/byte/media guards", async ({
  request,
  playwright,
}) => {
  const anon = await playwright.request.newContext({ baseURL: origin });
  for (const path of [
    "/api/finance/wealth",
    "/api/finance/wealth/trends",
    "/api/finance/wealth/items/" + crypto.randomUUID() + "/observations",
  ])
    expect((await anon.get(path)).status()).toBe(401);
  expect(
    (
      await anon.post("/api/finance/wealth/items", { headers, data: body() })
    ).status(),
  ).toBe(401);
  await anon.dispose();
  await login(request);
  const res = await request.get("/api/finance/wealth?asOf=2020-01-01");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("private, no-store");
  expect(
    (
      await request.post("/api/finance/wealth/items", {
        headers: { Origin: "https://evil.test" },
        data: body(),
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/finance/wealth/items", {
        headers,
        data: { ...body(), user_id: crypto.randomUUID() },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/finance/wealth/items", { headers, data: {} })
    ).status(),
  ).toBe(409);
  expect(
    (
      await request.post("/api/finance/wealth/items", {
        headers,
        data: { ...body(), contractVersion: 2 },
      })
    ).status(),
  ).toBe(409);
  expect(
    (
      await request.post("/api/finance/wealth/items", {
        headers: { ...headers, "Content-Type": "text/plain" },
        data: "invalid",
      })
    ).status(),
  ).toBe(415);
  expect(
    (
      await request.post("/api/finance/wealth/items", {
        headers,
        data: { ...body(), note: "x".repeat(65536) },
      })
    ).status(),
  ).toBe(413);
});
test("P7 wealth HTTP atomic create stable IDs, exact max amounts and duplicate conflict", async ({
  request,
}) => {
  await login(request);
  const b = await create(request, { balance: "99999999999.99" });
  const h = await history(request, b.id);
  expect(h.rows[0]).toMatchObject({
    amountPaise: 9999999999999,
    revision: 1,
    observationId: b.initialObservationId,
    currentRevision: true,
  });
  expect(
    (
      await request.post("/api/finance/wealth/items", { headers, data: b })
    ).status(),
  ).toBe(409);
  expect((await history(request, b.id)).totalRevisions).toBe(1);
});
test("P7 wealth HTTP corrections append, stale item/date/ID failures preserve saved state", async ({
  request,
}) => {
  await login(request);
  const b = await create(request),
    h = await history(request, b.id);
  const obs = {
    contractVersion: 1,
    id: crypto.randomUUID(),
    observationId: b.initialObservationId,
    itemRevision: h.itemRevision,
    expectedObservationRevision: 1,
    valuationDate: "2020-01-01",
    balance: "2000.02",
    note: "Correction",
  };
  expect(
    (
      await request.post(`/api/finance/wealth/items/${b.id}/observations`, {
        headers,
        data: obs,
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await request.post(`/api/finance/wealth/items/${b.id}/observations`, {
        headers,
        data: obs,
      })
    ).status(),
  ).toBe(409);
  const next = await history(request, b.id);
  expect(next.totalRevisions).toBe(2);
  expect(next.totalDates).toBe(1);
  expect(next.rows.map((r: any) => r.amountPaise)).toEqual([200002, 100001]);
  expect(next.rows[1].currentRevision).toBe(false);
  expect(
    (
      await request.post(`/api/finance/wealth/items/${b.id}/observations`, {
        headers,
        data: {
          ...obs,
          id: crypto.randomUUID(),
          itemRevision: next.itemRevision,
          expectedObservationRevision: 0,
        },
      })
    ).status(),
  ).toBe(409);
  expect((await history(request, b.id)).totalRevisions).toBe(2);
});
test("P7 wealth HTTP metadata CAS, archive remains in totals; no classification/balance mutation", async ({
  request,
}) => {
  await login(request);
  const b = await create(request),
    h = await history(request, b.id),
    metadata = {
      contractVersion: 1,
      revision: h.itemRevision,
      name: "Hidden but counted",
      archived: true,
    };
  expect(
    (
      await request.patch(`/api/finance/wealth/items/${b.id}`, {
        headers,
        data: { ...metadata, balance: "0" },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.patch(`/api/finance/wealth/items/${b.id}`, {
        headers,
        data: metadata,
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await request.patch(`/api/finance/wealth/items/${b.id}`, {
        headers,
        data: metadata,
      })
    ).status(),
  ).toBe(409);
  const s = await (
    await request.get("/api/finance/wealth?asOf=2020-01-01&limit=100")
  ).json();
  expect(s.items.some((i: any) => i.id === b.id)).toBe(false);
  expect(s.totals.archivedAssetsPaise).toBeGreaterThanOrEqual(100001);
  expect((await history(request, b.id)).totalRevisions).toBe(1);
});
test("P7 wealth HTTP zero closure same date, stable operation ID retained and no reopen/post-close valuation", async ({
  request,
}) => {
  await login(request);
  const b = await create(request),
    h = await history(request, b.id),
    c = {
      contractVersion: 1,
      id: crypto.randomUUID(),
      observationId: b.initialObservationId,
      observationRevisionId: crypto.randomUUID(),
      revision: h.itemRevision,
      closedOn: "2020-01-01",
      expectedObservationRevision: 1,
    };
  expect(
    (
      await request.post(`/api/finance/wealth/items/${b.id}/close`, {
        headers,
        data: c,
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await request.post(`/api/finance/wealth/items/${b.id}/close`, {
        headers,
        data: c,
      })
    ).status(),
  ).toBe(409);
  const next = await history(request, b.id);
  expect(next).toMatchObject({
    closedOn: c.closedOn,
    closeOperationId: c.id,
    totalDates: 1,
    totalRevisions: 2,
  });
  expect(next.rows[0]).toMatchObject({
    id: c.observationRevisionId,
    amountPaise: 0,
  });
  expect(
    (
      await request.post(`/api/finance/wealth/items/${b.id}/observations`, {
        headers,
        data: {
          contractVersion: 1,
          id: crypto.randomUUID(),
          observationId: crypto.randomUUID(),
          itemRevision: next.itemRevision,
          expectedObservationRevision: 0,
          valuationDate: "2020-01-02",
          balance: "1",
          note: "",
        },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.patch(`/api/finance/wealth/items/${b.id}`, {
        headers,
        data: {
          contractVersion: 1,
          revision: next.itemRevision,
          name: "Bad reopen",
          archived: false,
          closedOn: null,
        },
      })
    ).status(),
  ).toBe(400);
});
test("P7 wealth HTTP owner-isolated IDs, generic missing/cross-owner outcomes", async ({
  request,
  playwright,
}) => {
  await login(request);
  const b = await create(request),
    other = await playwright.request.newContext({ baseURL: origin });
  await login(other, "beta@example.test");
  expect(
    (
      await other.get(`/api/finance/wealth/items/${b.id}/observations`)
    ).status(),
  ).toBe(404);
  expect(
    (
      await other.patch(`/api/finance/wealth/items/${b.id}`, {
        headers,
        data: {
          contractVersion: 1,
          revision: 1,
          name: "Cross owner",
          archived: true,
        },
      })
    ).status(),
  ).toBe(404);
  expect(
    (
      await request.get(
        `/api/finance/wealth/items/${crypto.randomUUID()}/observations`,
      )
    ).status(),
  ).toBe(404);
  expect(
    (
      await request.get("/api/finance/wealth/items/not-uuid/observations")
    ).status(),
  ).toBe(400);
  await other.dispose();
});
test("P7 wealth HTTP query allowlist/cursors/limits/future dates and malformed valuation reject", async ({
  request,
}) => {
  await login(request);
  for (const query of [
    "?asOf=2100-12-31",
    "?asOf=2020-02-30",
    "?limit=101",
    "?limit=1e2",
    "?after=bad",
    "?includeArchived=1",
    "?asOf=2020-01-01&asOf=2020-01-02",
    "?unknown=1",
  ])
    expect((await request.get("/api/finance/wealth" + query)).status()).toBe(
      400,
    );
  for (const query of [
    "?endMonth=2100-01",
    "?endMonth=2020-02&count=25",
    "?endMonth=2020-02&endMonth=2020-03",
  ])
    expect(
      (await request.get("/api/finance/wealth/trends" + query)).status(),
    ).toBe(400);
  const b = await create(request);
  for (const query of [
    "?before=2020-02-30:1",
    "?before=2020-01-01:0",
    "?limit=101",
    "?page=2",
  ])
    expect(
      (
        await request.get(
          `/api/finance/wealth/items/${b.id}/observations${query}`,
        )
      ).status(),
    ).toBe(400);
  for (const patch of [
    { balance: "-1" },
    { balance: "0.001" },
    { valuationDate: "2100-12-31" },
    { group: "credit_card" },
  ])
    expect(
      (
        await request.post("/api/finance/wealth/items", {
          headers,
          data: body(patch),
        })
      ).status(),
    ).toBe(400);
});
test("P7 wealth HTTP as-of/history pagination and completed-month totals reconcile", async ({
  request,
}) => {
  await login(request);
  const b = await create(request, {
      valuationDate: "2020-02-01",
      balance: "123.45",
    }),
    h = await history(request, b.id);
  expect(
    (
      await request.post(`/api/finance/wealth/items/${b.id}/observations`, {
        headers,
        data: {
          contractVersion: 1,
          id: crypto.randomUUID(),
          observationId: crypto.randomUUID(),
          itemRevision: h.itemRevision,
          expectedObservationRevision: 0,
          valuationDate: "2020-02-29",
          balance: "234.56",
          note: "",
        },
      })
    ).status(),
  ).toBe(201);
  const first = await history(request, b.id, "?limit=1"),
    second = await history(
      request,
      b.id,
      "?limit=1&before=" + first.nextCursor,
    );
  expect(first.rows[0].valuationDate).toBe("2020-02-29");
  expect(second.rows[0].valuationDate).toBe("2020-02-01");
  expect(first.totalRevisions).toBe(2);
  expect(second.totalRevisions).toBe(2);
  const r = await request.get(
    "/api/finance/wealth/trends?endMonth=2020-02&count=2",
  );
  expect(r.status()).toBe(200);
  const t = await r.json();
  expect(t.points.map((p: any) => p.asOf)).toEqual([
    "2020-01-31",
    "2020-02-29",
  ]);
  for (const point of t.points) {
    const snapshot = await (
      await request.get("/api/finance/wealth?asOf=" + point.asOf + "&limit=1")
    ).json();
    expect(snapshot.items.length).toBe(1);
    expect(snapshot.totals).toEqual(point.totals);
  }
});
