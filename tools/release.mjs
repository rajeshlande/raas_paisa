import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const GROUPS = [
  "Added",
  "Changed",
  "Fixed",
  "Removed",
  "Security",
  "Deprecated",
];
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export function parseVersion(value) {
  if (typeof value !== "string" || !SEMVER.test(value))
    throw new Error(`Invalid stable semantic version: ${value}`);
  const parts = value.split(".").map(Number);
  if (parts.some((n) => !Number.isSafeInteger(n)))
    throw new Error("Version exceeds the safe integer range.");
  return parts;
}
export function bumpVersion(version, kind) {
  const [major, minor, patch] = parseVersion(version);
  if (!["patch", "minor", "major"].includes(kind))
    throw new Error("Choose patch, minor or major.");
  const next =
    kind === "major"
      ? [major + 1, 0, 0]
      : kind === "minor"
        ? [major, minor + 1, 0]
        : [major, minor, patch + 1];
  const result = next.join(".");
  parseVersion(result);
  return result;
}
function compare(a, b) {
  const x = parseVersion(a),
    y = parseVersion(b);
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  }
  return 0;
}
function validDate(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
function validateSections(sections, allowEmpty) {
  if (!sections || typeof sections !== "object" || Array.isArray(sections))
    throw new Error("Release sections must be an object.");
  let count = 0;
  for (const [group, items] of Object.entries(sections)) {
    if (!GROUPS.includes(group) || !Array.isArray(items))
      throw new Error(`Invalid release section: ${group}`);
    for (const item of items) {
      if (
        typeof item !== "string" ||
        !item.trim() ||
        item !== item.trim() ||
        /[\r\n\x00-\x1f<>]/.test(item)
      )
        throw new Error(
          "Release notes must be nonempty single-line plain text.",
        );
      count++;
    }
  }
  if (!allowEmpty && !count)
    throw new Error(
      "Add at least one Unreleased note before preparing a release.",
    );
}
export function validateHistory(history, version) {
  parseVersion(version);
  if (!history || !Array.isArray(history.releases) || !history.releases.length)
    throw new Error("Release history is empty.");
  validateSections(history.unreleased, true);
  let previous = null;
  for (const release of history.releases) {
    parseVersion(release.version);
    validateSections(release.sections, false);
    if (release.date !== null && !validDate(release.date))
      throw new Error(
        "Release date must be a real YYYY-MM-DD date or null for an undated baseline.",
      );
    if (previous && compare(previous.version, release.version) <= 0)
      throw new Error("Release versions must be unique and newest first.");
    if (previous?.date && release.date && release.date > previous.date)
      throw new Error("Release dates must be newest first.");
    previous = release;
  }
  if (history.releases[0].version !== version)
    throw new Error("Package version and latest release version do not match.");
}
export function renderChangelog(history) {
  let text =
    "# Changelog\n\nAll notable application changes are recorded here. Versions follow Semantic Versioning\n(major.minor.patch). Every completed file-changing request receives a versioned entry.\n\nGenerated from `lib/release-history.json` using `npm run release:notes`.\nAn undated baseline records existing functionality, not a verified historical release date.\nA version entry does not imply a deployment or hosted Supabase release.\n\n";
  const section = (groups) => {
    let value = "";
    for (const group of GROUPS) {
      if (groups[group]?.length)
        value += `### ${group}\n\n${groups[group].map((note) => `- ${note}\n`).join("")}\n`;
    }
    return value;
  };
  text +=
    "## [Unreleased]\n\n" +
    (section(history.unreleased) || "No pending changes recorded.\n\n");
  for (const release of history.releases)
    text +=
      `## [${release.version}] — ${release.date || "Undated baseline"}\n\n` +
      section(release.sections);
  return text.trimEnd() + "\n";
}
export function prepareRelease(pkg, lock, history, kind, date) {
  validateHistory(history, pkg.version);
  if (
    lock.version !== pkg.version ||
    lock.packages?.[""]?.version !== pkg.version
  )
    throw new Error("package-lock.json version is out of sync.");
  if (!validDate(date))
    throw new Error("Release date must be a real YYYY-MM-DD date.");
  if (history.releases[0].date && date < history.releases[0].date)
    throw new Error("New release date cannot precede the latest release.");
  validateSections(history.unreleased, false);
  const version = bumpVersion(pkg.version, kind);
  const next = structuredClone(history);
  next.releases.unshift({ version, date, sections: next.unreleased });
  next.unreleased = { Added: [], Changed: [], Fixed: [] };
  validateHistory(next, version);
  const nextLock = structuredClone(lock);
  nextLock.version = version;
  nextLock.packages[""].version = version;
  return {
    pkg: { ...pkg, version },
    lock: nextLock,
    history: next,
    changelog: renderChangelog(next),
    version,
  };
}
async function read(root) {
  const json = async (file) =>
    JSON.parse(await fs.readFile(path.join(root, file), "utf8"));
  const [pkg, lock, history] = await Promise.all(
    ["package.json", "package-lock.json", "lib/release-history.json"].map(json),
  );
  validateHistory(history, pkg.version);
  if (
    lock.version !== pkg.version ||
    lock.packages?.[""]?.version !== pkg.version
  )
    throw new Error("package-lock.json version is out of sync.");
  return { pkg, lock, history };
}
// Stage all files before replacing any; restore originals if replacement fails.
async function writeBatch(root, files) {
  const originals = new Map(),
    temps = [];
  try {
    for (const [file, content] of Object.entries(files)) {
      const dest = path.join(root, file);
      let original = null;
      try {
        original = await fs.readFile(dest);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      originals.set(dest, original);
      const temp = dest + `.release-${process.pid}.tmp`;
      temps.push([temp, dest]);
      await fs.writeFile(temp, content, { flag: "wx" });
    }
    for (const [temp, dest] of temps) await fs.rename(temp, dest);
  } catch (error) {
    for (const [dest, original] of originals) {
      if (original === null) await fs.rm(dest, { force: true });
      else await fs.writeFile(dest, original);
    }
    throw error;
  } finally {
    for (const [temp] of temps) await fs.rm(temp, { force: true });
  }
}
async function run(args, root) {
  const [command, ...flags] = args;
  if (!command || command === "--help") {
    console.log(
      "release:check | release:verify | release:notes | release -- patch|minor|major [--write] [--date=YYYY-MM-DD] | release:tag [--write]\nVersion bumps and local Git tags are dry-run by default. Nothing is committed, pushed or deployed.",
    );
    return;
  }
  if (
    !["check", "verify", "notes", "tag", "patch", "minor", "major"].includes(
      command,
    )
  )
    throw new Error("Unknown release command. Use --help.");
  if (
    flags.some(
      (flag) =>
        flag !== "--write" && flag !== "--dry-run" && !/^--date=/.test(flag),
    )
  )
    throw new Error("Unknown release flag.");
  if (flags.includes("--write") && flags.includes("--dry-run"))
    throw new Error("Choose --write or --dry-run, not both.");
  if (flags.filter((flag) => flag.startsWith("--date=")).length > 1)
    throw new Error("Supply only one release date.");
  if (
    ["check", "verify", "notes", "tag"].includes(command) &&
    flags.some((flag) => flag.startsWith("--date="))
  )
    throw new Error("Dates are only accepted for version bumps.");
  if (["check", "verify", "notes"].includes(command) && flags.length)
    throw new Error("This command takes no flags.");
  const { pkg, lock, history } = await read(root);
  const changelog = renderChangelog(history);
  if (command === "notes") {
    await writeBatch(root, { "CHANGELOG.md": changelog });
    console.log("CHANGELOG.md regenerated. No version was changed.");
    return;
  }
  if (
    (await fs.readFile(path.join(root, "CHANGELOG.md"), "utf8")) !== changelog
  )
    throw new Error("CHANGELOG.md is out of sync. Run npm run release:notes.");
  if (command === "verify") {
    if (Object.values(history.unreleased).some((notes) => notes.length))
      throw new Error(
        "Completed changes still have Unreleased notes. Apply an appropriate version bump before handoff.",
      );
    console.log(
      `Handoff release verified: v${pkg.version}; no pending notes. Record every changed request before using this gate.`,
    );
    return;
  }
  if (command === "check") {
    console.log(`Release metadata valid: v${pkg.version}`);
    return;
  }
  if (command === "tag") {
    const git = (...values) =>
      execFileSync("git", values, {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
    let gitRoot;
    try {
      gitRoot = git("rev-parse", "--show-toplevel");
    } catch {
      throw new Error(
        "Initialize Git and commit the reviewed release before creating a local tag.",
      );
    }
    if ((await fs.realpath(gitRoot)) !== (await fs.realpath(root)))
      throw new Error(
        "Run release:tag from this project’s own Git repository root.",
      );
    if (git("status", "--porcelain"))
      throw new Error(
        "Commit all reviewed changes before tagging; the working tree must be clean.",
      );
    const committed = JSON.parse(git("show", "HEAD:package.json"));
    if (committed.version !== pkg.version)
      throw new Error("HEAD does not contain the current release version.");
    const tag = `v${pkg.version}`;
    if (git("tag", "--list", tag))
      throw new Error(`Tag ${tag} already exists.`);
    if (flags.includes("--write")) {
      git("tag", "-a", tag, "-m", `raas paisa ${tag}`);
      console.log(
        `Created local annotated tag ${tag}. Not pushed or deployed.`,
      );
    } else
      console.log(
        `Dry run: would create local annotated tag ${tag}. Use --write after review.`,
      );
    return;
  }
  const dateFlag = flags.find((flag) => flag.startsWith("--date="));
  const date = dateFlag
    ? dateFlag.slice(7)
    : new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
  const next = prepareRelease(pkg, lock, history, command, date);
  if (!flags.includes("--write")) {
    console.log(
      `Dry run: v${pkg.version} → v${next.version} (${date}). No files changed.\n${next.changelog}`,
    );
    return;
  }
  const json = (value) => JSON.stringify(value, null, 2) + "\n";
  await writeBatch(root, {
    "package.json": json(next.pkg),
    "package-lock.json": json(next.lock),
    "lib/release-history.json": json(next.history),
    "CHANGELOG.md": next.changelog,
  });
  console.log(
    `Prepared v${next.version}. Review, test and commit before tagging. Nothing pushed or deployed.`,
  );
}
export async function main(args = process.argv.slice(2), root = process.cwd()) {
  const mutating = args[0] === "notes" || args.includes("--write");
  if (!mutating) return run(args, root);
  const lockPath = path.join(root, ".release.lock");
  let handle;
  try {
    handle = await fs.open(lockPath, "wx");
  } catch (error) {
    if (error.code === "EEXIST")
      throw new Error(
        "Another release operation is active (.release.lock). Review any interrupted operation before removing the lock.",
      );
    throw error;
  }
  try {
    return await run(args, root);
  } finally {
    await handle.close();
    await fs.rm(lockPath, { force: true });
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main().catch((error) => {
    console.error(`Release stopped: ${error.message}`);
    process.exitCode = 1;
  });
}
