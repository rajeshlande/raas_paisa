import { z } from "zod";
import {
  paymentSetupPreview,
  paymentMethodsFingerprint,
} from "./payment-methods";
import { CATEGORIES, transactionSchema, type Transaction } from "./data";

export type TransactionType = "income" | "expense";
export type ConfigKind = "categories" | "methods";
export type ConfigEntry = {
  id: string;
  name: string;
  active: boolean;
  previousNames: string[];
  subcategories?: ConfigEntry[];
};
export type Configuration = Record<
  TransactionType,
  Record<ConfigKind, ConfigEntry[]>
>;
const KEY = "raas_paisa_demo_configuration_v1";
const nameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(50, "Use 50 characters or fewer.")
  .refine(
    (v) => !/[\u0000-\u001f\u007f-\u009f]/.test(v),
    "Control characters are not supported.",
  );
const entrySchema = z
  .object({
    id: z.string().min(1),
    name: nameSchema,
    active: z.boolean(),
    previousNames: z.array(nameSchema).max(100),
  })
  .strict();
const bucketSchema = z
  .array(entrySchema)
  .min(1)
  .max(100)
  .refine(
    (entries) => entries.some((e) => e.active),
    "Keep at least one active option.",
  );
const typeSchema = z
  .object({ categories: bucketSchema, methods: bucketSchema })
  .strict();
const normalize = (name: string) => name.trim().toLocaleLowerCase("en-IN");
export const configurationSchema = z
  .object({ income: typeSchema, expense: typeSchema })
  .strict()
  .superRefine((config, ctx) => {
    const ids = new Set<string>();
    for (const type of ["income", "expense"] as const)
      for (const kind of ["categories", "methods"] as const) {
        const reserved = new Set<string>();
        for (const entry of config[type][kind]) {
          if (ids.has(entry.id))
            ctx.addIssue({
              code: "custom",
              message: "Configuration IDs must be unique.",
            });
          ids.add(entry.id);
          for (const name of new Set(
            [entry.name, ...entry.previousNames].map(normalize),
          )) {
            if (reserved.has(name))
              ctx.addIssue({
                code: "custom",
                message:
                  "Names must be unique within each list, including historical names.",
              });
            reserved.add(name);
          }
        }
      }
  });
function defaultType(type: TransactionType): Configuration[TransactionType] {
  return {
    categories: CATEGORIES[type].map((name, index) => ({
      id: `${type}-category-${index}`,
      name,
      active: true,
      previousNames: [],
    })),
    methods: ["UPI", "Card", "Cash", "Bank transfer"].map((name, index) => ({
      id: `${type}-method-${index}`,
      name,
      active: true,
      previousNames: [],
    })),
  };
}
export const DEFAULT_CONFIGURATION: Configuration = {
  income: defaultType("income"),
  expense: defaultType("expense"),
};
export function readConfiguration(): Configuration {
  const stored = localStorage.getItem(KEY);
  return stored
    ? configurationSchema.parse(JSON.parse(stored))
    : structuredClone(DEFAULT_CONFIGURATION);
}
export function saveConfiguration(config: Configuration) {
  if (localStorage.getItem("raas_paisa_demo_data_manifest_v1") !== null)
    throw new Error(
      "Legacy writes are blocked after a workspace upgrade. Reload the current app.",
    );
  localStorage.setItem(KEY, JSON.stringify(configurationSchema.parse(config)));
}
export const activeNames = (
  config: Configuration,
  type: TransactionType,
  kind: ConfigKind,
) => config[type][kind].filter((e) => e.active).map((e) => e.name);
export function usageCount(
  entry: ConfigEntry,
  type: TransactionType,
  kind: ConfigKind,
  transactions: Transaction[],
) {
  const names = [entry.name, ...entry.previousNames];
  return transactions.filter(
    (t) =>
      t.type === type &&
      names.includes(kind === "categories" ? t.category : t.method),
  ).length;
}
export type ConfigChange = {
  type: TransactionType;
  kind: ConfigKind;
  action:
    | "add"
    | "rename"
    | "archive"
    | "restore"
    | "delete"
    | "merge_payment_defaults";
  id?: string;
  name?: string;
  expectedMethods?: string;
};
export function changeConfiguration(
  current: Configuration,
  change: ConfigChange,
  transactions: Transaction[],
): Configuration {
  const config = structuredClone(configurationSchema.parse(current));
  const entries = config[change.type][change.kind];
  if (change.action === "merge_payment_defaults") {
    if (change.kind !== "methods")
      throw new Error("Payment setup can change payment methods only.");
    if (
      change.expectedMethods !== undefined &&
      change.expectedMethods !== paymentMethodsFingerprint(entries)
    )
      throw new Error(
        "Payment methods changed after review. Close the review and open it again before saving.",
      );
    const missing = paymentSetupPreview(entries).filter((item) => item.add);
    if (entries.length + missing.length > 100)
      throw new Error(
        "Setup would exceed 100 retained payment methods. Nothing was added.",
      );
    for (const item of missing)
      entries.push({
        id: crypto.randomUUID(),
        name: item.name,
        active: true,
        previousNames: [],
      });
    return configurationSchema.parse(config);
  }
  const entry = entries.find((e) => e.id === change.id);
  if (change.action === "add" || change.action === "rename") {
    const parsed = nameSchema.safeParse(change.name);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    const name = parsed.data;
    if (
      entries.some(
        (e) =>
          e.id !== entry?.id &&
          [e.name, ...e.previousNames].some(
            (n) => normalize(n) === normalize(name),
          ),
      )
    )
      throw new Error(
        "That name is already used or reserved by another entry in this list.",
      );
    if (change.action === "add")
      entries.push({
        id: crypto.randomUUID(),
        name,
        active: true,
        previousNames: [],
      });
    else {
      if (!entry) throw new Error("This option no longer exists.");
      if (entry.name !== name) {
        entry.previousNames = Array.from(
          new Set([...entry.previousNames, entry.name]),
        );
        entry.name = name;
      }
    }
  } else {
    if (!entry) throw new Error("This option no longer exists.");
    if (change.action === "archive" || change.action === "delete") {
      if (entry.active && entries.filter((e) => e.active).length <= 1)
        throw new Error("Keep at least one active option in this list.");
      if (change.action === "archive") entry.active = false;
      else {
        if (usageCount(entry, change.type, change.kind, transactions) > 0)
          throw new Error(
            "This option is used by recorded transactions. Archive it instead.",
          );
        config[change.type][change.kind] = entries.filter(
          (e) => e.id !== entry.id,
        );
      }
    } else entry.active = true;
  }
  return configurationSchema.parse(config);
}
export function configuredTransactionSchema(
  config: Configuration,
  original: Transaction | null = null,
) {
  return transactionSchema.superRefine((value, ctx) => {
    for (const [kind, field] of [
      ["categories", "category"],
      ["methods", "method"],
    ] as const) {
      const historical =
        original?.type === value.type && original[field] === value[field];
      if (
        !historical &&
        !activeNames(config, value.type, kind).includes(value[field])
      )
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `Choose an active ${field === "category" ? "category" : "payment method"} for this transaction type.`,
        });
    }
  });
}
export function editorOptions(
  config: Configuration,
  type: TransactionType,
  kind: ConfigKind,
  original: Transaction | null,
) {
  const names = activeNames(config, type, kind);
  const historic =
    original?.type === type
      ? kind === "categories"
        ? original.category
        : original.method
      : null;
  return historic && !names.includes(historic)
    ? [
        { name: historic, historical: true },
        ...names.map((name) => ({ name, historical: false })),
      ]
    : names.map((name) => ({ name, historical: false }));
}
