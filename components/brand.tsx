import { ChartNoAxesCombined } from "lucide-react";
export default function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className={`brand ${light ? "brand-light" : ""}`}>
      <span className="brand-mark">
        <ChartNoAxesCombined size={21} strokeWidth={2.3} />
      </span>
      <span>raas paisa</span>
    </span>
  );
}
