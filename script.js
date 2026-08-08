/* ==========================================================================
   🇮🇳 CINEMATIC INDEPENDENCE DAY — script.js
   A JS-controlled timeline drives a story: farmer + soldier raise the flag.
   ========================================================================== */
"use strict";

/* ------------------------------------------------------------------ helpers */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const REDUCED =
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ==========================================================================
   DOM refs
   ========================================================================== */
const stage = $("#stage");
const camera = $("#camera");
const flag = $("#flag");
const flagSlices = $("#flagSlices");
const farmer = $("#farmer");
const soldier = $("#soldier");
const tp = $("#tricolorParticles");
const fx = $("#fx");
const lensglow = $("#lensglow");

const TRICOLOR = ["#FF9933", "#ffffff", "#138808"];
const FIRE_COLORS = ["#FF9933", "#ffffff", "#138808", "#FFD700", "#000080"];

/* ==========================================================================
   LIMB JOINTS
   Each animated limb lives in a wrapper <g transform="translate(x,y)">.
   We pivot at the wrapper's local origin (0,0) = the shoulder/hip.
   getBBox() gives the child geometry in local space, so we can express that
   joint as a fill-box percentage for a correct CSS transform-origin.
   ========================================================================== */
function setupJoints() {
  $$("[data-joint]").forEach((g) => {
    g.style.transformBox = "fill-box";
    try {
      const b = g.getBBox();
      const child = g.firstElementChild;
      let jx = 0;
      let jy = 0;
      if (child && child.tagName === "line") {
        // pivot at the start of the first line (the shoulder/hip)
        jx = parseFloat(child.getAttribute("x1")) || 0;
        jy = parseFloat(child.getAttribute("y1")) || 0;
      } else if (child && child.tagName === "rect") {
        jx = (parseFloat(child.getAttribute("x")) || 0) + (parseFloat(child.getAttribute("width")) || 0) / 2;
        jy = parseFloat(child.getAttribute("y")) || 0;
      }
      const ox = b.width ? ((jx - b.x) / b.width) * 100 : 50;
      const oy = b.height ? ((jy - b.y) / b.height) * 100 : 0;
      g.style.transformOrigin = `${ox.toFixed(2)}% ${oy.toFixed(2)}%`;
    } catch (e) {
      g.style.transformOrigin = "50% 0%";
    }
  });
}

/* ==========================================================================
   CSS-BUILT FLAG
   The cloth is N vertical slices; each slice shows the full flag (tricolor
   bands + a 24-spoke chakra drawn as an inline SVG data-URI) offset to its
   own position, and waves with its own delay — a travelling-wave effect.
   A fine noise layer gives the cloth a woven texture.
   ========================================================================== */
function buildFlag() {
  if (!flag || !flagSlices) return;

  const SLICES = 18;
  const w = flag.offsetWidth;
  const h = (w * 2) / 3;
  const sliceW = w / SLICES;

  const cx = w / 2;
  const cy = h / 2;
  const r = w / 12; // chakra diameter = 3/4 of the white band height

  const spokes = [];
  for (let i = 0; i < 24; i++) {
    const a = (i * 15 * Math.PI) / 180;
    spokes.push(
      `<line x1="${cx}" y1="${cy}" x2="${(cx + r * Math.cos(a)).toFixed(1)}" y2="${(cy + r * Math.sin(a)).toFixed(1)}" stroke="#000080" stroke-width="${Math.max(1.2, r * 0.07)}" stroke-linecap="round"/>`
    );
  }
  const chakraSvg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#000080" stroke-width="${Math.max(1.2, r * 0.05)}"/>` +
    spokes.join("") +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.14}" fill="#000080"/>` +
    `</svg>`;
  const chakraUrl = `url("data:image/svg+xml;utf8,${encodeURIComponent(chakraSvg)}")`;
  const stripes =
    "linear-gradient(180deg, #FF9933 0%, #FF9933 33.333%, #ffffff 33.333%, #ffffff 66.666%, #138808 66.666%, #138808 100%)";
  const noiseSvg =
    "<svg xmlns='http://www.w3.org/2000/svg' width='140' height='94'>" +
    "<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9 0.9' numOctaves='2' seed='7'/>" +
    "<feColorMatrix type='matrix' values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.12 0'/></filter>" +
    "<rect width='140' height='94' filter='url(#n)'/></svg>";
  const noiseUrl = `url("data:image/svg+xml,${encodeURIComponent(noiseSvg)}")`;

  flagSlices.innerHTML = "";
  for (let i = 0; i < SLICES; i++) {
    const s = document.createElement("div");
    s.className = "flag-slice";
    s.style.width = `${sliceW}px`;
    s.style.backgroundImage = `${chakraUrl}, ${stripes}, ${noiseUrl}`;
    s.style.backgroundSize = `${w}px ${h}px, ${w}px ${h}px, 140px 94px`;
    s.style.backgroundPosition = `${-i * sliceW}px 0, ${-i * sliceW}px 0, 0 0`;
    s.style.backgroundRepeat = "no-repeat, no-repeat, repeat";
    // negative delay keeps the wave already in motion
    s.style.setProperty("--wd", `${-i * 0.11}s`);
    flagSlices.appendChild(s);
  }
}

