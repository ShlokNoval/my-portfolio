// UI-independent lifecycle. Phase 2 will attach the window manager.
export function createProcessManager() {
  let nextPid = 1;
  let activePid = null;
  const processes = new Map();
  const listeners = new Set();
  const snapshot = (p) => (p ? Object.freeze({ ...p }) : null);
  function emit() {
    for (const listener of listeners) listener(api.list(), activePid);
  }
  function requireProcess(pid) {
    const p = processes.get(pid);
    if (!p || p.state === "killed") throw new Error("Process is not running");
    return p;
  }
  const api = {
    list({ includeKilled = false } = {}) {
      return [...processes.values()]
        .filter((p) => includeKilled || p.state !== "killed")
        .map(snapshot);
    },
    get activePid() {
      return activePid;
    },
    open({ path, title, app, workspace = 0 }) {
      if (
        !path ||
        !title ||
        !app ||
        !Number.isInteger(workspace) ||
        workspace < 0 ||
        workspace > 3
      )
        throw new Error("Invalid process descriptor");
      const existing = [...processes.values()].find(
        (p) => p.path === path && p.state !== "killed",
      );
      if (existing) return this.focus(existing.pid);
      const p = {
        pid: nextPid++,
        path,
        title,
        app,
        workspace,
        state: "running",
      };
      processes.set(p.pid, p);
      activePid = p.pid;
      emit();
      return snapshot(p);
    },
    focus(pid) {
      const p = requireProcess(pid);
      p.state = "running";
      activePid = pid;
      emit();
      return snapshot(p);
    },
    minimize(pid) {
      const p = requireProcess(pid);
      p.state = "minimized";
      if (activePid === pid) activePid = null;
      emit();
      return snapshot(p);
    },
    kill(pid) {
      const p = requireProcess(pid);
      p.state = "killed";
      if (activePid === pid) activePid = null;
      emit();
      return snapshot(p);
    },
    move(pid, workspace) {
      if (!Number.isInteger(workspace) || workspace < 0 || workspace > 3)
        throw new Error("Invalid workspace");
      const p = requireProcess(pid);
      p.workspace = workspace;
      emit();
      return snapshot(p);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return Object.freeze(api);
}
