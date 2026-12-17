import { sha256 } from "@noble/hashes/sha256";
export const BUDGET_V2 = "raas_paisa_demo_budgets_v2";
export const BUDGET_INITIAL = "raas_paisa_demo_budgets_v2_initial";
export const BUDGET_V1 = "raas_paisa_demo_budgets_v1";
export const MANIFEST = "raas_paisa_demo_data_manifest_v1";
export const WORKSPACE = "raas_paisa_demo_workspace_v2";
export const STAGED = "raas_paisa_demo_workspace_v2_initial";
export const LEGACY_TRANSACTIONS = "raas_paisa_demo_transactions_v1";
export const LEGACY_CONFIGURATION = "raas_paisa_demo_configuration_v1";
export const digest = (value: string) =>
  Array.from(sha256(new TextEncoder().encode(value)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
export const fingerprints = (
  storage: Pick<Storage, "getItem"> = localStorage,
) => ({
  transactions: digest(JSON.stringify(storage.getItem(LEGACY_TRANSACTIONS))),
  configuration: digest(JSON.stringify(storage.getItem(LEGACY_CONFIGURATION))),
});
export const seal = <T extends object>(value: T) => ({
  ...value,
  checksum: digest(JSON.stringify(value)),
});
export function verifiedEnvelope(raw: string | null): Record<string, unknown> {
  if (!raw)
    throw new Error(
      "The active workspace is missing. Preserve all browser data for recovery.",
    );
  const value = JSON.parse(raw);
  const { checksum, ...payload } = value;
  if (
    typeof checksum !== "string" ||
    digest(JSON.stringify(payload)) !== checksum
  )
    throw new Error(
      "Workspace checksum mismatch. Data has not been overwritten; export recovery copies.",
    );
  return value;
}
export type DemoManifest = {
  schemaVersion: 1;
  revision: 1 | 2;
  activeWorkspaceFormat: 2;
  activeBudgetFormat: 1 | 2;
  budgetMigration?: {
    id: string;
    sourceFingerprint: string;
    initialChecksum: string;
  };
  migrationId: string;
  initialChecksum: string;
  legacyFingerprints: { transactions: string; configuration: string };
  updatedAt: string;
};
export function assertDemoCompatibility(
  storage: Pick<Storage, "getItem"> = localStorage,
): DemoManifest | null {
  const raw = storage.getItem(MANIFEST);
  if (raw === null) return null;
  let m: DemoManifest;
  try {
    m = JSON.parse(raw);
    if (
      Object.keys(m).sort().join() !==
        [
          "schemaVersion",
          "revision",
          "activeWorkspaceFormat",
          "activeBudgetFormat",
          "migrationId",
          "initialChecksum",
          "legacyFingerprints",
          "updatedAt",
          ...(m.activeBudgetFormat === 2 ? ["budgetMigration"] : []),
        ]
          .sort()
          .join() ||
      m.schemaVersion !== 1 ||
      m.revision !== (m.activeBudgetFormat === 2 ? 2 : 1) ||
      m.activeWorkspaceFormat !== 2 ||
      ![1, 2].includes(m.activeBudgetFormat) ||
      !/^[0-9a-f-]{36}$/i.test(m.migrationId) ||
      !/^[0-9a-f]{64}$/.test(m.initialChecksum) ||
      !Number.isFinite(Date.parse(m.updatedAt)) ||
      Object.keys(m.legacyFingerprints).sort().join() !==
        "configuration,transactions"
    )
      throw new Error();
  } catch {
    throw new Error(
      "Migration metadata is invalid or from another version. Update the app; data has not been changed.",
    );
  }
  const current = fingerprints(storage);
  if (
    current.transactions !== m.legacyFingerprints.transactions ||
    current.configuration !== m.legacyFingerprints.configuration
  )
    throw new Error(
      "An older tab changed legacy data after the upgrade: data fork detected. New writes are blocked. Close old tabs and export both recovery copies; nothing is merged or discarded automatically.",
    );
  const workspace = verifiedEnvelope(storage.getItem(WORKSPACE));
  if (
    workspace.schemaVersion !== 2 ||
    workspace.migrationId !== m.migrationId ||
    !Number.isSafeInteger(workspace.revision) ||
    (workspace.revision as number) < 1
  )
    throw new Error(
      "The active workspace is invalid or from another version. Preserve recovery copies.",
    );
  if (m.activeBudgetFormat === 2) {
    const migration = m.budgetMigration;
    if (
      !migration ||
      Object.keys(migration).sort().join() !==
        "id,initialChecksum,sourceFingerprint" ||
      !/^[0-9a-f-]{36}$/i.test(migration.id) ||
      !/^[0-9a-f]{64}$/.test(migration.sourceFingerprint) ||
      !/^[0-9a-f]{64}$/.test(migration.initialChecksum)
    )
      throw new Error(
        "Budget migration metadata is invalid. Preserve recovery copies.",
      );
    if (
      digest(JSON.stringify(storage.getItem(BUDGET_V1))) !==
      migration.sourceFingerprint
    )
      throw new Error(
        "An older tab changed retained v1 budgets: data fork detected. New writes are blocked. Export both recovery copies; no automatic merge or rollback is safe.",
      );
    const budget = verifiedEnvelope(storage.getItem(BUDGET_V2));
    if (
      budget.schemaVersion !== 2 ||
      budget.migrationId !== migration.id ||
      !Number.isSafeInteger(budget.revision) ||
      (budget.revision as number) < 1
    )
      throw new Error(
        "Active category budgets are invalid or from another version. Preserve recovery copies.",
      );
  }
  return m;
}
