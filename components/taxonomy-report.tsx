"use client";
import type { Configuration } from "@/lib/configuration";
import { money, type Transaction } from "@/lib/data";
import { subcategoryReport } from "@/lib/demo-workspace";
export default function TaxonomyReport({
  items,
  configuration,
}: {
  items: Transaction[];
  configuration: Configuration;
}) {
  const groups = subcategoryReport(items, configuration);
  return (
    <section
      className="card taxonomy-report"
      aria-label="Subcategory spending reconciliation"
    >
      <h2>Parent & subcategory spending</h2>
      <p>
        Stable parent identity groups recorded labels across renames. Each
        parent equals its children plus No subcategory. Unmapped expenses remain
        included.
      </p>
      {!groups.size && <p>No expenses this month.</p>}
      {Array.from(groups.entries()).map(([id, row]) => (
        <details key={id}>
          <summary>
            {row.name} <strong>{money(row.total, true)}</strong>
          </summary>
          <ul>
            {Array.from(row.children.entries()).map(([childId, c]) => (
              <li key={childId}>
                <span>{c.name}</span>
                <strong>{money(c.total, true)}</strong>
              </li>
            ))}
            {!row.children.has("none") && (
              <li>
                <span>No subcategory</span>
                <strong>{money(0, true)}</strong>
              </li>
            )}
          </ul>
        </details>
      ))}
    </section>
  );
}