let flagResizeTimer;
function initFlag() {
  buildFlag();
  window.addEventListener(
    "resize",
    () => {
      clearTimeout(flagResizeTimer);
      flagResizeTimer = setTimeout(buildFlag, 180);
    },
    { passive: true }
  );
}

/* ==========================================================================
   BACKGROUND GRASS / WHEAT (foreground depth)
   Generated once, swaying via CSS transforms.
   ========================================================================== */
function initGrass() {
  const back = $("#grassBack");
  const front = $("#grassFront");

  const make = (container, n, frontLayer) => {
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      const isWheat = !frontLayer && i % 4 === 0;
      el.className = isWheat ? "wheat" : "blade";
      el.style.left = `${rand(0, 100)}%`;
      el.style.setProperty("--h", `${rand(24, 78)}px`);
      el.style.setProperty("--gc", pick(["#79a839", "#8fbf45", "#5f9630", "#a3c94f"]));
      el.style.setProperty("--sw", `${rand(2.4, 4.2)}s`);
      el.style.setProperty("--sd", `${rand(-4, 0)}s`);
      container.appendChild(el);
    }
  };

  if (back) make(back, 26, false);
  if (front) make(front, 34, true);
}

/* ==========================================================================
   FIREWORKS — canvas engine (occasional tricolor bursts)
   ========================================================================== */
const Fireworks = (() => {
  const ctx = fx ? fx.getContext("2d") : null;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let particles = [];
  let rockets = [];
  let running = false;
  let rafId = null;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    fx.width = W * dpr;
    fx.height = H * dpr;
    fx.style.width = `${W}px`;
    fx.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function burst(x, y, n = 46, power = 1) {
    for (let i = 0; i < n; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(1.5, 5.2) * power;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 0.05,
        drag: 0.988,
        life: 1,
        decay: rand(0.008, 0.018),
        size: rand(1.6, 3.4) * power,
        color: pick(FIRE_COLORS),
      });
    }
  }

  function step() {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";

    rockets.forEach((rk, i) => {
      rk.x += rk.vx;
      rk.y += rk.vy;
      rk.vy += 0.045;
      ctx.beginPath();
      ctx.arc(rk.x, rk.y, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,200,120,0.9)";
      ctx.fill();
      if (rk.vy >= -0.6 || rk.y <= rk.targetY) {
        burst(rk.x, rk.y, 50, rand(0.9, 1.3));
        rockets.splice(i, 1);
      }
    });

    particles = particles.filter((p) => p.life > 0);
    particles.forEach((p) => {
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      ctx.globalAlpha = Math.max(0, p.life) * 0.9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    });

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function loop() {
    if (!running) return;
    step();
    rafId = requestAnimationFrame(loop);
  }

  function schedule() {
    setTimeout(() => {
      if (running) {
        rockets.push({
          x: rand(W * 0.1, W * 0.9),
          y: H + 10,
          vx: rand(-0.4, 0.4),
          vy: -rand(5, 8),
          targetY: rand(H * 0.2, H * 0.5),
        });
      }
      schedule();
    }, rand(3200, 5600));
  }

  return {
    burst,
    finale() {
      if (!running) return;
      for (let i = 0; i < 8; i++) {
        setTimeout(
          () => burst(W * rand(0.15, 0.85), H * rand(0.1, 0.45), 44, rand(1, 1.35)),
          i * 240
        );
      }
    },
    start() {
      if (REDUCED || running || !ctx) return;
      running = true;
      resize();
      window.addEventListener("resize", resize, { passive: true });
      loop();
      schedule();
    },
  };
})();

/* ==========================================================================
   FILM GRAIN — a light canvas noise overlay for a cinematic feel
   ========================================================================== */
