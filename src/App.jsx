import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CAT_COLS, CAT_ROWS } from "./catArt.js";
import TreeIntro from "./TreeIntro.jsx";
import BouquetPopup from "./BouquetPopup.jsx";

// ✏️ Edit your Christmas message here
const MESSAGE = {
  title: "Merry Christmas",
  body: [
    "Dear friend,",
    "I've created this website to wish you a merry Christmas as a gift to you.",
    "For this is all I can manage currently.",
    "It isn’t much, and I know that. But I wanted you to have something from me, even if it’s only a few quiet words and a little falling snow.",
    "Some seasons ask more of us than we have to give, and this is one of those for me. Still, I didn’t want the day to pass without you knowing that you were thought of.",
    "I hope the days ahead bring you rest, warmth, and the company of people who make you feel at home. I hope there’s good food, a little laughter, and at least one moment when everything goes still and feels all right.",
    "And if this time of year feels heavy for you too, I hope this reminds you that you’re not forgotten.",
    "I’ve also arranged some flowers for you, because a gift feels more complete with something living in it. And one more thing: would you like to take a picture together under the mistletoe?",
    "Thank you for being part of my life. May this Christmas be gentle with you, and may the new year be kinder still.",
    "Merry Christmas.",
  ],
};

// Background music: put your file at public/music.mp3
const music = new Audio("/music.mp3");
music.loop = true;
music.volume = 0.4;
const playMusic = () => music.play().catch(() => {});

function MusicButton() {
  const [on, setOn] = useState(!music.paused);
  useEffect(() => {
    const sync = () => setOn(!music.paused);
    const events = ["play", "pause", "error"];
    events.forEach((e) => music.addEventListener(e, sync));
    sync();
    return () => events.forEach((e) => music.removeEventListener(e, sync));
  }, []);
  return (
    <button className="replay music" onClick={() => (on ? music.pause() : playMusic())}>
      {on ? "music off" : "music on"}
    </button>
  );
}

// ---- Extras under the letter: a bouquet and a mistletoe photo booth ----
const MIS = `<path d="M100 0V26" stroke="#c9a24a" stroke-width="2"/><path d="M100 30C80 14 70 32 88 38ZM100 30C120 14 130 32 112 38Z" fill="#c23a4e"/><path d="M98 36L90 54M102 36L110 54" stroke="#c23a4e" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="32" r="5" fill="#a52e40"/><path d="M100 38Q70 50 40 68M100 38Q130 50 160 68M100 38V84" stroke="#4a7a4f" stroke-width="3" fill="none"/><g fill="#5f9a66"><ellipse cx="38" cy="62" rx="8" ry="16" transform="rotate(-50 38 62)"/><ellipse cx="48" cy="76" rx="8" ry="16" transform="rotate(-100 48 76)"/><ellipse cx="162" cy="62" rx="8" ry="16" transform="rotate(50 162 62)"/><ellipse cx="152" cy="76" rx="8" ry="16" transform="rotate(100 152 76)"/><ellipse cx="93" cy="90" rx="8" ry="15" transform="rotate(20 93 90)"/><ellipse cx="107" cy="90" rx="8" ry="15" transform="rotate(-20 107 90)"/></g><g fill="#f7f5ee"><circle cx="100" cy="58" r="4.5"/><circle cx="94" cy="66" r="4.5"/><circle cx="106" cy="66" r="4.5"/><circle cx="74" cy="58" r="4"/><circle cx="126" cy="58" r="4"/></g>`;
const CAPTION = "Under the mistletoe, Christmas 2026.";

