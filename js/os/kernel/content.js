// All content is read from the existing static document. No portfolio copy lives here.
export function createContentSource(root = document) {
  const leases = new Map();
  const textNodes = new WeakMap();
  const get = (id) => root.getElementById(id);
  return Object.freeze({
    get,
    prepare(node) {
      if (!node || textNodes.has(node)) return;
      const walker = root.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const refs = [];
      while (walker.nextNode()) refs.push(walker.currentNode);
      textNodes.set(node, refs);
    },
    text(node) {
      if (!node) return "";
      this.prepare(node);
      return textNodes
        .get(node)
        .map((n) => n.textContent)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
    },
    mount(node, target) {
      if (!node || !target || leases.has(node))
        throw new Error("Content already mounted or missing");
      for (const leased of leases.keys()) {
        if (leased.contains(node) || node.contains(leased))
          throw new Error("Overlapping content mount");
      }
      const marker = root.createComment("content location");
      node.before(marker);
      leases.set(node, marker);
      target.append(node);
      return () => this.restore(node);
    },
    restore(node) {
      const marker = leases.get(node);
      if (!marker) return;
      marker.replaceWith(node);
      leases.delete(node);
    },
    restoreAll() {
      for (const node of [...leases.keys()]) this.restore(node);
    },
  });
}
