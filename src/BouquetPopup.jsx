// A pixel-art bouquet (bouquetImage.js) whose flowers open one by one, then a puff of glitter and the words "for / chin <3".
// The words arrive like in the preview video: pixels drift down from the stems, settle into dotted letters, fill in, then sharpen into serif type.
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import BOUQUET from "./bouquetImage.js";

const FPS = 24, TAU = Math.PI * 2;
const SMALL = "for", BIG = "chin <3"; // ✏️ the words under the bouquet
// seconds from opening: flowers start to bloom, glitter puff, words appear, note appears
const T = { bloom: 0.4, puff: 7.0, words: 8.0, note: 11.0 };
const WORDS = { size: [0.062, 0.118], y: [0.76, 0.835] }; // text sizes (of the card width) and heights (of the card height)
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
const PAL = { pink: ramp(["#6b2a38", "#a8515c", "#d99a8a", "#f0c9a6", "#f8e3c8", "#fff4e6"]) };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const SPARK = ["#ffffff", "#ffe3c4", "#e9a98f", "#ffe9a8"].map(rgb);

// ---- the picture, and where its flowers are: [x, y, radius] in the picture's own pixels (800 x 875) ----
const SRC = BOUQUET, SW = 800, SH = 875;
const FLOWERS = [
  [410, 205, 95], [265, 380, 105], [345, 490, 80], [460, 530, 90], [685, 465, 55], [95, 365, 65],      // dark anemones
  [470, 350, 95], [325, 285, 65], [565, 295, 55], [575, 470, 65], [210, 510, 60], [190, 330, 40],       // cream roses and carnations
  [590, 350, 35], [295, 530, 30], [715, 265, 35], [70, 100, 45], [775, 225, 25], [660, 115, 25],        // berries and seed sprigs
  [540, 45, 60], [735, 140, 60], [35, 270, 50], [570, 160, 55], [130, 560, 60], [640, 610, 80],         // leaves
  [750, 450, 45], [60, 490, 40], [270, 150, 40], [755, 325, 40],
];

function makeRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  const buf = document.createElement("canvas"), bctx = buf.getContext("2d"); // the art, one canvas pixel per art pixel
  let L = null, lastT = 0, parts = [], petals = [], sprite = null;
  const pic = new Image(); pic.onload = () => { sprite = pic; L = null; }; pic.onerror = () => console.error("The bouquet picture could not be loaded"); pic.src = SRC;

  // the words, one entry per pixel of the letters, on the art grid
  const textMask = (w, h, ps, cols, rows) => {
    const c = document.createElement("canvas"); c.width = cols; c.height = rows;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    [["italic 400", SMALL], ["400", BIG]].forEach(([style, text], li) => {
      g.font = `${style} ${(WORDS.size[li] * w) / ps}px ${SERIF}`;
      g.fillText(text, w / 2 / ps, (WORDS.y[li] * h) / ps);
    });
    const a = g.getImageData(0, 0, cols, rows).data, xs = [], ys = [];
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) if (a[(r * cols + q) * 4 + 3] > 110) { xs.push(q); ys.push(r); }
    return { xs, ys };
  };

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
    FLOWERS.map((f, k) => k).sort((a, b) => Math.hypot(FLOWERS[a][0] - SW * 0.5, FLOWERS[a][1] - SH * 0.42) - Math.hypot(FLOWERS[b][0] - SW * 0.5, FLOWERS[b][1] - SH * 0.42))
      .forEach((k, rank) => { start[k] = T.bloom + 1.1 + rank * 0.14; });
    const zArr = new Float32Array(bw * bh), tr = new Float32Array(bw * bh), tb = new Float32Array(bw * bh); // tb: when a pixel first appears (as a green bud); tr: when it opens
    for (let r = 0; r < bh; r++) for (let c = 0; c < bw; c++) {
      const sx = ((c + 0.5) / bw) * SW, sy = ((r + 0.5) / bh) * SH;
      let best = 1e9, bk = 0;
      FLOWERS.forEach(([fx, fy, fr], k) => { const d = Math.hypot(sx - fx, sy - fy) / fr; if (d < best) { best = d; bk = k; } });
      const first = T.bloom + 0.1 + (1.0 * Math.hypot(sx - SW * 0.5, sy - SH * 0.77)) / (SW * 0.7); // the whole bouquet appears from the bottom up, wrap and leaves first
      tb[r * bw + c] = first;
      const ex = (sx - SW * 0.5) / (SW * 0.44), ey = (sy - SH * 0.35) / (SH * 0.36), dome = Math.sqrt(Math.max(0, 1 - ex * ex - ey * ey));
      zArr[r * bw + c] = Math.max(0.12, dome) + (best < 1.15 ? 0.28 * (1 - Math.min(best, 1)) : 0); // flowers stand out in front of the wrap and leaves
      tr[r * bw + c] = best < 1.15 ? start[bk] + 0.9 * Math.min(best, 1) ** 0.8 : first;
    }
    const stars = Array.from({ length: 70 }, (_, i) => [hash(i, 1, 5), hash(i, 2, 5), hash(i, 3, 5) * TAU, 0.6 + 2 * hash(i, 4, 5)]);
    L = { w, h, ps, cols, rows, img: bctx.createImageData(cols, rows), img2: bctx.createImageData(cols, rows), bx: w / 2, by: (r0 + bh * 0.5) * ps, bw, bh, c0, r0, px, tr, tb, zArr, zb: new Float32Array(cols * rows), start, stars };
  };

  return (t, leave = 0) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); L = null; }
    if (!L || L.w !== w || L.h !== h) layout(w, h);
    const { ps, cols, rows, img, img2, bx, by, bw, bh, c0, r0, px, tr, tb, zArr, zb, start, stars } = L;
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

    // ---- 2. the bouquet: each pixel appears when its flower opens, glowing white-pink at first.
    // It stays facing front and just sways gently, more at the top. ----
    const phi = 0, cph = Math.cos(phi), sph = Math.sin(phi), swayK = clamp((t - T.bloom - 1) / 2, 0, 1), cxm = bw / 2, zScale = bw * 0.2;
    zb.fill(-1e9);
    for (let r = 0; r < bh; r++) {
      const top = clamp((bh * 0.85 - r) / (bh * 0.85), 0, 1) ** 1.3 * swayK; // the stems stay put, the tops move most
      for (let c = 0; c < bw; c++) {
        const i = r * bw + c, a = px[i * 4 + 3]; if (a < 40 || t < tb[i]) continue;
        const u = clamp((t - tr[i]) / 0.4, 0, 1);
        let cr, cg, cb;
        if (u <= 0) { cr = px[i * 4] * 0.3 + 58; cg = px[i * 4 + 1] * 0.3 + 92; cb = px[i * 4 + 2] * 0.3 + 42; } // not open yet: a green bud
        else { const k = (1 - u) * 0.8; cr = px[i * 4] + (255 - px[i * 4]) * k; cg = px[i * 4 + 1] + (255 - px[i * 4 + 1]) * k * 0.85; cb = px[i * 4 + 2] + (255 - px[i * 4 + 2]) * k * 0.9; }
        const sx = c + top * 0.014 * bw * Math.sin(t * 1.1 + r * 0.03 + c * 0.015), sy = r + top * 0.006 * bw * Math.sin(t * 1.5 + c * 0.05);
        const z = zArr[i] * zScale, X = (sx - cxm) * cph + z * sph, depth = z * cph - (sx - cxm) * sph;
        const row = r0 + Math.round(sy), col = c0 + Math.round(cxm + X); if (row < 0 || row >= rows) continue;
        for (let n = 0, wide = Math.abs(phi) > 0.2 ? 3 : 2; n < wide; n++) { // two or three cells wide, so the turn leaves no gaps
          const cc = col + n; if (cc < 0 || cc >= cols) continue;
          const q = row * cols + cc; if (depth <= zb[q]) continue;
          zb[q] = depth; const j = q * 4; d[j] = cr; d[j + 1] = cg; d[j + 2] = cb; d[j + 3] = 255;
        }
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

    // ---- the words, stage 1: pixels drift down from the stems, settle into dotted letters, then fill in ----
    const tw = t - T.words;
    if (tw > 0 && tw < 3.0) {
      if (!L.tm) L.tm = textMask(w, h, ps, cols, rows);
      const { xs, ys } = L.tm, ox = cols / 2, oy = r0 + bh * 0.96, dens = clamp((tw - 0.9) / 1.3, 0, 1);
      for (let i = 0; i < xs.length; i++) {
        const t0 = 0.55 * hash(i, 1, 9), ta = t0 + 0.45 + 0.5 * hash(i, 2, 9);
        if (tw < t0) continue;
        const tx = xs[i], ty = ys[i], tint = hash(i, 6, 9) > 0.93 ? SPARK[1 + (i % 3)] : null;
        if (tw < ta) { // still drifting: a loose cloud that leans and spreads on its way down
          const e = (tw - t0) / (ta - t0), sx = ox + (hash(i, 3, 9) - 0.5) * cols * 0.22, sy = oy - hash(i, 4, 9) * rows * 0.03;
          const x = sx + (tx - sx) * easeOut(e) + Math.sin(e * Math.PI) * (hash(i, 5, 9) - 0.5) * cols * 0.12, y = sy + (ty - sy) * smooth(e);
          put(Math.round(x), Math.round(y), tint || [255, 255, 255]);
        } else if (dens > (BAYER[(ty & 3) * 4 + (tx & 3)] + 0.5) / 16 * 0.9 + 0.1 * (1 - dens) && ((ty & 1) === 0 || dens > 0.55)) { // dotted, with gaps between the rows
          const shift = dens < 1 ? Math.floor((hash(ty, Math.floor(t * 10), 11) - 0.5) * 3 * (1 - dens)) : 0;
          put(tx + shift, ty, tint || (dens < 0.8 ? [226, 226, 236] : [246, 246, 252]));
        }
      }
    }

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

    // ---- the words, stage 2: crisp serif type sharpens in over the dots ----
    const ca = smooth((t - T.words - 2.0) / 0.9);
    if (ca > 0) {
      const fade = 1 - clamp(leave * 1.2, 0, 1);
      [["italic 400", SMALL], ["400", BIG]].forEach(([style, text], li) => {
        const size = WORDS.size[li] * w;
        ctx.font = `${style} ${size}px ${SERIF}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff"; ctx.globalAlpha = ca * fade;
        ctx.shadowColor = "rgba(255,255,255,.4)"; ctx.shadowBlur = size * 0.14;
        ctx.fillText(text, w / 2, WORDS.y[li] * h);
        ctx.shadowBlur = 0;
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
        <canvas ref={canvas} className="bouquet-canvas" role="img" aria-label="A wrapped bouquet of deep burgundy anemones and cream roses with autumn leaves and a silk ribbon, blooming, with the words for Chin" />
        <p className="popup-note" ref={note}>Picked just for you. I wish I could hand them over in person.</p>
        <button className="popup-x" onClick={close} aria-label="Close">&times;</button>
      </div>
    </div>,
    document.body
  );
}