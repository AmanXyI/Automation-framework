import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { EditorView, basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { python } from "@codemirror/lang-python";
import { oneDark } from "@codemirror/theme-one-dark";
import { Play, Save, ChevronDown, ChevronUp, Copy, ArrowRight } from "lucide-react";
import { useWebSocket } from "../hooks/useWebSocket";
import api from "../api";

const DSL_REFERENCE = {
  "Named Locators (from Locator Library)": [
    ['Click on locator "name"', "Click element by saved locator name"],
    ['Type "value" in locator "name"', "Type into element by locator name"],
    ['Fill locator "name" with "value"', "Fill element by locator name"],
    ['Assert locator "name" is visible', "Assert saved locator is visible"],
    ['Assert locator "name" contains "text"', "Assert locator inner text"],
    ['Hover over locator "name"', "Hover over saved locator"],
    ['Wait for locator "name"', "Wait until saved locator appears"],
  ],
  "Web UI (Playwright)": [
    ['Open browser and go to "url"', "Navigate browser to URL"],
    ['Go to "url"', "Short-form navigation"],
    ['Click on button "text"', "Click button by visible text"],
    ['Click on "selector"', "Click any CSS/XPath selector"],
    ['Type "value" in field "placeholder"', "Fill input by placeholder text"],
    ['Fill "selector" with "value"', "Fill any selector with value"],
    ['Assert page contains "text"', "Check page HTML contains text"],
    ['Assert page title is "title"', "Verify exact page title"],
    ['Assert element "selector" is visible', "Check element visibility"],
    ['Assert element "selector" contains "text"', "Check element inner text"],
    ['Assert url contains "path"', "Verify current URL"],
    ['Wait for "selector"', "Wait until selector appears"],
    ["Wait N seconds", "Hard wait N seconds"],
    ["Take screenshot", "Save screenshot.png"],
    ['Select "option" from dropdown "selector"', "Select dropdown option"],
    ['Press key "key"', 'Keyboard press (e.g. "Enter")'],
    ["Scroll to bottom", "Scroll page to bottom"],
    ['Hover over "selector"', "Mouse hover on element"],
  ],
  "REST API (requests)": [
    ['Send GET request to "path"', "HTTP GET"],
    ['Send POST request to "path" with body \'{"k":"v"}\'', "HTTP POST with JSON body"],
    ['Send PUT request to "path" with body \'{"k":"v"}\'', "HTTP PUT with JSON body"],
    ['Send DELETE request to "path"', "HTTP DELETE"],
    ["Assert status code is N", "Verify HTTP status code"],
    ['Assert response contains "key"', "Check JSON key exists"],
    ['Assert response field "key" equals "value"', "Check JSON field value"],
    ["Assert response is not empty", "Verify non-null response"],
    ['Set header "key" to "value"', "Add request header"],
    ["Assert response time is less than Nms", "Verify response time"],
  ],
};

function CodeMirrorEditor({ value, onChange, readonly = false, language = "plain" }) {
  const ref = useRef(null);
  const viewRef = useRef(null);

  useEffect(() => {
    if (!ref.current) return;
    const extensions = [basicSetup, oneDark,
      EditorView.theme({ "&": { height: "100%" }, ".cm-scroller": { overflow: "auto" } }),
    ];
    if (language === "python") extensions.push(python());
    if (readonly) extensions.push(EditorView.editable.of(false));
    if (onChange) {
      extensions.push(EditorView.updateListener.of((update) => {
        if (update.docChanged) onChange(update.state.doc.toString());
      }));
    }

    const state = EditorState.create({ doc: value ?? "", extensions });
    const view = new EditorView({ state, parent: ref.current });
    viewRef.current = view;
    return () => view.destroy();
  }, []);

  // Sync external value changes (e.g. when generated code updates)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== (value ?? "")) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value ?? "" } });
    }
  }, [value]);

  return <div ref={ref} className="h-full text-sm" />;
}

