import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState, useEffect, useCallback } from "react";
import api from "./api";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import TestSuites from "./pages/TestSuites";
import TestCasesList from "./pages/TestCasesList";
import TestEditor from "./pages/TestEditor";
import Executions from "./pages/Executions";
import ExecutionDetail from "./pages/ExecutionDetail";
import LiveExecution from "./pages/LiveExecution";
import Settings from "./pages/Settings";
import Locators from "./pages/Locators";
import Projects from "./pages/Projects";

export default function App() {
  const [projectId, setProjectId] = useState(null);
  const [projects, setProjects] = useState([]);

  const refreshProjects = useCallback(async () => {
    try {
      const res = await api.get("/projects");
      const list = res.data ?? [];
      setProjects(list);
      setProjectId((prev) => {
        if (!prev && list.length > 0) return list[0].id;
        if (prev && !list.find((p) => p.id === prev)) {
          return list.length > 0 ? list[0].id : null;
        }
        return prev;
      });
    } catch {}
  }, []);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  return (
    <BrowserRouter>
      <div className="flex h-screen overflow-hidden bg-navy">
        <Sidebar projectId={projectId} setProjectId={setProjectId} projects={projects} />
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="/" element={<Dashboard projectId={projectId} />} />
            <Route path="/projects" element={
              <Projects
                projects={projects}
                projectId={projectId}
                setProjectId={setProjectId}
                refreshProjects={refreshProjects}
              />
            } />
            <Route path="/suites" element={<TestSuites projectId={projectId} />} />
            <Route path="/suites/:suiteId" element={<TestCasesList />} />
            <Route path="/suites/:suiteId/test-cases/:testCaseId" element={<TestEditor />} />
            <Route path="/executions" element={<Executions projectId={projectId} />} />
            <Route path="/executions/:executionId" element={<ExecutionDetail />} />
            <Route path="/executions/:executionId/live" element={<LiveExecution />} />
            <Route path="/locators" element={<Locators projectId={projectId} />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