function Extras() {
  const [panel, setPanel] = useState(null); // "flowers" | "booth" | null
  const [live, setLive] = useState(false);
  const [count, setCount] = useState("");
  const [flash, setFlash] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [note, setNote] = useState("");
  const video = useRef(null), stream = useRef(null), timer = useRef(0), open = useRef(null);

  const stopCam = () => {
    clearInterval(timer.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setLive(false); setCount("");
  };
  useEffect(() => stopCam, []);

  const startCam = async () => {
    setNote(""); setPhoto(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      if (open.current !== "booth") { s.getTracks().forEach((t) => t.stop()); return; }
      stream.current = s;
      video.current.srcObject = s;
      await video.current.play();
      setLive(true);
    } catch {
      setNote("The camera isn’t available here, so the picture will be a drawing of the moment.");
    }
  };
  const toggle = (k) => {
    const was = open.current === k;
    stopCam();
    open.current = was ? null : k;
    setPanel(open.current);
    if (open.current === "booth") startCam();
  };

  const capture = async () => {
    const W = 800, H = 1000, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, W * 0.3, H);
    bg.addColorStop(0, "#10263a"); bg.addColorStop(0.7, "#1f4058"); bg.addColorStop(1, "#2b5470");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const v = video.current;
    if (live && v.videoWidth) { // mirrored, cropped to fill the frame
      const k = Math.max(W / v.videoWidth, H / v.videoHeight), dw = v.videoWidth * k, dh = v.videoHeight * k;
      g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh); g.restore();
    } else {
      g.fillStyle = "#eaf2f7"; g.font = "italic 44px Georgia, serif"; g.textAlign = "center";
      g.fillText("Stand close and smile.", W / 2, H * 0.62);
    }
    const mis = new Image();
    mis.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="520" height="260">${MIS}</svg>`);
    await new Promise((done) => { mis.onload = done; mis.onerror = done; });
    g.drawImage(mis, (W - 520) / 2, -4, 520, 260);
    g.fillStyle = "rgba(5,10,18,.55)"; g.fillRect(0, H - 96, W, 96);
    g.fillStyle = "#f2c46d"; g.font = "italic 34px Georgia, serif"; g.textAlign = "center";
    g.fillText(CAPTION, W / 2, H - 38);
    setPhoto(c.toDataURL("image/png"));
  };
  const snap = () => {
    if (count) return;
    setPhoto(null);
    let n = 3; setCount(n);
    timer.current = setInterval(() => {
      n -= 1;
      if (n > 0) { setCount(n); return; }
      clearInterval(timer.current); setCount("");
      setFlash(true); setTimeout(() => setFlash(false), 450);
      capture();
    }, 900);
  };

  return (
    <>
      <div className="extras">
        <button className="act" aria-expanded={panel === "flowers"} onClick={() => toggle("flowers")}>See the flowers</button>
        <button className="act" aria-expanded={panel === "booth"} onClick={() => toggle("booth")}>Take a picture under the mistletoe</button>
      </div>
      {panel === "flowers" && <BouquetPopup onClose={() => toggle("flowers")} />}
      <section className="panel" aria-label="Photo under the mistletoe" hidden={panel !== "booth"}>
        {photo ? (
          <>
            <img className="photo" src={photo} alt={CAPTION} />
            <a className="act" href={photo} download="mistletoe-christmas-2026.png">Save picture</a>
          </>
        ) : (
          <div className={`shot${live ? " live" : ""}`}>
            <video ref={video} playsInline muted />
            {!live && <p className="scene">Stand close and smile.</p>}
            <svg className="mis" viewBox="0 0 200 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MIS }} />
            <div className="count" aria-live="polite">{count}</div>
            {flash && <div className="flash" />}
          </div>
        )}
        <div><button className="act" onClick={snap} disabled={!!count}>{photo ? "Take another" : "Snap"}</button></div>
        {note && <p className="note">{note}</p>}
      </section>
    </>
  );
}

// The note shown first. Browsers only allow sound after a tap, so the button starts the music.
function Welcome({ onEnter }) {
  const enter = (sound) => { if (sound) playMusic(); onEnter(); };
  return (
    <div className="card">
      <div className="paper" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <h1 id="welcome-title">Before you proceed</h1>
        <p>This page has background music. Please allow the audio and turn up your volume.</p>
        <button autoFocus onClick={() => enter(true)}>Allow audio and continue</button>
        <button className="quiet" onClick={() => enter(false)}>Continue without music</button>
      </div>
    </div>
  );
}

// ASCII snow floor: each row has its own rhythm so it doesn't look tiled
const FLOOR = [
  "_.-~-._".repeat(120),
  ". * ' . ".repeat(110),
  "'  .   ,  *  ".repeat(70),
  ".  '  .   ".repeat(80),
  "*   .  '   ,  ".repeat(60),
  " .  ,   '  .  *".repeat(60),
].join("\n");

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Stable pseudo-random number from three integers (so the forest looks the same on every resize)
function hash(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* ---------- Spinning 3D ASCII Christmas trees ----------
   The tree design is ported from tree3d.py in alishsharma17/Ascii-Chrsitmas-Tree (MIT licence, (c) 2026 Alish Sharma):
   layered foliage shaded with . , : ; = + * # % @, a chasing gold garland, twinkling ornaments,
   a flickering star and a brown trunk. Here it runs on a canvas, as a forest of still trees whose lights keep moving. */
const TR = { TILT: 0.28, CAM: 4.0, R: 0.42, TIERS: 5, ORN: 45, GARL: 4.5, PIVOT: 0.45 };
const GREEN256 = [22, 22, 28, 28, 34, 34, 40, 46, 82, 118];
const BROWN256 = [52, 94, 94, 130, 136];
const ORN256 = [196, 202, 226, 21, 201, 51, 129];
const GOLD_DIM = 136, GOLD = 220, GOLD_HOT = 230, WHITE = 231;
const SHADE = ".,:;=+*#%@";
const LDIR = (() => { const l = [-0.45, 0.55, 0.7], n = Math.hypot(...l); return l.map((v) => v / n); })();
const radiusAt = (y) => (y >= 1 ? 0 : TR.R * (1 - y) * (0.62 + 0.38 * (1 - ((y * TR.TIERS) % 1))));

// xterm 256-colour number -> CSS colour
const XTERM = Array.from({ length: 256 }, (_, n) => {
  if (n < 16) {
    const b = [[0, 0, 0], [205, 49, 49], [13, 188, 121], [229, 229, 16], [36, 114, 200], [188, 63, 188], [17, 168, 205], [229, 229, 229],
      [102, 102, 102], [241, 76, 76], [35, 209, 139], [245, 245, 34], [59, 142, 234], [214, 112, 214], [41, 184, 219], [255, 255, 255]][n];
    return `rgb(${b})`;
  }
  if (n < 232) {
    const k = n - 16, lv = [0, 95, 135, 175, 215, 255];
    return `rgb(${lv[(k / 36) | 0]},${lv[((k / 6) | 0) % 6]},${lv[k % 6]})`;
  }
  const g = 8 + 10 * (n - 232);
  return `rgb(${g},${g},${g})`;
});

// Recolour the forest to match the big tree: deep emerald needles, warm gold lights, ruby and silver baubles
Object.entries({
  22: "#123d2b", 28: "#1a5238", 34: "#236846", 40: "#2e7d54", 46: "#398f62", 82: "#4ba272", 118: "#66b586",
  136: "#8a6428", 220: "#d9a648", 226: "#ffb84f", 230: "#ffdea0", 231: "#ffefd0",
  196: "#d9293b", 202: "#e8873b", 201: "#a8323f", 129: "#c9953f", 21: "#bddbe8", 51: "#d6e8f0",
}).forEach(([n, colour]) => { XTERM[n] = colour; });

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The 3D points of one tree. Built once and shared by every tree in the forest.
let TREE = null;
function buildTree() {
  const rnd = rng(7), uni = (a, b) => a + (b - a) * rnd();
  const foliage = [], garland = [], orn = [], trunk = [];
  const rings = 80;
  for (let i = 0; i < rings; i++) {
    const y = i / rings, r = radiusAt(y);
    const count = Math.max(6, Math.floor((200 * r) / TR.R));
    for (let k = 0; k < count; k++) {
      const a = ((k + rnd()) / count) * TAU, rr = r * uni(0.8, 1), c = Math.cos(a), s = Math.sin(a);
      foliage.push(rr * c, y + uni(-0.005, 0.005), rr * s, c, s, uni(-0.12, 0.12));
    }
  }
  const n = 650;
  for (let i = 0; i < n; i++) {
    const t = i / n, y = 0.04 + t * 0.86, a = t * TR.GARL * TAU, r = radiusAt(y) * 1.06 + 0.01;
    garland.push(r * Math.cos(a), y, r * Math.sin(a), t);
  }
  for (let i = 0; i < TR.ORN; i++) {
    const y = 0.04 + (1 - Math.sqrt(rnd())) * 0.85, a = rnd() * TAU, r = radiusAt(y) * 1.04 + 0.01;
    orn.push(r * Math.cos(a), y, r * Math.sin(a), ORN256[(rnd() * ORN256.length) | 0], uni(0, TAU), uni(1.5, 4));
  }
  for (let i = 0; i < 14; i++) {
    const y = -0.14 + i * 0.01;
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * TAU, c = Math.cos(a), s = Math.sin(a);
      trunk.push(0.06 * c, y, 0.06 * s, c, s);
    }
  }
  return { foliage: Float32Array.from(foliage), garland: Float32Array.from(garland), orn: Float32Array.from(orn), trunk: Float32Array.from(trunk) };
}

// Put one character into a tree's grid (the nearest point wins)
function plot(tr, c, r, z, chr, col) {
  if (r < 0 || r >= tr.rows || c < 0 || c >= tr.cols) return;
  const i = r * tr.cols + c;
  if (z > tr.z[i]) { tr.z[i] = z; tr.chars[i] = chr; tr.color[i] = col; }
}

// Trees don't spin, so the trunk and foliage are projected once here; only the lights are redrawn each frame
function prepareTree(tr) {
  const D = TREE || (TREE = buildTree());
  const { cols, rows } = tr, n = cols * rows;
  tr.chars = new Array(n).fill("");
  tr.color = new Int16Array(n);
  tr.z = new Float32Array(n).fill(-1e9);
  const ca = Math.cos(tr.angle), sa = Math.sin(tr.angle), ct = Math.cos(TR.TILT), st = Math.sin(TR.TILT);
  const sx = tr.scale * tr.ratio, sy = tr.scale;
  let pc = 0, pr = 0, pz = 0;
  const project = (x, y, z) => {
    const xr = x * ca - z * sa, zr = x * sa + z * ca, yp = y - TR.PIVOT;
    const yt = yp * ct - zr * st, zt = yp * st + zr * ct, f = TR.CAM / (TR.CAM - zt);
    pc = Math.floor(tr.cx + xr * f * sx);
    pr = Math.floor(tr.cy - yt * f * sy);
    pz = zt;
  };
  const light = (c, s, ny) => {
    const nx = c * ca - s * sa, nz = c * sa + s * ca, nyt = ny * ct - nz * st, nzt = ny * st + nz * ct;
    return Math.max(0, nx * LDIR[0] + nyt * LDIR[1] + nzt * LDIR[2]);
  };

  // small trees use fewer points so the density per character stays the same
  const tStep = 5 * Math.min(tr.stride, 3), fStep = 6 * tr.stride, gStep = 4 * Math.max(1, Math.ceil(tr.stride / 2));
  const { trunk, foliage, garland, orn } = D;
  for (let i = 0; i < trunk.length; i += tStep) {
    project(trunk[i], trunk[i + 1], trunk[i + 2]);
    const b = 0.2 + 0.8 * light(trunk[i + 3], trunk[i + 4], 0);
    plot(tr, pc, pr, pz, SHADE[(b * 9.99) | 0], BROWN256[(b * 4.99) | 0]);
  }
  for (let i = 0; i < foliage.length; i += fStep) {
    project(foliage[i], foliage[i + 1], foliage[i + 2]);
    const b = Math.min(0.999, Math.max(0, 0.15 + 0.85 * light(foliage[i + 3], foliage[i + 4], 0.33) + foliage[i + 5]));
    plot(tr, pc, pr, pz, SHADE[(b * 10) | 0], GREEN256[(b * 10) | 0]);
  }
  const g = [], o = [];
  for (let i = 0; i < garland.length; i += gStep) {
    project(garland[i], garland[i + 1], garland[i + 2]);
    g.push(pc, pr, pz, garland[i + 3]);
  }
  for (let i = 0; i < orn.length; i += 6) {
    project(orn[i], orn[i + 1], orn[i + 2]);
    o.push(pc, pr, pz, orn[i + 3], orn[i + 4], orn[i + 5]);
  }
  project(0, 1.07, 0);
  tr.star = [pc, pr];
  tr.garland = Float32Array.from(g);
  tr.orn = Float32Array.from(o);
  tr.baseChars = tr.chars.slice();
  tr.baseColor = tr.color.slice();
  tr.baseZ = tr.z.slice();
}

// Draws the sky and the still part of every tree once, into one picture, and works out which moving cells
// (garland, ornaments, star) can really be seen, so each frame only has to redraw those few cells.
function bakeForest(sky, trees, cw, ch, dpr, w, h) {
  const pic = document.createElement("canvas");
  pic.width = Math.round(w * dpr);
  pic.height = Math.round(h * dpr);
  const g = pic.getContext("2d");
  g.scale(dpr, dpr);
  g.drawImage(sky, 0, 0, w, h);
  g.font = `700 ${ch}px ${MONO}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  trees.forEach((tr) => {
    tr.x0 = tr.x - (tr.cols * cw) / 2;
    g.globalAlpha = tr.alpha;
    let last = -1;
    for (let r = 0; r < tr.rows; r++) {
      for (let c = 0; c < tr.cols; c++) {
        const i = r * tr.cols + c, chr = tr.baseChars[i];
        if (!chr) continue;
        if (tr.baseColor[i] !== last) { last = tr.baseColor[i]; g.fillStyle = XTERM[last]; }
        g.fillText(chr, tr.x0 + (c + 0.5) * cw, tr.by + (r + 0.5) * ch);
      }
    }
  });
  g.globalAlpha = 1;

  // is this cell of tree k hidden behind a nearer tree? (trees are listed from far to near)
  const covered = (k, c, r) => {
    const X = trees[k].x0 + (c + 0.5) * cw, Y = trees[k].by + (r + 0.5) * ch;
    for (let j = k + 1; j < trees.length; j++) {
      const t = trees[j], cc = Math.floor((X - t.x0) / cw), rr = Math.floor((Y - t.by) / ch);
      if (cc >= 0 && cc < t.cols && rr >= 0 && rr < t.rows && t.baseChars[rr * t.cols + cc]) return true;
    }
    return false;
  };
  trees.forEach((tr, k) => {
    const inside = (c, r) => c >= 0 && c < tr.cols && r >= 0 && r < tr.rows;
    const best = new Map(); // cell -> the garland point or ornament that is in front there
    const offer = (c, r, z, kind, i) => {
      if (!inside(c, r)) return;
      const cell = r * tr.cols + c;
      if (z <= tr.baseZ[cell]) return; // behind the leaves
      const b = best.get(cell);
      if (!b || z > b.z) best.set(cell, { c, r, z, kind, i, cover: !!tr.baseChars[cell] });
    };
    for (let i = 0; i < tr.garland.length; i += 4) offer(tr.garland[i], tr.garland[i + 1], tr.garland[i + 2] + 0.01, 0, i);
    for (let i = 0; i < tr.orn.length; i += 6) offer(tr.orn[i], tr.orn[i + 1], tr.orn[i + 2] + 0.03, 1, i);
    tr.dyn = [...best.values()].filter((d) => !covered(k, d.c, d.r));
    // the star's rays flip between two shapes, so every cell either shape can use is checked
    tr.starCells = new Map();
    for (const [dx, dy] of [[0, 0], [-2, 0], [-1, 0], [1, 0], [2, 0], [0, -1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const c = tr.star[0] + dx, r = tr.star[1] + dy;
      tr.starCells.set(dx + "," + dy, { ok: inside(c, r) && !covered(k, c, r), cover: inside(c, r) && !!tr.baseChars[r * tr.cols + c] });
    }
  });
  return pic;
}

const SKY_BG = "#05060a";

// One frame of one tree: only the moving cells are drawn (on top of the still picture). t is in seconds.
function drawTree(ctx, tr, t, cw, ch) {
  const g = tr.garland, o = tr.orn;
  const cell = (c, r, cover, chr, col) => {
    const X = tr.x0 + (c + 0.5) * cw, Y = tr.by + (r + 0.5) * ch;
    if (cover) { // wipe the still character underneath
      ctx.globalAlpha = 1;
      ctx.fillStyle = SKY_BG;
      ctx.fillRect(X - cw / 2 - 0.5, Y - ch / 2, cw + 1, ch);
    }
    ctx.globalAlpha = tr.alpha;
    ctx.fillStyle = XTERM[col];
    ctx.fillText(chr, X, Y);
  };
  for (const d of tr.dyn) {
    let chr, col;
    if (d.kind === 0) {
      const wave = Math.sin(g[d.i + 3] * 70 - t * 6);
      if (wave > 0.8) { chr = "*"; col = GOLD_HOT; } else if (wave > 0.1) { chr = "o"; col = GOLD; } else { chr = "."; col = GOLD_DIM; }
    } else {
      const tw = 0.5 + 0.5 * Math.sin(t * o[d.i + 5] + o[d.i + 4]);
      if (tw > 0.92) { chr = "O"; col = WHITE; } else if (tw > 0.3) { chr = "O"; col = o[d.i + 3]; } else { chr = "o"; col = o[d.i + 3]; }
    }
    cell(d.c, d.r, d.cover, chr, col);
  }
  const [sc, sr] = tr.star, flick = Math.floor(t * 4) % 2;
  const rays = flick
    ? [[-2, 0, "-"], [-1, 0, "-"], [1, 0, "-"], [2, 0, "-"], [0, -1, "|"]]
    : [[-1, -1, "\\"], [1, -1, "/"], [-1, 1, "/"], [1, 1, "\\"], [0, -1, "'"]];
  for (const [dx, dy, chr] of rays) {
    const s = tr.starCells.get(dx + "," + dy);
    if (s.ok) cell(sc + dx, sr + dy, s.cover, chr, GOLD);
  }
  const s0 = tr.starCells.get("0,0");
  if (s0.ok) cell(sc, sr, s0.cover, "*", flick ? 226 : WHITE);
}

// Stars and a faint dotted texture on the black sky (drawn once)
function paintSky(g, w, gTop, font) {
  g.font = `700 ${font}px ${MONO}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const cw = g.measureText("M").width, ch = font;
  for (let r = 0; r * ch < gTop; r++) {
    for (let c = 0; c * cw < w; c++) {
      const v = hash(c, r, 1), x = c * cw + cw / 2, y = r * ch + ch / 2;
      if (v < 0.05) { g.fillStyle = `rgba(150,170,215,${0.08 + hash(c, r, 2) * 0.1})`; g.fillText(".", x, y); }
      else if (v > 0.993) { g.fillStyle = "rgba(255,255,255,.8)"; g.fillText(v > 0.997 ? "*" : "+", x, y); }
    }
  }
  return cw;
}

// Where the trees stand: small and dim at the back, big and bright at the front.
// On a phone (taller than wide) the trees are taller than the cat so their tops show above it.
function layoutTrees(w, h, gTop, font, cw) {
  const ch = font, ratio = ch / cw, wide = w > h, list = [];
  const add = (xf, hf, off, alpha, seed) => {
    const rows = Math.max(12, Math.floor((h * hf) / ch));
    const scale = (rows - 5) / 1.25;
    const cols = Math.ceil(scale * ratio) + 6;
    const tr = {
      x: xf * w, by: gTop + off * ch - rows * ch, cols, rows, scale, ratio, cx: cols / 2, cy: 2 + 0.67 * scale, alpha,
      angle: (hash(seed, 3, 5) - 0.5) * 0.9, // each tree faces a slightly different way
      stride: Math.max(1, Math.round(60 / rows)),
    };
    prepareTree(tr);
    list.push(tr);
  };
  const row = (n, hMin, hMax, off, alpha, seed) => {
    for (let i = 0; i < n; i++) {
      const xf = (i + 0.5 + (hash(i, 0, seed) - 0.5) * 0.7) / n;
      add(xf, hMin + (hMax - hMin) * hash(i, 1, seed), off, alpha, seed + i);
    }
  };
  if (wide) {
    row(clamp(Math.round(w / (ch * 18)), 3, 9), 0.22, 0.32, 2.6, 0.42, 100);
    row(clamp(Math.round(w / (ch * 36)), 2, 5), 0.34, 0.46, 3.2, 0.7, 200);
    add(0.1, 0.74, 3.8, 1, 300);
  } else {
    // phones: only a few small, faded trees at the edges, so the big tree, cat and letter have room
    add(0.2, 0.2, 2.6, 0.3, 102);
    add(0.83, 0.19, 2.6, 0.3, 103);
    add(0.05, 0.27, 3.2, 0.45, 100);
    add(0.95, 0.3, 3.2, 0.45, 101);
  }
  return list;
}

function Forest() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const still = prefersReducedMotion();
    let w = 0, h = 0, dpr = 1, font = 12, cw = 7, sky = null, trees = [], raf = 0, lastDraw = 0;

    const draw = (ms) => {
      if (!sky) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(sky, 0, 0, w, h);
      ctx.font = `700 ${font}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const tr of trees) drawTree(ctx, tr, ms / 1000, cw, font);
      ctx.globalAlpha = 1;
    };

    const loop = (ms) => {
      raf = requestAnimationFrame(loop);
      if (ms - lastDraw < (w < 600 ? 50 : 41)) return; // 24 frames a second, 20 on phones to save battery
      lastDraw = ms;
      draw(ms);
    };

    const setup = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const off = document.createElement("canvas");
      off.width = canvas.width; off.height = canvas.height;
      const octx = off.getContext("2d");
      octx.scale(dpr, dpr);
      const ground = document.querySelector(".ground");
      const gTop = h - (ground ? ground.offsetHeight : 0);
      font = Math.max(9, Math.min(15, Math.round(Math.min(w / 70, h / 45))));
      cw = paintSky(octx, w, gTop, font);
      trees = layoutTrees(w, h, gTop, font, cw);
      sky = bakeForest(off, trees, cw, font, dpr, w, h);
      if (still) draw(2000);
    };

    setup();
    if (!still) raf = requestAnimationFrame(loop);
    let timer = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => { if (canvas.clientWidth !== w || canvas.clientHeight !== h) setup(); }, 150);
    });
    ro.observe(canvas);
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}

