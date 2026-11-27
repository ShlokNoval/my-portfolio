const host = document.getElementById("system-scene");
const compactScene = matchMedia("(max-width: 1100px)");

async function createScene() {
  const THREE = await import("./vendor/three.module.js");
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0xf8f7f3, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    35,
    innerWidth / innerHeight,
    0.1,
    100,
  );
  camera.position.z = 10;
  const worldHeight = 2 * Math.tan(THREE.MathUtils.degToRad(17.5)) * 10;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xa6a2bd, 3));
  const key = new THREE.DirectionalLight(0xffffff, 4);
  key.position.set(-3, 5, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xe2dcff, 2);
  rim.position.set(4, -2, 3);
  scene.add(rim);

  const sculpture = new THREE.Group();
  scene.add(sculpture);
  function material(color) {
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.27,
      metalness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.2,
    });
  }
  const cobalt = material(0x5664df);
  const lilac = material(0xb89bdf);
  const coral = material(0xed895e);
  const lime = material(0xd0dc88);
  const points = [
    [-0.35, 1.35],
    [-1.35, 0],
    [-0.35, -1.35],
    [0.03, -1.04],
    [-0.74, 0],
    [0.03, 1.04],
  ];
  const bracketShape = new THREE.Shape();
  points.forEach(([x, y], index) => {
    if (index === 0) bracketShape.moveTo(x, y);
    else bracketShape.lineTo(x, y);
  });
  bracketShape.closePath();
  const bracketGeometry = new THREE.ExtrudeGeometry(bracketShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 5,
    steps: 1,
  });
  bracketGeometry.center();
  const leftBracket = new THREE.Mesh(bracketGeometry, cobalt);
  leftBracket.position.x = -1.25;
  const rightBracket = new THREE.Mesh(bracketGeometry, lilac);
  rightBracket.rotation.z = Math.PI;
  rightBracket.position.x = 1.25;
  sculpture.add(leftBracket, rightBracket);

  const slashShape = new THREE.Shape();
  slashShape.moveTo(-0.14, -1);
  slashShape.lineTo(0.2, -1);
  slashShape.lineTo(0.65, 1);
  slashShape.lineTo(0.31, 1);
  slashShape.closePath();
  const slash = new THREE.Mesh(
    new THREE.ExtrudeGeometry(slashShape, {
      depth: 0.55,
      bevelEnabled: true,
      bevelThickness: 0.13,
      bevelSize: 0.12,
      bevelSegments: 5,
    }),
    coral,
  );
  slash.position.set(-0.2, 0, 0.4);
  sculpture.add(slash);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.13, 16, 64),
    lime,
  );
  ring.position.set(1.5, 1.7, -0.2);
  ring.rotation.set(0.4, 0.5, 0);
  sculpture.add(ring);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), coral);
  sphere.position.set(-1.8, -1.6, 0.2);
  sculpture.add(sphere);

  const waypoints = [
    { id: "home", x: 0.29, scale: 1, turn: -0.2 },
    { id: "projects", x: -0.51, scale: 0.32, turn: 1.1 },
    { id: "about", x: 0.51, scale: 0.35, turn: 2.4 },
    { id: "experience", x: -0.51, scale: 0.32, turn: 3.2 },
    { id: "achievements", x: 0.51, scale: 0.35, turn: 4.6 },
    { id: "education", x: -0.51, scale: 0.32, turn: 5.6 },
    { id: "skills", x: 0.51, scale: 0.32, turn: 6.5 },
    { id: "contact", x: -0.5, scale: 0.3, turn: 7.4 },
  ].map((point) => ({ ...point, element: document.getElementById(point.id) }));
  let paused = window.portfolioMotionPaused ?? false;
  let frame = null;
  let lastTime = 0;
  let elapsed = 0;
  let pointerX = 0;
  let pointerY = 0;
  let available = true;

  function render(timestamp) {
    frame = null;
    if (document.hidden || !available) {
      lastTime = 0;
      return;
    }
    if (lastTime && !paused)
      elapsed += Math.min(timestamp - lastTime, 50) / 1000;
    lastTime = timestamp;
    const worldWidth = worldHeight * camera.aspect;
    const scroll = scrollY;
    waypoints[0].x = innerWidth < 1366 ? 0.34 : 0.29;
    waypoints[0].scale = Math.min(1, innerWidth / 1440);
    const positions = waypoints.map((point) =>
      Math.max(0, point.element.offsetTop - innerHeight * 0.2),
    );
    let index = 0;
    while (index < waypoints.length - 2 && scroll >= positions[index + 1])
      index++;
    const from = waypoints[index];
    const to = waypoints[index + 1];
    const fraction = Math.max(
      0,
      Math.min(
        1,
        (scroll - positions[index]) /
          Math.max(1, positions[index + 1] - positions[index]),
      ),
    );
    const blend = fraction * fraction * (3 - 2 * fraction);
    const x = THREE.MathUtils.lerp(from.x, to.x, blend);
    const scale = THREE.MathUtils.lerp(from.scale, to.scale, blend);
    const turn = THREE.MathUtils.lerp(from.turn, to.turn, blend);

    if (compactScene.matches || paused) {
      const home = waypoints[0].element.getBoundingClientRect();
      sculpture.position.x = compactScene.matches
        ? 0
        : waypoints[0].x * worldWidth;
      sculpture.position.y =
        (0.5 -
          (home.top + home.height * (compactScene.matches ? 0.74 : 0.45)) /
            innerHeight) *
        worldHeight;
      sculpture.scale.setScalar(
        compactScene.matches
          ? Math.min(0.57, worldWidth / 5.2)
          : waypoints[0].scale,
      );
      sculpture.visible = home.bottom > 0 && home.top < innerHeight;
    } else {
      sculpture.position.x = x * worldWidth;
      sculpture.position.y = Math.sin(elapsed * 0.65) * (paused ? 0 : 0.08);
      sculpture.scale.setScalar(scale);
      sculpture.visible = true;
    }
    // Keep the travelling sculpture quiet behind the reading sections.
    const heroTravel = Math.min(1, scroll / Math.max(1, positions[1]));
    renderer.domElement.style.opacity = String(
      paused || compactScene.matches ? 1 : 1 - heroTravel * 0.88,
    );
    sculpture.rotation.set(
      -0.22 + (paused ? 0 : Math.sin(elapsed * 0.35) * 0.08 + pointerY * 0.1),
      paused ? -0.25 : turn + Math.sin(elapsed * 0.45) * 0.08 + pointerX * 0.13,
      -0.13,
    );
    const separation = paused ? 1.25 : 1.25 + Math.sin(elapsed * 0.5) * 0.08;
    leftBracket.position.x = -separation;
    rightBracket.position.x = separation;
    ring.rotation.z = paused ? 0.3 : elapsed * 0.18;
    renderer.render(scene, camera);
    host.dataset.progress = scroll.toFixed(0);
    host.dataset.frame = elapsed.toFixed(3);
    if (!paused && sculpture.visible) requestFrame();
  }
  function requestFrame() {
    if (frame === null) frame = requestAnimationFrame(render);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    requestFrame();
  }
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener(
    "pointermove",
    (event) => {
      if (paused || event.pointerType !== "mouse") return;
      pointerX = event.clientX / innerWidth - 0.5;
      pointerY = event.clientY / innerHeight - 0.5;
    },
    { passive: true },
  );
  window.addEventListener("portfolio-motion", (event) => {
    paused = event.detail.paused;
    lastTime = 0;
    requestFrame();
  });
  document.addEventListener("visibilitychange", requestFrame);
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    available = false;
    host.classList.remove("scene-ready");
  });
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    available = true;
    host.classList.add("scene-ready");
    requestFrame();
  });
  host.append(renderer.domElement);
  host.classList.add("scene-ready");
  resize();
}

createScene().catch(() => {
  host.classList.remove("scene-ready");
  document.body.classList.add("scene-unavailable");
});
