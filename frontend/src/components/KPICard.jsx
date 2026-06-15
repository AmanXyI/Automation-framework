import { TrendingUp, TrendingDown, Minus } from "lucide-react";

const COLOR = {
  accent:  { bar: "bg-accent",   icon: "text-accent  bg-accent/10",  trend: "text-accent" },
  success: { bar: "bg-success",  icon: "text-success bg-success/10", trend: "text-success" },
  danger:  { bar: "bg-danger",   icon: "text-danger  bg-danger/10",  trend: "text-danger" },
  warning: { bar: "bg-warning",  icon: "text-warning bg-warning/10", trend: "text-warning" },
};

export default function KPICard({ title, value, unit = "", change, icon: Icon, color = "accent" }) {
  const c = COLOR[color] ?? COLOR.accent;
  const isNeutral = change === 0 || change == null;
  const isPositive = change > 0;

  return (
    <div className="relative bg-surface border border-border rounded-xl overflow-hidden shadow-card">
      {/* accent top bar */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${c.bar} opacity-70`} />

      <div className="p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-muted uppercase tracking-wider leading-none">{title}</p>
          {Icon && (
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${c.icon}`}>
              <Icon size={15} />
            </div>
          )}
        </div>

        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold text-white leading-none tracking-tight">
            {value ?? "—"}
          </span>
          {unit && <span className="text-sm font-normal text-muted">{unit}</span>}
        </div>

        {change != null && (
          <div className={`flex items-center gap-1 text-xs font-medium ${isNeutral ? "text-muted" : isPositive ? "text-success" : "text-danger"}`}>
            {isNeutral ? <Minus size={11} /> : isPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            <span>{isNeutral ? "No change" : `${isPositive ? "+" : ""}${change}%`} vs last 7d</span>
          </div>
        )}
      </div>
    </div>
  );
}
