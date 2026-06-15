import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ChevronDown, ChevronRight, Camera } from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import api from "../api";

export default function ExecutionDetail() {
  const { executionId } = useParams();
  const [execution, setExecution] = useState(null);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    api.get(`/executions/${executionId}`).then((res) => setExecution(res.data)).catch(() => {});
  }, [executionId]);

  if (!execution) return <div className="p-8 text-muted animate-pulse">Loading…</div>;

  const results = execution.results ?? [];

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold text-white tracking-tight">Execution #{execution.id}</h1>
        <StatusBadge status={execution.status} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          ["Environment", execution.environment],
          ["Triggered By", execution.triggered_by],
          ["Duration", execution.duration_seconds ? `${execution.duration_seconds.toFixed(1)}s` : "—"],
          ["Pass Rate", `${execution.pass_rate?.toFixed(1)}%`],
        ].map(([label, val]) => (
          <div key={label} className="bg-surface border border-border rounded-xl px-4 py-3">
            <p className="text-xs text-muted">{label}</p>
            <p className="text-sm font-semibold text-white mt-1">{val}</p>
          </div>
        ))}
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-high text-xs font-semibold text-muted uppercase tracking-wider">
              <th className="px-4 py-3 text-left w-8"></th>
              <th className="px-4 py-3 text-left">Test Case</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Duration</th>
              <th className="px-4 py-3 text-left">Failure Reason</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => (
              <>
                <tr key={r.id} className="border-b border-border/50 hover:bg-navy/40 cursor-pointer"
                  onClick={() => setExpanded((e) => (e === r.id ? null : r.id))}>
                  <td className="px-4 py-3">
                    {expanded === r.id
                      ? <ChevronDown size={14} className="text-muted" />
                      : <ChevronRight size={14} className="text-muted" />}
                  </td>
                  <td className="px-4 py-3 text-white font-medium">
                    {r.test_case_name ?? `TC #${r.test_case_id}`}
                    {r.screenshot_base64 && (
                      <Camera size={12} className="inline ml-2 text-sky-400" title="Screenshot available" />
                    )}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-right text-muted">{r.duration_seconds?.toFixed(2)}s</td>
                  <td className="px-4 py-3 text-muted text-xs max-w-xs truncate" title={r.failure_reason ?? ""}>
                    {r.failure_reason
                      ? r.failure_reason.split(" — [STEP]")[0]
                      : "—"}
                  </td>
                </tr>
                {expanded === r.id && (
                  <tr key={`exp-${r.id}`} className="border-b border-border/50 bg-navy/60">
                    <td colSpan={5} className="px-6 py-4 space-y-3">

                      {/* Failed step — most prominent info */}
                      {r.failed_step && (
                        <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3">
                          <span className="text-red-400 font-semibold text-xs shrink-0 mt-0.5">Failed at step</span>
                          <span className="text-red-300 text-xs font-mono">{r.failed_step}</span>
                        </div>
                      )}

                      {/* Error traceback */}
                      {r.error_message && (
                        <pre className="text-xs text-danger bg-danger/5 border border-danger/20 rounded p-3 overflow-x-auto whitespace-pre-wrap">
                          {r.error_message}
                        </pre>
                      )}

                      {/* Screenshot of the failing step */}
                      {r.screenshot_base64 && (
                        <div>
                          <p className="text-xs text-muted mb-2 flex items-center gap-1">
                            <Camera size={11} /> Screenshot at point of failure
                          </p>
                          <img
                            src={`data:image/png;base64,${r.screenshot_base64}`}
                            alt="Failure screenshot"
                            className="rounded-lg border border-border max-w-full max-h-96 object-contain"
                          />
                        </div>
                      )}

                      {/* Log output */}
                      {r.log_output && (
                        <pre className="text-xs text-slate-300 bg-black rounded p-3 overflow-x-auto whitespace-pre-wrap log-terminal max-h-48">
                          {r.log_output}
                        </pre>
                      )}

                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
