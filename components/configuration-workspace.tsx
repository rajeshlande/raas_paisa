"use client";
import "./configuration-workspace.css";
import { useHashPanel } from "./ui/use-hash-panel";
import dynamic from "next/dynamic";
import { CreditCard, Tags, ShieldCheck } from "lucide-react";
import ConfigurationPanel from "./configuration-panel";
import type { CategoryManagerProps } from "./category-manager";
const Categories = dynamic(() => import("./category-manager"), {
  loading: () => <p role="status">Opening categories…</p>,
  ssr: false,
});
const sections = [
  {
    id: "payments",
    label: "Payment methods",
    hint: "How you pay and receive",
    icon: CreditCard,
  },
  {
    id: "categories",
    label: "Categories",
    hint: "Categories & optional subcategories",
    icon: Tags,
  },
] as const;
export default function ConfigurationWorkspace({
  account = false,
  ...props
}: CategoryManagerProps & { account?: boolean }) {
  const [section, setSection] = useHashPanel(
    account ? "account/configuration" : "configuration",
    ["payments", "categories"] as const,
    "payments",
  );
  const current = sections.find((s) => s.id === section)!;
  return (
    <section className="configuration-hub" aria-label="App configuration">
      <header className="hub-heading">
        <div>
          <p className="eyebrow">YOUR APP, YOUR WAY</p>
          <h2>Configure your ledger.</h2>
          <p>
            Manage payment methods, categories and optional subcategories.
            Preferences and app information are in Settings.
          </p>
        </div>
        <span className="hub-storage">
          <ShieldCheck size={16} aria-hidden="true" />
          {account ? "Account · online saves" : "Demo · this browser only"}
        </span>
      </header>
      <div className="hub-layout">
        <nav className="hub-navigation" aria-label="Configuration sections">
          {sections.map(({ id, label, hint, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={section === id}
              disabled={props.busy}
              onClick={() => setSection(id)}
            >
              <Icon size={20} aria-hidden="true" />
              <span>
                <strong>{label}</strong>
                <small>{hint}</small>
              </span>
            </button>
          ))}
        </nav>
        <div
          className="hub-content"
          role="region"
          aria-label={`${current.label} settings`}
          key={section}
        >
          {section === "payments" ? (
            <ConfigurationPanel {...props} />
          ) : (
            <Categories {...props} />
          )}
        </div>
      </div>
      <p className="hub-fixed-defaults">
        <a href={account ? "#account/transactions" : "#transactions"}>
          Return to transactions to use your saved lists
        </a>
      </p>
      <p className="hub-fixed-defaults">
        Indian Rupee (INR) · Asia/Kolkata · Changes to names never rewrite
        recorded transaction labels.
      </p>
    </section>
  );
}
