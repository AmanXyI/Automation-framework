import { useState } from "react";
import {
  Plus, Pencil, Trash2, Globe, Cpu, Calendar,
  CheckCircle2, X, Layers,
} from "lucide-react";
import api from "../api";

const FIELDS = [
  { label: "Project Name", name: "name", placeholder: "My App", required: true },
  { label: "Description", name: "description", placeholder: "Optional short description" },
  { label: "Web Base URL", name: "base_url", placeholder: "https://app.example.com" },
  { label: "API Base URL", name: "api_base_url", placeholder: "https://api.example.com" },
];

const EMPTY = { name: "", description: "", base_url: "", api_base_url: "" };

function fmt(iso) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function ProjectModal({ mode, form, setForm, onSave, onClose, saving, error }) {
  const handle = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-white">
            {mode === "create" ? "New Project" : "Edit Project"}
          </h2>
          <button onClick={onClose} className="text-muted hover:text-white transition">
            <X size={16} />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {FIELDS.map(({ label, name, placeholder, required }) => (
            <div key={name}>
              <label className="block text-xs text-muted mb-1">
                {label}{required && <span className="text-danger ml-0.5">*</span>}
              </label>
              <input
                name={name}
                value={form[name]}
                onChange={handle}
                placeholder={placeholder}
                className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent placeholder-muted/40"
              />
            </div>
          ))}
          {error && <p className="text-xs text-danger">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-muted hover:text-white transition"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving}
            className="flex items-center gap-2 bg-accent hover:bg-accent/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition disabled:opacity-50"
          >
            {saving ? "Saving…" : mode === "create" ? "Create Project" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteModal({ project, onConfirm, onClose, deleting }) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-xl w-full max-w-sm shadow-2xl">
        <div className="px-6 py-5">
          <div className="w-10 h-10 rounded-full bg-danger/10 flex items-center justify-center mb-4">
            <Trash2 size={18} className="text-danger" />
          </div>
          <h2 className="text-sm font-semibold text-white mb-1">Delete Project</h2>
          <p className="text-xs text-muted">
            Are you sure you want to delete <span className="text-white font-medium">"{project.name}"</span>?
            This will permanently remove all test suites, test cases, executions, and locators in this project.
          </p>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-muted hover:text-white transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex items-center gap-2 bg-danger hover:bg-danger/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition disabled:opacity-50"
          >
            <Trash2 size={14} /> {deleting ? "Deleting…" : "Delete Project"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProjectCard({ project, isActive, onSelect, onEdit, onDelete }) {
  return (
    <div className={`bg-surface border rounded-xl p-5 transition ${isActive ? "border-accent/50" : "border-border hover:border-border/80"}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${isActive ? "bg-accent/15" : "bg-navy"}`}>
            <Layers size={16} className={isActive ? "text-accent" : "text-muted"} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-white truncate">{project.name}</h3>
              {isActive && (
                <span className="shrink-0 flex items-center gap-1 text-xs text-accent bg-accent/10 px-2 py-0.5 rounded-full">
                  <CheckCircle2 size={10} /> Active
                </span>
              )}
            </div>
            {project.description && (
              <p className="text-xs text-muted mt-0.5 truncate">{project.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!isActive && (
            <button
              onClick={onSelect}
              className="text-xs text-accent border border-accent/30 hover:bg-accent/10 px-3 py-1.5 rounded-lg transition"
            >
              Set Active
            </button>
          )}
          <button
            onClick={onEdit}
            className="p-1.5 text-muted hover:text-white hover:bg-border rounded-lg transition"
            title="Edit"
          >
            <Pencil size={14} />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 text-muted hover:text-danger hover:bg-danger/10 rounded-lg transition"
            title="Delete"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <MetaItem icon={Globe} label="Web URL" value={project.base_url} />
        <MetaItem icon={Cpu} label="API URL" value={project.api_base_url} />
        <MetaItem icon={Calendar} label="Created" value={fmt(project.created_at)} plain />
      </div>
    </div>
  );
}

function MetaItem({ icon: Icon, label, value, plain }) {
  return (
    <div className="bg-navy rounded-lg px-3 py-2">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon size={11} className="text-muted" />
        <span className="text-xs text-muted">{label}</span>
      </div>
      {value ? (
        plain ? (
          <p className="text-xs text-white truncate">{value}</p>
        ) : (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-accent hover:underline truncate block"
            title={value}
          >
            {value.replace(/^https?:\/\//, "")}
          </a>
        )
      ) : (
        <p className="text-xs text-muted/50">—</p>
      )}
    </div>
  );
}

export default function Projects({ projects, projectId, setProjectId, refreshProjects }) {
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setForm(EMPTY);
    setError("");
    setModal({ mode: "create" });
  };

  const openEdit = (p) => {
    setForm({
      name: p.name,
      description: p.description || "",
      base_url: p.base_url || "",
      api_base_url: p.api_base_url || "",
    });
    setError("");
    setModal({ mode: "edit", project: p });
  };

  const save = async () => {
    if (!form.name.trim()) { setError("Project name is required."); return; }
    setSaving(true);
    setError("");
    try {
      if (modal.mode === "create") {
        const res = await api.post("/projects", form);
        await refreshProjects();
        setProjectId(res.data.id);
      } else {
        await api.put(`/projects/${modal.project.id}`, form);
        await refreshProjects();
      }
      setModal(null);
    } catch (e) {
      setError(e?.detail || "Failed to save project.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/projects/${deleteTarget.id}`);
      await refreshProjects();
      setDeleteTarget(null);
    } catch {
      setDeleting(false);
    }
    setDeleting(false);
  };

  return (
    <div className="p-8 space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Projects</h1>
          <p className="text-xs text-muted mt-0.5">{projects.length} project{projects.length !== 1 ? "s" : ""}</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-accent hover:bg-accent/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
        >
          <Plus size={14} /> New Project
        </button>
      </div>

      {/* List */}
      {projects.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-3">
            <Layers size={22} className="text-accent" />
          </div>
          <p className="text-sm text-white font-medium mb-1">No projects yet</p>
          <p className="text-xs text-muted mb-4">Create your first project to start writing tests.</p>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 bg-accent hover:bg-accent/80 text-white px-4 py-2 rounded-lg text-sm font-medium transition mx-auto"
          >
            <Plus size={14} /> New Project
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              isActive={p.id === projectId}
              onSelect={() => setProjectId(p.id)}
              onEdit={() => openEdit(p)}
              onDelete={() => setDeleteTarget(p)}
            />
          ))}
        </div>
      )}

      {modal && (
        <ProjectModal
          mode={modal.mode}
          form={form}
          setForm={setForm}
          onSave={save}
          onClose={() => setModal(null)}
          saving={saving}
          error={error}
        />
      )}

      {deleteTarget && (
        <DeleteModal
          project={deleteTarget}
          onConfirm={confirmDelete}
          onClose={() => setDeleteTarget(null)}
          deleting={deleting}
        />
      )}
    </div>
  );
}
