import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
const source = await readFile("lib/colour-themes.ts", "utf8");
const js = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;
function load() {
  const styles = {},
    root = {
      dataset: {},
      style: {
        setProperty: (k, v) => {
          styles[k] = v;
        },
      },
    },
    meta = { content: "" };
  const context = {
    exports: {},
    document: { documentElement: root, querySelectorAll: () => [meta] },
  };
  vm.runInNewContext(js, context);
  return { ...context.exports, context, styles, root, meta };
}
function contrast(a, b) {
  const l = (hex) => {
    const c = hex
      .match(/[0-9a-f]{2}/gi)
      .map((x) => parseInt(x, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  };
  return (Math.max(l(a), l(b)) + 0.05) / (Math.min(l(a), l(b)) + 0.05);
}
test("only four named palettes are accepted; unknown and prototype-like values fall back to Green", () => {
  const m = load();
  assert.deepEqual(
    Array.from(m.COLOUR_OPTIONS, (o) => o.value),
    ["green", "blue", "purple", "amber"],
  );
  for (const x of [
    null,
    undefined,
    "",
    "red",
    "__proto__",
    "constructor",
    {},
    42,
  ])
    assert.equal(m.normaliseColour(x), "green");
});
test("every mode/palette has complete hex tokens and readable primary/text pairs without status overrides", () => {
  const m = load();
  for (const { value } of m.COLOUR_OPTIONS)
    for (const dark of [false, true]) {
      const t = m.colourTokens(value, dark);
      assert.equal(Object.keys(t).length, 20);
      for (const hex of Object.values(t)) assert.match(hex, /^#[0-9a-f]{6}$/i);
      for (const [fg, bg] of [
        ["--foreground", "--background"],
        ["--text-strong", "--surface"],
        ["--text-muted", "--surface-tint"],
        ["--accent-text", "--surface-tint"],
      ])
        assert.ok(
          contrast(t[fg], t[bg]) >= 4.5,
          `${value}/${dark} ${fg}/${bg}`,
        );
      assert.ok(
        contrast("#ffffff", t["--green"]) >= 4.5,
        value + " primary button",
      );
      assert.equal(t["--danger-text"], undefined);
      assert.equal(t["--warning-text"], undefined);
    }
});
test("original Green identity and preference key remain stable", () => {
  const m = load();
  assert.equal(m.MODE_STORAGE_KEY, "raas_paisa_theme_v1");
  assert.equal(m.COLOUR_STORAGE_KEY, "raas_paisa_colour_v1");
  assert.equal(m.colourTokens("green", false)["--green"], "#176b52");
  assert.equal(m.colourTokens("green", false)["--background"], "#f8faf8");
  assert.equal(m.colourTokens("green", true)["--background"], "#101a16");
});
test("pre-paint bootstrap and mounted provider apply identical tokens for every palette and mode", () => {
  for (const colour of ["green", "blue", "purple", "amber"])
    for (const mode of ["light", "dark", "system"])
      for (const osDark of [false, true]) {
        const m = load();
        const reads = [];
        m.context.localStorage = {
          getItem: (key) => {
            reads.push(key);
            return key === m.COLOUR_STORAGE_KEY ? colour : mode;
          },
          setItem: () => {
            throw Error("No bootstrap writes allowed");
          },
        };
        m.context.matchMedia = () => ({ matches: osDark });
        vm.runInNewContext(m.COLOUR_BOOTSTRAP, m.context, { timeout: 1000 });
        const before = JSON.stringify(m.styles);
        m.applyColour(colour, mode === "dark" || (mode === "system" && osDark));
        assert.equal(JSON.stringify(m.styles), before);
        assert.equal(m.root.dataset.colour, colour);
        assert.equal(m.meta.content, m.styles["--background"]);
        assert.deepEqual(reads, [m.COLOUR_STORAGE_KEY, m.MODE_STORAGE_KEY]);
      }
});
test("blocked and corrupted preference storage bootstrap safely with Green and no writes", () => {
  for (const corrupted of ["__proto__", "invalid", null, "blocked"]) {
    const m = load();
    m.context.localStorage = {
      getItem: () => {
        if (corrupted === "blocked") throw Error("denied");
        return corrupted;
      },
    };
    m.context.matchMedia = () => ({ matches: true });
    vm.runInNewContext(m.COLOUR_BOOTSTRAP, m.context, { timeout: 1000 });
    assert.equal(m.root.dataset.colour, "green");
    assert.equal(m.styles["--background"], "#101a16");
  }
});
test("all quality jobs run token/initialization regressions and configured WebKit includes palettes", async () => {
  const workflow = await readFile(".github/workflows/quality.yml", "utf8");
  assert.equal((workflow.match(/npm run test:colour-themes/g) || []).length, 3);
  assert.match(
    await readFile("playwright.mobile.config.ts", "utf8"),
    /"colour-themes.spec.ts"/,
  );
});
