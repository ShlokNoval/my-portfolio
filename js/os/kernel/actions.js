export function createActionRegistry() {
  const actions = new Map();
  return Object.freeze({
    register({ id, label, run }) {
      if (!id || !label || typeof run !== "function" || actions.has(id))
        throw new Error("Invalid or duplicate action");
      actions.set(id, Object.freeze({ id, label, run }));
    },
    list() {
      return [...actions.values()].map(({ id, label }) => ({ id, label }));
    },
    run(id, args = {}) {
      const action = actions.get(id);
      if (!action) throw new Error(`Unknown action: ${id}`);
      return action.run(args);
    },
  });
}
