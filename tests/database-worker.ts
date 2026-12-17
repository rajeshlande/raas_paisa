import { test as base } from "@playwright/test";
/** One distinct, sequential worker pool per embedded PostgreSQL suite.
 * Closing a WASM database does not guarantee immediate collection of its memory;
 * don't retain all previous suite allocations in one long-lived browser worker.
 * No retries, parallelism, assertions or per-case lifecycle rules are changed.
 */
export function databaseTest(suite: string) {
  return base.extend<{}, { embeddedDatabaseSuite: string }>({
    embeddedDatabaseSuite: [suite, { scope: "worker", auto: true }],
  });
}
