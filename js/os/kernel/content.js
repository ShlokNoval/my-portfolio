// All content is read from the existing static document. No portfolio copy lives here.
export function createContentSource(root = document) {
  const leases = new Map();
  const get = (id) => root.getElementById(id);
  return Object.freeze({
    get,
    text(node) {
      if (!node) return "";
      const walker = root.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const parts = [];
      while (walker.nextNode()) parts.push(walker.currentNode.textContent);
      return parts.join(" ").replace(/\s+/g, " ").trim();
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