/* ---------- The cat, drawn entirely as braille dots on a canvas ---------- */
// Dots of a braille character: [bit mask, column, row]
const DOTS = [[1, 0, 0], [2, 0, 1], [4, 0, 2], [8, 1, 0], [16, 1, 1], [32, 1, 2], [64, 0, 3], [128, 1, 3]];
// Extra canvas room (in em) so the earmuffs and scarf can stick out past the art
const PAD = { x: 4, t: 1, b: 2.5 };

let catDots = null; // Map of colour -> flat list of [x, y, x, y, ...] in character units

function buildCatDots() {
  const cols = CAT_COLS, rows = CAT_ROWS.length;
  const gw = cols * 2, gh = rows * 4; // the braille dot grid

  // 1. Read the outline dots
  const solid = new Uint8Array(gw * gh);
  CAT_ROWS.forEach((row, y) => [...row].forEach((c, x) => {
    const bits = c.codePointAt(0) - 0x2800;
    if (bits <= 0) return;
    for (const [mask, dx, dy] of DOTS) if (bits & mask) solid[(y * 4 + dy) * gw + x * 2 + dx] = 1;
  }));

  // 2. Flood fill from outside (outline thickened so tiny gaps are closed) to find the inside
  const wall = new Uint8Array(gw * gh);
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

  // The outline was thickened above, so the rim just outside it is not part of the cat: mark it as outside too
  const rim = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      if (!wall[i] || solid[i]) continue;
      for (let yy = Math.max(0, y - 2); yy <= Math.min(gh - 1, y + 2) && !rim[i]; yy++)
        for (let xx = Math.max(0, x - 2); xx <= Math.min(gw - 1, x + 2); xx++)
          if (outside[yy * gw + xx]) { rim[i] = 1; break; }
    }
  }

  // 3. Shapes for the earmuffs, band and scarf (in character units; one column is 0.6 of a row)
  const curve = (x0, y0, cx, cy, x1, y1) =>
    Array.from({ length: 81 }, (_, i) => {
      const t = i / 80, u = 1 - t;
      return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
    });
  // The band rests on top of the head, between the ears, and ends inside the two cups
  const band = curve(8.4, 9.4, 24.4, -1.2, 40.4, 9.4);
  const near = (pts, x, y, hw) => {
    for (const [px, py] of pts) {
      const dx = (x - px) * 0.6, dy = y - py;
      if (dx * dx + dy * dy < hw * hw) return true;
    }
    return false;
  };
  const inEll = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  const inRect = (x, y, rx, ry, rw, rh) => x >= rx && x < rx + rw && y >= ry && y < ry + rh;
  // Earmuffs: one upright cup on each side edge of the head, clear of the eyes and blush
  const CUPS = [[8.2, 11.2], [40.4, 11.2]];
  const inCup = (i, j, [cx, cy]) => {
    const dx = ((i + 0.5) / 2 - cx) / 3.3, dy = ((j + 0.5) / 4 - cy) / 3.0;
    const fluff = 1 + 0.05 * Math.cos(11 * Math.atan2(dy, dx)); // gently scalloped edge
    return dx * dx + dy * dy < fluff * fluff;
  };
  const muffColor = (i, j) => {
    const cup = CUPS.find((c) => inCup(i, j, c));
    if (!cup) return null;
    // same navy outline and blues as the scarf
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([di, dj]) => !inCup(i + di, j + dj, cup))) return "#1d3557";
    const x = (i + 0.5) / 2, y = (j + 0.5) / 4, [cx, cy] = cup;
    if (inEll(x, y, cx - 1, cy - 1.1, 0.9, 0.7)) return "#d4eafb";
    return (x - cx) / 3.3 + (y - cy) / 3.0 > 0.5 ? "#2c6fb3" : "#4f9fe4";
  };
  // The ears stick up in front of the band
  const EAR_L = [[11.5, 8.8], [11.8, 3.0], [15.0, 2.6], [19.8, 4.8], [19.0, 8.8]];
  const EAR_R = [[30.0, 8.8], [29.2, 4.8], [34.0, 2.6], [37.4, 3.0], [37.8, 8.8]];

  // The scarf: a band that wraps under the chin and follows the cat's own silhouette, a knot on the right,
  // and two tails hanging from it. Each dot belongs to one layer (the highest one that covers it):
  // 1 back tail, 2 front tail, 3 band, 4 knot. A dot on the edge of its layer gets the same navy outline as the body.
  const sil = (i, j) => {
    if (i < 0 || i >= gw || j < 0 || j >= gh - 4) return false;
    const k = j * gw + i;
    return solid[k] === 1 || (!outside[k] && !rim[k]);
  };
  const inPoly = (x, y, pts) => {
    let sign = 0;
    for (let k = 0; k < pts.length; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % pts.length];
      const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (c === 0) continue;
      if (sign && Math.sign(c) !== sign) return false;
      sign = Math.sign(c);
    }
    return true;
  };
  const BAND_H = 2.7;
  const bandTop = (x) => { const t = clamp((x - 6) / 34, 0, 1); return 14.5 + 13 * t * (1 - t); }; // dips under the chin
  const TAIL_A = [[28.4, 20.2], [32.0, 20.0], [32.7, 23.9], [29.0, 24.1]];
  const TAIL_B = [[25.6, 20.5], [29.2, 20.5], [27.6, 23.0], [24.4, 22.7]];
  const layerOf = (i, j) => {
    const x = (i + 0.5) / 2, y = (j + 0.5) / 4;
    if (inEll(x, y, 29.6, 19.2, 3.0, 1.7)) return 4;
    if (x > 8.5 && x < 38.5 && y >= bandTop(x) && y <= bandTop(x) + BAND_H && sil(i, j)) return 3;
    if (inPoly(x, y, TAIL_A)) return 2;
    if (inPoly(x, y, TAIL_B)) return 1;
    return 0;
  };
  const scarfColor = (i, j, layer) => {
    const reach = layer === 4 ? 2 : 1; // thin outline like the body; the knot gets a slightly bolder one
    for (let r = 1; r <= reach; r++)
      for (const [di, dj] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (layerOf(i + di, j + dj) < layer) return "#1d3557";
    const x = (i + 0.5) / 2, y = (j + 0.5) / 4;
    if (layer === 4) {
      if (inEll(x, y, 28.6, 18.7, 1.2, 0.6)) return "#d4eafb";
      return (x - 29.6) / 3.0 + (y - 19.2) / 1.7 > 0.55 ? "#3d86cc" : "#7fc0f2";
    }
    if (layer === 3) {
      const d = y - bandTop(x);
      if (d > BAND_H - 0.6) return "#2c6fb3";
      if (d > 1.0 && d < 1.4) return "#8ccaf5";
      return "#4f9fe4";
    }
    if ((y > 22.1 && y < 22.5) || (y > 23.0 && y < 23.4)) return layer === 2 ? "#d4eafb" : "#8ccaf5";
    return layer === 2 ? "#63b0ee" : "#3a82c8";
  };

  // Colour of one dot, from the top layer down
  const colorAt = (x, y, isOutline, isInside, i, j) => {
    const m = muffColor(i, j);
    if (m) return m;
    const layer = layerOf(i, j);
    if (layer) return scarfColor(i, j, layer);
    if (!inPoly(x, y, EAR_L) && !inPoly(x, y, EAR_R)) {
      if (near(band, x, y, 0.4)) return "#4f9fe4";
      if (near(band, x, y, 0.7)) return "#1d3557";
    }
    if (isOutline) return y < 8.6 ? "#2f86d6" : "#1d3557";
    return isInside ? "#f6faff" : null;
  };

  // 4. Give every dot of the cat a colour
  const out = new Map();
  for (let j = 0; j < (rows + PAD.b) * 4; j++) {
    for (let i = 0; i < gw + 8; i++) { // 4 extra columns, so the right earmuff isn't cut off
      const x = (i + 0.5) / 2, y = (j + 0.5) / 4;
      const inArt = i < gw && j < gh - 4, idx = j * gw + i; // the last row of the art (its old feet) is left out
      const color = colorAt(x, y, inArt && solid[idx] === 1, inArt && !outside[idx] && !rim[idx], i, j);
      if (!color) continue;
      if (!out.has(color)) out.set(color, []);
      out.get(color).push(x, y);
    }
  }
  return out;
}