const Grain = (() => {
  const c = document.createElement("canvas");
  c.className = "grain";
  c.setAttribute("aria-hidden", "true");
  const ctx = c.getContext("2d");
  let W = 0;
  let H = 0;
  let last = 0;
  let started = false;

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    c.width = W;
    c.height = H;
    c.style.width = `${W}px`;
    c.style.height = `${H}px`;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const n = Math.round((W * H) / 9000);
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = Math.random() * 0.05;
      ctx.fillStyle = Math.random() < 0.5 ? "#fff" : "#0a0a0a";
      const s = Math.random() * 2 + 0.5;
      ctx.fillRect(Math.random() * W, Math.random() * H, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts) {
    if (ts - last > 66) {
      draw();
      last = ts;
    }
    requestAnimationFrame(loop);
  }

  return {
    start() {
      if (REDUCED || started) return;
      started = true;
      resize();
      window.addEventListener("resize", resize, { passive: true });
      document.body.appendChild(c);
      requestAnimationFrame(loop);
    },
  };
})();

/* ==========================================================================
   TRICOLOR PARTICLES — gentle float upward around the flag after it opens
   ========================================================================== */
function spawnTricolorParticles() {
  if (REDUCED) return;
  for (let i = 0; i < 28; i++) {
    const p = document.createElement("span");
    p.className = "p";
    const size = rand(3, 8);
    const color = pick(TRICOLOR);
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    p.style.background = color;
    p.style.boxShadow = color === "#ffffff" ? "none" : `0 0 10px ${color}`;
    p.style.left = `${rand(32, 68)}%`;
    p.style.top = `${rand(18, 48)}%`;
    p.style.setProperty("--po", (color === "#ffffff" ? 0.5 : rand(0.4, 0.8)).toFixed(2));
    p.style.setProperty("--dx", `${rand(-40, 40)}px`);
    p.style.animationDuration = `${rand(3.2, 5.4)}s`;
    p.style.animationDelay = `${rand(0, 1.2)}s`;
    tp.appendChild(p);
  }
}

/* ==========================================================================
   AMBIENT POLLEN — warm gold specks drifting up across the whole scene
   ========================================================================== */
function spawnPollen() {
  if (REDUCED) return;
  const c = document.createElement("div");
  c.className = "pollen";
  c.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 14; i++) {
    const d = document.createElement("span");
    const size = rand(2, 5);
    d.style.width = `${size}px`;
    d.style.height = `${size}px`;
    d.style.left = `${rand(0, 100)}%`;
    d.style.bottom = `${rand(-4, 32)}%`;
    d.style.setProperty("--pd", `translate3d(${rand(-30, 30).toFixed(0)}px, -20vh, 0)`);
    d.style.animationDuration = `${rand(7, 13)}s`;
    d.style.animationDelay = `${rand(-10, 0)}s`;
    c.appendChild(d);
  }
  document.body.appendChild(c);
}

/* ==========================================================================
   SOUND (fully optional — nothing plays until the user clicks Enable)
   Uses only a user-provided local file (audio/patriotic.mp3) plus a tiny
   synthesized chime via WebAudio. Replace the file to use your own music.
   ========================================================================== */
let soundOn = false;
let audioCtx = null;

function ensureAudioCtx() {
  if (!audioCtx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    } catch (e) {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}

/* short synthesized bell arpeggio, played when the flag reaches the top */
function playJingle() {
  if (!soundOn || !audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    [261.6, 329.6, 392, 523.25].forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.16);
      g.gain.linearRampToValueAtTime(0.12, t + i * 0.16 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 1.2);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start(t + i * 0.16);
      o.stop(t + i * 0.16 + 1.3);
    });
  } catch (e) {
    /* ignore audio errors */
  }
}

function initSound() {
  const btn = $("#soundBtn");
  const bgm = $("#bgm");
  btn.addEventListener("click", () => {
    soundOn = !soundOn;
    btn.textContent = soundOn ? "🔊 Sound On" : "🔇 Enable Sound";
    if (soundOn) {
      ensureAudioCtx();
      // Try the local file; if it isn't there, we simply stay silent.
      if (bgm) bgm.play().catch(() => {});
    } else if (bgm) {
      bgm.pause();
    }
  });
}

/* ==========================================================================
   CAMERA — per-frame cinematic zoom + brightness
   Slow zoom toward the flag while it opens; gentle drift for a handheld feel.
   ========================================================================== */
const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

function updateCamera(now) {
  if (REDUCED) {
    camera.style.transform = "scale(1)";
    camera.style.filter = "brightness(1)";
    return;
  }

  let z = 1;
  let b = 1;

  // slow push toward the flag while it rises, brighten as it opens
  if (now >= 8) {
    const p = Math.min((now - 8) / 8, 1);
    z = 1 + 0.15 * easeInOut(p);
    b = 1 + 0.2 * easeInOut(p);
    if (now >= 16) b = Math.max(1.05, 1.2 - 0.15 * ((now - 16) / 2));
    if (now >= 18) b = 1.05;
    // a tiny push the instant the flag reaches the top
    if (now >= 10.95 && now < 11.75) {
      const k = (now - 10.95) / 0.8;
      z += 0.03 * Math.sin(k * Math.PI);
    }
  }

  // handheld drift: layered sines for an organic, breathing feel
  const dx = Math.sin(now * 0.33) * 0.005 + Math.sin(now * 0.11 + 2) * 0.0035;
  const dy = Math.cos(now * 0.23) * 0.004;
  const rot = Math.sin(now * 0.27 + 1) * 0.1;
  camera.style.transform = `translate(${(dx * 100).toFixed(2)}vw, ${(dy * 100).toFixed(2)}vh) rotate(${rot.toFixed(3)}deg) scale(${z.toFixed(4)})`;
  camera.style.filter = `brightness(${b.toFixed(3)})`;
}

