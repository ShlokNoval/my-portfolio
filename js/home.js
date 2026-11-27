const host = document.getElementById("system-scene");
const home = document.getElementById("home");
const motionButton = document.getElementById("motion-toggle");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

async function createScene() {
  const THREE = await import("./vendor/three.module.js");
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x151a17, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(6, 6.8, 7.8);
  camera.lookAt(0, 0.5, 0);
  scene.add(new THREE.HemisphereLight(0xf1ffe3, 0x29352b, 3));
  const key = new THREE.DirectionalLight(0xffffff, 4);
  key.position.set(3, 8, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbbe575, 2);
  rim.position.set(-4, 2, -3);
  scene.add(rim);

  const assembly = new THREE.Group();
  scene.add(assembly);
  const boardMaterial = new THREE.MeshStandardMaterial({
    color: 0x35483b,
    roughness: 0.55,
    metalness: 0.5,
  });
  const chipMaterial = new THREE.MeshStandardMaterial({
    color: 0x151b18,
    roughness: 0.4,
    metalness: 0.5,
  });
  const metalMaterial = new THREE.MeshStandardMaterial({
    color: 0xc0c8bb,
    roughness: 0.35,
    metalness: 0.8,
  });
  const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xb5b46a,
    roughness: 0.4,
    metalness: 0.65,
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: 0xc8ef83,
    emissive: 0x344817,
    emissiveIntensity: 0.4,
    roughness: 0.5,
  });

  function box(width, height, depth, material, parent, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      material,
    );
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  const base = new THREE.Group();
  const processor = new THREE.Group();
  const lid = new THREE.Group();
  assembly.add(base, processor, lid);
  box(4.5, 0.14, 4.5, boardMaterial, base);
  box(2.8, 0.16, 2.8, chipMaterial, base, 0, 0.16);
  box(2.4, 0.15, 2.4, boardMaterial, processor);
  box(1.7, 0.2, 1.7, chipMaterial, processor, 0, 0.16);
  box(1.4, 0.03, 1.4, accentMaterial, processor, 0, 0.28);
  box(2.7, 0.2, 2.7, metalMaterial, lid);
  box(2.35, 0.04, 2.35, chipMaterial, lid, 0, 0.12);

  // Repeated contacts and traces give the assembly a readable physical scale.
  for (let i = 0; i < 14; i++) {
    const offset = -1.1 + i * 0.17;
    for (const side of [-1, 1]) {
      box(0.07, 0.07, 0.35, goldMaterial, processor, offset, -0.05, side * 1.3);
      box(0.35, 0.07, 0.07, goldMaterial, processor, side * 1.3, -0.05, offset);
      box(0.025, 0.012, 0.65, goldMaterial, base, offset, 0.08, side * 1.8);
      box(0.65, 0.012, 0.025, goldMaterial, base, side * 1.8, 0.08, offset);
    }
  }
  for (const x of [-1.9, 1.9]) {
    for (const z of [-1.9, 1.9]) {
      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16),
        metalMaterial,
      );
      screw.position.set(x, 0.1, z);
      base.add(screw);
    }
  }
  for (let i = 0; i < 4; i++) {
    box(0.32, 0.13, 0.65, chipMaterial, base, -1.7, 0.14, -0.9 + i * 0.6);
  }

  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 512;
  labelCanvas.height = 512;
  const context = labelCanvas.getContext("2d");
  context.fillStyle = "#171e19";
  context.fillRect(0, 0, 512, 512);
  context.fillStyle = "#d0ecaa";
  context.font = "bold 150px Arial";
  context.fillText("SN", 55, 250);
  context.font = "22px monospace";
  context.fillText("AI / ML / SYSTEMS", 55, 320);
  context.fillStyle = "#71806c";
  context.fillRect(55, 365, 400, 2);
  context.font = "18px monospace";
  context.fillText("SHLOK NOVAL", 55, 420);
  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.3),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  label.rotation.x = -Math.PI / 2;
  label.position.y = 0.147;
  lid.add(label);

  const grid = new THREE.GridHelper(8, 16, 0x46573d, 0x2d382e);
  grid.position.y = -0.42;
  scene.add(grid);
  let paused = reducedMotion.matches;
  let pointerX = 0;
  let pointerY = 0;
  let frame = null;
  let visible = true;

  function render() {
    frame = null;
    if (document.hidden || !visible) return;
    const rect = home.getBoundingClientRect();
    const progress = paused
      ? 0.35
      : Math.max(
          0,
          Math.min(1, -rect.top / Math.max(1, rect.height - innerHeight)),
        );
    assembly.rotation.y =
      -0.35 + progress * 1.1 + (paused ? 0 : pointerX * 0.12);
    assembly.rotation.z = paused ? 0 : pointerY * 0.035;
    processor.position.y = 0.4 + progress * 0.8;
    lid.position.y = 0.85 + progress * 1.65;
    renderer.render(scene, camera);
    host.dataset.progress = progress.toFixed(3);
  }
  function requestRender() {
    if (frame === null) frame = requestAnimationFrame(render);
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.setLength(width < 450 ? 15 : 12);
    camera.updateProjectionMatrix();
    requestRender();
  }
  function updateMotionButton() {
    motionButton.setAttribute("aria-pressed", String(paused));
    motionButton.textContent = paused ? "Enable motion" : "Pause motion";
    requestRender();
  }
  motionButton.addEventListener("click", () => {
    paused = !paused;
    updateMotionButton();
  });
  reducedMotion.addEventListener("change", () => {
    paused = reducedMotion.matches;
    updateMotionButton();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || paused) return;
    const rect = host.getBoundingClientRect();
    pointerX = (event.clientX - rect.left) / rect.width - 0.5;
    pointerY = (event.clientY - rect.top) / rect.height - 0.5;
    requestRender();
  });
  host.addEventListener("pointerleave", () => {
    pointerX = 0;
    pointerY = 0;
    requestRender();
  });
  window.addEventListener("scroll", requestRender, { passive: true });
  document.addEventListener("visibilitychange", requestRender);
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) requestRender();
  }).observe(home);
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    host.classList.remove("scene-ready");
    motionButton.hidden = true;
  });
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    host.classList.add("scene-ready");
    motionButton.hidden = false;
    requestRender();
  });
  host.append(renderer.domElement);
  host.classList.add("scene-ready");
  motionButton.hidden = false;
  resize();
  updateMotionButton();
}

// The HTML assembly remains visible if WebGL or the module is unavailable.
createScene().catch(() => {
  host.classList.remove("scene-ready");
  motionButton.hidden = true;
});
