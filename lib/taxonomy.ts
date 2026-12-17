import { z } from "zod";
import {
  configurationSchema,
  type Configuration,
  type ConfigChange,
  changeConfiguration,
} from "./configuration";
import type { Transaction } from "./data";
const norm = (s: string) => s.trim().toLocaleLowerCase("en-IN");
export const childSchema = z
  .object({
    id: z.uuid(),
    name: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .refine((s) => !/[\u0000-\u001f\u007f-\u009f]/.test(s)),
    active: z.boolean(),
    previousNames: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(50)
          .refine((s) => !/[\u0000-\u001f\u007f-\u009f]/.test(s)),
      )
      .max(100),
  })
  .strict();
export function parseConfigurationV2(input: Configuration): Configuration {
  const raw = structuredClone(input);
  if (
    !raw?.expense?.categories ||
    !raw.expense.categories.every((p) => Array.isArray(p.subcategories))
  )
    throw new Error(
      "V2 expense categories must contain child arrays, even when empty.",
    );
  const children = raw.expense.categories.map((p) =>
    z.array(childSchema).max(50).parse(p.subcategories),
  );
  const without = {
    ...raw,
    expense: {
      ...raw.expense,
      categories: raw.expense.categories.map(
        ({ subcategories: _, ...parent }) => parent,
      ),
    },
  };
  const clean: Configuration = configurationSchema.parse(without);
  const ids = new Set<string>();
  for (const type of ["income", "expense"] as const)
    for (const kind of ["categories", "methods"] as const)
      for (const entry of clean[type][kind]) {
        if (entry.id.length > 100)
          throw new Error(
            "A legacy ID exceeds 100 characters; explicit recovery is needed.",
          );
        ids.add(entry.id);
      }
  let count = 0;
  clean.expense.categories.forEach((parent, index) => {
    const names = new Set<string>();
    parent.subcategories = children[index];
    count += children[index].length;
    for (const child of children[index]) {
      if (ids.has(child.id))
        throw new Error("Configuration IDs must be globally unique.");
      ids.add(child.id);
      for (const n of new Set([child.name, ...child.previousNames].map(norm))) {
        if (names.has(n))
          throw new Error(
            "Child names and historical aliases must be unique within this parent.",
          );
        names.add(n);
      }
    }
  });
  if (count > 1000)
    throw new Error(
      "The configuration supports at most 1,000 retained children.",
    );
  if (
    new TextEncoder().encode(
      JSON.stringify({ contractVersion: 2, configuration: clean }),
    ).byteLength > 65536
  )
    throw new Error(
      "Configuration exceeds the 64 KiB compatibility limit. Nothing was trimmed or saved.",
    );
  return clean;
}
export function matchParent(config: Configuration, label: string) {
  const matches = config.expense.categories.filter((p) =>
    [p.name, ...p.previousNames].some((name) => norm(name) === norm(label)),
  );
  return matches.length === 1 ? matches[0] : null;
}

/** Storage-free configuration operations shared by account and demo presentations. */
export type ChildChange = {
  parentId: string;
  action: "add" | "rename" | "archive" | "restore" | "delete";
  id?: string;
  name?: string;
};
export function changeAccountParent(
  config: Configuration,
  change: ConfigChange,
) {
  const children = new Map(
    config.expense.categories.map((p) => [p.id, p.subcategories ?? []]),
  );
  const legacy = structuredClone(config);
  legacy.expense.categories.forEach((p) => delete p.subcategories);
  if (
    change.type === "expense" &&
    change.kind === "categories" &&
    change.action === "delete" &&
    children.get(change.id ?? "")?.length
  )
    throw new Error("This parent retains children. Archive it instead.");
  const next = changeConfiguration(legacy, change, []);
  next.expense.categories.forEach(
    (p) => (p.subcategories = children.get(p.id) ?? []),
  );
  return parseConfigurationV2(next);
}
export function changeAccountChild(
  config: Configuration,
  change: ChildChange,
  usage: Record<string, number> = {},
) {
  const next = structuredClone(config),
    parent = next.expense.categories.find((p) => p.id === change.parentId);
  if (!parent) throw new Error("This expense parent no longer exists.");
  const children = parent.subcategories ?? [],
    child = children.find((c) => c.id === change.id);
  if (change.action === "add") {
    if (!parent.active)
      throw new Error("Restore the parent before adding a child.");
    children.push(
      childSchema.parse({
        id: change.id ?? crypto.randomUUID(),
        name: change.name,
        active: true,
        previousNames: [],
      }),
    );
    parent.subcategories = children;
  } else {
    if (!child) throw new Error("This subcategory no longer exists.");
    if (change.action === "rename") {
      const name = childSchema.shape.name.parse(change.name);
      if (name !== child.name) {
        child.previousNames = [
          ...new Set([...child.previousNames, child.name]),
        ];
        child.name = name;
      }
    } else if (change.action === "archive") child.active = false;
    else if (change.action === "restore") child.active = true;
    else {
      if (usage[`subcategory:${child.id}`])
        throw new Error("This subcategory is used; archive it instead.");
      parent.subcategories = children.filter((c) => c.id !== child.id);
    }
  }
  return parseConfigurationV2(next);
}
