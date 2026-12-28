import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const read = (file) => readFile(file, "utf8");
const json = async (file) => JSON.parse(await read(file));
const require = createRequire(import.meta.url);
const reviewed = {
  esbuild: {
    version: "0.28.2",
    installer:
      "612294e278914443bdcf81cb17f54afec34dbdd2ebd999a6ee187912320cc315",
  },
  workerd: {
    version: "1.20261208.1",
    installer:
      "4ff961f2c74145feed4ce33d857a0117940620078ced6034414729f4788b6c33",
  },
};

function loadConfig(source, directory) {
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const context = { exports: {}, require, __dirname: directory };
  vm.runInNewContext(code, context, { timeout: 1000 });
  return context.exports.default;
}

test("project and lock engines agree with the owner-approved Node 26 pin", async () => {
  const pkg = await json("package.json"),
    lock = await json("package-lock.json");
  assert.equal((await read(".node-version")).trim(), "26.14.0");
  assert.equal(pkg.engines.node, ">=26.14.0 <27");
  assert.equal(lock.packages[""].engines.node, pkg.engines.node);
});

test("all three non-publishing quality setup-node steps consume the single runtime pin", async () => {
  let count = 0;
  for (const file of ["quality.yml"]) {
    const source = await read(`.github/workflows/${file}`);
    const steps = source.split(/- uses: actions\/setup-node@/).slice(1);
    assert.ok(steps.length > 0);
    for (const step of steps) {
      const block = step.split(/\n\s+- (?:uses:|run:|name:)/)[0];
      assert.match(block, /node-version-file: \.node-version/);
      assert.doesNotMatch(block, /\bnode-version:/);
      count++;
    }
  }
  assert.equal(count, 3);
});

test("install-script approvals cover only the two exact reviewed locked versions", async () => {
  const pkg = await json("package.json"),
    lock = await json("package-lock.json");
  assert.deepEqual(
    pkg.allowScripts,
    Object.fromEntries(
      Object.entries(reviewed).map(([name, { version }]) => [
        `${name}@${version}`,
        true,
      ]),
    ),
  );
  for (const [name, { version, installer }] of Object.entries(reviewed)) {
    const entry = lock.packages[`node_modules/${name}`];
    assert.equal(entry.version, version);
    assert.equal(
      entry.resolved,
      `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`,
    );
    assert.match(entry.integrity, /^sha512-/);
    assert.equal(entry.hasInstallScript, true);
    const installed = await json(`node_modules/${name}/package.json`);
    assert.equal(installed.version, version);
    assert.equal(installed.scripts.postinstall, "node install.js");
    assert.equal(
      createHash("sha256")
        .update(await readFile(`node_modules/${name}/install.js`))
        .digest("hex"),
      installer,
    );
  }
  const requiredScripts = Object.entries(lock.packages)
    .filter(([, entry]) => entry.hasInstallScript && !entry.optional)
    .map(([location]) => location)
    .sort();
  assert.deepEqual(requiredScripts, [
    "node_modules/esbuild",
    "node_modules/workerd",
  ]);
});

test("Next roots follow the config directory, not cwd or ancestor lockfiles", async () => {
  const source = await read("next.config.ts");
  for (const directory of [
    path.resolve(".cache/fake-checkout"),
    path.resolve(".cache/a different checkout/app"),
  ]) {
    const config = loadConfig(source, directory);
    assert.equal(config.turbopack.root, directory);
    assert.equal(config.outputFileTracingRoot, directory);
    assert.equal(config.poweredByHeader, false);
    const headers = await config.headers();
    assert.ok(headers.some((rule) => rule.source === "/account/:path*"));
  }
});

