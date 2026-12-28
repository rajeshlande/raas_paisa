import { test, expect } from "@playwright/test";
import {
  authInput,
  createTransactionInput,
  updateTransactionInput,
  listInput,
  monthBounds,
} from "../lib/backend/schema";
import { supabaseConfig } from "../lib/supabase/config";
import { readJson, requireSameOrigin } from "../lib/backend/http";
const entry = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  title: "Coffee",
  type: "expense",
  amount: "123.45",
  category: "Food & drinks",
  date: "2026-12-07",
  method: "UPI",
  note: "",
};
test("backend schemas reject ownership fields, fractional paise, invalid dates and stale revisions", () => {
  expect(createTransactionInput.safeParse(entry).success).toBe(true);
  for (const update of [
    { user_id: "foreign" },
    { amount: "1.001" },
    { amount: "0" },
    { date: "2026-02-30" },
    { category: "x".repeat(51) },
    { title: "Bad\u0000text" },
  ])
    expect(
      createTransactionInput.safeParse({ ...entry, ...update }).success,
    ).toBe(false);
  const { id, ...fields } = entry;
  expect(id).toBeTruthy();
  expect(
    updateTransactionInput.safeParse({ ...fields, revision: 1 }).success,
  ).toBe(true);
  for (const revision of [undefined, 0, -1, 1.5, "1"])
    expect(
      updateTransactionInput.safeParse({ ...fields, revision }).success,
    ).toBe(false);
});
test("backend list bounds and sort allowlist prevent arbitrary selectors and unbounded reads", () => {
  for (const input of [
    { month: "2026-13" },
    { month: "2026-12", limit: "101" },
    { month: "2026-12", page: "0" },
    { month: "2026-12", sort: "user_id" },
    { month: "2026-12", search: "x".repeat(81) },
    { month: "2026-12", user_id: "foreign" },
  ])
    expect(listInput.safeParse(input).success).toBe(false);
  expect(listInput.parse({ month: "2026-12" }).limit).toBe(25);
  expect(monthBounds("2026-12")).toEqual({
    start: "2026-12-01",
    end: "2027-01-01",
  });
});
test("backend auth requires real credentials and rejects action/identity injection", () => {
  expect(
    authInput.safeParse({
      action: "login",
      email: "alpha@example.test",
      password: "correct-horse-one",
    }).success,
  ).toBe(true);
  for (const input of [
    { action: "login" },
    {
      action: "signup",
      email: "a@example.test",
      password: "short",
      name: "Alpha",
    },
    { action: "admin" },
    { action: "logout", user_id: "other" },
  ])
    expect(authInput.safeParse(input).success).toBe(false);
});
test("mutations require an exact trusted origin, not a prefix or forwarded host", () => {
  expect(() =>
    requireSameOrigin(
      new Request("https://app.example/api", {
        headers: { Origin: "https://app.example" },
      }),
      "https://app.example",
    ),
  ).not.toThrow();
  for (const origin of [
    "",
    "null",
    "https://app.example.evil.test",
    "http://app.example",
  ])
    expect(() =>
      requireSameOrigin(
        new Request("https://app.example/api", {
          headers: { Origin: origin, "X-Forwarded-Host": "app.example" },
        }),
        "https://app.example",
      ),
    ).toThrow();
});
test("body reader rejects invalid media, malformed JSON and streamed oversize bodies", async () => {
  await expect(
    readJson(
      new Request("https://app.example", { method: "POST", body: "{}" }),
    ),
  ).rejects.toThrow();
  await expect(
    readJson(
      new Request("https://app.example", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
    ),
  ).rejects.toThrow();
  await expect(
    readJson(
      new Request("https://app.example", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "x".repeat(100) }),
      }),
      32,
    ),
  ).rejects.toThrow();
  await expect(
    readJson(
      new Request("https://app.example", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"ok":true}',
      }),
    ),
  ).resolves.toEqual({ ok: true });
});
test("Supabase configuration fails closed for partial settings, secret keys and unsafe origins", () => {
  const saved = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY,
    origin: process.env.APP_ORIGIN,
  };
  try {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_PUBLISHABLE_KEY;
    delete process.env.APP_ORIGIN;
    expect(supabaseConfig()).toBeNull();
    process.env.SUPABASE_URL = "https://project.supabase.co";
    expect(() => supabaseConfig()).toThrow();
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_secret_never_use";
    process.env.APP_ORIGIN = "https://app.example";
    expect(() => supabaseConfig()).toThrow();
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_only";
    expect(supabaseConfig()?.origin).toBe("https://app.example");
    process.env.APP_ORIGIN = "https://app.example/redirect";
    expect(() => supabaseConfig()).toThrow();
  } finally {
    for (const [key, value] of Object.entries({
      SUPABASE_URL: saved.url,
      SUPABASE_PUBLISHABLE_KEY: saved.key,
      APP_ORIGIN: saved.origin,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("P4 demo taxonomy is not silently accepted by the unchanged account contract", () => {
  for (const addition of [
    { contractVersion: 2 },
    { categoryId: "expense-category-0" },
    { subcategoryId: crypto.randomUUID() },
    { subcategoryLabel: "Groceries" },
  ]) {
    expect(
      createTransactionInput.safeParse({ ...entry, ...addition }).success,
    ).toBe(false);
  }
});

test("existing account passwords shorter than 12 characters reach sign-in validation unchanged", () => {
  for (const password of [
    "a",
    "old-pass",
    " old-pass ",
    "x".repeat(12),
    "x".repeat(128),
  ]) {
    const parsed = authInput.parse({
      action: "login",
      email: "legacy@example.test",
      password,
    });
    expect(parsed.password).toBe(password);
  }
  for (const password of [undefined, "", "x".repeat(129), 12345678])
    expect(
      authInput.safeParse({
        action: "login",
        email: "legacy@example.test",
        password,
      }).success,
    ).toBe(false);
});

test("signup and password reset keep 12–128 characters and use clear validation messages", () => {
  for (const action of ["signup", "reset"] as const) {
    const fields =
      action === "signup"
        ? { email: "new@example.test", name: "New account" }
        : {};
    for (const password of [
      undefined,
      "",
      "synthetic",
      "x".repeat(11),
      "x".repeat(129),
    ]) {
      const parsed = authInput.safeParse({ action, ...fields, password });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues[0].message).toMatch(/password|characters/);
        expect(parsed.error.issues[0].message).not.toMatch(
          /Too small|expected string|>=/,
        );
      }
    }
    for (const password of ["x".repeat(12), " x".repeat(64)])
      expect(authInput.parse({ action, ...fields, password }).password).toBe(
        password,
      );
  }
});
