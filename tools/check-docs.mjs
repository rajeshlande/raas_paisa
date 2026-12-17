import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";

export async function checkDocs(root = process.cwd()) {
  const allowed = ["AGENTS.md", "CHANGELOG.md", "README.md", "SECURITY.md"];
  const top = await readdir(root);
  assert.deepEqual(top.filter((p) => p.endsWith(".md")).sort(), allowed);
  const paths = allowed.map((p) => resolve(root, p));
  async function collect(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = resolve(folder, entry.name);
      if (entry.isDirectory()) await collect(path);
      else if (entry.name.endsWith(".md")) paths.push(path);
    }
  }
  for (const folder of ["docs", "supabase", ".github"])
    await collect(resolve(root, folder));
  let links = 0;
  const index = await readFile(resolve(root, "docs/README.md"), "utf8");
  const guides = (await readdir(resolve(root, "docs"))).filter(
    (p) => p.endsWith(".md") && p !== "README.md",
  );
  for (const guide of guides)
    assert.ok(
      index.includes(`](${guide})`),
      `Guide missing from docs index: ${guide}`,
    );
  for (const path of paths) {
    const text = await readFile(path, "utf8");
    for (const match of text.matchAll(/\]\(([^\s)]+)\)/g)) {
      const target = match[1];
      if (/^(?:[a-z][a-z\d+.-]*:|#|\/)/i.test(target)) continue;
      const file = decodeURIComponent(target.split("#")[0]);
      if (!file) continue;
      const destination = resolve(dirname(path), file);
      const local = relative(root, destination);
      assert.ok(
        !local.startsWith(".."),
        `Link leaves project: ${path} -> ${target}`,
      );
      assert.ok(
        !/^(?:reports|screenshots)\//.test(local),
        `Do not link ignored evidence: ${target}`,
      );
      assert.ok(
        (await stat(destination)).isFile(),
        `Missing Markdown-link file: ${path} -> ${target}`,
      );
      links++;
    }
  }
  return {
    documents: paths.length,
    indexedGuides: guides.length,
    localLinks: links,
    rootMarkdown: allowed,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    console.log(
      "Documentation layout and local link checks pass.",
      await checkDocs(),
    );
  } catch (error) {
    console.error("Documentation check failed:", error.message);
    process.exitCode = 1;
  }
}
