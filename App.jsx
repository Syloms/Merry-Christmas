import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CAT_COLS, CAT_ROWS } from "./catArt.js";

// ✏️ Edit your Christmas message here
const MESSAGE = {
  title: "Merry Christmas!",
  body: [
    "Wishing you a warm, cozy and joyful Christmas, with good food, good people and plenty of rest.",
    "With love, from me and the cat.",
  ],
};

// ASCII envelope (plain characters only, so it lines up on every device)
const ENVELOPE = String.raw`.________.
|\      /|
| \    / |
|  \@@/  |
|________|`;

// ASCII snow floor: four rows, each with its own rhythm so it doesn't look tiled
const FLOOR = [
  "_.-~-._".repeat(120),
  ". * ' . ".repeat(110),
  "'  .   ,  *  ".repeat(70),
  ".  '  .   ".repeat(80),
  "*   .  '   ,  ".repeat(60),
  " .  ,   '  .  *".repeat(60),
].join("\n");

/* ---------- Pixel-art winter waterfall (drawn once, scaled up crisp) ---------- */
// size of one art pixel on screen
const pixelSize = (w, h) => Math.max(2, Math.round(Math.min(w / 150, h / 260)));

function hash(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), e = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
}

const ramp = (list) => list.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const RAMPS = {
  left: ramp(["#4a2230", "#7a3030", "#a84a36", "#d06f46", "#ee9a62"]), // warm canyon wall
  right: ramp(["#241c3e", "#3d3260", "#5b4a80", "#7d68a2", "#a08abd"]), // shadowed purple wall
  snow: ramp(["#8fa8cc", "#b9cfe8", "#dfebf8", "#f8fcff"]),
  falls: ramp(["#5f8fbf", "#7fb0d8", "#a3cfe9", "#c8e4f4", "#e8f5fc"]),
  sky: ramp(["#f0b98e", "#f6d3ab", "#fbe7cf", "#f7f1e8"]),
  water: ramp(["#3f6fa6", "#5f93c6", "#8cbce0", "#b4dbf0"]),
  mist: ramp(["#b9d6ee", "#d9eaf7", "#f2f9ff"]),
  wood: ramp(["#4a3040", "#6e4a46", "#92654f"]),
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
// colour at position t (0..1) of a ramp, mixing neighbours with a dot pattern (pixel-art dithering)
const pick = (colors, t, x, y) => {
  t = Math.min(1, Math.max(0, t)) * (colors.length - 1);
  const i = Math.floor(t);
  return colors[Math.min(colors.length - 1, i + (t - i > bayer(x, y) ? 1 : 0))];
};

// W x H art pixels; gy = row where the snowy ground starts
function paintScene(ctx, W, H, gy) {
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const put = (x, y, c) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  };
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); };
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const cx = W * (W > H ? 0.6 : 0.52), fw = Math.min(W * 0.36, H * 0.3), ft = H * 0.08;
  // top of the snow at each column: two soft snow banks left and right
  const gt = Array.from({ length: W }, (_, x) =>
    gy - H * 0.05 * Math.max(0, 1 - ((x - W * 0.1) / (W * 0.27)) ** 2)
       - H * 0.035 * Math.max(0, 1 - ((x - W * 0.93) / (W * 0.25)) ** 2) + 1.5 * noise(x * 0.2, 1, 30));

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let c;
      if (y >= gt[x]) {
        // snowy ground, with a stream winding out from the waterfall
        let t = 0.55 + 0.4 * noise(x * 0.05, y * 0.22, 20) + 0.08 * Math.sin(x * 0.11);
        if (y - gt[x] < 2) t = 1;
        c = hash(x, y, 5) > 0.987 ? [255, 255, 255] : pick(RAMPS.snow, t, x, y);
        if (y >= gy) {
          const u = (y - gy) / Math.max(1, H - gy);
          const dx = Math.abs(x - (cx + u * W * 0.38 + 5 * Math.sin(u * 7)));
          const hw = 3 + u * 9;
          if (dx < hw) {
            const ripple = noise(x * 0.25, y * 1.2, 22) > 0.78 ? 0.25 : 0;
            c = pick(RAMPS.water, 0.5 + 0.3 * noise(x * 0.3, y * 0.9, 21) - 0.15 * (dx / hw) + ripple, x, y);
          } else if (dx < hw + 2) c = pick(RAMPS.snow, 0.95, x, y);
        }
      } else {
        const edgeL = cx - fw / 2 + (noise(y * 0.07, 3, 1) - 0.5) * 7;
        const edgeR = cx + fw / 2 + (noise(y * 0.07, 8, 2) - 0.5) * 7;
        if (x > edgeL && x < edgeR) {
          if (y < ft) {
            c = pick(RAMPS.sky, 0.25 + 0.75 * (y / ft), x, y);
          } else {
            // frozen waterfall: vertical streaks, darker at the sides, brighter near the mist
            const dxn = Math.abs(x - cx) / (fw / 2);
            let t = 0.55 + 0.5 * (noise(x * 0.8, y * 0.02, 6) - 0.5) - 0.3 * dxn ** 3 + 0.35 * smooth(gy - H * 0.25, gy, y);
            if (noise(x * 1.2, y * 0.012, 7) > 0.78) t -= 0.22;
            if (y < ft + 3) t = 0.95;
            c = pick(RAMPS.falls, t, x, y);
          }
        } else {
          // canyon wall: wavy rock layers, with snow lying on the ledges
          const left = x <= edgeL;
          const s = y + 8 * noise(x * 0.04, 9, 3);
          const band = Math.floor(s / 10);
          const ph = (s - band * 10) / 10;
          let t = 0.5 + (ph < 0.22 ? 0.3 : -ph * 0.5) + 0.38 * (noise(x * 0.13, y * 0.13, 4) - 0.5) + (hash(band, 0, 2) - 0.5) * 0.2;
          t -= 0.25 * Math.max(0, 1 - Math.abs(x - (left ? edgeL : edgeR)) / 10);
          const snowy = (ph < 0.2 && noise(x * 0.05 + band, 11, 5) > 0.55) || y < H * 0.035 + 3 * noise(x * 0.1, 12, 6) || noise(x * 0.16, y * 0.03, 13) > 0.9;
          c = snowy ? pick(RAMPS.snow, (left ? 0.7 : 0.5) + 0.3 * noise(x * 0.2, y * 0.2, 14), x, y) : pick(left ? RAMPS.left : RAMPS.right, t, x, y);
        }
        // mist where the waterfall hits the ground
        const m = 1 - ((x - cx) / fw) ** 2 - ((y - (gy - H * 0.035)) / (H * 0.11)) ** 2;
        if (m > 0 && m * 1.3 > bayer(x, y)) c = pick(RAMPS.mist, m * 1.5, x, y + 1);
      }
      put(x, y, c);
    }
  }

  // snow-covered tree on the left
  const tx = Math.round(W * 0.2), base = gt[tx], R = H * 0.08, ty = base - H * 0.2;
  for (let y = Math.round(ty + R * 0.3); y <= base + 1; y++) {
    const w = Math.round(0.5 + (y - ty) / (H * 0.09));
    rect(tx - w, y, 2 * w + 1, 1, RAMPS.wood[0]);
  }
  const blobs = [[0, 0, 1], [-0.9, 0.5, 0.75], [0.9, 0.45, 0.75], [-0.1, -0.85, 0.7], [0.55, -0.7, 0.55], [-0.65, -0.55, 0.6]]
    .map(([a, b, r]) => [tx + a * R, ty + b * R, r * R]);
  for (let y = Math.floor(ty - 2 * R); y < ty + 2 * R; y++) {
    for (let x = Math.floor(tx - 2 * R); x < tx + 2 * R; x++) {
      let best = null, bd = 1;
      for (const [bx, by, br] of blobs) {
        const dist = Math.hypot(x - bx, y - by) / (br * (1 + 0.3 * (noise(x * 0.25, y * 0.25, 40) - 0.5)));
        if (dist < bd) { bd = dist; best = [bx, by, br]; }
      }
      if (!best) continue;
      const [bx, by, br] = best;
      const light = -(((x - bx) / br) * 0.5 + ((y - by) / br) * 0.8);
      put(x, y, pick(RAMPS.snow, 0.62 + 0.4 * light + 0.1 * (noise(x * 0.5, y * 0.5, 41) - 0.5), x, y));
    }
  }

  // little bench on the left snow bank
  const bw = Math.max(10, Math.round(Math.min(W * 0.08, H * 0.1))), k = Math.max(1, Math.round(bw / 12));
  const bx = Math.round(W * 0.03), by = Math.round(gt[Math.min(W - 1, bx + bw)]);
  rect(bx, by - 6 * k, bw, 2 * k, RAMPS.wood[2]);          // backrest
  rect(bx, by - 8 * k, bw, k, RAMPS.snow[3]);              // snow on the backrest
  rect(bx, by - 3 * k, bw, k, RAMPS.wood[1]);              // seat
  rect(bx, by - 4 * k, bw, k, RAMPS.snow[3]);              // snow on the seat
  rect(bx + k, by - 2 * k, k, 2 * k, RAMPS.wood[0]);       // legs
  rect(bx + bw - 2 * k, by - 2 * k, k, 2 * k, RAMPS.wood[0]);

  ctx.putImageData(img, 0, 0);
}

