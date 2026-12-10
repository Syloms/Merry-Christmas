// A pixel-art bouquet (bouquetImage.js) whose flowers open one by one, then a puff of glitter and the words "for / chin <3".
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import BOUQUET from "./bouquetImage.js";

const FPS = 24, TAU = Math.PI * 2;
const SMALL = "for", BIG = "chin <3"; // ✏️ the words under the bouquet
// seconds from opening: flowers start to bloom, glitter puff, words appear, note appears
const T = { bloom: 0.4, puff: 7.0, words: 8.0, note: 10.5 };
const SERIF = '"Playfair Display", "DM Serif Display", "Libre Caslon Text", Georgia, "Times New Roman", serif';
const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const PIXELS_ACROSS = 210; // how many art pixels fit across the card: raise it for finer detail (it costs speed)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const easeOut = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
const easeOutBack = (x) => { x = clamp(x, 0, 1); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
function hash(a, b = 0, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// colour ramps (dark to light) as [r, g, b]
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = (hexes, n = 10) => {
  const s = hexes.map(rgb);
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * (s.length - 1), k = Math.min(s.length - 2, Math.floor(t)), f = t - k;
    return [0, 1, 2].map((j) => Math.round(s[k][j] + (s[k + 1][j] - s[k][j]) * f));
  });
};
const PAL = { pink: ramp(["#8c3d62", "#c46b93", "#e79ab9", "#f6c3d6", "#fde3ee", "#fff4f8"]) };
const SPARK = ["#ffffff", "#ffd6ea", "#ff9ccb", "#ffe9a8"].map(rgb);

// ---- the picture, and where its flowers are: [x, y, radius] in the picture's own pixels (1278 x 1230) ----
const SRC = BOUQUET, SW = 1278, SH = 1230;
const FLOWERS = [
  [696, 217, 171], [411, 245, 150], [759, 536, 137], [417, 582, 148], [622, 799, 171], [947, 730, 148], // lilies
  [331, 765, 90], [668, 400, 80], [845, 268, 90], [987, 371, 60],                                         // buds
  [400, 354, 70], [571, 531, 85], [902, 325, 75], [925, 565, 65],                                         // roses
  [291, 497, 65], [508, 411, 70], [748, 685, 90], [582, 331, 50], [457, 491, 45], [502, 719, 50],         // gerberas, pompoms, mums
  [1102, 491, 65], [1096, 594, 60], [850, 816, 55],                                                       // carnations
  [519, 183, 80], [942, 183, 80], [1062, 365, 90],                                                        // snapdragons
  [211, 300, 100], [190, 610, 110], [880, 140, 90], [840, 870, 90],                                       // sprigs
];

function makeRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  const buf = document.createElement("canvas"), bctx = buf.getContext("2d"); // the art, one canvas pixel per art pixel
  let L = null, lastT = 0, parts = [], petals = [], sprite = null;
  const pic = new Image(); pic.onload = () => { sprite = pic; L = null; }; pic.onerror = () => console.error("The bouquet picture could not be loaded"); pic.src = SRC;

  const layout = (w, h) => {
    const ps = clamp(w / PIXELS_ACROSS, 1.5, 4), cols = Math.ceil(w / ps), rows = Math.ceil(h / ps);
    buf.width = cols; buf.height = rows;
    // where the bouquet sits on the card, and its pixels
    const bw = Math.round(cols * 0.96), bh = Math.round((bw * SH) / SW), c0 = Math.round((cols - bw) / 2), r0 = Math.round(rows * 0.09);
    const tmp = document.createElement("canvas"); tmp.width = bw; tmp.height = bh;
    const tc = tmp.getContext("2d", { willReadFrequently: true }); tc.imageSmoothingQuality = "high";
    if (sprite) tc.drawImage(sprite, 0, 0, bw, bh);
    const px = tc.getImageData(0, 0, bw, bh).data;
    // flowers open from the middle of the bouquet outwards, each one growing from its own centre
    const start = FLOWERS.map(() => 0);
    FLOWERS.map((f, k) => k).sort((a, b) => Math.hypot(FLOWERS[a][0] - 640, FLOWERS[a][1] - 520) - Math.hypot(FLOWERS[b][0] - 640, FLOWERS[b][1] - 520))
      .forEach((k, rank) => { start[k] = T.bloom + 1.1 + rank * 0.14; });
    const tr = new Float32Array(bw * bh), tb = new Float32Array(bw * bh); // tb: when a pixel first appears (as a green bud); tr: when it opens
    for (let r = 0; r < bh; r++) for (let c = 0; c < bw; c++) {
      const sx = ((c + 0.5) / bw) * SW, sy = ((r + 0.5) / bh) * SH;
      let best = 1e9, bk = 0;
      FLOWERS.forEach(([fx, fy, fr], k) => { const d = Math.hypot(sx - fx, sy - fy) / fr; if (d < best) { best = d; bk = k; } });
      const first = T.bloom + 0.1 + (1.0 * Math.hypot(sx - 640, sy - 950)) / 900; // the whole bouquet appears from the bottom up, wrap and leaves first
      tb[r * bw + c] = first;
      tr[r * bw + c] = best < 1.15 ? start[bk] + 0.9 * Math.min(best, 1) ** 0.8 : first;
    }
    const stars = Array.from({ length: 70 }, (_, i) => [hash(i, 1, 5), hash(i, 2, 5), hash(i, 3, 5) * TAU, 0.6 + 2 * hash(i, 4, 5)]);
    L = { w, h, ps, cols, rows, img: bctx.createImageData(cols, rows), img2: bctx.createImageData(cols, rows), bx: w / 2, by: (r0 + bh * 0.5) * ps, bw, bh, c0, r0, px, tr, tb, start, stars };
  };

  return (t, leave = 0) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); L = null; }
    if (!L || L.w !== w || L.h !== h) layout(w, h);
    const { ps, cols, rows, img, img2, bx, by, bw, bh, c0, r0, px, tr, tb, start, stars } = L;
    const dt = clamp(t - lastT, 0, 0.1); lastT = t;
    const d = img.data; d.fill(0);
    const put = (c, r, col) => { if (c >= 0 && c < cols && r >= 0 && r < rows) { const i = (r * cols + c) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; } };
    const plot = (x, y, col) => put(Math.floor(x / ps), Math.floor(y / ps), col);
    const sparkle = (x, y, kind, col) => { // 0 = dot, 1 = plus, 2 = star
      const c = Math.floor(x / ps), r = Math.floor(y / ps);
      put(c, r, col);
      if (kind > 0) { put(c - 1, r, col); put(c + 1, r, col); put(c, r - 1, col); put(c, r + 1, col); }
      if (kind > 1) { put(c - 2, r, col); put(c + 2, r, col); put(c, r - 2, col); put(c, r + 2, col); }
    };

    // ---- 1. faint stars ----
    for (const [sx, sy, ph, sp] of stars) {
      const tw = Math.sin(t * sp + ph);
      if (tw > 0.2) put(Math.floor(sx * cols), Math.floor(sy * rows), tw > 0.9 ? [170, 179, 200] : [76, 86, 104]);
    }

    // ---- 2. the bouquet: each pixel appears when its flower opens, glowing white-pink at first ----
    for (let r = 0; r < bh; r++) {
      const row = r0 + r; if (row < 0 || row >= rows) continue;
      for (let c = 0; c < bw; c++) {
        const i = r * bw + c, a = px[i * 4 + 3]; if (a < 40) continue;
        if (t < tb[i]) continue;
        const u = clamp((t - tr[i]) / 0.4, 0, 1), j = (row * cols + c0 + c) * 4;
        if (u <= 0) { // not open yet: a green bud
          d[j] = px[i * 4] * 0.3 + 58; d[j + 1] = px[i * 4 + 1] * 0.3 + 92; d[j + 2] = px[i * 4 + 2] * 0.3 + 42; d[j + 3] = 255; continue;
        }
        const k = (1 - u) * 0.8;
        d[j] = px[i * 4] + (255 - px[i * 4]) * k; d[j + 1] = px[i * 4 + 1] + (255 - px[i * 4 + 1]) * k * 0.85; d[j + 2] = px[i * 4 + 2] + (255 - px[i * 4 + 2]) * k * 0.9; d[j + 3] = 255;
      }
    }
    // a little glitter at the edge of each opening flower
    FLOWERS.forEach(([fx, fy, fr], k) => {
      const pg = (t - start[k]) / 1.1; if (pg < 0.05 || pg > 1.5) return;
      for (let m = 0; m < 3; m++) {
        if (Math.sin(t * 9 + m * 2.3 + k) < 0.1) continue;
        const an = hash(k, m, 1) * TAU + t * 0.9, rr = fr * 0.95 * Math.min(pg, 1) * (1 + 0.1 * Math.sin(t * 3 + m));
        sparkle((c0 + ((fx + Math.cos(an) * rr) / SW) * bw) * ps, (r0 + ((fy + Math.sin(an) * rr * 0.85) / SH) * bh) * ps, m === 0 ? 1 : 0, SPARK[(m + k) & 3]);
      }
    });

    // ---- 5. glitter puff, then pink petals drifting down ----
    if (t > T.puff && t < T.puff + 2.4) for (let k = 0; k < 6; k++) parts.push({ x: bx + (Math.random() - 0.5) * 0.12 * w, y: by - Math.random() * 0.1 * h, vx: (Math.random() - 0.5) * 70, vy: -(40 + Math.random() * 110), life: 1.2 + Math.random(), kind: k % 3 });
    for (const q of parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 40 * dt; }
    parts = parts.filter((q) => q.life > 0);
    for (const q of parts) sparkle(q.x, q.y, q.life > 0.7 ? q.kind % 2 : 0, SPARK[Math.floor(q.x + q.y) & 3]);
    if (t > T.puff + 1) {
      while (petals.length < 14) petals.push({ x: Math.random() * w, y: Math.random() * h * 0.7, v: 12 + Math.random() * 14, ph: Math.random() * TAU });
      for (const q of petals) {
        q.y += q.v * dt; if (q.y > h * 0.76) { q.y = h * 0.05; q.x = Math.random() * w; }
        const x = q.x + Math.sin(t * 0.9 + q.ph) * 8, col = PAL.pink[4 + (Math.floor(q.ph * 3) % 3)];
        plot(x, q.y, col); plot(x + ps, q.y, col); plot(x, q.y + ps, col);
      }
    }

    // ---- put the art on the card (the pixels scatter upward as the popup closes) ----
    if (leave > 0) {
      const o = img2.data; o.fill(0);
      const move = Math.round(leave * 14);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4; if (!d[i + 3]) continue;
        const hh = hash(c, r, 21);
        let rr = r, al = 255;
        if (hh < leave * 1.15) { rr = r - Math.round(move * hh * 2); al = 255 * clamp(1 - leave * 1.1, 0, 1); }
        if (rr < 0) continue;
        const j = (rr * cols + c) * 4; o[j] = d[i]; o[j + 1] = d[i + 1]; o[j + 2] = d[i + 2]; o[j + 3] = al;
      }
      bctx.putImageData(img2, 0, 0);
    } else bctx.putImageData(img, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, cols * ps, rows * ps);

    // ---- the words: sparkles, then a glitchy fade-in, then crisp serif type ----
    const prog = (t - T.words) / 1.8;
    if (prog > 0) {
      const sizes = [w * 0.062, w * 0.118], ys = [h * 0.76, h * 0.835];
      [["italic 400", SMALL], ["400", BIG]].forEach(([style, text], li) => {
        const size = sizes[li], y = ys[li], fade = 1 - clamp(leave * 1.2, 0, 1);
        ctx.font = `${style} ${size}px ${SERIF}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const tw = ctx.measureText(text).width, hh = size * 1.4;
        ctx.fillStyle = "#fff"; ctx.globalAlpha = fade;
        if (prog >= 1) { ctx.shadowColor = "rgba(255,255,255,.4)"; ctx.shadowBlur = size * 0.14; ctx.fillText(text, w / 2, y); ctx.shadowBlur = 0; }
        else for (let k = 0; k < 7; k++) { // slices of the words slide into place
          ctx.save(); ctx.beginPath(); ctx.rect(w / 2 - tw / 2 - size, y - hh / 2 + (k * hh) / 7, tw + size * 2, hh / 7 + 1); ctx.clip();
          ctx.globalAlpha = fade * smooth(prog * 1.4 - k * 0.04);
          ctx.fillText(text, w / 2 + (hash(k, Math.floor(t * 18), li) - 0.5) * size * 0.4 * (1 - prog) ** 2, y);
          ctx.restore();
        }
        if (prog < 1.2) { // loose glitter around the words
          ctx.globalAlpha = 0.9 * fade;
          for (let k = 0; k < 6; k++) {
            const col = SPARK[k % 4], gx = w / 2 + (Math.random() - 0.5) * (tw + size), gy = y + (Math.random() - 0.5) * hh, s2 = ps * 1.3;
            ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
            ctx.fillRect(gx - s2 * 1.5, gy - s2 / 2, s2 * 3, s2); ctx.fillRect(gx - s2 / 2, gy - s2 * 1.5, s2, s2 * 3);
          }
        }
      });
      ctx.globalAlpha = 1;
    }
  };
}

export default function BouquetPopup({ onClose }) {
  const canvas = useRef(null), card = useRef(null), note = useRef(null), leaving = useRef(0), closeRef = useRef(onClose);
  closeRef.current = onClose;
  const still = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const close = () => { if (still) closeRef.current(); else if (!leaving.current) leaving.current = performance.now(); };

  useEffect(() => {
    card.current.focus({ preventScroll: true });
    const draw = makeRenderer(canvas.current);
    document.fonts?.load('italic 400 20px "Playfair Display"'); document.fonts?.load('400 20px "Playfair Display"');
    let raf = 0, t0 = 0, last = 0, done = false;
    const loop = (ms) => {
      raf = requestAnimationFrame(loop);
      if (ms - last < 1000 / FPS) return;
      last = ms; t0 ||= ms;
      const t = still ? 14 : (ms - t0) / 1000;
      let leave = 0;
      if (leaving.current) {
        leave = clamp((ms - leaving.current) / 900, 0, 1);
        card.current.style.opacity = 1 - smooth((leave - 0.55) / 0.45);
        if (leave >= 1 && !done) { done = true; closeRef.current(); }
      }
      draw(t, leave);
      if (t > T.note) note.current?.classList.add("show");
    };
    raf = requestAnimationFrame(loop);
    const key = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", key); };
  }, []);

  return createPortal(
    <div className="popup" role="dialog" aria-modal="true" aria-label="Flowers for Chin" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="popup-card" ref={card} tabIndex={-1}>
        <canvas ref={canvas} className="bouquet-canvas" role="img" aria-label="A wrapped bouquet of pink and white lilies, roses and other flowers blooming, with the words for Chin" />
        <p className="popup-note" ref={note}>Picked just for you. I wish I could hand them over in person.</p>
        <button className="popup-x" onClick={close} aria-label="Close">&times;</button>
      </div>
    </div>,
    document.body
  );
}