export default function TestEditor() {
  const { suiteId, testCaseId } = useParams();
  const navigate = useNavigate();
  const [tc, setTc] = useState(null);
  const [dsl, setDsl] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState("dsl");
  const [name, setName] = useState("");
  const [tags, setTags] = useState([]);
  const [dslError, setDslError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [showRef, setShowRef] = useState(false);
  const [logs, setLogs] = useState([]);
  const [executionId, setExecutionId] = useState(null);
  const logsRef = useRef(null);

  useEffect(() => {
    api.get(`/test-cases?suite_id=${suiteId}`).then((res) => {
      const found = (res.data ?? []).find((t) => t.id === parseInt(testCaseId));
      if (found) {
        setTc(found);
        setDsl(found.dsl_content ?? "");
        setCode(found.generated_code ?? found.raw_code ?? "");
        setMode(found.mode ?? "dsl");
        setName(found.name ?? "");
        setTags(found.tags ?? []);
      }
    }).catch(() => {});
  }, [suiteId, testCaseId]);

  useWebSocket(executionId, (msg) => {
    if (msg.type === "log") setLogs((l) => [...l, { level: msg.level, data: msg.data }]);
    if (msg.type === "done") setRunning(false);
  });

  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [logs]);

  const parseDsl = async () => {
    setDslError(null);
    try {
      const res = await api.post(`/test-cases/${testCaseId}/parse-dsl`, { dsl_content: dsl });
      if (res.success) {
        setCode(res.data.generated_code);
      } else {
        setDslError(res.error);
      }
    } catch (e) {
      setDslError("Parse request failed.");
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const updates = { name, tags, mode };
      if (mode === "dsl") {
        const res = await api.post(`/test-cases/${testCaseId}/save-dsl`, { dsl_content: dsl });
        if (!res.success) { setDslError(res.error); return; }
      } else {
        updates.raw_code = code;
        await api.put(`/test-cases/${testCaseId}`, updates);
      }
      await api.put(`/test-cases/${testCaseId}`, updates);
    } finally {
      setSaving(false);
    }
  };

  const runTest = async () => {
    setLogs([]);
    setRunning(true);
    const res = await api.post("/executions", {
      suite_id: parseInt(suiteId),
      test_case_ids: [parseInt(testCaseId)],
      triggered_by: "editor",
    });
    setExecutionId(res.data.id);
  };

  const copyDsl = (line) => setDsl((d) => d + (d.endsWith("\n") || !d ? "" : "\n") + line + "\n");

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-surface shrink-0">
        <div className="flex items-center gap-4">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bg-transparent text-white font-semibold text-sm focus:outline-none border-b border-transparent focus:border-accent"
            placeholder="Test case name"
          />
          <div className="flex items-center gap-1.5">
            {["smoke", "sanity", "regression"].map((t) => (
              <button key={t} type="button"
                onClick={() => setTags((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t])}
                className={`px-2.5 py-0.5 rounded-full text-xs font-medium border transition ${
                  tags.includes(t)
                    ? "bg-accent/20 border-accent text-accent"
                    : "bg-transparent border-border text-muted hover:border-accent hover:text-white"
                }`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Mode toggle */}
          <div className="flex bg-navy border border-border rounded-lg p-0.5">
            {["dsl", "raw"].map((m) => (
              <button key={m} onClick={() => setMode(m)}
                className={`px-3 py-1 rounded text-xs font-medium transition ${mode === m ? "bg-accent text-white" : "text-muted hover:text-white"}`}>
                {m === "dsl" ? "DSL" : "Raw Code"}
              </button>
            ))}
          </div>
          <button onClick={save} disabled={saving}
            className="flex items-center gap-1.5 bg-surface border border-border hover:border-accent px-3 py-1.5 rounded-lg text-xs text-white transition disabled:opacity-50">
            <Save size={13} /> {saving ? "Saving…" : "Save"}
          </button>
          <button onClick={runTest} disabled={running}
            className="flex items-center gap-1.5 bg-success/10 hover:bg-success/20 text-success px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-50">
            <Play size={13} /> {running ? "Running…" : "Run This Test"}
          </button>
        </div>
      </div>

      {/* Split editors */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: DSL */}
        <div className="w-1/2 flex flex-col border-r border-border overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-navy shrink-0">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">English DSL</span>
            <button onClick={parseDsl}
              className="flex items-center gap-1 text-xs text-accent hover:text-white transition font-medium">
              Parse <ArrowRight size={12} />
            </button>
          </div>
          <div className="flex-1 overflow-hidden">
            {mode === "dsl"
              ? <CodeMirrorEditor value={dsl} onChange={setDsl} />
              : <div className="flex items-center justify-center h-full text-muted text-sm">Switch to DSL mode to edit.</div>
            }
          </div>
          {dslError && (
            <div className="px-4 py-2 bg-danger/10 text-danger text-xs border-t border-danger/20 shrink-0">
              {dslError}
            </div>
          )}

          {/* DSL Reference */}
          <div className="border-t border-border shrink-0">
            <button onClick={() => setShowRef(!showRef)}
              className="w-full flex items-center justify-between px-4 py-2 text-xs text-muted hover:text-white transition">
              <span className="font-semibold uppercase tracking-wider">DSL Keyword Reference</span>
              {showRef ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showRef && (
              <div className="max-h-56 overflow-y-auto bg-navy border-t border-border">
                {Object.entries(DSL_REFERENCE).map(([section, rows]) => (
                  <div key={section}>
                    <p className="px-4 py-1.5 text-xs font-semibold text-accent bg-surface/50">{section}</p>
                    {rows.map(([phrase, desc]) => (
                      <div key={phrase} className="flex items-center justify-between px-4 py-1.5 hover:bg-surface/50 group">
                        <div>
                          <code className="text-xs text-white font-mono">{phrase}</code>
                          <p className="text-xs text-muted">{desc}</p>
                        </div>
                        <button onClick={() => copyDsl(phrase)}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-border transition">
                          <Copy size={11} className="text-muted" />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Code */}
        <div className="w-1/2 flex flex-col overflow-hidden">
          <div className="flex items-center px-4 py-2 border-b border-border bg-navy shrink-0">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">
              {mode === "dsl" ? "Generated Pytest Code (read-only)" : "Raw Pytest Code (editable)"}
            </span>
          </div>
          <div className="flex-1 overflow-hidden">
            <CodeMirrorEditor
              value={code}
              onChange={mode === "raw" ? setCode : undefined}
              readonly={mode === "dsl"}
              language="python"
            />
          </div>
        </div>
      </div>

      {/* Live log output */}
      {(running || logs.length > 0) && (
        <div className="h-44 border-t border-border bg-black shrink-0 flex flex-col">
          <div className="flex items-center justify-between px-4 py-1.5 border-b border-border">
            <span className="text-xs font-semibold text-muted uppercase">Live Output</span>
            <button onClick={() => setLogs([])} className="text-xs text-muted hover:text-white">Clear</button>
          </div>
          <div ref={logsRef} className="flex-1 overflow-y-auto px-4 py-2 log-terminal font-mono">
            {logs.map((entry, i) => {
              const { level, data } = entry;
              const cls =
                level === "pass" || (data?.includes("PASSED ✓")) ? "text-green-400"
                : level === "error" || data?.includes("FAILED ✗") || data?.includes("FAILED") || data?.includes("ERROR") ? "text-red-400"
                : level === "step" || data?.startsWith("[STEP]") ? "text-sky-400"
                : level === "warning" ? "text-yellow-400"
                : level === "system" || data?.startsWith("[runner]") ? "text-indigo-300"
                : "text-slate-300";
              return <div key={i} className={`text-xs whitespace-pre-wrap ${cls}`}>{data}</div>;
            })}
            {running && <div className="text-xs text-muted animate-pulse">▌</div>}
          </div>
        </div>
      )}
    </div>
  );
}
