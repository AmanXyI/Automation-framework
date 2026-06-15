import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, FlaskConical, X, Tag, Play } from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import api from "../api";

function Modal({ onClose, onSave, projectId }) {
  const [form, setForm] = useState({ name: "", description: "", suite_type: "web", project_id: projectId });
  const [saving, setSaving] = useState(false);

  const handle = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await api.post("/suites", { ...form, project_id: projectId });
      onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-surface border border-border rounded-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-white font-semibold">New Test Suite</h2>
          <button onClick={onClose}><X size={18} className="text-muted hover:text-white" /></button>
        </div>
        {[
          { label: "Name", name: "name", type: "text" },
          { label: "Description", name: "description", type: "text" },
        ].map(({ label, name, type }) => (
          <div key={name}>
            <label className="block text-xs text-muted mb-1">{label}</label>
            <input
              name={name} type={type} value={form[name]} onChange={handle}
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent"
            />
          </div>
        ))}
        <div>
          <label className="block text-xs text-muted mb-1">Type</label>
          <select name="suite_type" value={form.suite_type} onChange={handle}
            className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent">
            <option value="web">Web (Playwright)</option>
            <option value="api">API (requests)</option>
            <option value="mixed">Mixed</option>
          </select>
        </div>
        <button
          onClick={submit} disabled={saving}
          className="w-full bg-accent hover:bg-accent/80 text-white rounded-lg py-2 text-sm font-medium transition disabled:opacity-50">
          {saving ? "Creating…" : "Create Suite"}
        </button>
      </div>
    </div>
  );
}

const PRESET_MARKERS = ["smoke", "sanity", "regression"];

function MarkerRunModal({ projectId, onClose }) {
  const navigate = useNavigate();
  const [marker, setMarker] = useState("");
  const [custom, setCustom] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  const active = marker || custom.trim();

  const run = async () => {
    if (!active) return;
    setRunning(true);
    setError(null);
    try {
      const res = await api.post("/executions/by-marker", {
        project_id: projectId,
        marker: active,
        triggered_by: "marker-run",
      });
      navigate(`/executions/${res.data.id}/live`);
    } catch (e) {
      setError(e.response?.data?.detail ?? "No test cases found with that marker.");
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-surface border border-border rounded-xl w-full max-w-sm p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-white font-semibold">Run by Marker</h2>
          <button onClick={onClose}><X size={18} className="text-muted hover:text-white" /></button>
        </div>
        <p className="text-xs text-muted">Runs all test cases across every suite in this project that carry the selected marker.</p>
        <div className="space-y-2">
          <label className="block text-xs text-muted">Preset markers</label>
          <div className="flex gap-2">
            {PRESET_MARKERS.map((t) => (
              <button key={t} type="button"
                onClick={() => { setMarker(marker === t ? "" : t); setCustom(""); }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  marker === t
                    ? "bg-accent/20 border-accent text-accent"
                    : "bg-transparent border-border text-muted hover:border-accent hover:text-white"
                }`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Or type a custom marker</label>
          <input
            value={custom}
            onChange={(e) => { setCustom(e.target.value); setMarker(""); }}
            placeholder="e.g. login-flow"
            className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent"
          />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
        <button onClick={run} disabled={!active || running}
          className="w-full flex items-center justify-center gap-2 bg-success hover:bg-success/80 text-white rounded-lg py-2 text-sm font-medium transition disabled:opacity-40">
          <Play size={14} /> {running ? "Starting…" : `Run "${active || "…"}"`}
        </button>
      </div>
    </div>
  );
}

export default function TestSuites({ projectId }) {
  const [suites, setSuites] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showMarkerModal, setShowMarkerModal] = useState(false);
  const navigate = useNavigate();

  const load = () => {
    if (!projectId) return;
    api.get(`/suites?project_id=${projectId}`).then((res) => setSuites(res.data ?? [])).catch(() => {});
  };

  useEffect(() => { load(); }, [projectId]);

  const handleSave = () => { setShowModal(false); load(); };

  if (!projectId) {
    return <div className="p-8 text-muted">Select a project to view test suites.</div>;
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white tracking-tight">Test Suites</h1>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowMarkerModal(true)}
            className="flex items-center gap-2 bg-surface border border-border hover:border-accent text-muted hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition">
            <Tag size={14} /> Run by Marker
          </button>
          <button onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-accent hover:bg-accent/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
            <Plus size={16} /> New Suite
          </button>
        </div>
      </div>

      {suites.length === 0 ? (
        <div className="text-center py-20 text-muted">
          <FlaskConical size={40} className="mx-auto mb-3 opacity-30" />
          <p>No suites yet. Create your first test suite.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {suites.map((suite) => (
            <button
              key={suite.id}
              onClick={() => navigate(`/suites/${suite.id}`)}
              className="bg-surface border border-border rounded-xl p-5 text-left hover:border-accent transition group">
              <div className="flex items-start justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center">
                  <FlaskConical size={18} className="text-accent" />
                </div>
                <StatusBadge status={suite.suite_type} />
              </div>
              <h3 className="text-white font-medium group-hover:text-accent transition">{suite.name}</h3>
              {suite.description && <p className="text-xs text-muted mt-1 line-clamp-2">{suite.description}</p>}
              <p className="text-xs text-muted mt-3">{suite.created_at?.slice(0, 10)}</p>
            </button>
          ))}
        </div>
      )}

      {showModal && <Modal onClose={() => setShowModal(false)} onSave={handleSave} projectId={projectId} />}
      {showMarkerModal && <MarkerRunModal projectId={projectId} onClose={() => setShowMarkerModal(false)} />}
    </div>
  );
}