// cw / ch = width and height of one braille character in pixels
function paintCat(ctx, cw, ch) {
  if (!catDots) catDots = buildCatDots();
  const r = ch * 0.115;
  // a black backing behind every dot, so the trees don't show through the gaps
  ctx.fillStyle = "#000";
  ctx.beginPath();
  for (const pts of catDots.values()) {
    for (let k = 0; k < pts.length; k += 2) {
      const x = pts[k] * cw, y = pts[k + 1] * ch;
      ctx.moveTo(x + ch * 0.21, y);
      ctx.arc(x, y, ch * 0.21, 0, TAU);
    }
  }
  ctx.fill();
  for (const [color, pts] of catDots) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let k = 0; k < pts.length; k += 2) {
      const x = pts[k] * cw, y = pts[k + 1] * ch;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }
}

/* ---------- Walk cycle ----------
   Read off the reference GIF: Hachiware waddles. The body rocks toward the planted foot, rises as the other
   foot swings through, and squashes down when a foot lands. Two steps per cycle, played as stepped poses
   (no tweening) so it reads as hand-drawn, frame by frame. Pose k of WALK_FRAMES:
     k=0  contact  (squashed, level)      k=1  right foot lifts, rocks right
     k=2  passing  (highest, most tilt)   k=3  right foot lands
     k=4  contact  (squashed, level)      k=5..7  the same, mirrored for the other foot */
