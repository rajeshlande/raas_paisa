import type { ConfigEntry } from "./configuration";

/** User-requested labels only: no bank/payment/credit processing is enabled. */
export const INDIAN_PAYMENT_METHODS = [
  "UPI",
  "UPI Credit Card (RuPay)",
  "Credit Card",
  "Debit Card",
  "Prepaid Card",
  "Net Banking",
  "NEFT",
  "RTGS",
  "IMPS",
  "NACH / e-NACH",
  "Digital Wallet",
  "Cash",
  "Cheque",
  "Demand Draft (DD)",
  "EMI",
  "BNPL (Buy Now Pay Later)",
  "Pay Later",
  "Gift Voucher",
  "e-RUPI",
  "AePS (Aadhaar Enabled Payment System)",
  "Digital Rupee (e₹) – CBDC",
] as const;
const normalize = (name: string) => name.trim().toLocaleLowerCase("en-IN");
export function paymentSetupPreview(entries: readonly ConfigEntry[]) {
  return INDIAN_PAYMENT_METHODS.map((name) => {
    const current = entries.find(
      (entry) => normalize(entry.name) === normalize(name),
    );
    if (current)
      return {
        name,
        status: current.active ? "Already active" : "Kept archived",
        add: false,
      };
    const historical = entries.find((entry) =>
      entry.previousNames.some((old) => normalize(old) === normalize(name)),
    );
    if (historical)
      return {
        name,
        status: `Historical name of ${historical.name} — kept reserved`,
        add: false,
      };
    return { name, status: "Will be added", add: true };
  });
}

/** Stable comparison for the reviewed list, independent of object-key order. */
export const paymentMethodsFingerprint = (entries: readonly ConfigEntry[]) =>
  JSON.stringify(
    entries.map((entry) => [
      entry.id,
      entry.name,
      entry.active,
      entry.previousNames,
    ]),
  );