function Backdrop() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const draw = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const p = pixelSize(w, h);
      const W = Math.ceil(w / p), H = Math.ceil(h / p);
      canvas.width = W; canvas.height = H;
      const ground = document.querySelector(".ground");
      paintScene(canvas.getContext("2d"), W, H, Math.round(H - (ground ? ground.offsetHeight : 0) / p));
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}

/* ---------- The cat, drawn as dots on a canvas ---------- */
const TAU = Math.PI * 2;
// Dots of a braille character: [bit mask, column, row]
const DOTS = [[1, 0, 0], [2, 0, 1], [4, 0, 2], [8, 1, 0], [16, 1, 1], [32, 1, 2], [64, 0, 3], [128, 1, 3]];
// Extra canvas room (in em) so the earmuffs and scarf can stick out past the art
const PAD = { x: 4, t: 1, b: 2.5 };

// cw / ch = width and height of one braille character in pixels
function paintCat(ctx, cw, ch) {
  const cols = CAT_COLS, rows = CAT_ROWS.length;
  const X = (c) => c * cw, Y = (r) => r * ch;
  const ell = (cx, cy, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(X(cx), Y(cy), X(rx), Y(ry), 0, 0, TAU);
    ctx.fill();
  };
  const curve = (x0, y0, cx, cy, x1, y1, color, w) => {
    ctx.strokeStyle = color; ctx.lineWidth = w * ch; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(X(x0), Y(y0));
    ctx.quadraticCurveTo(X(cx), Y(cy), X(x1), Y(y1));
    ctx.stroke();
  };
  const box = (x, y, w, h, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(X(x), Y(y), X(w), Y(h), Y(r)); else ctx.rect(X(x), Y(y), X(w), Y(h));
    ctx.fill();
  };

  // 1. Read the dots, then fill the inside of the outline white (flood fill from outside)
  const gw = cols * 2, gh = rows * 4;
  const solid = new Uint8Array(gw * gh);
  const dots = [];
  CAT_ROWS.forEach((row, y) => [...row].forEach((c, x) => {
    const bits = c.codePointAt(0) - 0x2800;
    if (bits <= 0) return;
    for (const [mask, dx, dy] of DOTS) {
      if (!(bits & mask)) continue;
      solid[(y * 4 + dy) * gw + x * 2 + dx] = 1;
      dots.push([x + (dx + 0.5) / 2, y + (dy + 0.5) / 4]);
    }
  }));
  const wall = new Uint8Array(gw * gh); // outline, thickened so tiny gaps are closed
  for (let i = 0; i < solid.length; i++) {
    if (!solid[i]) continue;
    const x = i % gw, y = (i / gw) | 0;
    for (let yy = Math.max(0, y - 2); yy <= Math.min(gh - 1, y + 2); yy++)
      for (let xx = Math.max(0, x - 2); xx <= Math.min(gw - 1, x + 2); xx++) wall[yy * gw + xx] = 1;
  }
  const outside = new Uint8Array(gw * gh);
  const stack = [];
  const visit = (i) => { if (!wall[i] && !outside[i]) { outside[i] = 1; stack.push(i); } };
  for (let x = 0; x < gw; x++) { visit(x); visit((gh - 1) * gw + x); }
  for (let y = 0; y < gh; y++) { visit(y * gw); visit(y * gw + gw - 1); }
  while (stack.length) {
    const i = stack.pop(), x = i % gw, y = (i / gw) | 0;
    if (x > 0) visit(i - 1);
    if (x < gw - 1) visit(i + 1);
    if (y > 0) visit(i - gw);
    if (y < gh - 1) visit(i + gw);
  }
  // draw the inside as a tiny image and stretch it up, which gives soft, smooth edges
  const mask = document.createElement("canvas");
  mask.width = gw; mask.height = gh;
  const mctx = mask.getContext("2d");
  const img = mctx.createImageData(gw, gh);
  for (let i = 0; i < outside.length; i++) {
    if (outside[i]) continue;
    img.data.set([251, 253, 255, 255], i * 4);
  }
  mctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(mask, 0, 0, cols * cw, rows * ch);

  // 2. Pink cheeks
  ctx.fillStyle = "rgba(255, 150, 175, .75)";
  ell(18, 16.4, 3, 1.3);
  ell(33, 16.5, 3, 1.3);

  // 3. Earmuff band over the head
  curve(9, 9.5, 24, -4.5, 39.5, 9.5, "#2f78c4", 1.5);
  curve(9, 9.5, 24, -4.5, 39.5, 9.5, "#5aa8ea", 1);

  // 4. The line art: blue on the head patch and ears, navy everywhere else
  const r = ch * 0.12;
  for (const [color, top] of [["#2f86d6", true], ["#1d3557", false]]) {
    ctx.beginPath();
    for (const [x, y] of dots) {
      if (y < 8.6 !== top) continue;
      ctx.moveTo(X(x) + r, Y(y));
      ctx.arc(X(x), Y(y), r, 0, TAU);
    }
    ctx.fillStyle = color;
    ctx.fill();
  }

  // 5. Scarf: hanging end first, then the wrap on top of it
  box(29.8, 22.5, 5.2, 4.8, 0.8, "#2c6fb3");
  box(30.3, 23, 4.2, 3.8, 0.6, "#4f9fe4");
  ctx.fillStyle = "#8ccaf5";
  ctx.fillRect(X(30.3), Y(24.8), X(4.2), Y(0.6));
  ctx.fillRect(X(30.3), Y(26.1), X(4.2), Y(0.6));
  curve(11, 20.3, 24, 28.6, 37, 20, "#2c6fb3", 3);
  curve(11, 20.3, 24, 28.6, 37, 20, "#4f9fe4", 2.4);
  curve(11, 19.6, 24, 27.4, 37, 19.3, "#8ccaf5", 0.6);

  // 6. Fluffy earmuffs
  const muff = (cx, cy) => {
    const rx = 3.9, ry = 2.5;
    ctx.fillStyle = "#4f9ee3";
    for (let a = 0; a < 12; a++) {
      const t = (a / 12) * TAU;
      ell(cx + Math.cos(t) * rx * 0.88, cy + Math.sin(t) * ry * 0.88, rx * 0.32, ry * 0.32);
    }
    ell(cx, cy, rx * 0.9, ry * 0.9);
    ctx.fillStyle = "#8cc6f2";
    ell(cx - 0.4, cy - 0.3, rx * 0.62, ry * 0.62);
    ctx.fillStyle = "#d4eafb";
    ell(cx - 1, cy - 0.8, rx * 0.3, ry * 0.28);
  };
  muff(8.2, 11.6);
  muff(40.2, 11.8);
}

function CatCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const draw = () => {
      const w = canvas.offsetWidth, h = canvas.offsetHeight; // layout size, ignores the walking tilt
      if (!w || !h) return;
      const em = parseFloat(getComputedStyle(canvas).fontSize);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      ctx.translate(PAD.x * em, PAD.t * em);
      paintCat(ctx, (w - 2 * PAD.x * em) / CAT_COLS, (h - (PAD.t + PAD.b) * em) / CAT_ROWS.length);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);
  return (
    <canvas
      ref={ref}
      className="art"
      role="img"
      aria-label="ASCII art of a cat in earmuffs and a scarf"
      style={{ "--px": `${PAD.x}em`, "--pt": `${PAD.t}em`, "--pb": `${PAD.b}em` }}
    />
  );
}

/* ---------- Falling snow and fireflies, as chunky pixels ---------- */
function Snow() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, p = 2, flakes = [], flies = [], raf = 0, last = 0;
    const draw = (t) => {
      const dt = Math.min((t - last) / 1000 || 0, 0.05);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#fff";
      for (const f of flakes) {
        if (!still) {
          f.s += dt;
          f.y += f.v * dt;
          f.x += Math.sin(f.s) * 10 * dt;
          if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
        }
        const size = f.big ? p * 2 : p;
        ctx.globalAlpha = f.big ? 0.95 : 0.75;
        ctx.fillRect(Math.round(f.x / p) * p, Math.round(f.y / p) * p, size, size);
      }
      ctx.fillStyle = "#ffd36a";
      for (const f of flies) {
        const pulse = (Math.sin(t / 600 + f.ph) + 1) / 2;
        if (pulse < 0.35) continue;
        ctx.globalAlpha = pulse;
        ctx.fillRect(
          Math.round((f.x + Math.sin(t / 1900 + f.ph) * p * 6) / p) * p,
          Math.round((f.y + Math.cos(t / 2300 + f.ph) * p * 4) / p) * p, p, p);
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      p = pixelSize(w, h);
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(50, Math.min(160, Math.round((w * h) / 9000)));
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h, big: Math.random() < 0.25,
        v: 18 + Math.random() * 34, s: Math.random() * TAU,
      }));
      flies = Array.from({ length: 14 }, () => ({
        x: Math.random() * w, y: h * (0.45 + Math.random() * 0.4), ph: Math.random() * TAU,
      }));
      if (still) draw(0);
    };
    resize();
    if (!still) raf = requestAnimationFrame(draw);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className="snow" aria-hidden="true" />;
}

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Phases: walk -> stop -> toss -> landed. CSS animations move the story along.
function Scene({ onReplay }) {
  const [phase, setPhase] = useState(() => (prefersReducedMotion() ? "landed" : "walk"));
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (phase !== "stop") return;
    const t = setTimeout(() => setPhase("toss"), 800);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const carrying = phase === "walk" || phase === "stop";
  const thrown = phase === "toss" || phase === "landed";
  const landed = phase === "landed";

  return (
    <main className="stage" data-phase={phase}>
      <Backdrop />

      <p className={`caption${landed ? " show" : ""}`}><span>The cat has something for you. Tap the letter.</span></p>
      {landed && (
        <button className="replay" onClick={onReplay}>
          replay
        </button>
      )}

      <pre className="ground" aria-hidden="true">{FLOOR}</pre>

      <div
        className="cat"
        style={{ "--cols": CAT_COLS, "--rows": CAT_ROWS.length }}
        onAnimationEnd={(e) => e.animationName === "enter" && setPhase("stop")}
      >
        <div className="bob">
          <CatCanvas />
          {carrying && <span className="letter carried" aria-hidden="true">{ENVELOPE}</span>}
        </div>
        {thrown && (
          <button
            className="letter thrown"
            disabled={!landed}
            aria-label="Open the letter"
            onClick={() => setOpen(true)}
            onAnimationEnd={(e) => e.animationName === "toss" && setPhase("landed")}
          >
            {ENVELOPE}
          </button>
        )}
      </div>

      {open && (
        <div className="card" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <article className="paper" role="dialog" aria-modal="true" aria-labelledby="msg-title">
            <h1 id="msg-title">{MESSAGE.title}</h1>
            {MESSAGE.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <button autoFocus onClick={() => setOpen(false)}>Close</button>
          </article>
        </div>
      )}
    </main>
  );
}

export default function App() {
  const [run, setRun] = useState(0);
  return (
    <>
      <Scene key={run} onReplay={() => setRun((r) => r + 1)} />
      <Snow />
    </>
  );
}