const WALK_FRAMES = 8, WALK_MS = 90;
// Centre (0 to 1 across the art) and half-width (em) of the cat's underside, read from the bottom line of the body (second to last row)
const FOOT = (() => {
  let lo = 1e9, hi = -1;
  CAT_ROWS.slice(-2, -1).forEach((r) => [...r].forEach((c, x) => { if (c.codePointAt(0) > 0x2800) { lo = Math.min(lo, x); hi = Math.max(hi, x); } }));
  return { cx: (lo + hi + 1) / 2 / CAT_COLS, hw: ((hi - lo + 1) / 2) * 0.6 };
})();
const IDLE = { tilt: 0, up: 0, sx: 1, sy: 1, l: 0, r: 0 };
function walkPose(k) {
  const s = Math.sin((k / WALK_FRAMES) * TAU), up = Math.abs(s);
  return { tilt: s * 0.05, up, sx: 1 + 0.025 * (1 - up), sy: 1 - 0.04 * (1 - up), l: Math.max(0, -s), r: Math.max(0, s) };
}

// A paw made of the same braille-style dots as the cat (x steps .3em, y steps .25em)
function paw(ctx, cx, cy, em) {
  const pts = [];
  for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) {
    const e = (i / 3.4) ** 2 + (j / 2.4) ** 2;
    if (e < 1) pts.push([cx + i * 0.3 * em, cy + j * 0.25 * em, e > 0.45]);
  }
  ctx.fillStyle = "#000";
  ctx.beginPath();
  for (const [x, y] of pts) { ctx.moveTo(x + em * 0.21, y); ctx.arc(x, y, em * 0.21, 0, TAU); }
  ctx.fill();
  for (const edge of [true, false]) {
    ctx.fillStyle = edge ? "#1d3557" : "#f6faff";
    ctx.beginPath();
    for (const [x, y, e] of pts) if (e === edge) { ctx.moveTo(x + em * 0.115, y); ctx.arc(x, y, em * 0.115, 0, TAU); }
    ctx.fill();
  }
}

