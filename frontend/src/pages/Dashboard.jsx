import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart,
} from "recharts";
import { Play, CheckCircle, XCircle, AlertTriangle, Clock, Star, ExternalLink } from "lucide-react";
import KPICard from "../components/KPICard";
import StatusBadge from "../components/StatusBadge";
import api from "../api";

const COLORS = { passed: "#22c55e", failed: "#ef4444", skipped: "#f59e0b" };

function EmptyState({ message = "No data yet" }) {
  return (
    <div className="flex items-center justify-center h-32 text-muted text-sm">{message}</div>
  );
}

function timeAgo(isoString) {
  if (!isoString) return "";
  const diff = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function LatestRunPanel({ run, onNavigate }) {
  if (!run) return null;

  const statusColors = {
    passed: "border-green-500/40 bg-green-500/5",
    failed: "border-red-500/40 bg-red-500/5",
    partial: "border-yellow-500/40 bg-yellow-500/5",
    queued: "border-border bg-surface",
    running: "border-accent/40 bg-accent/5",
  };

  const total = run.total || (run.passed + run.failed + run.skipped);

  return (
    <div className={`border rounded-xl p-5 ${statusColors[run.status] ?? "border-border bg-surface"}`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-muted uppercase tracking-wider">Latest Run</span>
          <span className="text-xs text-muted">#{run.id}</span>
          <StatusBadge status={run.status} />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted">{timeAgo(run.created_at)}</span>
          {run.duration > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted">
              <Clock size={11} /> {run.duration}s
            </span>
          )}
          <button
            onClick={() => onNavigate(`/executions/${run.id}`)}
            className="flex items-center gap-1 text-xs text-accent hover:underline"
          >
            View report <ExternalLink size={11} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-8">
        {/* Pass rate ring-style display */}
        <div className="text-center">
          <p className="text-3xl font-bold text-white">{run.pass_rate?.toFixed(0)}<span className="text-lg text-muted font-normal">%</span></p>
          <p className="text-xs text-muted mt-0.5">pass rate</p>
        </div>

        <div className="flex-1 grid grid-cols-3 gap-4">
          <div className="text-center bg-green-500/10 border border-green-500/20 rounded-lg py-3">
            <p className="text-2xl font-bold text-green-400">{run.passed}</p>
            <p className="text-xs text-muted mt-0.5">passed</p>
          </div>
          <div className="text-center bg-red-500/10 border border-red-500/20 rounded-lg py-3">
            <p className="text-2xl font-bold text-red-400">{run.failed}</p>
            <p className="text-xs text-muted mt-0.5">failed</p>
          </div>
          <div className="text-center bg-yellow-500/10 border border-yellow-500/20 rounded-lg py-3">
            <p className="text-2xl font-bold text-yellow-400">{run.skipped}</p>
            <p className="text-xs text-muted mt-0.5">skipped</p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-40">
          <p className="text-xs text-muted mb-2">{run.passed + run.failed + run.skipped} / {total} tests</p>
          <div className="w-full bg-border rounded-full h-2 overflow-hidden">
            <div className="flex h-2">
              <div style={{ width: `${total ? (run.passed / total) * 100 : 0}%`, background: COLORS.passed }} />
              <div style={{ width: `${total ? (run.failed / total) * 100 : 0}%`, background: COLORS.failed }} />
              <div style={{ width: `${total ? (run.skipped / total) * 100 : 0}%`, background: COLORS.skipped }} />
            </div>
          </div>
          <p className="text-xs text-muted mt-1.5">triggered by {run.triggered_by ?? "—"}</p>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard({ projectId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    api.get(`/dashboard?project_id=${projectId}`)
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [projectId]);

  if (!projectId) {
    return (
      <div className="flex items-center justify-center h-full text-muted">
        Select a project from the sidebar to view the dashboard.
      </div>
    );
  }
  if (loading) return <div className="p-8 text-muted animate-pulse">Loading dashboard…</div>;
  if (!data) return <EmptyState message="Could not load dashboard data." />;

  const dist = data.test_result_distribution ?? {};
  const distData = [
    { name: "Passed", value: dist.passed ?? 0, color: COLORS.passed },
    { name: "Failed", value: dist.failed ?? 0, color: COLORS.failed },
    { name: "Skipped", value: dist.skipped ?? 0, color: COLORS.skipped },
  ].filter((d) => d.value > 0);

  const flakyData = [
    { name: "High", value: data.flaky_test_analysis?.high ?? 0, color: "#ef4444" },
    { name: "Medium", value: data.flaky_test_analysis?.medium ?? 0, color: "#f59e0b" },
    { name: "Low", value: data.flaky_test_analysis?.low ?? 0, color: "#22c55e" },
  ].filter((d) => d.value > 0);

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-2xl font-bold text-white tracking-tight">Overview</h1>

      {/* Latest Run Panel */}
      <LatestRunPanel run={data.latest_run} onNavigate={navigate} />

      {/* KPI Cards — 7-day window, labelled explicitly */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KPICard title="Runs (7d)" value={data.total_executions} icon={Play} color="accent" />
        <KPICard title="Avg Pass Rate (7d)" value={data.pass_rate?.toFixed(1)} unit="%" icon={CheckCircle} color="success" />
        <KPICard title="Failures (7d)" value={data.failed_tests} icon={XCircle} color="danger" />
        <KPICard title="Flaky Tests" value={data.flaky_tests} icon={AlertTriangle} color="warning" />
        <KPICard title="Avg Duration (7d)" value={data.avg_duration?.toFixed(1)} unit="s" icon={Clock} color="accent" />
        <KPICard title="Quality Score" value={data.quality_score} unit="/100" icon={Star} color="success" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Last 10 Runs trend */}
        <div className="xl:col-span-2 bg-surface border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-1">Last 10 Runs</h2>
          <p className="text-xs text-muted mb-4">Each bar = one execution. Oldest → newest.</p>
          {data.execution_trend?.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={data.execution_trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
                <XAxis dataKey="label" tick={{ fill: "#8b949e", fontSize: 10 }} interval={0} angle={-30} textAnchor="end" height={44} />
                <YAxis yAxisId="left" tick={{ fill: "#8b949e", fontSize: 11 }} allowDecimals={false} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fill: "#8b949e", fontSize: 11 }} unit="%" />
                <Tooltip
                  contentStyle={{ background: "#1c2128", border: "1px solid #30363d", borderRadius: 8 }}
                  formatter={(value, name) => [value, name]}
                  labelFormatter={(label, payload) => {
                    const run = payload?.[0]?.payload;
                    return run ? `Run #${run.run_id}  (${label})` : label;
                  }}
                />
                <Legend />
                <Bar yAxisId="left" dataKey="passed" fill={COLORS.passed} name="Passed" stackId="a" />
                <Bar yAxisId="left" dataKey="failed" fill={COLORS.failed} name="Failed" stackId="a" />
                <Bar yAxisId="left" dataKey="skipped" fill={COLORS.skipped} name="Skipped" stackId="a" />
                <Line yAxisId="right" type="monotone" dataKey="pass_rate" stroke="#4f8ef7" name="Pass Rate %" dot={{ r: 3 }} strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : <EmptyState />}
        </div>

        {/* Latest Run Breakdown donut */}
        <div className="bg-surface border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-1">Latest Run Breakdown</h2>
          <p className="text-xs text-muted mb-4">
            {data.latest_run ? `Run #${data.latest_run.id}` : "No runs yet"}
          </p>
          {distData.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={distData}
                  cx="50%" cy="50%"
                  innerRadius={55} outerRadius={85}
                  dataKey="value"
                  label={({ name, value }) => `${name} ${value}`}
                  labelLine={false}
                >
                  {distData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#1c2128", border: "1px solid #30363d", borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <EmptyState message="No results for latest run" />}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Top Failing Tests */}
        <div className="xl:col-span-1 bg-surface border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Top Failing Tests</h2>
          {data.top_failing_tests?.length ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted text-xs border-b border-border">
                  <th className="text-left pb-2">Test</th>
                  <th className="text-right pb-2">Failures</th>
                </tr>
              </thead>
              <tbody>
                {data.top_failing_tests.map((t) => (
                  <tr key={t.id} className="border-b border-border/50 last:border-0">
                    <td className="py-2 text-white truncate max-w-[140px]" title={t.name}>{t.name}</td>
                    <td className="py-2 text-right text-danger font-semibold">{t.failure_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <EmptyState />}
        </div>

        {/* Recent Executions */}
        <div className="xl:col-span-1 bg-surface border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Recent Executions</h2>
          {data.recent_executions?.length ? (
            <div className="space-y-2">
              {data.recent_executions.map((e) => (
                <button
                  key={e.id}
                  onClick={() => navigate(`/executions/${e.id}`)}
                  className="w-full flex items-center justify-between py-1.5 border-b border-border/50 last:border-0 hover:bg-navy/40 rounded px-1 transition text-left"
                >
                  <div>
                    <p className="text-xs text-white font-medium">
                      Run #{e.id} · {e.triggered_by ?? "manual"}
                    </p>
                    <p className="text-xs text-muted">{timeAgo(e.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {e.pass_rate != null && (
                      <span className="text-xs text-muted">{e.pass_rate?.toFixed(0)}%</span>
                    )}
                    <StatusBadge status={e.status} />
                  </div>
                </button>
              ))}
            </div>
          ) : <EmptyState />}
        </div>

        {/* Flaky Analysis */}
        <div className="xl:col-span-1 bg-surface border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Flaky Test Risk</h2>
          {flakyData.length ? (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={flakyData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}>
                  {flakyData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#1c2128", border: "1px solid #30363d", borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <EmptyState message="No flaky tests detected" />}
        </div>
      </div>

      {/* Failure Trend — daily, last 14 days */}
      <div className="bg-surface border border-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-white mb-1">Failure Trend (14 days)</h2>
        <p className="text-xs text-muted mb-4">Total failures per day across all runs.</p>
        {data.failure_trend?.length ? (
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={data.failure_trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
              <XAxis dataKey="date" tick={{ fill: "#8b949e", fontSize: 11 }} tickFormatter={(v) => v?.slice(5)} />
              <YAxis tick={{ fill: "#8b949e", fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ background: "#1c2128", border: "1px solid #30363d", borderRadius: 8 }} />
              <Line type="monotone" dataKey="failed" stroke="#ef4444" dot={false} strokeWidth={2} name="Failed" />
            </LineChart>
          </ResponsiveContainer>
        ) : <EmptyState />}
      </div>
    </div>
  );
}
