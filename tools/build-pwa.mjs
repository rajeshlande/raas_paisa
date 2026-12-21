import { promises as fs } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
const root = process.cwd();
// Generated public files are ignored by Git: always recreate the offline shell
// from maintained source, including in a clean checkout without prior output.
await fs.mkdir(path.join(root, "public"), { recursive: true });
await fs.copyFile(
  path.join(root, "pwa/offline.html"),
  path.join(root, "public/offline.html"),
);
async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const lists = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory()
        ? walk(path.join(dir, entry.name))
        : [path.join(dir, entry.name)],
    ),
  );
  return lists.flat();
}
const files = (await walk(path.join(root, ".next/static")))
  .filter((file) => /\.(?:js|css|woff2?|png|webp|svg)$/.test(file))
  .sort();
const assets = [
  "/offline.html",
  "/favicon.ico",
  "/favicon.svg",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
  ...files.map(
    (file) =>
      "/_next/static/" +
      path
        .relative(path.join(root, ".next/static"), file)
        .split(path.sep)
        .join("/"),
  ),
];
const source = await fs.readFile(
  path.join(root, "pwa/service-worker.js"),
  "utf8",
);
const version = createHash("sha256")
  .update(source)
  .update(await fs.readFile(path.join(root, ".next/BUILD_ID")))
  .update(JSON.stringify(assets))
  .digest("hex")
  .slice(0, 16);
await fs.writeFile(
  path.join(root, "public/sw.js"),
  source
    .replace('"__PWA_VERSION__"', JSON.stringify(version))
    .replace("__PWA_ASSETS__", JSON.stringify(assets)),
);
console.log(
  `PWA worker ${version}: ${assets.length} public assets +5 anonymous demo shell routes. No live responses or financial records cached.`,
);
