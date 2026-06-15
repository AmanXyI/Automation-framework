import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, FlaskConical, Play, MousePointer2,
  Settings, ChevronDown, Zap, Layers, PlusCircle,
} from "lucide-react";

const NAV = [
  { to: "/",           icon: LayoutDashboard, label: "Overview"    },
  { to: "/suites",     icon: FlaskConical,    label: "Test Suites" },
  { to: "/executions", icon: Play,            label: "Executions"  },
  { to: "/locators",   icon: MousePointer2,   label: "Locators"    },
  { to: "/projects",   icon: Layers,          label: "Projects"    },
  { to: "/settings",   icon: Settings,        label: "Settings"    },
];

export default function Sidebar({ projectId, setProjectId, projects }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const current = projects.find((p) => p.id === projectId);

  return (
    <aside className="w-60 shrink-0 flex flex-col h-full bg-surface border-r border-border">

      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 h-14 border-b border-border shrink-0">
        <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center shadow-glow">
          <Zap size={14} className="text-white" />
        </div>
        <div>
          <span className="text-sm font-semibold text-white tracking-tight">QA Insight</span>
        </div>
      </div>

      {/* Project switcher */}
      <div className="px-3 pt-3 pb-2 shrink-0">
        <p className="text-[10px] font-semibold text-muted uppercase tracking-widest px-2 mb-1.5">Project</p>
        <div className="relative">
          <button
            onClick={() => setOpen(!open)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition border ${
              open
                ? "bg-surface-high border-accent/50 text-white"
                : "bg-navy border-border text-white hover:border-border/80 hover:bg-surface-high"
            }`}
          >
            <span className="truncate font-medium">{current?.name ?? "Select project"}</span>
            <ChevronDown size={14} className={`shrink-0 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
          </button>

          {open && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-surface-high border border-border rounded-xl overflow-hidden shadow-modal z-50">
              {projects.length === 0 && (
                <p className="px-3 py-3 text-xs text-muted">No projects yet</p>
              )}
              {projects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { setProjectId(p.id); setOpen(false); navigate("/"); }}
                  className={`w-full text-left px-3 py-2.5 text-sm flex items-center gap-2 transition ${
                    p.id === projectId
                      ? "text-accent bg-accent/10 font-medium"
                      : "text-white hover:bg-navy"
                  }`}
                >
                  {p.id === projectId && <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />}
                  <span className={`truncate ${p.id === projectId ? "" : "pl-3.5"}`}>{p.name}</span>
                </button>
              ))}
              <div className="border-t border-border">
                <button
                  onClick={() => { setOpen(false); navigate("/projects"); }}
                  className="w-full text-left px-3 py-2.5 text-xs text-muted hover:text-white hover:bg-navy flex items-center gap-2 transition"
                >
                  <PlusCircle size={12} /> Manage projects
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Divider */}
      <div className="mx-3 border-t border-border/60 my-1" />

      {/* Nav */}
      <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition group ${
                isActive
                  ? "bg-accent/10 text-accent font-semibold"
                  : "text-muted hover:text-white hover:bg-surface-high"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={15} className={isActive ? "text-accent" : "text-muted group-hover:text-white"} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User */}
      <div className="border-t border-border px-4 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center text-accent text-xs font-bold shrink-0">
            QA
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white leading-tight truncate">QA Engineer</p>
            <p className="text-[11px] text-muted truncate">qa@company.com</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