test("retained fixture overrides the one shared root without duplicate config keys", async () => {
  const source = await read("next.config.ts");
  const harness = await read("tools/serve-legacy-demo-tests.mjs");
  const marker = "const projectRoot = path.resolve(__dirname);";
  assert.equal(source.split(marker).length, 2);
  assert.ok(harness.includes(JSON.stringify(marker)));
  assert.doesNotMatch(
    harness,
    /const config: NextConfig = \{ outputFileTracingRoot/,
  );
  const sharedRoot = path.resolve(".cache/shared-fixture-dependencies");
  const config = loadConfig(
    source.replace(
      marker,
      `const projectRoot = ${JSON.stringify(sharedRoot)};`,
    ),
    path.resolve(".cache/fixture"),
  );
  assert.equal(config.turbopack.root, sharedRoot);
  assert.equal(config.outputFileTracingRoot, sharedRoot);
});

test("deprecated DOMException is traced to the dev tool chain, not force-overridden", async () => {
  const lock = await json("package-lock.json"),
    pkg = await json("package.json");
  const packages = lock.packages;
  assert.ok(packages["node_modules/wrangler"].dependencies.cloudflare);
  assert.ok(packages["node_modules/cloudflare"].dependencies["formdata-node"]);
  assert.ok(
    packages["node_modules/formdata-node"].dependencies["node-domexception"],
  );
  assert.equal(packages["node_modules/node-domexception"].dev, true);
  assert.equal(pkg.dependencies["node-domexception"], undefined);
  assert.deepEqual(Object.keys(pkg.overrides), ["@node-minify/terser"]);
});

test("official action revisions use reviewed v6 pins rather than deprecated Node20 releases", async () => {
  const pins = {
    checkout: "d23441a48e516b6c34aea4fa41551a30e30af803",
    "setup-node": "249970729cb0ef3589644e2896645e5dc5ba9c38",
    "upload-artifact": "b7c566a772e6b6bfb58ed0dc250532a479d7789f",
  };
  let count = 0;
  for (const file of ["quality.yml"]) {
    const source = await read(`.github/workflows/${file}`);
    for (const match of source.matchAll(
      /uses: actions\/(checkout|setup-node|upload-artifact)@([^\s]+)/g,
    )) {
      assert.equal(match[2], pins[match[1]]);
      count++;
    }
    assert.doesNotMatch(
      source,
      /FORCE_JAVASCRIPT_ACTIONS_TO_NODE|ACTIONS_ALLOW_USE_UNSECURE_NODE/,
    );
  }
  assert.equal(count, 9);
});

test("project selects the reviewed npm stable release independently of Node's bundled npm", async () => {
  const pkg = await json("package.json");
  assert.equal(pkg.packageManager, "npm@12.2.3");
  assert.match(pkg.packageManager, /^npm@\d+\.\d+\.\d+$/);
  const guide = await read("docs/DEPLOYMENT.md");
  assert.ok(guide.includes("`12.2.3`, pinned in `packageManager`"));
});

test("each quality job installs and verifies the manifest npm pin before npm ci", async () => {
  const source = await read(".github/workflows/quality.yml");
  const jobs = [
    ...source.matchAll(
      /^  (?:chromium|worker|mobile-webkit):\n([\s\S]*?)(?=^  [a-z][a-z0-9-]*:|$(?![\s\S]))/gm,
    ),
  ];
  assert.equal(jobs.length, 3);
  for (const [, job] of jobs) {
    const install = job.indexOf(
      'npm install --global "$(node -p "require(\'./package.json\').packageManager")" --ignore-scripts',
    );
    const verify = job.indexOf(
      'test "$(npm --version)" = "$(node -p "require(\'./package.json\').packageManager.slice(4)")"',
    );
    assert.ok(
      install > job.indexOf("- uses: actions/setup-node@") && install >= 0,
    );
    assert.ok(verify > install);
    assert.ok(job.indexOf("- run: npm ci") > verify);
    assert.doesNotMatch(
      job,
      /npm install --global npm@latest|npm update|--ignore-scripts\s*\n\s*- run: npm ci --ignore-scripts/,
    );
  }
});
