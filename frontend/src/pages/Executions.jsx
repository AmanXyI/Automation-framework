import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown, ChevronRight, Filter, X, Plus, Clock,
  Pencil, Trash2, ToggleLeft, ToggleRight, Calendar,
  Tag, Layers,
} from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import api from "../api";

/* ─── helpers ─────────────────────────────────────────────── */

const STATUSES = ["passed", "failed", "partial", "running", "queued"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PRESETS = [
  { key: "hourly", label: "Every Hour", cron: "0 * * * *" },
  { key: "every6h", label: "Every 6h", cron: "0 */6 * * *" },
  { key: "every12h", label: "Every 12h", cron: "0 */12 * * *" },
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "custom", label: "Custom" },
];

function buildCron({ preset, hour, minute, dow, customCron }) {
  const m = String(minute).padStart(2, "0");
  const h = String(hour).padStart(2, "0");
  if (preset === "hourly") return "0 * * * *";
  if (preset === "every6h") return "0 */6 * * *";
  if (preset === "every12h") return "0 */12 * * *";
  if (preset === "daily") return `${m} ${h} * * *`;
  if (preset === "weekly") return `${m} ${h} * * ${dow}`;
  return customCron.trim();
}

function parseCron(cron) {
  if (!cron) return { preset: "daily", hour: 0, minute: 0, dow: 1, customCron: "" };
  if (cron === "0 * * * *") return { preset: "hourly", hour: 0, minute: 0, dow: 1, customCron: "" };
  if (cron === "0 */6 * * *") return { preset: "every6h", hour: 0, minute: 0, dow: 1, customCron: "" };
  if (cron === "0 */12 * * *") return { preset: "every12h", hour: 0, minute: 0, dow: 1, customCron: "" };
  const parts = cron.trim().split(/\s+/);
  if (parts.length === 5) {
    const [min, hr, , , dw] = parts;
    if (dw === "*") return { preset: "daily", hour: +hr, minute: +min, dow: 1, customCron: "" };
    return { preset: "weekly", hour: +hr, minute: +min, dow: +dw, customCron: "" };
  }
  return { preset: "custom", hour: 0, minute: 0, dow: 1, customCron: cron };
}

function describeCron(cron) {
  if (!cron) return "—";
  if (cron === "0 * * * *") return "Every hour";
  if (cron === "0 */6 * * *") return "Every 6 hours";
  if (cron === "0 */12 * * *") return "Every 12 hours";
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return cron;
  const [min, hr, , , dw] = parts;
  const time = `${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")} UTC`;
  if (dw === "*") return `Daily at ${time}`;
  return `Weekly on ${DAYS[+dw] ?? dw} at ${time}`;
}

