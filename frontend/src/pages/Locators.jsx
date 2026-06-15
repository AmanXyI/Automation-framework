import { useEffect, useState } from "react";
import {
  Globe, Search, Plus, Trash2, Edit2, Check, X,
  Copy, Loader2, MousePointer2, ChevronDown, ChevronUp,
  ChevronRight, Filter, Layers,
} from "lucide-react";
import api from "../api";

const ELEMENT_TYPES = ["button", "input", "link", "select", "textarea", "element"];

const TYPE_BADGE = {
  button:   "bg-accent/20 text-accent border-accent/30",
  link:     "bg-blue-500/20 text-blue-400 border-blue-500/30",
  input:    "bg-green-500/20 text-green-400 border-green-500/30",
  select:   "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  textarea: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  element:  "bg-border/40 text-muted border-border",
};

const DSL_KEYWORDS = [
  { kw: 'Click on locator "name"',               desc: "Click an element" },
  { kw: 'Type "value" in locator "name"',         desc: "Fill an input" },
  { kw: 'Fill locator "name" with "value"',       desc: "Fill an input (alt)" },
  { kw: 'Assert locator "name" is visible',       desc: "Visibility check" },
  { kw: 'Assert locator "name" contains "text"',  desc: "Text check" },
  { kw: 'Hover over locator "name"',              desc: "Hover" },
  { kw: 'Wait for locator "name"',                desc: "Wait until visible" },
];

function derivePageName(url) {
  try {
    const u = new URL(url);
    const segments = u.pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1] || "Home";
    return last.charAt(0).toUpperCase() + last.slice(1).replace(/[-_]/g, " ");
  } catch {
    return "";
  }
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button onClick={copy} className="shrink-0 p-1 rounded hover:bg-border transition text-muted hover:text-white">
      {copied ? <Check size={12} className="text-success" /> : <Copy size={12} />}
    </button>
  );
}