function CatCanvas({ walking }) {
  const ref = useRef(null);
  const live = useRef({ render: null, k: -1 });

  useEffect(() => {
    const canvas = ref.current;
    const art = document.createElement("canvas"); // the still cat, painted once, then drawn in every pose
    let w = 0, h = 0, em = 12;

    const render = (k) => {
      if (!w || !h) return;
      const ctx = canvas.getContext("2d");
      const dpr = canvas.width / w;
      const pose = k < 0 ? IDLE : walkPose(k);
      const py = h - PAD.b * em, ax = PAD.x * em, aw = w - 2 * PAD.x * em, cx = ax + aw * FOOT.cx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const bot = py - 1.4 * em; // the body's bottom line, in the art
      // shadow stays on the ground and shrinks as the body rises
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.beginPath();
      ctx.ellipse(cx, bot + 1.2 * em, FOOT.hw * 1.2 * em * (1 - 0.12 * pose.up), 0.45 * em * (1 - 0.2 * pose.up), 0, 0, TAU);
      ctx.fill();
      // feet first, so the body's bottom line overlaps them: the planted foot stays down, the swinging one lifts
      paw(ctx, cx - FOOT.hw * 0.4 * em, bot + 0.7 * em - pose.l * 0.5 * em, em);
      paw(ctx, cx + FOOT.hw * 0.4 * em, bot + 0.7 * em - pose.r * 0.5 * em, em);
      // body: pivot on the feet, rise, rock, squash
      ctx.save();
      ctx.translate(cx, bot - pose.up * 0.35 * em);
      ctx.rotate(pose.tilt);
      ctx.scale(pose.sx, pose.sy);
      ctx.translate(-cx, -bot);
      ctx.drawImage(art, 0, 0, w, h);
      ctx.restore();
    };

    const build = () => {
      w = canvas.offsetWidth; h = canvas.offsetHeight; // layout size, ignores the walking tilt
      if (!w || !h) return;
      em = parseFloat(getComputedStyle(canvas).fontSize);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = art.width = Math.round(w * dpr);
      canvas.height = art.height = Math.round(h * dpr);
      const actx = art.getContext("2d");
      actx.setTransform(dpr, 0, 0, dpr, 0, 0);
      actx.translate(PAD.x * em, PAD.t * em);
      paintCat(actx, (w - 2 * PAD.x * em) / CAT_COLS, (h - (PAD.t + PAD.b) * em) / CAT_ROWS.length);
      render(live.current.k);
    };

    live.current.render = render;
    build();
    const ro = new ResizeObserver(build);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  // Step through the poses while walking; stand still (idle pose) otherwise
  useEffect(() => {
    const L = live.current;
    if (!walking) { L.k = -1; L.render?.(-1); return; }
    L.k = 0; L.render?.(0);
    const id = setInterval(() => { L.k = (L.k + 1) % WALK_FRAMES; L.render?.(L.k); }, WALK_MS);
    return () => clearInterval(id);
  }, [walking]);

  return (
    <canvas
      ref={ref}
      className="art"
      role="img"
      aria-label="Braille art of Hachiware in earmuffs and a scarf"
      style={{ "--px": `${PAD.x}em`, "--pt": `${PAD.t}em`, "--pb": `${PAD.b}em` }}
    />
  );
}

/* ---------- The letter, drawn as braille dots ---------- */
const LETTER_ART = `⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⢀⣀⠀⣶⣤⣤⣄⣀⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⢀⣴⣿⣿⡀⢻⣿⣿⣿⣿⣿⣿⣷⣦⣤⣀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⣠⣾⣿⣿⣿⣇⠸⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣶⣤⣀⠀⠀⠀⠀
⠀⠀⠀⠀⣴⣿⣿⣿⣿⣿⣿⠀⢿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠷⠆⠀⠀
⠀⠀⠀⣼⣿⣿⡿⠟⠛⠉⣉⣀⠘⣿⣿⣿⡿⠿⠿⠟⠛⠛⠉⣉⣀⣤⣤⣶⠂⠀
⠀⠀⣼⠟⠉⣀⣤⣶⣿⣿⣿⣿⣦⣤⣤⣤⡀⢠⣶⣶⣾⣿⣿⣿⣿⣿⣿⠃⠀⠀
⠀⠀⢠⣶⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣧⠈⢿⣿⣿⣿⣿⣿⣿⣿⠃⠀⠀⠀
⠀⠀⠀⠈⠙⠿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡆⠸⣿⣿⣿⣿⣿⡟⠁⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠉⠛⠻⢿⣿⣿⣿⣿⣿⣿⣿⠀⣿⣿⣿⡿⠋⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠉⠛⠿⠿⣿⣿⡇⢻⠿⠋⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀`;

// Dots of the letter, cropped to its edges: { pts: [[x, y], ...], w, h } on the braille dot grid
const letter = (() => {
  const pts = [];
  LETTER_ART.split("\n").forEach((row, y) => [...row].forEach((c, x) => {
    const bits = c.codePointAt(0) - 0x2800;
    if (bits <= 0 || bits > 255) return;
    for (const [mask, dx, dy] of DOTS) if (bits & mask) pts.push([x * 2 + dx, y * 4 + dy]);
  }));
  const x0 = Math.min(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1]));
  const w = Math.max(...pts.map((p) => p[0])) - x0 + 1, h = Math.max(...pts.map((p) => p[1])) - y0 + 1;
  return { pts: pts.map(([x, y]) => [x - x0, y - y0]), w, h };
})();

