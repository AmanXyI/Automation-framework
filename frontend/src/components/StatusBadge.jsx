const CONFIG = {
  passed:  { label: "passed",  dot: "bg-success", style: "text-success border-success/30 bg-success/10" },
  failed:  { label: "failed",  dot: "bg-danger",  style: "text-danger  border-danger/30  bg-danger/10"  },
  partial: { label: "partial", dot: "bg-warning", style: "text-warning border-warning/30 bg-warning/10" },
  running: { label: "running", dot: "bg-accent animate-pulse", style: "text-accent border-accent/30 bg-accent/10" },
  queued:  { label: "queued",  dot: "bg-muted",   style: "text-muted  border-border      bg-surface-high" },
  skipped: { label: "skipped", dot: "bg-muted",   style: "text-muted  border-border      bg-surface-high" },
  dsl:     { label: "DSL",     dot: "bg-accent",  style: "text-accent border-accent/30 bg-accent/10" },
  raw:     { label: "raw",     dot: "bg-warning", style: "text-warning border-warning/30 bg-warning/10" },
  web:     { label: "web",     dot: "bg-success", style: "text-success border-success/30 bg-success/10" },
  api:     { label: "API",     dot: "bg-accent",  style: "text-accent border-accent/30 bg-accent/10" },
  mixed:   { label: "mixed",   dot: "bg-warning", style: "text-warning border-warning/30 bg-warning/10" },
};

export default function StatusBadge({ status }) {
  const cfg = CONFIG[status] ?? { label: status, dot: "bg-muted", style: "text-muted border-border bg-surface-high" };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border ${cfg.style}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
