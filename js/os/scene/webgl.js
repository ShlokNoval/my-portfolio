import * as THREE from "../../vendor/three.module.js";

// One renderer owns both the desktop graph and the architecture tour.
export function createGraphRenderer(host, model, buttons) {
  const token = (name) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  buttons.forEach((b) => {
    b.style.left = "0";
    b.style.top = "0";
  });
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const graph = new THREE.Group(),
    slab = new THREE.Group();
  scene.add(graph, slab);
  const geometry = new THREE.BoxGeometry(0.065, 0.065, 0.065);
  const material = new THREE.MeshBasicMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, model.nodes.length);
  graph.add(mesh);
  const dummy = new THREE.Object3D(),
    color = new THREE.Color(),
    projected = new THREE.Vector3();
  model.nodes.forEach((n, i) => {
    dummy.position.set(n.x, n.y, n.z);
    dummy.scale.setScalar(n.type === "project" ? 2 : 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(token("--muted")));
  });
  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      model.edges.flatMap(([a, b]) => [
        model.nodes[a].x,
        model.nodes[a].y,
        model.nodes[a].z,
        model.nodes[b].x,
        model.nodes[b].y,
        model.nodes[b].z,
      ]),
      3,
    ),
  );
  edgeGeometry.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
      new Array(model.edges.length * 6).fill(0.5),
      3,
    ),
  );
  const edgeMaterial = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.4,
  });
  graph.add(new THREE.LineSegments(edgeGeometry, edgeMaterial));
  const plateGeometry = new THREE.BoxGeometry(4.8, 2.9, 0.045);
  const plates = Array.from({ length: 4 }, (_, i) => {
    const mat = new THREE.MeshBasicMaterial({
      color: token(i % 2 ? "--ink-raised" : "--ink-surface"),
    });
    const plate = new THREE.Mesh(plateGeometry, mat);
    slab.add(plate);
    const outlineGeometry = new THREE.EdgesGeometry(plateGeometry);
    const outlineMaterial = new THREE.LineBasicMaterial({
      color: token(i === 3 ? "--signal" : "--ink-muted"),
    });
    plate.add(new THREE.LineSegments(outlineGeometry, outlineMaterial));
    const segments = [];
    const rect = (x, y, w, h) =>
      segments.push(
        x,
        y,
        0.026,
        x + w,
        y,
        0.026,
        x + w,
        y,
        0.026,
        x + w,
        y + h,
        0.026,
        x + w,
        y + h,
        0.026,
        x,
        y + h,
        0.026,
        x,
        y + h,
        0.026,
        x,
        y,
        0.026,
      );
    if (i === 0)
      for (let j = 0; j < 12; j++)
        rect(-2 + (j % 4) * 1.05, -1 + Math.floor(j / 4) * 0.7, 0.7, 0.4);
    if (i === 1)
      for (let j = 0; j < 4; j++)
        rect(-2 + (j % 2) * 2.1, -1 + Math.floor(j / 2) * 1.15, 1.7, 0.8);
    if (i === 2)
      for (let j = 0; j < 3; j++)
        rect(-1.8 + j * 0.5, -0.9 + j * 0.35, 2.5, 1.5);
    if (i === 3) {
      rect(-2.2, -1.25, 0.35, 2.5);
      rect(-1.7, 1, 3.9, 0.25);
      rect(-1.4, -0.8, 2.8, 1.5);
    }
    const diagramGeometry = new THREE.BufferGeometry();
    diagramGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(segments, 3),
    );
    plate.add(
      new THREE.LineSegments(
        diagramGeometry,
        new THREE.LineBasicMaterial({ color: token("--ink-muted") }),
      ),
    );
    return plate;
  });
  let frame = 0,
    dead = false,
    lost = false,
    pause = false,
    reduced = false,
    tour = null,
    theme = "",
    selected = -1,
    related = new Set(),
    px = 0,
    py = 0,
    ticks = 0;
  const started = performance.now();
  function palette() {
    const muted = token("--muted"),
      signal = token("--signal"),
      line = muted;
    model.nodes.forEach((n, i) =>
      mesh.setColorAt(
        i,
        color.set(related.has(i) && selected >= 0 ? signal : muted),
      ),
    );
    mesh.instanceColor.needsUpdate = true;
    const colors = edgeGeometry.attributes.color;
    model.edges.forEach(([a, b], i) => {
      color.set(a === selected || b === selected ? signal : line);
      colors.setXYZ(i * 2, color.r, color.g, color.b);
      colors.setXYZ(i * 2 + 1, color.r, color.g, color.b);
    });
    colors.needsUpdate = true;
  }
  function draw() {
    if (dead || lost) return;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const time = (performance.now() - started) / 1000;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    graph.visible = tour === null;
    slab.visible = tour !== null;
    if (tour !== null) {
      const p = tour;
      const explode = reduced
        ? 0
        : Math.sin(Math.min(p / 0.75, 1) * Math.PI * 0.5) *
          (1 - Math.max(0, (p - 0.65) / 0.35));
      plates.forEach((plate, i) => {
        plate.position.z = (i - 1.5) * explode * 0.85;
        plate.position.y = (i - 1.5) * explode * 0.38;
        plate.position.x = (i - 1.5) * explode * 0.35;
      });
      slab.rotation.set(
        reduced ? 0 : 0.45 * (1 - p),
        reduced
          ? 0
          : (-0.65 - Math.sin(p * Math.PI) * 0.45) *
              (1 - Math.max(0, (p - 0.65) / 0.35)),
        0,
      );
      camera.position.set(0, 0, reduced ? 10.5 : 10.5 - Math.pow(p, 3) * 8.8);
      camera.lookAt(0, 0, 0);
    } else {
      camera.position.set(0, 0, Math.max(8, 7 / camera.aspect));
      camera.lookAt(0, 0, 0);
      graph.rotation.set(
        reduced ? 0 : py * 0.045,
        reduced ? 0 : px * 0.06 + Math.sin(time * 0.12) * 0.018,
        0,
      );
      graph.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      model.nodes.forEach((n, i) => {
        projected
          .set(n.x, n.y, n.z)
          .applyMatrix4(graph.matrixWorld)
          .project(camera);
        buttons[i].style.transform =
          `translate3d(${(projected.x + 1) * 0.5 * w}px,${(1 - projected.y) * 0.5 * h}px,0) translate(-50%,-50%)`;
      });
    }
    renderer.render(scene, camera);
    host.dataset.frames = String(++ticks);
  }
  function loop() {
    frame = 0;
    draw();
    if (!pause && !dead && !lost) frame = requestAnimationFrame(loop);
  }
  function schedule() {
    if (!frame && !dead && !lost && !document.hidden) {
      draw();
      if (!pause) frame = requestAnimationFrame(loop);
    }
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    schedule();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function loss(e) {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    frame = 0;
    host.dataset.renderer = "static";
    canvas.hidden = true;
    host.querySelector("svg").style.display = "";
    model.nodes.forEach((n, i) => {
      buttons[i].style.transform = "";
      buttons[i].style.left = 50 + n.x * 11 + "%";
      buttons[i].style.top = 50 - n.y * 15 + "%";
    });
  }
  canvas.addEventListener("webglcontextlost", loss);
  palette();
  resize();
  return {
    highlight(index, set) {
      if (selected === index) return;
      selected = index;
      related = set;
      palette();
      if (!pause) schedule();
    },
    pointer(x, y) {
      px = x;
      py = y;
    },
    state(next) {
      const changed =
        tour !== next.intro || theme !== next.theme || reduced !== next.reduced;
      pause = next.pause;
      reduced = next.reduced;
      tour = next.intro;
      theme = next.theme;
      palette();
      if (pause) {
        cancelAnimationFrame(frame);
        frame = 0;
        if (changed && !document.hidden) draw();
      } else schedule();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", loss);
      geometry.dispose();
      material.dispose();
      edgeGeometry.dispose();
      edgeMaterial.dispose();
      plateGeometry.dispose();
      plates.forEach((p) => {
        p.material.dispose();
        p.children.forEach((c) => {
          c.geometry.dispose();
          c.material.dispose();
        });
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
