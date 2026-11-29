import * as THREE from "../../vendor/three.module.js";
// The optional tour is isolated from the wallpaper and disposed on exit.
export function createTourRenderer(host) {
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
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100),
    slab = new THREE.Group();
  scene.add(slab);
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

  let progress = 0,
    dead = false,
    lost = false;
  function draw() {
    if (dead || lost || document.hidden) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
    camera.updateProjectionMatrix();
    const p = progress,
      explode =
        Math.sin(Math.min(p / 0.75, 1) * Math.PI * 0.5) *
        (1 - Math.max(0, (p - 0.65) / 0.35));
    plates.forEach((plate, i) => {
      plate.position.set(
        (i - 1.5) * explode * 0.35,
        (i - 1.5) * explode * 0.38,
        (i - 1.5) * explode * 0.85,
      );
    });
    slab.rotation.set(
      0.45 * (1 - p),
      (-0.65 - Math.sin(p * Math.PI) * 0.45) *
        (1 - Math.max(0, (p - 0.65) / 0.35)),
      0,
    );
    camera.position.set(0, 0, 10.5 - Math.pow(p, 3) * 8.8);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  const resize = new ResizeObserver(draw);
  resize.observe(host);
  const loss = (e) => {
    e.preventDefault();
    lost = true;
    canvas.hidden = true;
  };
  canvas.addEventListener("webglcontextlost", loss);
  return {
    render(value) {
      progress = value;
      draw();
    },
    destroy() {
      dead = true;
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost", loss);
      const geometries = new Set(),
        materials = new Set();
      scene.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        if (o.material) materials.add(o.material);
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
