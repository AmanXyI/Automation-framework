import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Plus, Edit2, Trash2, Play, AlertTriangle, X, RefreshCw } from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import api from "../api";

const PRESET_MARKERS = ["smoke", "sanity", "regression"];

function TagInput({ tags, setTags }) {
  const toggle = (t) =>
    setTags((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);

  return (
    <div className="space-y-2">
      <label className="block text-xs text-muted mb-1">Markers</label>
      <div className="flex gap-2 flex-wrap">
        {PRESET_MARKERS.map((t) => (
          <button key={t} type="button" onClick={() => toggle(t)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
              tags.includes(t)
                ? "bg-accent/20 border-accent text-accent"
                : "bg-transparent border-border text-muted hover:border-accent hover:text-white"
            }`}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function NewCaseModal({ suiteId, onClose, onSave }) {
  const [name, setName] = useState("");
  const [mode, setMode] = useState("dsl");
  const [tags, setTags] = useState([]);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await api.post("/test-cases", { suite_id: suiteId, name, mode, tags });
      onSave(res.data);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-surface border border-border rounded-xl w-full max-w-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-white font-semibold">New Test Case</h2>
          <button onClick={onClose}><X size={18} className="text-muted hover:text-white" /></button>
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)}
            className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Mode</label>
          <select value={mode} onChange={(e) => setMode(e.target.value)}
            className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent">
            <option value="dsl">DSL (English)</option>
            <option value="raw">Raw Pytest Code</option>
          </select>
        </div>
        <TagInput tags={tags} setTags={setTags} />
        <button onClick={submit} disabled={saving}
          className="w-full bg-accent hover:bg-accent/80 text-white rounded-lg py-2 text-sm font-medium transition disabled:opacity-50">
          {saving ? "Creating…" : "Create"}
        </button>
      </div>
    </div>
  );
}

export default function TestCasesList() {
  const { suiteId } = useParams();
  const navigate = useNavigate();
  const [cases, setCases] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [showModal, setShowModal] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenResult, setRegenResult] = useState(null);

  const load = () => {
    api.get(`/test-cases?suite_id=${suiteId}`).then((res) => setCases(res.data ?? [])).catch(() => {});
  };

  useEffect(() => { load(); }, [suiteId]);

  const toggleSelect = (id) =>
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const deleteCase = async (id) => {
    if (!confirm("Delete this test case?")) return;
    await api.delete(`/test-cases/${id}`);
    load();
  };

  const runSelected = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    const res = await api.post("/executions", { suite_id: parseInt(suiteId), test_case_ids: ids });
    navigate(`/executions/${res.data.id}/live`);
  };

  const runAll = async () => {
    if (!cases.length) return;
    const ids = cases.map((tc) => tc.id);
    const res = await api.post("/executions", { suite_id: parseInt(suiteId), test_case_ids: ids });
    navigate(`/executions/${res.data.id}/live`);
  };

  const handleNewCase = (tc) => {
    setShowModal(false);
    navigate(`/suites/${suiteId}/test-cases/${tc.id}`);
  };

  const regenerateDsl = async () => {
    setRegenerating(true);
    setRegenResult(null);
    try {
      const res = await api.post(`/suites/${suiteId}/regenerate-dsl`);
      setRegenResult(res.data);
      load();
    } catch (e) {
      setRegenResult({ error: "Regeneration request failed." });
    } finally {
      setRegenerating(false);
      setTimeout(() => setRegenResult(null), 5000);
    }
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white tracking-tight">Test Cases</h1>
        <div className="flex gap-3 items-center">
          {selected.size > 0 && (
            <button onClick={runSelected}
              className="flex items-center gap-2 bg-success/10 hover:bg-success/20 text-success px-4 py-2 rounded-lg text-sm font-medium transition">
              <Play size={14} /> Run Selected ({selected.size})
            </button>
          )}
          {cases.length > 0 && (
            <button onClick={runAll}
              className="flex items-center gap-2 bg-success hover:bg-success/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
              <Play size={14} /> Run All ({cases.length})
            </button>
          )}
          <button onClick={regenerateDsl} disabled={regenerating}
            title="Re-generate pytest code for all DSL test cases using the latest locators and parser"
            className="flex items-center gap-2 bg-surface border border-border hover:border-accent text-muted hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition disabled:opacity-50">
            <RefreshCw size={14} className={regenerating ? "animate-spin" : ""} />
            {regenerating ? "Regenerating…" : "Regenerate DSL"}
          </button>
          <button onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-accent hover:bg-accent/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
            <Plus size={16} /> New Test Case
          </button>
        </div>
      </div>

      {regenResult && (
        <div className={`px-4 py-3 rounded-lg text-sm border ${regenResult.error ? "bg-danger/10 border-danger/30 text-danger" : "bg-success/10 border-success/30 text-success"}`}>
          {regenResult.error
            ? regenResult.error
            : `Regenerated ${regenResult.updated} test case(s).${regenResult.errors?.length ? ` ${regenResult.errors.length} error(s): ${regenResult.errors.map(e => e.name).join(", ")}` : ""}`
          }
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-high text-xs font-semibold text-muted uppercase tracking-wider">
              <th className="px-4 py-3 text-left w-8"></th>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Mode</th>
              <th className="px-4 py-3 text-left">Tags</th>
              <th className="px-4 py-3 text-left">Flaky</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {cases.length === 0 && (
              <tr><td colSpan={6} className="text-center py-12 text-muted">No test cases yet.</td></tr>
            )}
            {cases.map((tc) => (
              <tr key={tc.id} className="border-b border-border/50 last:border-0 hover:bg-navy/40">
                <td className="px-4 py-3">
                  <input type="checkbox" checked={selected.has(tc.id)} onChange={() => toggleSelect(tc.id)}
                    className="accent-accent" />
                </td>
                <td className="px-4 py-3 text-white font-medium">{tc.name}</td>
                <td className="px-4 py-3"><StatusBadge status={tc.mode} /></td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {(tc.tags ?? []).map((t) => (
                      <span key={t} className="bg-accent/10 text-accent border border-accent/30 text-xs px-2 py-0.5 rounded-full">{t}</span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {tc.is_flaky && <span className="flex items-center gap-1 text-warning text-xs"><AlertTriangle size={12} /> Flaky</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button onClick={() => navigate(`/suites/${suiteId}/test-cases/${tc.id}`)}
                      className="p-1.5 rounded hover:bg-border text-muted hover:text-white transition">
                      <Edit2 size={14} />
                    </button>
                    <button onClick={() => deleteCase(tc.id)}
                      className="p-1.5 rounded hover:bg-danger/10 text-muted hover:text-danger transition">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && <NewCaseModal suiteId={parseInt(suiteId)} onClose={() => setShowModal(false)} onSave={handleNewCase} />}
    </div>
  );
}
