import { z } from "zod";
import { transactionSchema, type Transaction } from "@/lib/data";
import { type Configuration, configurationSchema } from "@/lib/configuration";
const clean = z
  .string()
  .refine(
    (v) => !/[\u0000-\u001f\u007f-\u009f]/.test(v),
    "Control characters are not supported.",
  );
export const cloudTransactionInput = transactionSchema
  .extend({
    title: transactionSchema.shape.title.pipe(clean),
    category: z.string().trim().min(1).max(50).pipe(clean),
    method: transactionSchema.shape.method.pipe(clean),
  })
  .strict();
export const createTransactionInput = cloudTransactionInput
  .extend({ id: z.uuid() })
  .strict();
export const updateTransactionInput = cloudTransactionInput
  .extend({ revision: z.number().int().positive().max(2147483646) })
  .strict();
export const revisionInput = z
  .object({ revision: z.number().int().positive().max(2147483646) })
  .strict();
export const configurationInput = z
  .object({
    configuration: configurationSchema,
    revision: z.number().int().positive().max(2147483646),
  })
  .strict();
export const listInput = z
  .object({
    month: z.string().regex(/^(?:19\d{2}|20\d{2}|2100)-(?:0[1-9]|1[0-2])$/),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    type: z.enum(["all", "income", "expense"]).default("all"),
    category: z.string().max(50).default(""),
    search: z.string().trim().max(80).default(""),
    sort: z
      .enum(["title", "category", "date", "method", "amount"])
      .default("date"),
    direction: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();
export type CloudTransaction = Transaction & { revision: number };
export type CloudConfiguration = {
  contractVersion?: 1 | 2;
  usage?: Record<string, number>;
  configuration: Configuration;
  revision: number;
};
export type CloudSummary = { income: number; expense: number; balance: number };
export type CloudList = { items: CloudTransaction[]; count: number };
export const authInput = z
  .object({
    action: z.enum(["login", "signup", "forgot", "reset", "logout"]),
    email: z.email().max(254).optional(),
    // Existing credentials are not subject to the new-password minimum.
    // Never trim/normalize a password before passing it to Supabase.
    password: z
      .string({ error: "Enter your password." })
      .max(128, "Use a password of 128 characters or fewer.")
      .optional(),
    name: z.string().trim().min(1).max(80).pipe(clean).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (["login", "signup", "forgot"].includes(value.action) && !value.email)
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Enter your email address.",
      });
    if (["login", "signup", "reset"].includes(value.action) && !value.password)
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message:
          value.action === "login"
            ? "Enter your password."
            : "Enter a new password of at least 12 characters.",
      });
    if (
      ["signup", "reset"].includes(value.action) &&
      value.password &&
      value.password.length < 12
    )
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: "Use at least 12 characters for a new password.",
      });
    if (value.action === "signup" && !value.name)
      ctx.addIssue({
        code: "custom",
        path: ["name"],
        message: "Enter your name.",
      });
  });
export function monthBounds(month: string) {
  const [year, m] = month.split("-").map(Number);
  return {
    start: `${month}-01`,
    end: `${m === 12 ? year + 1 : year}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`,
  };
}