function fmtRelative(iso) {
  if (!iso) return "—";
  const diff = new Date(iso) - Date.now();
  if (diff < 0) return "soon";
  const m = Math.floor(diff / 60000);
  if (m < 60) return `in ${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `in ${h}h`;
  return `in ${Math.floor(h / 24)}d`;
}

function fmtAgo(iso) {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/* ─── RunsTab ──────────────────────────────────────────────── */

function FilterBar({ suites, filters, setFilters, onClear }) {
  const hasActive = filters.suite_id || filters.status || filters.marker;
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="flex items-center gap-1.5 text-xs text-muted">
        <Filter size={13} /> Filters
      </div>
      <select
        value={filters.suite_id}
        onChange={(e) => setFilters((f) => ({ ...f, suite_id: e.target.value, page: 1 }))}
        className="bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-accent"
      >
        <option value="">All Suites</option>
        {suites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        <option value="__marker__">Marker runs only</option>
      </select>
      <select
        value={filters.status}
        onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
        className="bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-accent"
      >
        <option value="">All Statuses</option>
        {STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
      </select>
      {hasActive && (
        <button onClick={onClear} className="flex items-center gap-1 text-xs text-muted hover:text-white transition">
          <X size={12} /> Clear
        </button>
      )}
    </div>
  );
}

function RunsTab({ projectId, suites }) {
  const [executions, setExecutions] = useState([]);
  const [total, setTotal] = useState(0);
  const [expanded, setExpanded] = useState(null);
  const [filters, setFilters] = useState({ suite_id: "", status: "", page: 1 });
  const [fetchError, setFetchError] = useState(null);
  const navigate = useNavigate();

  const suiteMap = Object.fromEntries(suites.map((s) => [s.id, s.name]));

  useEffect(() => {
    setFilters({ suite_id: "", status: "", page: 1 });
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    setFetchError(null);
    const params = new URLSearchParams({ project_id: projectId, page: filters.page, page_size: 20 });
    if (filters.suite_id !== "__marker__" && filters.suite_id) params.set("suite_id", filters.suite_id);
    if (filters.status) params.set("status", filters.status);
    api.get(`/executions?${params}`).then((res) => {
      let items = res.data?.items ?? [];
      if (filters.suite_id === "__marker__") items = items.filter((e) => e.marker);
      setExecutions(items);
      setTotal(res.data?.total ?? 0);
    }).catch((err) => {
      setFetchError(err?.detail ?? err?.message ?? "Failed to load executions");
      setExecutions([]);
    });
  }, [projectId, filters]);

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-5">
      <FilterBar suites={suites} filters={filters} setFilters={setFilters} onClear={() => setFilters({ suite_id: "", status: "", page: 1 })} />

      {fetchError && (
        <div className="px-4 py-3 rounded-lg bg-danger/10 border border-danger/30 text-danger text-sm">
          Error loading executions: {fetchError}
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-high text-xs font-semibold text-muted uppercase tracking-wider">
              <th className="px-4 py-3 text-left w-8"></th>
              <th className="px-4 py-3 text-left">#</th>
              <th className="px-4 py-3 text-left">Suite / Marker</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Environment</th>
              <th className="px-4 py-3 text-left">Triggered By</th>
              <th className="px-4 py-3 text-left">Started</th>
              <th className="px-4 py-3 text-right">Duration</th>
              <th className="px-4 py-3 text-right">Pass Rate</th>
            </tr>
          </thead>
          <tbody>
            {executions.length === 0 && !fetchError && (
              <tr>
                <td colSpan={9} className="text-center py-16 text-muted">No executions match the current filters.</td>
              </tr>
            )}
            {executions.map((e) => (
              <>
                <tr key={e.id}
                  className="border-b border-border/50 hover:bg-navy/40 cursor-pointer transition-colors"
                  onClick={() => navigate(`/executions/${e.id}`)}>
                  <td className="px-4 py-3" onClick={(ev) => { ev.stopPropagation(); setExpanded((x) => x === e.id ? null : e.id); }}>
                    {expanded === e.id ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
                  </td>
                  <td className="px-4 py-3 text-muted text-xs font-mono">#{e.id}</td>
                  <td className="px-4 py-3 font-medium">
                    {e.marker
                      ? <span className="bg-accent/10 text-accent border border-accent/30 text-xs px-2 py-0.5 rounded-full">{e.marker}</span>
                      : <span className="text-white">{suiteMap[e.suite_id] ?? `Suite #${e.suite_id}`}</span>}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
                  <td className="px-4 py-3 text-muted text-xs">{e.environment ?? "—"}</td>
                  <td className="px-4 py-3 text-muted text-xs">{e.triggered_by ?? "—"}</td>
                  <td className="px-4 py-3 text-muted text-xs">{e.started_at ? e.started_at.slice(0, 16).replace("T", " ") : "—"}</td>
                  <td className="px-4 py-3 text-right text-muted text-xs">{e.duration_seconds ? `${e.duration_seconds.toFixed(1)}s` : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`text-xs font-medium ${e.pass_rate >= 90 ? "text-success" : e.pass_rate >= 50 ? "text-warning" : "text-danger"}`}>
                      {e.pass_rate?.toFixed(1)}%
                    </span>
                  </td>
                </tr>
                {expanded === e.id && (
                  <tr key={`exp-${e.id}`} className="border-b border-border/50 bg-navy/40">
                    <td colSpan={9} className="px-8 py-4">
                      <div className="flex items-center gap-8 text-xs">
                        <div className="flex items-center gap-2"><span className="text-muted">Total</span><span className="text-white font-medium">{e.total_tests}</span></div>
                        <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-success inline-block"></span><span className="text-muted">Passed</span><span className="text-success font-medium">{e.passed_count}</span></div>
                        <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-danger inline-block"></span><span className="text-muted">Failed</span><span className="text-danger font-medium">{e.failed_count}</span></div>
                        <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-warning inline-block"></span><span className="text-muted">Skipped</span><span className="text-warning font-medium">{e.skipped_count}</span></div>
                        <button onClick={() => navigate(`/executions/${e.id}`)} className="ml-auto text-accent hover:text-white text-xs transition">View details →</button>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>Page {filters.page} of {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              className="px-3 py-1.5 bg-surface border border-border rounded-lg hover:border-accent disabled:opacity-40 transition">Previous</button>
            <button disabled={filters.page >= totalPages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              className="px-3 py-1.5 bg-surface border border-border rounded-lg hover:border-accent disabled:opacity-40 transition">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── ScheduleModal ────────────────────────────────────────── */

const MODAL_EMPTY = {
  label: "",
  targetType: "suite",
  suite_id: "",
  marker: "",
  preset: "daily",
  hour: 9,
  minute: 0,
  dow: 1,
  customCron: "",
  environment: "",
  enabled: true,
};

function ScheduleModal({ mode, initial, suites, projectId, onSave, onClose }) {
  const [form, setForm] = useState(() =>
    initial
      ? {
          label: initial.label || "",
          targetType: initial.suite_id ? "suite" : "marker",
          suite_id: initial.suite_id ? String(initial.suite_id) : "",
          marker: initial.marker || "",
          environment: initial.environment || "",
          enabled: initial.enabled,
          ...parseCron(initial.cron),
          customCron: parseCron(initial.cron).preset === "custom" ? initial.cron : "",
        }
      : MODAL_EMPTY
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async () => {
    const cron = buildCron(form);
    if (!cron) { setError("Please configure a schedule frequency."); return; }
    if (form.targetType === "suite" && !form.suite_id) { setError("Select a test suite."); return; }
    if (form.targetType === "marker" && !form.marker.trim()) { setError("Enter a marker name."); return; }
    setSaving(true);
    setError("");
    try {
      await onSave({
        label: form.label.trim() || null,
        suite_id: form.targetType === "suite" ? Number(form.suite_id) : null,
        marker: form.targetType === "marker" ? form.marker.trim() : null,
        cron,
        environment: form.environment.trim() || null,
        enabled: form.enabled,
      });
    } catch (e) {
      setError(e?.detail || "Failed to save schedule.");
      setSaving(false);
    }
  };

  const showTimePicker = form.preset === "daily" || form.preset === "weekly";

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-xl w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-white">{mode === "create" ? "New Schedule" : "Edit Schedule"}</h2>
          <button onClick={onClose} className="text-muted hover:text-white transition"><X size={16} /></button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Label */}
          <div>
            <label className="block text-xs text-muted mb-1">Label <span className="text-muted/50">(optional)</span></label>
            <input
              value={form.label}
              onChange={(e) => set("label", e.target.value)}
              placeholder="e.g. Nightly smoke tests"
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent placeholder-muted/40"
            />
          </div>

          {/* Target */}
          <div>
            <label className="block text-xs text-muted mb-2">Target</label>
            <div className="flex gap-2 mb-3">
              {["suite", "marker"].map((t) => (
                <button
                  key={t}
                  onClick={() => set("targetType", t)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition ${
                    form.targetType === t
                      ? "bg-accent/10 border-accent/50 text-accent"
                      : "bg-navy border-border text-muted hover:text-white"
                  }`}
                >
                  {t === "suite" ? <Layers size={12} /> : <Tag size={12} />}
                  {t === "suite" ? "Test Suite" : "Marker"}
                </button>
              ))}
            </div>
            {form.targetType === "suite" ? (
              <select
                value={form.suite_id}
                onChange={(e) => set("suite_id", e.target.value)}
                className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent"
              >
                <option value="">Select a suite…</option>
                {suites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            ) : (
              <input
                value={form.marker}
                onChange={(e) => set("marker", e.target.value)}
                placeholder="e.g. smoke, regression"
                className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent placeholder-muted/40"
              />
            )}
          </div>

          {/* Frequency */}
          <div>
            <label className="block text-xs text-muted mb-2">Frequency</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  onClick={() => set("preset", p.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs border transition ${
                    form.preset === p.key
                      ? "bg-accent/10 border-accent/50 text-accent"
                      : "bg-navy border-border text-muted hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {form.preset === "weekly" && (
              <div className="flex gap-2 mb-3">
                {DAYS.map((d, i) => (
                  <button
                    key={d}
                    onClick={() => set("dow", i)}
                    className={`flex-1 py-1.5 rounded-lg text-xs border transition ${
                      form.dow === i
                        ? "bg-accent/10 border-accent/50 text-accent"
                        : "bg-navy border-border text-muted hover:text-white"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}

            {showTimePicker && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">At</span>
                <select
                  value={form.hour}
                  onChange={(e) => set("hour", Number(e.target.value))}
                  className="bg-navy border border-border rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-accent"
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <option key={i} value={i}>{String(i).padStart(2, "0")}</option>
                  ))}
                </select>
                <span className="text-muted text-xs">:</span>
                <select
                  value={form.minute}
                  onChange={(e) => set("minute", Number(e.target.value))}
                  className="bg-navy border border-border rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-accent"
                >
                  {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                    <option key={m} value={m}>{String(m).padStart(2, "0")}</option>
                  ))}
                </select>
                <span className="text-xs text-muted">UTC</span>
              </div>
            )}

            {form.preset === "custom" && (
              <div>
                <input
                  value={form.customCron}
                  onChange={(e) => set("customCron", e.target.value)}
                  placeholder="e.g. 30 8 * * 1-5"
                  className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-accent placeholder-muted/40"
                />
                <p className="text-xs text-muted mt-1">Standard 5-field cron: minute hour day month weekday</p>
              </div>
            )}

            {form.preset !== "custom" && (
              <p className="text-xs text-muted/60 mt-2 font-mono">{buildCron(form)}</p>
            )}
          </div>

          {/* Environment */}
          <div>
            <label className="block text-xs text-muted mb-1">Environment <span className="text-muted/50">(optional)</span></label>
            <input
              value={form.environment}
              onChange={(e) => set("environment", e.target.value)}
              placeholder="staging, production…"
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent placeholder-muted/40"
            />
          </div>

          {error && <p className="text-xs text-danger">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-border">
          <button onClick={onClose} className="px-4 py-2 text-sm text-muted hover:text-white transition">Cancel</button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 bg-accent hover:bg-accent/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition disabled:opacity-50"
          >
            {saving ? "Saving…" : mode === "create" ? "Create Schedule" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── ScheduleCard ─────────────────────────────────────────── */

function ScheduleCard({ schedule, suiteMap, onToggle, onEdit, onDelete }) {
  const target = schedule.suite_id
    ? { icon: Layers, label: suiteMap[schedule.suite_id] ?? `Suite #${schedule.suite_id}`, type: "suite" }
    : { icon: Tag, label: schedule.marker, type: "marker" };

  return (
    <div className={`bg-surface border rounded-xl p-5 transition ${schedule.enabled ? "border-border" : "border-border/40 opacity-60"}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Clock size={14} className="text-accent shrink-0" />
            <span className="text-sm font-semibold text-white truncate">
              {schedule.label || describeCron(schedule.cron)}
            </span>
            {schedule.label && (
              <span className="text-xs text-muted font-mono shrink-0">{describeCron(schedule.cron)}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <target.icon size={11} />
            <span className={target.type === "marker" ? "text-accent" : "text-white"}>{target.label}</span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onToggle}
            className={`p-1.5 rounded-lg transition ${schedule.enabled ? "text-accent hover:bg-accent/10" : "text-muted hover:bg-border"}`}
            title={schedule.enabled ? "Disable" : "Enable"}
          >
            {schedule.enabled ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
          </button>
          <button onClick={onEdit} className="p-1.5 text-muted hover:text-white hover:bg-border rounded-lg transition" title="Edit">
            <Pencil size={14} />
          </button>
          <button onClick={onDelete} className="p-1.5 text-muted hover:text-danger hover:bg-danger/10 rounded-lg transition" title="Delete">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <div className="bg-navy rounded-lg px-3 py-2">
          <p className="text-xs text-muted mb-0.5">Next run</p>
          <p className="text-xs text-white font-medium">{fmtRelative(schedule.next_run_at)}</p>
        </div>
        <div className="bg-navy rounded-lg px-3 py-2">
          <p className="text-xs text-muted mb-0.5">Last run</p>
          <p className="text-xs text-white font-medium">{fmtAgo(schedule.last_run_at)}</p>
        </div>
        <div className="bg-navy rounded-lg px-3 py-2">
          <p className="text-xs text-muted mb-0.5">Environment</p>
          <p className="text-xs text-white font-medium">{schedule.environment || "—"}</p>
        </div>
      </div>
    </div>
  );
}

/* ─── SchedulesTab ─────────────────────────────────────────── */

function DeleteConfirm({ label, onConfirm, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-xl w-full max-w-sm shadow-2xl">
        <div className="px-6 py-5">
          <div className="w-10 h-10 rounded-full bg-danger/10 flex items-center justify-center mb-4">
            <Trash2 size={18} className="text-danger" />
          </div>
          <h2 className="text-sm font-semibold text-white mb-1">Delete Schedule</h2>
          <p className="text-xs text-muted">Remove <span className="text-white font-medium">"{label}"</span>? This cannot be undone.</p>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-border">
          <button onClick={onClose} className="px-4 py-2 text-sm text-muted hover:text-white transition">Cancel</button>
          <button onClick={onConfirm} className="flex items-center gap-2 bg-danger hover:bg-danger/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>
    </div>
  );
}

function SchedulesTab({ projectId, suites }) {
  const [schedules, setSchedules] = useState([]);
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const suiteMap = Object.fromEntries(suites.map((s) => [s.id, s.name]));

  const load = useCallback(() => {
    if (!projectId) return;
    api.get(`/schedules?project_id=${projectId}`).then((res) => setSchedules(res.data ?? [])).catch(() => {});
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (payload) => {
    if (modal.mode === "create") {
      await api.post("/schedules", { ...payload, project_id: projectId });
    } else {
      await api.put(`/schedules/${modal.schedule.id}`, payload);
    }
    load();
    setModal(null);
  };

  const toggle = async (s) => {
    await api.put(`/schedules/${s.id}`, { enabled: !s.enabled });
    load();
  };

  const confirmDelete = async () => {
    await api.delete(`/schedules/${deleteTarget.id}`);
    setDeleteTarget(null);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setModal({ mode: "create" })}
          className="flex items-center gap-2 bg-accent hover:bg-accent/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
        >
          <Plus size={14} /> New Schedule
        </button>
      </div>

      {schedules.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-3">
            <Calendar size={22} className="text-accent" />
          </div>
          <p className="text-sm text-white font-medium mb-1">No schedules yet</p>
          <p className="text-xs text-muted mb-4">Automate your test runs on a recurring schedule.</p>
          <button
            onClick={() => setModal({ mode: "create" })}
            className="flex items-center gap-2 bg-accent hover:bg-accent/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition mx-auto"
          >
            <Plus size={14} /> New Schedule
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {schedules.map((s) => (
            <ScheduleCard
              key={s.id}
              schedule={s}
              suiteMap={suiteMap}
              onToggle={() => toggle(s)}
              onEdit={() => setModal({ mode: "edit", schedule: s })}
              onDelete={() => setDeleteTarget(s)}
            />
          ))}
        </div>
      )}

      {modal && (
        <ScheduleModal
          mode={modal.mode}
          initial={modal.schedule}
          suites={suites}
          projectId={projectId}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}

      {deleteTarget && (
        <DeleteConfirm
          label={deleteTarget.label || describeCron(deleteTarget.cron)}
          onConfirm={confirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

/* ─── Main ─────────────────────────────────────────────────── */

export default function Executions({ projectId }) {
  const [tab, setTab] = useState("runs");
  const [suites, setSuites] = useState([]);

  useEffect(() => {
    if (!projectId) return;
    api.get(`/suites?project_id=${projectId}`).then((res) => setSuites(res.data ?? [])).catch(() => {});
  }, [projectId]);

  if (!projectId) return <div className="p-8 text-muted">Select a project to view executions.</div>;

  return (
    <div className="p-8 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white tracking-tight">Executions</h1>
        <div className="flex bg-navy border border-border rounded-lg p-1 gap-1">
          {[
            { key: "runs", label: "Runs" },
            { key: "schedules", label: "Schedules" },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition ${
                tab === key ? "bg-surface-high text-white shadow-sm border border-border" : "text-muted hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "runs"
        ? <RunsTab projectId={projectId} suites={suites} />
        : <SchedulesTab projectId={projectId} suites={suites} />
      }
    </div>
  );
}
