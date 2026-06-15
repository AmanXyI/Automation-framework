import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { CheckCircle, XCircle, Loader } from "lucide-react";
import { useWebSocket } from "../hooks/useWebSocket";
import api from "../api";

function logClass(entry) {
  const { level, data } = entry;
  if (level === "pass" || data?.includes("PASSED ✓") || (data?.includes("PASSED") && !data?.includes("FAILED")))
    return "text-green-400";
  if (level === "error" || data?.includes("FAILED ✗") || data?.includes("FAILED") || data?.includes("ERROR"))
    return "text-red-400";
  if (level === "step" || data?.startsWith("[STEP]"))
    return "text-sky-400";
  if (level === "warning")
    return "text-yellow-400";
  if (level === "system" || data?.startsWith("[runner]"))
    return "text-indigo-300";
  return "text-slate-300";
}

export default function LiveExecution() {
  const { executionId } = useParams();
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ passed: 0, failed: 0, total: 0, done: false });
  const [execution, setExecution] = useState(null);
  const logsRef = useRef(null);

  useEffect(() => {
    api.get(`/executions/${executionId}`).then((res) => setExecution(res.data)).catch(() => {});
  }, [executionId]);

  useWebSocket(executionId, (msg) => {
    if (msg.type === "log") {
      setLogs((l) => [...l, { level: msg.level, data: msg.data }]);
    }
    if (msg.type === "result") {
      const r = msg.data;
      setStats((s) => ({
        ...s,
        passed: s.passed + (r.status === "passed" ? 1 : 0),
        failed: s.failed + (r.status === "failed" ? 1 : 0),
      }));
    }
    if (msg.type === "done") {
      setStats((s) => ({ ...s, ...msg.data, done: true }));
      setTimeout(() => api.get(`/executions/${executionId}`).then((res) => setExecution(res.data)).catch(() => {}), 500);
    }
  });

  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [logs]);

  const total = execution?.total_tests ?? stats.total ?? 0;
  const completed = stats.passed + stats.failed;
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-white">
          Live Execution #{executionId}
          {!stats.done && <span className="ml-3 animate-pulse text-sm text-accent font-normal">Running…</span>}
          {stats.done && <span className="ml-3 text-sm text-success font-normal">Completed</span>}
        </h1>
        {stats.done && (
          <button onClick={() => navigate(`/executions/${executionId}`)}
            className="text-sm text-accent hover:underline">
            View full report →
          </button>
        )}
      </div>

      {/* Progress bar */}
      <div className="bg-surface border border-border rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">{completed} / {total} tests</span>
          <span className="text-white font-semibold">{progress}%</span>
        </div>
        <div className="w-full bg-border rounded-full h-2">
          <div
            className="h-2 rounded-full transition-all duration-500"
            style={{ width: `${progress}%`, background: stats.failed > 0 ? "#ef4444" : "#22c55e" }}
          />
        </div>
        <div className="flex gap-6 text-sm">
          <span className="flex items-center gap-1.5 text-success">
            <CheckCircle size={14} /> {stats.passed} passed
          </span>
          <span className="flex items-center gap-1.5 text-danger">
            <XCircle size={14} /> {stats.failed} failed
          </span>
          {!stats.done && (
            <span className="flex items-center gap-1.5 text-accent">
              <Loader size={14} className="animate-spin" /> Running
            </span>
          )}
        </div>
      </div>

      {/* Terminal */}
      <div className="bg-black border border-border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-surface">
          <div className="flex items-center gap-4">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">Output Log</span>
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-400 inline-block" /> Step</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" /> Pass</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Fail</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-300 inline-block" /> System</span>
            </div>
          </div>
          <button onClick={() => setLogs([])} className="text-xs text-muted hover:text-white">Clear</button>
        </div>
        <div ref={logsRef} className="log-terminal p-4 h-[32rem] overflow-y-auto font-mono">
          {logs.map((entry, i) => (
            <div key={i} className={`text-xs leading-relaxed whitespace-pre-wrap ${logClass(entry)}`}>
              {entry.data}
            </div>
          ))}
          {!stats.done && <div className="text-xs text-muted animate-pulse mt-1">▌</div>}
        </div>
      </div>
    </div>
  );
}