function LocatorModal({ locator, projectId, existingPageNames, onClose, onSaved }) {
  const isEdit = !!locator;
  const [form, setForm] = useState({
    name:         locator?.name         ?? "",
    selector:     locator?.selector     ?? "",
    element_type: locator?.element_type ?? "element",
    description:  locator?.description  ?? "",
    page_url:     locator?.page_url     ?? "",
    page_name:    locator?.page_name    ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState(null);

  const handle = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async () => {
    if (!form.name.trim() || !form.selector.trim()) { setError("Name and selector are required."); return; }
    setSaving(true); setError(null);
    try {
      if (isEdit) await api.put(`/locators/${locator.id}`, form);
      else        await api.post("/locators", { ...form, project_id: projectId });
      onSaved();
    } catch (e) {
      setError(e?.response?.data?.detail ?? "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-base font-semibold text-white">{isEdit ? "Edit Locator" : "Add Locator"}</h2>
          <button onClick={onClose} className="text-muted hover:text-white"><X size={18} /></button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs text-muted mb-1">Name <span className="text-danger">*</span></label>
            <input name="name" value={form.name} onChange={handle} placeholder="login-submit-button"
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white placeholder:text-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 transition" />
            <p className="text-xs text-muted mt-1">Must be unique across the entire project.</p>
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Selector <span className="text-danger">*</span></label>
            <input name="selector" value={form.selector} onChange={handle} placeholder="#login-btn or [data-testid='submit']"
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white font-mono placeholder:text-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 transition" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted mb-1">Page</label>
              <input name="page_name" value={form.page_name} onChange={handle}
                placeholder="Login, Dashboard…"
                list="page-name-suggestions"
                className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white placeholder:text-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 transition" />
              <datalist id="page-name-suggestions">
                {existingPageNames.map((p) => <option key={p} value={p} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Type</label>
              <select name="element_type" value={form.element_type} onChange={handle}
                className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent">
                {ELEMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Description</label>
            <input name="description" value={form.description} onChange={handle} placeholder="e.g. Submit button on login page"
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white placeholder:text-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 transition" />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Page URL</label>
            <input name="page_url" value={form.page_url} onChange={handle} placeholder="https://…"
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white placeholder:text-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 transition" />
          </div>
          {error && <p className="text-xs text-danger">{error}</p>}
        </div>
        <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-border text-sm text-muted hover:text-white transition">Cancel</button>
          <button onClick={submit} disabled={saving}
            className="px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent/90 disabled:opacity-50 transition">
            {saving ? "Saving…" : isEdit ? "Save changes" : "Add locator"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteConfirm({ locator, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-2xl w-full max-w-sm shadow-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-white">Delete locator?</h2>
        <p className="text-sm text-muted">
          <span className="text-white font-medium">{locator.name}</span> will be permanently removed.
          DSL steps referencing this name will fail at parse time.
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg border border-border text-sm text-muted hover:text-white transition">Cancel</button>
          <button onClick={onConfirm} className="px-4 py-2 rounded-lg bg-danger/90 hover:bg-danger text-white text-sm font-medium transition">Delete</button>
        </div>
      </div>
    </div>
  );
}

function ScanModal({ projectId, existingSelectors, onClose, onSaved }) {
  const [scanUrl, setScanUrl]         = useState("");
  const [scanning, setScanning]       = useState(false);
  const [scanError, setScanError]     = useState("");
  const [suggestions, setSuggestions] = useState([]);  // already filtered — no existing selectors
  const [skippedCount, setSkippedCount] = useState(0);
  const [selected, setSelected]       = useState(new Set());
  const [saving, setSaving]           = useState(false);
  const [typeFilter, setTypeFilter]   = useState("");
  const [search, setSearch]           = useState("");
  const autoPage = derivePageName(scanUrl);

  const doScan = async () => {
    if (!scanUrl.trim()) return;
    setScanning(true); setScanError(""); setSuggestions([]);
    setSelected(new Set()); setSkippedCount(0); setTypeFilter(""); setSearch("");
    try {
      const res = await api.post("/locators/scan", { url: scanUrl.trim(), project_id: projectId });
      if (res.success === false) { setScanError(res.error ?? "Scan failed"); return; }
      const all = res.data ?? [];
      const fresh = all.filter((s) => !existingSelectors.has(s.selector));
      setSkippedCount(all.length - fresh.length);
      setSuggestions(fresh);
    } catch (e) {
      setScanError(e?.response?.data?.detail ?? "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  // Suggestions visible after applying type + search filter
  const visible = suggestions
    .map((s, i) => ({ ...s, _i: i }))
    .filter((s) => {
      const matchType = !typeFilter || s.element_type === typeFilter;
      const q = search.toLowerCase();
      const matchSearch = !q || s.description.toLowerCase().includes(q) || s.selector.toLowerCase().includes(q);
      return matchType && matchSearch;
    });

  const visibleIndexes = new Set(visible.map((s) => s._i));

  const toggle = (i) => setSelected((prev) => {
    const next = new Set(prev); next.has(i) ? next.delete(i) : next.add(i); return next;
  });

  const allVisibleSelected = visible.length > 0 && visible.every((s) => selected.has(s._i));
  const toggleAll = () => {
    if (allVisibleSelected) {
      setSelected((prev) => { const next = new Set(prev); visibleIndexes.forEach((i) => next.delete(i)); return next; });
    } else {
      setSelected((prev) => { const next = new Set(prev); visibleIndexes.forEach((i) => next.add(i)); return next; });
    }
  };

  const saveSelected = async () => {
    setSaving(true);
    for (const i of selected) {
      const s = suggestions[i];
      const name = s.description.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").substring(0, 60) || `locator-${Date.now()}`;
      await api.post("/locators", {
        project_id: projectId, name, selector: s.selector,
        element_type: s.element_type, description: s.description,
        page_url: scanUrl.trim(), page_name: autoPage || undefined,
      }).catch(() => {});
    }
    setSaving(false);
    onSaved();
  };

  const availableTypes = [...new Set(suggestions.map((s) => s.element_type).filter(Boolean))].sort();
  const selectedVisible = visible.filter((s) => selected.has(s._i)).length;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Globe size={16} className="text-accent" /> Scan Page for Locators
          </h2>
          <button onClick={onClose} className="text-muted hover:text-white"><X size={18} /></button>
        </div>

        {/* URL input */}
        <div className="px-6 py-4 border-b border-border shrink-0 space-y-2">
          <div className="flex gap-2">
            <input
              className="flex-1 bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white placeholder-muted focus:outline-none focus:border-accent"
              placeholder="https://example.com/login"
              value={scanUrl} onChange={(e) => setScanUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doScan()}
            />
            <button onClick={doScan} disabled={scanning || !scanUrl.trim()}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent/90 disabled:opacity-50 transition">
              {scanning ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              {scanning ? "Scanning…" : "Scan"}
            </button>
          </div>
          {autoPage && (
            <p className="text-xs text-muted">Page: <span className="text-white font-medium">{autoPage}</span></p>
          )}
          {scanError && <p className="text-xs text-danger">{scanError}</p>}
        </div>

        {/* Filters + summary — only when there are suggestions */}
        {suggestions.length > 0 && (
          <div className="px-6 py-3 border-b border-border shrink-0 space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                <input value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by description or selector…"
                  className="w-full bg-navy border border-border rounded-lg pl-7 pr-3 py-1.5 text-xs text-white placeholder-muted focus:outline-none focus:border-accent" />
              </div>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-navy border border-border rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-accent">
                <option value="">All types</option>
                {availableTypes.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              {(search || typeFilter) && (
                <button onClick={() => { setSearch(""); setTypeFilter(""); }}
                  className="text-xs text-muted hover:text-white flex items-center gap-1">
                  <X size={11} /> Clear
                </button>
              )}
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-xs text-muted">
                <span><span className="text-white font-medium">{visible.length}</span> new element{visible.length !== 1 ? "s" : ""}</span>
                {skippedCount > 0 && (
                  <span className="text-success">· {skippedCount} already in library (hidden)</span>
                )}
              </div>
              <button onClick={toggleAll} className="text-xs text-accent hover:underline">
                {allVisibleSelected ? "Deselect all" : "Select all"}
              </button>
            </div>
          </div>
        )}

        {/* Suggestions list */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {!scanning && suggestions.length === 0 && skippedCount === 0 && (
            <p className="text-sm text-muted text-center py-8">Enter a URL and click Scan to discover interactive elements.</p>
          )}
          {!scanning && suggestions.length === 0 && skippedCount > 0 && (
            <div className="text-center py-10 space-y-2">
              <Check size={28} className="text-success mx-auto" />
              <p className="text-sm text-white font-medium">All elements already in library</p>
              <p className="text-xs text-muted">{skippedCount} element{skippedCount !== 1 ? "s" : ""} found — all are already saved.</p>
            </div>
          )}
          {visible.length === 0 && suggestions.length > 0 && (
            <p className="text-sm text-muted text-center py-8">No elements match the current filters.</p>
          )}
          <div className="space-y-1.5">
            {visible.map((s) => (
              <label key={s._i} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border cursor-pointer transition ${selected.has(s._i) ? "border-accent bg-accent/10" : "border-border hover:border-border/60 bg-navy"}`}>
                <input type="checkbox" checked={selected.has(s._i)} onChange={() => toggle(s._i)} className="accent-accent" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`px-1.5 py-0.5 rounded border text-xs font-medium shrink-0 ${TYPE_BADGE[s.element_type] ?? TYPE_BADGE.element}`}>{s.element_type}</span>
                    <span className="text-sm text-white truncate">{s.description}</span>
                  </div>
                  <p className="text-xs font-mono text-muted mt-0.5 truncate">{s.selector}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Footer */}
        {suggestions.length > 0 && (
          <div className="px-6 py-4 border-t border-border shrink-0 flex items-center justify-between">
            <span className="text-xs text-muted">
              {selected.size > 0 ? <span><span className="text-white font-medium">{selected.size}</span> selected to save</span> : "Select elements to save"}
              {selectedVisible < selected.size && <span className="ml-1 text-muted">(+{selected.size - selectedVisible} outside current filter)</span>}
            </span>
            <div className="flex gap-2">
              <button onClick={onClose} className="px-4 py-2 rounded-lg border border-border text-sm text-muted hover:text-white transition">Cancel</button>
              <button onClick={saveSelected} disabled={selected.size === 0 || saving}
                className="px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent/90 disabled:opacity-50 transition">
                {saving ? "Saving…" : `Save ${selected.size > 0 ? selected.size : ""} selected`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PageGroup({ pageName, locators, onEdit, onDelete }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="border-b border-border/50 last:border-0">
      {/* Group header */}
      <button
        onClick={() => setCollapsed((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-3 hover:bg-navy/30 transition text-left"
      >
        {collapsed ? <ChevronRight size={14} className="text-muted shrink-0" /> : <ChevronDown size={14} className="text-muted shrink-0" />}
        <Layers size={13} className="text-accent shrink-0" />
        <span className="text-sm font-medium text-white">{pageName}</span>
        <span className="ml-1 text-xs text-muted bg-border/40 px-1.5 py-0.5 rounded-full">{locators.length}</span>
      </button>

      {/* Rows */}
      {!collapsed && (
        <table className="w-full text-sm">
          <tbody className="divide-y divide-border/30">
            {locators.map((loc) => (
              <tr key={loc.id} className="hover:bg-navy/20 transition-colors">
                <td className="pl-12 pr-5 py-3 w-[220px]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-white text-sm">{loc.name}</span>
                    <CopyButton text={loc.name} />
                  </div>
                </td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-1.5">
                    <code className="text-xs text-muted font-mono break-all">{loc.selector}</code>
                    <CopyButton text={loc.selector} />
                  </div>
                </td>
                <td className="px-5 py-3 w-[100px]">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${TYPE_BADGE[loc.element_type] ?? TYPE_BADGE.element}`}>
                    {loc.element_type ?? "element"}
                  </span>
                </td>
                <td className="px-5 py-3 text-muted text-xs w-[180px]">{loc.description ?? "—"}</td>
                <td className="px-5 py-3 text-muted text-xs w-[160px]">
                  {loc.page_url
                    ? <a href={loc.page_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                        className="hover:text-accent transition truncate block max-w-[140px]">
                        {loc.page_url.replace(/^https?:\/\//, "")}
                      </a>
                    : "—"}
                </td>
                <td className="px-5 py-3 w-[140px]">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => onEdit(loc)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border hover:border-accent text-muted hover:text-white text-xs transition">
                      <Edit2 size={12} /> Edit
                    </button>
                    <button onClick={() => onDelete(loc)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border hover:border-danger/50 text-muted hover:text-danger text-xs transition">
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function Locators({ projectId }) {
  const [locators, setLocators]       = useState([]);
  const [loading, setLoading]         = useState(false);
  const [search, setSearch]           = useState("");
  const [typeFilter, setTypeFilter]   = useState("");
  const [pageFilter, setPageFilter]   = useState("");
  const [dslOpen, setDslOpen]         = useState(false);
  const [editLocator, setEditLocator] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [scanOpen, setScanOpen]       = useState(false);

  const load = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const res = await api.get(`/locators?project_id=${projectId}`);
      setLocators(res.data ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [projectId]);

  const existingPageNames = [...new Set(locators.map((l) => l.page_name).filter(Boolean))].sort();

  const confirmDelete = async () => {
    await api.delete(`/locators/${deleteTarget.id}`);
    setLocators((prev) => prev.filter((l) => l.id !== deleteTarget.id));
    setDeleteTarget(null);
  };

  const filtered = locators.filter((l) => {
    const q = search.toLowerCase();
    const matchSearch = !q || l.name.toLowerCase().includes(q) || l.selector.toLowerCase().includes(q) || (l.description ?? "").toLowerCase().includes(q);
    const matchType   = !typeFilter || l.element_type === typeFilter;
    const matchPage   = !pageFilter || (pageFilter === "__unassigned__" ? !l.page_name : l.page_name === pageFilter);
    return matchSearch && matchType && matchPage;
  });

  // Group by page_name, unassigned last
  const groupMap = {};
  filtered.forEach((l) => {
    const key = l.page_name || "__unassigned__";
    if (!groupMap[key]) groupMap[key] = [];
    groupMap[key].push(l);
  });
  const groups = Object.entries(groupMap).sort(([a], [b]) => {
    if (a === "__unassigned__") return 1;
    if (b === "__unassigned__") return -1;
    return a.localeCompare(b);
  });

  const hasFilters = search || typeFilter || pageFilter;

  if (!projectId) return <div className="p-8 text-muted text-sm">Select a project from the sidebar.</div>;

  return (
    <div className="p-8 space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Locator Library</h1>
          <p className="text-xs text-muted mt-0.5">
            {locators.length} locator{locators.length !== 1 ? "s" : ""} across {existingPageNames.length} page{existingPageNames.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setEditLocator("new")}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface border border-border text-sm text-white hover:border-accent transition">
            <Plus size={14} /> Add manually
          </button>
          <button onClick={() => setScanOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent/90 transition">
            <Globe size={14} /> Scan page
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, selector, description…"
            className="w-full bg-surface border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder-muted focus:outline-none focus:border-accent" />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={13} className="text-muted" />
          <select value={pageFilter} onChange={(e) => setPageFilter(e.target.value)}
            className="bg-surface border border-border rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-accent">
            <option value="">All pages</option>
            {existingPageNames.map((p) => <option key={p} value={p}>{p}</option>)}
            <option value="__unassigned__">Unassigned</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-surface border border-border rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-accent">
            <option value="">All types</option>
            {ELEMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        {hasFilters && (
          <button onClick={() => { setSearch(""); setTypeFilter(""); setPageFilter(""); }}
            className="text-xs text-muted hover:text-white flex items-center gap-1 transition">
            <X size={12} /> Clear
          </button>
        )}
      </div>

      {/* DSL reference */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <button onClick={() => setDslOpen((v) => !v)}
          className="w-full flex items-center justify-between px-5 py-3 text-white hover:bg-border/20 transition">
          <span className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted font-medium">
            <MousePointer2 size={13} className="text-accent" /> DSL keywords for locators
          </span>
          {dslOpen ? <ChevronUp size={14} className="text-muted" /> : <ChevronDown size={14} className="text-muted" />}
        </button>
        {dslOpen && (
          <div className="border-t border-border divide-y divide-border/50">
            {DSL_KEYWORDS.map(({ kw, desc }) => (
              <div key={kw} className="flex items-center justify-between px-5 py-2.5 hover:bg-navy/40">
                <div>
                  <code className="text-xs text-accent font-mono">{kw}</code>
                  <span className="ml-3 text-xs text-muted">{desc}</span>
                </div>
                <CopyButton text={kw} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Grouped locator list */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-muted gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted gap-3">
            <MousePointer2 size={36} className="opacity-20" />
            <p className="text-sm">{locators.length === 0 ? "No locators yet — scan a page or add one manually." : "No locators match your search."}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {groups.map(([key, locs]) => (
              <PageGroup
                key={key}
                pageName={key === "__unassigned__" ? "Unassigned" : key}
                locators={locs}
                onEdit={setEditLocator}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {editLocator && (
        <LocatorModal
          locator={editLocator === "new" ? null : editLocator}
          projectId={projectId}
          existingPageNames={existingPageNames}
          onClose={() => setEditLocator(null)}
          onSaved={() => { setEditLocator(null); load(); }}
        />
      )}
      {deleteTarget && (
        <DeleteConfirm
          locator={deleteTarget}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
      {scanOpen && (
        <ScanModal
          projectId={projectId}
          existingSelectors={new Set(locators.map((l) => l.selector))}
          onClose={() => setScanOpen(false)}
          onSaved={() => { setScanOpen(false); load(); }}
        />
      )}
    </div>
  );
}
