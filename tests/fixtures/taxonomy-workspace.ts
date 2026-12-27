// Test-only representation of an already-upgraded saved workspace.
// No hidden production route or UI-only test switch. Domain parsers/checksums are real.
import { expect, type Page } from "@playwright/test";
import { DEFAULT_CONFIGURATION } from "../../lib/configuration";
import { SEED } from "../../lib/data";
import {
  migrateTransactions,
  parseConfigurationV2,
  parseWorkspace,
  applyChildChange,
  type Workspace,
  type ChildChange,
} from "../../lib/demo-workspace";
import {
  MANIFEST,
  WORKSPACE,
  STAGED,
  LEGACY_CONFIGURATION,
  LEGACY_TRANSACTIONS,
  digest,
  seal,
} from "../../lib/demo-manifest";
export async function configurationPage(page: Page) {
  if ((page.viewportSize()?.width ?? 1440) < 701)
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  // Radix restores opener focus during mobile-navigation teardown. Wait for
  // unmount before a caller focuses/presses Enter on a Configuration control.
  await expect(
    page.getByRole("dialog", {
      name: "Workspace navigation",
      exact: true,
      includeHidden: true,
    }),
  ).toHaveCount(0);
}
export async function seedTaxonomy(page: Page) {
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(
    page
      .getByRole("button", { name: "Open navigation", exact: true })
      .or(page.getByRole("button", { name: "Collapse sidebar", exact: true }))
      .or(page.getByRole("button", { name: "Expand sidebar", exact: true })),
  ).toBeVisible();
  const state = await page.evaluate(
    ({ MANIFEST, LEGACY_CONFIGURATION, LEGACY_TRANSACTIONS }) => ({
      manifest: localStorage.getItem(MANIFEST),
      config: localStorage.getItem(LEGACY_CONFIGURATION),
      transactions: localStorage.getItem(LEGACY_TRANSACTIONS),
    }),
    { MANIFEST, LEGACY_CONFIGURATION, LEGACY_TRANSACTIONS },
  );
  if (!state.manifest) {
    const config = structuredClone(
      state.config ? JSON.parse(state.config) : DEFAULT_CONFIGURATION,
    );
    config.expense.categories.forEach(
      (entry: any) => (entry.subcategories = []),
    );
    const data = parseConfigurationV2(config),
      migrationId = crypto.randomUUID(),
      updatedAt = new Date().toISOString();
    const workspace = seal({
      schemaVersion: 2 as const,
      revision: 1,
      migrationId,
      updatedAt,
      configuration: { contractVersion: 2 as const, data },
      transactions: migrateTransactions(
        state.transactions
          ? JSON.parse(state.transactions)
          : structuredClone(SEED),
        data,
      ),
    });
    const serialized = JSON.stringify(workspace);
    parseWorkspace(serialized);
    const manifest = {
      schemaVersion: 1,
      revision: 1,
      activeWorkspaceFormat: 2,
      activeBudgetFormat: 1,
      migrationId,
      initialChecksum: digest(serialized),
      legacyFingerprints: {
        configuration: digest(JSON.stringify(state.config)),
        transactions: digest(JSON.stringify(state.transactions)),
      },
      updatedAt,
    };
    await page.evaluate(
      ({ serialized, manifest, MANIFEST, WORKSPACE, STAGED }) => {
        localStorage.setItem(STAGED, serialized);
        localStorage.setItem(WORKSPACE, serialized);
        localStorage.setItem(MANIFEST, JSON.stringify(manifest));
      },
      { serialized, manifest, MANIFEST, WORKSPACE, STAGED },
    );
  }
  await page.reload();
  await configurationPage(page);
}
export async function mutateTaxonomyFixture(
  page: Page,
  change: (workspace: Workspace) => Workspace,
  reload = true,
) {
  const old = parseWorkspace(
    await page.evaluate((key) => localStorage.getItem(key), WORKSPACE),
  );
  const { checksum: _, ...payload } = change(old);
  const next = seal({
    ...payload,
    revision: old.revision + 1,
    updatedAt: new Date().toISOString(),
  });
  const serialized = JSON.stringify(next);
  parseWorkspace(serialized);
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key: WORKSPACE,
    value: serialized,
  });
  if (reload) {
    await page.reload();
    await configurationPage(page);
  }
}
export async function fixtureChild(
  page: Page,
  parentName: string,
  change: Omit<ChildChange, "parentId">,
) {
  await mutateTaxonomyFixture(page, (workspace) => {
    const parent = workspace.configuration.data.expense.categories.find(
      (entry) => entry.name === parentName,
    );
    if (!parent) throw new Error("Test fixture parent missing");
    return applyChildChange(workspace, { ...change, parentId: parent.id });
  });
}
