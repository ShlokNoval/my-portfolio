// Decorative tracking simulation. It never reads portfolio content or reports device telemetry.
export function createWallpaper(host) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  let ctx;
  try {
    ctx = canvas.getContext("2d", { alpha: false });
  } catch {}
  if (!ctx) {
    host.dataset.renderer = "static";
    return null;
  }
  host.prepend(canvas);
  host.dataset.renderer = "canvas";
  let width = 1,
    height = 1,
    ratio = 1,
    frame = 0,
    last = 0,
    time = 0,
    trailTime = 0,
    dead = false,
    lost = false,
    paused = true,
    reduced = false,
    mode = "tracker",
    theme = "",
    ticks = 0,
    pointer = null,
    particles = [],
    targets = [],
    rings = [],
    nextId = 0;
  let colors = { bg: "#0c0c0b", bone: "#ece8df", signal: "#ff5b1f" };
  let seed = 0x53484c4b;
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const low = () =>
    matchMedia("(max-width:760px), (pointer:coarse)").matches ||
    navigator.hardwareConcurrency <= 2 ||
    navigator.deviceMemory <= 2 ||
    navigator.connection?.saveData;
  function palette() {
    const css = getComputedStyle(document.documentElement);
    colors = {
      bg: css.getPropertyValue("--bg").trim(),
      bone: css
        .getPropertyValue(theme === "ink" ? "--ink-text" : "--paper-text")
        .trim(),
      signal: css.getPropertyValue("--signal").trim(),
    };
  }
  function pick(excluded = new Set()) {
    let i;
    do {
      i = Math.floor(random() * particles.length);
    } while (excluded.has(i));
    return i;
  }
  function target(index, age = 0) {
    return {
      index,
      id: String(nextId++ % 100).padStart(2, "0"),
      age,
      duration: 10 + random() * 10,
    };
  }
  function populate() {
    const count = low() ? 150 : 220;
    if (particles.length === count) return;
    particles = Array.from({ length: count }, () => {
      const x = random(),
        y = random(),
        vx = (random() - 0.5) * 8,
        vy = (random() - 0.5) * 8;
      return {
        x,
        y,
        vx,
        vy,
        trail: Array.from({ length: 60 }, (_, j) => [
          x - (vx * (59 - j)) / 30 / width,
          y - (vy * (59 - j)) / 30 / height,
        ]),
      };
    });
    const used = new Set();
    targets = Array.from({ length: low() ? 12 : 18 }, () => {
      const i = pick(used);
      used.add(i);
      return target(i, 1 + random() * 6);
    });
  }
  function line(x1, y1, x2, y2) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  function grid() {
    ctx.strokeStyle = colors.bone;
    ctx.globalAlpha = theme === "ink" ? 0.055 : 0.045;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 24.5; x < width; x += 48) line(x, 0, x, height);
    for (let y = 24.5; y < height; y += 48) line(0, y, width, y);
    ctx.stroke();
  }
  function evolve(dt) {
    time += dt;
    trailTime += dt;
    const sample = trailTime >= 1 / 30;
    if (sample) trailTime = 0;
    for (const p of particles) {
      const x = p.x * width,
        y = p.y * height;
      let vx = p.vx + Math.cos(y * 0.006 + time * 0.055) * 5,
        vy = p.vy + Math.sin(x * 0.004 - time * 0.045) * 5;
      if (pointer) {
        const dx = pointer.x - x,
          dy = pointer.y - y,
          d = Math.hypot(dx, dy);
        if (d < 160) {
          const pull = (1 - d / 160) * 0.075;
          vx += dx * pull;
          vy += dy * pull;
        }
      }
      p.x += (vx * dt) / width;
      p.y += (vy * dt) / height;
      if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) {
        p.x = (p.x + 1) % 1;
        p.y = (p.y + 1) % 1;
        p.trail = [];
      }
      if (sample) {
        p.trail.push([p.x, p.y]);
        if (p.trail.length > 60) p.trail.shift();
      }
    }
    for (const t of targets) {
      t.age += dt;
      if (t.age > t.duration) {
        const used = new Set(targets.map((x) => x.index));
        Object.assign(t, target(pick(used)));
        host.dataset.acquisitions = String(
          Number(host.dataset.acquisitions || 0) + 1,
        );
      }
    }
    rings = rings.filter((r) => (r.age += dt) < 1.6);
  }
  function tracker() {
    ctx.fillStyle = colors.bone;
    ctx.globalAlpha = 0.2;
    for (const p of particles) {
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    let locked = null;
    if (pointer)
      locked = targets.reduce((best, t) => {
        const p = particles[t.index],
          d = Math.hypot(p.x * width - pointer.x, p.y * height - pointer.y);
        return !best || d < best.d ? { t, d } : best;
      }, null)?.t;
    host.dataset.locked = locked?.id || "";
    for (const t of targets) {
      const p = particles[t.index],
        x = p.x * width,
        y = p.y * height;
      const fade = Math.min(
        1,
        t.age / 0.7,
        Math.max(0, (t.duration - t.age) / 1.2),
      );
      const active = t === locked;
      ctx.strokeStyle = active ? colors.signal : colors.bone;
      ctx.lineWidth = 1;
      // Four opacity bands keep the 60-sample trajectory fading without a draw call per segment.
      for (let band = 0; band < 4; band++) {
        ctx.globalAlpha = (((active ? 0.3 : 0.14) * (band + 1)) / 4) * fade;
        ctx.beginPath();
        const start = Math.floor((band * p.trail.length) / 4),
          end = Math.min(
            p.trail.length - 1,
            Math.floor(((band + 1) * p.trail.length) / 4),
          );
        for (let j = start; j < end; j++)
          line(
            p.trail[j][0] * width,
            p.trail[j][1] * height,
            p.trail[j + 1][0] * width,
            p.trail[j + 1][1] * height,
          );
        ctx.stroke();
      }
      const half = 10 + (1 - fade) * 8,
        corner = 4;
      ctx.globalAlpha = (active ? 0.48 : 0.22) * fade;
      ctx.beginPath();
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          line(
            x + sx * half,
            y + sy * half,
            x + sx * (half - corner),
            y + sy * half,
          );
          line(
            x + sx * half,
            y + sy * half,
            x + sx * half,
            y + sy * (half - corner),
          );
        }
      line(x - 3, y, x + 3, y);
      line(x, y - 3, x, y + 3);
      ctx.stroke();
      if (active) {
        ctx.fillStyle = colors.signal;
        ctx.font = '10px "IBM Plex Mono", monospace';
        ctx.fillText(
          t.id,
          Math.min(width - 20, x + half + 5),
          Math.max(12, y - half),
        );
      }
    }
  }
  function oscilloscope() {
    host.dataset.locked = "";
    const size = Math.min(width * 0.36, height * 0.36);
    for (let trace = 0; trace < 3; trace++) {
      ctx.strokeStyle = trace === 0 ? colors.signal : colors.bone;
      ctx.globalAlpha = trace === 0 ? 0.17 : 0.12;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 360; i++) {
        const a = (i / 360) * Math.PI * 2,
          x = width / 2 + Math.sin(a * 3 + time * 0.035 + trace * 0.18) * size,
          y = height / 2 + Math.sin(a * 2 + trace * 0.12) * size * 0.68;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  function draw() {
    if (dead || lost || document.hidden) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, width, height);
    if (mode !== "plain") {
      grid();
      if (mode === "tracker") tracker();
      else oscilloscope();
      for (const r of rings) {
        ctx.strokeStyle = colors.bone;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.12 * (1 - r.age / 1.6);
        ctx.beginPath();
        ctx.arc(r.x, r.y, 5 + r.age * 65, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    host.dataset.frames = String(++ticks);
    host.dataset.particles = String(mode === "tracker" ? particles.length : 0);
    host.dataset.targets = String(mode === "tracker" ? targets.length : 0);
  }
  function loop(now) {
    frame = 0;
    if (dead || paused || reduced || mode === "plain" || lost) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    evolve(dt);
    draw();
    frame = requestAnimationFrame(loop);
  }
  function cancel() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }
  function resume(redraw = false) {
    if (dead || lost || paused) return;
    if (redraw) draw();
    if (!reduced && mode !== "plain" && !frame)
      frame = requestAnimationFrame(loop);
  }
  function resize() {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    ratio = Math.min(devicePixelRatio, low() ? 1.5 : 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    host.dataset.dpr = String(ratio);
    populate();
    resume(true);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function loss(e) {
    e.preventDefault();
    lost = true;
    cancel();
    canvas.hidden = true;
    host.dataset.renderer = "static";
  }
  canvas.addEventListener("contextlost", loss);
  palette();
  resize();
  return {
    state(next) {
      const changed =
        mode !== next.mode || theme !== next.theme || reduced !== next.reduced;
      const wasPaused = paused;
      mode = next.mode;
      theme = next.theme;
      reduced = next.reduced;
      paused = next.pause;
      host.dataset.wallpaper = mode;
      host.dataset.paused = String(paused || reduced || mode === "plain");
      if (changed) {
        palette();
        rings = [];
        pointer = null;
      }
      if (paused || reduced || mode === "plain") cancel();
      if (paused && ticks === 0 && !document.hidden) draw();
      else resume(changed || wasPaused || ticks === 0);
    },
    pointer(value) {
      if (value === null) {
        pointer = null;
        return;
      }
      if (reduced || paused || mode !== "tracker") return;
      pointer = value;
    },
    ripple(x = width / 2, y = height / 2) {
      if (paused || reduced || mode === "plain") return;
      rings.push({ x, y, age: 0 });
      if (rings.length > 4) rings.shift();
      host.dataset.ripples = String(Number(host.dataset.ripples || 0) + 1);
    },
    destroy() {
      dead = true;
      cancel();
      observer.disconnect();
      canvas.removeEventListener("contextlost", loss);
      canvas.width = canvas.height = 1;
      canvas.remove();
      particles = [];
      targets = [];
      rings = [];
    },
  };
}
