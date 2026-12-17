"use client";
import { useEffect, useState } from "react";
import { FolderOpen } from "lucide-react";
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}
export function WorkspaceLoading() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setVisible(true), 300);
    return () => clearTimeout(id);
  }, []);
  return (
    <div
      className={`workspace-loading ${visible ? "is-visible" : ""}`}
      aria-busy="true"
      aria-label="Loading your workspace"
    >
      <div className="stats-grid">
        {[0, 1, 2, 3].map((i) => (
          <div className="card skeleton-card" key={i}>
            <Skeleton />
            <Skeleton className="skeleton-value" />
            <Skeleton />
          </div>
        ))}
      </div>
      <div className="card skeleton-chart">
        <Skeleton />
        <Skeleton className="skeleton-value" />
      </div>
      <span className="sr-only" role="status">
        Opening your workspace…
      </span>
    </div>
  );
}
export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <FolderOpen size={30} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
