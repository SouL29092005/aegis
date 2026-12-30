import { AlertTriangle, LoaderCircle } from "lucide-react";

export function StatePanel({
  loading,
  error,
  children,
}: {
  loading?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  if (loading)
    return (
      <div className="state-panel">
        <LoaderCircle className="spin" size={22} />
        <span>Loading workspace data…</span>
      </div>
    );
  if (error)
    return (
      <div className="state-panel state-error">
        <AlertTriangle size={20} />
        <span>{error}</span>
      </div>
    );
  return <>{children}</>;
}
