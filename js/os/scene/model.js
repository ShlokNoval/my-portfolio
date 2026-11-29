// Relationships are exact, case-insensitive matches of existing tags and skill names.
export function graphModel(vfs) {
  const files = vfs
    .all()
    .filter((f) => f.type === "project" || f.type === "skill");
  const categories = vfs.all().filter((f) => f.type === "skill-category");
  const projects = files.filter((f) => f.type === "project");
  const nodes = files.map((f) => {
    const project = f.type === "project";
    const category = f.path.slice(0, f.path.lastIndexOf("/"));
    const group = categories.findIndex((c) => c.path === category);
    const siblings = files.filter(
      (n) => n.type === "skill" && n.path.startsWith(category + "/"),
    );
    const i = project ? projects.indexOf(f) : siblings.indexOf(f);
    const angle = project
      ? (i / projects.length) * Math.PI * 2
      : (group / categories.length) * Math.PI * 2;
    const spread = project ? 0 : (i - (siblings.length - 1) / 2) * 0.12;
    const radius = project ? 1.55 : 3.1 + (i % 3) * 0.24;
    return {
      path: f.path,
      name: f.name,
      type: f.type,
      category,
      x: Math.cos(angle + spread) * radius,
      y: Math.sin(angle + spread) * radius * 0.72,
      z: project ? 0.4 : ((i % 3) - 1) * 0.25,
    };
  });
  const normalize = (s) => s.trim().toLowerCase();
  const edges = [];
  for (const p of projects)
    for (const s of files.filter((f) => f.type === "skill"))
      if (p.tags.some((t) => normalize(t) === normalize(s.name)))
        edges.push([
          nodes.findIndex((n) => n.path === p.path),
          nodes.findIndex((n) => n.path === s.path),
        ]);
  return { nodes, edges };
}