function Envelope() {
  const ref = useRef(null);
  useEffect(() => {
    const g = ref.current.getContext("2d");
    g.fillStyle = "#ff5a4a";
    g.beginPath();
    for (const [x, y] of letter.pts) {
      const px = (x + 0.5) * 12, py = (y + 0.5) * 10; // dots are 12 wide and 10 tall apart, like braille
      g.moveTo(px + 4.6, py);
      g.arc(px, py, 4.6, 0, TAU);
    }
    g.fill();
  }, []);
  return <canvas ref={ref} width={letter.w * 12} height={letter.h * 10} />;
}

/* ---------- Falling snow, drawn as ASCII characters ---------- */
function Snow() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const still = prefersReducedMotion();
    let w = 0, h = 0, font = 12, flakes = [], raf = 0, last = 0;
    const GLYPH = [".", "+", "*"]; // far, middle, near

    const draw = (t) => {
      if (!still && t - last < 33) { raf = requestAnimationFrame(draw); return; } // about 30 frames a second
      const dt = Math.min((t - last) / 1000 || 0, 0.05);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff";
      for (let z = 0; z < 3; z++) {
        ctx.font = `700 ${font * (0.8 + z * 0.5)}px ${MONO}`;
        ctx.globalAlpha = 0.45 + z * 0.25;
        for (const f of flakes) {
          if (f.z !== z) continue;
          if (!still) {
            f.s += dt;
            f.y += f.v * dt * (0.6 + z * 0.5);
            f.x += Math.sin(f.s) * 12 * dt + 6 * dt;
            if (f.y > h + 12) { f.y = -12; f.x = Math.random() * w; }
            if (f.x > w + 12) f.x = -12;
          }
          ctx.fillText(GLYPH[z], f.x, f.y);
        }
      }
      ctx.globalAlpha = 1;
      if (!still) raf = requestAnimationFrame(draw);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      font = Math.max(10, Math.min(16, Math.round(w / 80)));
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = clamp(Math.round((w * h) / 6000), 70, 240);
      flakes = Array.from({ length: n }, () => {
        const z = Math.random() < 0.5 ? 0 : Math.random() < 0.6 ? 1 : 2;
        return { x: Math.random() * w, y: Math.random() * h, z, v: 22 + Math.random() * 38, s: Math.random() * TAU };
      });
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

// Phases: walk -> stop -> toss -> landed. CSS animations move the story along.
function Scene({ onReplay, replayed }) {
  const [built, setBuilt] = useState(replayed); // the big tree comes first, then the cat
  const [phase, setPhase] = useState(() => (prefersReducedMotion() ? "landed" : "walk"));
  const [open, setOpen] = useState(false);
  const letterRef = useRef(null);
  const close = () => { setOpen(false); letterRef.current?.focus(); };

  useEffect(() => {
    if (phase !== "stop") return;
    const t = setTimeout(() => setPhase("toss"), 800);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const carrying = phase === "walk" || phase === "stop";
  const thrown = phase === "toss" || phase === "landed";
  const landed = phase === "landed";

  return (
    <main className="stage" data-phase={phase} data-built={built}>
      <Forest />

      <p className={`caption${landed ? " show" : ""}`}><span><i className="long">Hachiware has something for you. </i>Tap the letter.</span></p>
      {landed && (
        <button className="replay" onClick={onReplay}>
          replay
        </button>
      )}

      <pre className="ground" aria-hidden="true">{`${FLOOR}\n${FLOOR}`}</pre>

      <TreeIntro built={built} onBuilt={() => setBuilt(true)} />
      {!built && <button className="replay" onClick={() => setBuilt(true)}>skip</button>}

      {built && <div
        className="cat"
        style={{ "--cols": CAT_COLS, "--rows": CAT_ROWS.length }}
        onAnimationEnd={(e) => e.animationName === "enter" && setPhase("stop")}
      >
        <div className="bob">
          <CatCanvas walking={phase === "walk"} />
          {carrying && <span className="letter carried" aria-hidden="true"><Envelope /></span>}
        </div>
        {thrown && (
          <button
            ref={letterRef}
            className="letter thrown"
            disabled={!landed}
            aria-label="Open the letter"
            onClick={() => setOpen(true)}
            onAnimationEnd={(e) => e.animationName === "toss" && setPhase("landed")}
          >
            <Envelope />
          </button>
        )}
      </div>}

      {open && (
        <div className="card" onClick={(e) => e.target === e.currentTarget && close()}>
          <article className="paper" role="dialog" aria-modal="true" aria-labelledby="msg-title" tabIndex={-1} ref={(el) => el && el.focus({ preventScroll: true })}>
            <h1 id="msg-title">{MESSAGE.title}</h1>
            {MESSAGE.body.map((p, i) => (
              <p key={p} className={i === 0 ? "hi" : i === MESSAGE.body.length - 1 ? "sign" : undefined}>{p}</p>
            ))}
            <Extras />
            <button onClick={close}>Close</button>
          </article>
        </div>
      )}
    </main>
  );
}

export default function App() {
  const [run, setRun] = useState(0);
  const [entered, setEntered] = useState(false);
  return (
    <>
      {entered ? (
        <>
          <Scene key={run} replayed={run > 0} onReplay={() => setRun((r) => r + 1)} />
          <MusicButton />
        </>
      ) : (
        <Welcome onEnter={() => setEntered(true)} />
      )}
      <Snow />
    </>
  );
}