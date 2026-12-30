import type { LucideIcon } from "lucide-react";

export function MetricCard({ label, value, note, icon: Icon, accent = "mint" }: { label: string; value: string | number; note: string; icon: LucideIcon; accent?: "mint" | "violet" | "blue" | "amber" }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><div className={`metric-icon metric-${accent}`}><Icon size={17} /></div></div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></article>;
}
