import { Link } from "react-router-dom";
import { Layers, ArrowRight } from "lucide-react";

export default function Settings() {
  return (
    <div className="p-8 max-w-xl space-y-8">
      <h1 className="text-2xl font-bold text-white tracking-tight">Settings</h1>

      <div className="bg-surface border border-border rounded-xl p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center">
            <Layers size={16} className="text-accent" />
          </div>
          <div>
            <p className="text-sm font-medium text-white">Project Management</p>
            <p className="text-xs text-muted">Create, edit, and delete projects</p>
          </div>
        </div>
        <Link
          to="/projects"
          className="flex items-center gap-1.5 text-xs text-accent hover:text-accent/80 transition shrink-0"
        >
          Go to Projects <ArrowRight size={12} />
        </Link>
      </div>
    </div>
  );
}