/* ==========================================================================
   TIMELINE — a controlled sequence of story beats
   ========================================================================== */
const events = [
  { t: 0.4, fn: () => $("#boot").classList.add("done") },
  { t: 1.7, fn: () => startWalk(farmer, "walk-farmer") },
  { t: 2.9, fn: () => startWalk(soldier, "walk-soldier") },
  { t: 6.1, fn: () => stopWalk(farmer, "walk-farmer") },
  { t: 6.4, fn: () => stopWalk(soldier, "walk-soldier") },
  { t: 8.0, fn: () => stage.classList.add("raising") },
  { t: 10.95, fn: openFlag },
  { t: 12.7, fn: () => { spawnTricolorParticles(); Fireworks.start(); } },
  { t: 15.2, fn: () => farmer.classList.add("proud") },
  { t: 15.6, fn: () => soldier.classList.add("saluting") },
  { t: 17.0, fn: () => showLine("tL1") },
  { t: 20.0, fn: () => showLine("tL2") },
  { t: 23.0, fn: () => showLine("tL3") },
  { t: 26.0, fn: () => Fireworks.finale() },
  { t: 27.4, fn: () => showLine("tM1") },
  { t: 30.4, fn: () => showLine("tM2") },
  { t: 33.4, fn: () => showLine("tM3") },
  { t: 36.4, fn: () => showLine("tM4") },
  { t: 39.0, fn: () => Fireworks.finale() },
];

function showLine(id) {
  const el = $("#" + id);
  if (el) el.classList.add("show");
}

function startWalk(char, stageClass) {
  stage.classList.add(stageClass);
  char.classList.add("walking");
}

function stopWalk(char, stageClass) {
  stage.classList.remove(stageClass);
  char.classList.remove("walking");
}

function openFlag() {
  stage.classList.add("opened");
  setTimeout(() => stage.classList.add("waving"), 650);
  if (lensglow) lensglow.classList.add("show"); // fade handled by CSS via .opened
  playJingle();
}

/* ==========================================================================
   MAIN LOOP
   ========================================================================== */
let now = 0;
let evIdx = 0;
let started = false;
let lastTs = 0;

function frame(ts) {
  if (!started) {
    started = true;
    lastTs = ts;
  }
  const dt = Math.min((ts - lastTs) / 1000, 0.1);
  lastTs = ts;

  now += dt;

  while (evIdx < events.length && events[evIdx].t <= now) {
    events[evIdx].fn();
    evIdx++;
  }

  updateCamera(now);
  requestAnimationFrame(frame);
}

/* ==========================================================================
   REPLAY / SKIP
   ========================================================================== */
function resetScene() {
  stage.classList.remove("raising", "opened", "waving", "walk-farmer", "walk-soldier");
  farmer.classList.remove("walking", "proud");
  soldier.classList.remove("walking", "saluting");
  $$(".tl").forEach((l) => l.classList.remove("show"));
  tp.innerHTML = "";
  Fireworks.reset && Fireworks.reset();
  camera.style.transform = "scale(1)";
  camera.style.filter = "brightness(1)";
  now = 0;
  evIdx = 0;
}

function skipTo(t) {
  now = t;
  while (evIdx < events.length && events[evIdx].t <= now) {
    events[evIdx].fn();
    evIdx++;
  }
}

function initControls() {
  const replay = $("#replayBtn");
  const skip = $("#skipBtn");
  replay.addEventListener("click", resetScene);
  skip.addEventListener("click", () => skipTo(34));
}

/* ==========================================================================
   BOOT
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  setupJoints();
  initFlag();
  initGrass();
  initSound();
  initControls();
  spawnPollen();
  Grain.start();

  // ?t=SECONDS fast-forwards the story (handy for testing/previewing)
  const m = /[?&]t=(\d+(?:\.\d+)?)/.exec(location.search);
  if (m) {
    now = parseFloat(m[1]);
    while (evIdx < events.length && events[evIdx].t <= now) {
      events[evIdx].fn();
      evIdx++;
    }
  }

  requestAnimationFrame(frame);
});
