// Web port of the terminal bouquet script: a rotating 3D bouquet drawn with coloured characters on a canvas.
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const TAU = Math.PI * 2, INV_2PI = 1 / TAU;
const FPS = 24, SPIN = 0.55, TILT = 0.30, CAM_DIST = 4.0, INTRO = true;
const BLOOM = 2.0; // seconds each flower takes to open
const LABEL = "For Chin <3", LABEL_AT = 6, LABEL_COLORS = [161, 168, 205, 211, 218, 225, 218, 211, 205, 168];
const DAISY_WHITE = [244, 248, 251, 254, 255, 231], ASTER = [54, 97, 103, 140, 183, 189];
const ROSE_RED = [52, 88, 125, 161, 197, 204, 211], ROSE_BLUSH = [95, 132, 175, 181, 217, 224, 231];
const ROSE_PEACH = [130, 166, 172, 209, 215, 216, 223], ROSE_LAV = [54, 97, 103, 140, 147, 183, 189];
const ROSE_CORAL = [88, 124, 160, 166, 203, 209, 216], SUN_PETAL = [130, 172, 178, 214, 220, 227];
const SUN_CENTER = [52, 58, 94, 94, 130, 136], GOLD_CENTER = [94, 136, 178, 214, 220];
const SAKURA_PAL = [132, 168, 175, 211, 218, 224, 231], SAKURA_CENTER = [89, 125, 162, 198, 223];
const LILY_PINK = [89, 125, 161, 205, 211, 218, 225], LILY_WHITE = [138, 181, 187, 224, 230, 231], LILY_CENTER = [100, 136, 172, 214, 220];
const TULIP_RED = [52, 88, 124, 160, 196, 203], TULIP_PINK = [132, 168, 205, 211, 218, 225];
const TULIP_YELLOW = [136, 178, 214, 220, 226, 229], TULIP_PURPLE = [54, 91, 97, 134, 140, 183];
const BLUE = [61, 68, 69, 75, 111, 117, 153], LAVENDER = [54, 55, 97, 98, 134, 140, 183];
const GREENS = [22, 28, 28, 34, 35, 71, 77, 114], EUCALYPTUS = [22, 28, 29, 35, 65, 72, 107, 108, 114];
const CORE_GREEN = [22, 22, 23, 28, 29, 34];
const PAPER_PINK = [95, 132, 168, 174, 211, 217, 224], PAPER_LAV = [97, 103, 140, 146, 183, 189, 225];
const PAPER_CREAM = [101, 137, 144, 180, 187, 223, 230, 231];
const TISSUE = [138, 175, 181, 218, 224, 225, 231], TISSUE_LAV = [97, 103, 140, 147, 183, 189, 225];
const RIBBON = [52, 88, 124, 160, 197, 204, 217, 231], HEART_PRINT = [89, 125, 161, 197];
const TWINE = [94, 137, 180, 223], TAG_PAL = [137, 180, 187, 223, 230, 231], CUT_END = [151, 187, 230];
const HEART_COLORS = [161, 197, 204, 205, 211, 218], PETAL_COLORS = [175, 211, 217, 218, 224, 225];
const SHADE = ".:-=+*%@", PETAL_SHADE = ".:+*#%", CORE_SHADE = ".:-=+*", PETAL_CHARS = ",'`.", HEART = "\u2665";
const PIVOT_Y = 0.22, TOP_Y = 1.06, AMBIENT = 0.34;
const _n = Math.hypot(-0.45, 0.6, 0.66), LX = -0.45 / _n, LY = 0.6 / _n, LZ = 0.66 / _n;
const CEN = [0, 0.14, 0], DOME = 0.68, CORE_R = 0.5, NECK = [0, -0.1, 0], STEM_CUT = 0.24;
const Y0 = -0.3, Y1 = 0.3, R0 = 0.05, R1 = 0.44, KC = (R1 - R0) / (Y1 - Y0), BY = -0.06;
const [ROSE, SUN, DAISY, SAKURA, LILY, TULIP, HYDRA] = [0, 1, 2, 3, 4, 5, 6];
const RADIAL = [1.0, 0.99, 0.98, 1.0, 1.04, 1.1, 0.96];
const SPEC = { [ROSE]: [0, 0.5, 0, 0.45, 0, null], [SUN]: [0.46, 0.5, 0.2, 0.1, 18, SUN_CENTER], [DAISY]: [0.3, 0.62, 0.15, 0.1, 13, GOLD_CENTER],
  [SAKURA]: [0.13, 0.56, 0.35, 0.05, 5, SAKURA_CENTER], [LILY]: [0.15, 0.5, 0.5, 0.1, 6, LILY_CENTER] };
const NTAB = 96;
const LEAF_OFFS = [[-0.7, 0], [-0.3, -0.45], [-0.3, 0], [-0.3, 0.45], [0.1, -0.5], [0.1, 0], [0.1, 0.5], [0.5, 0]];

const mod = (a, b) => ((a % b) + b) % b, clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const norm = (v) => { const m = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const basis = (axis) => { const u = norm(cross(Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], axis)); return [u, cross(axis, u)]; };
const easeOutBack = (x) => { x = clampN(x, 0, 1); return 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2; };
const rot = (v, ca, sa, ct, st) => { const xr = v[0] * ca - v[2] * sa, zr = v[0] * sa + v[2] * ca; return [xr, v[1] * ct - zr * st, v[1] * st + zr * ct]; };
const coneR = (y) => Math.max(R0, R0 + KC * (y - Y0));
const onCone = (xo, y, lift) => { const rad = coneR(y), phi = clampN(xo / rad, -1.5, 1.5), sp = Math.sin(phi), cp = Math.cos(phi); return [rad * sp, rad * cp + lift, norm([sp, -KC, cp])]; };
function mulberry(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// xterm 256-colour palette -> CSS colour
const XT = Array.from({ length: 256 }, (_, n) => {
  if (n >= 232) { const g = 8 + 10 * (n - 232); return `rgb(${g},${g},${g})`; }
  if (n >= 16) { const m = n - 16, L = [0, 95, 135, 175, 215, 255]; return `rgb(${L[(m / 36) | 0]},${L[((m / 6) | 0) % 6]},${L[m % 6]})`; }
  return "#ccc";
});

function tables(kind, petals) {
  const reach = [], tone = [];
  for (let i = 0; i < NTAB; i++) {
    const ph = ((i + 0.5) / NTAB) * TAU; let r = 1, tn = 0;
    if (kind === ROSE) r = 0.9 + 0.1 * Math.cos(5 * ph);
    else if (kind === DAISY || kind === SUN) {
      const c = Math.abs(Math.cos((petals * ph) / 2));
      r = kind === DAISY ? 0.34 + 0.66 * c ** 1.2 : 0.52 + 0.48 * c ** 0.7; tn = 0.14 * (c - 0.5);
    } else if (kind === SAKURA) {
      const pa = ((ph * 5) / TAU) % 1; r = 0.64 + 0.36 * Math.max(0, Math.sin(Math.PI * pa)) ** 0.6;
      const dn = Math.abs(pa - 0.5); if (dn < 0.07) r -= 0.18 * (1 - dn / 0.07);
      tn = -0.2 * Math.exp(-(((pa - 0.5) / 0.09) ** 2));
    } else if (kind === LILY) {
      r = 0.28 + 0.72 * Math.abs(Math.cos(3 * ph)) ** 1.6; tn = -0.22 * Math.exp(-((Math.sin(3 * ph) / 0.22) ** 2));
    }
    reach.push(r); tone.push(tn);
  }
  return [reach, tone];
}

function buildScene(density) {
  const R = mulberry(21), uni = (a, b) => a + (b - a) * R(), pick = (s) => s[(R() * s.length) | 0];
  const gauss = () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(TAU * R());
  const K = clampN(density, 0.6, 1.6), n1 = (n) => Math.max(3, Math.floor(n * K));
  const pts = [], P = (x, y, z, n, pal, tone = 0, two = true, ov = null, zb = 0) => pts.push([x, y, z, n[0], n[1], n[2], pal, tone, two, ov, zb]);

  const wish = [];
  for (const pal of [ROSE_RED, ROSE_BLUSH, ROSE_PEACH, ROSE_LAV, ROSE_CORAL, ROSE_BLUSH, ROSE_RED, ROSE_PEACH]) wish.push([ROSE, pal, 0.175]);
  wish.push([SUN, SUN_PETAL, 0.21], [SUN, SUN_PETAL, 0.2]);
  for (const pal of [LILY_PINK, LILY_WHITE, LILY_PINK]) wish.push([LILY, pal, 0.185]);
  for (let i = 0; i < 5; i++) wish.push([SAKURA, SAKURA_PAL, 0.135]);
  for (let i = 0; i < 4; i++) wish.push([DAISY, DAISY_WHITE, 0.125]);
  wish.push([DAISY, ASTER, 0.125]);
  for (const pal of [TULIP_RED, TULIP_PINK, TULIP_YELLOW, TULIP_PURPLE]) wish.push([TULIP, pal, 0.13]);
  for (let i = 0; i < 3; i++) wish.push([HYDRA, BLUE, 0.11]);

  const placed = [], slots = [], shi = Math.sin((86 * Math.PI) / 180);
  [...wish.keys()].sort((a, b) => wish[b][2] - wish[a][2]).forEach((idx) => {
    const [kind, pal, Rr] = wish[idx], slo = Math.sin(((kind === TULIP ? 40 : 12) * Math.PI) / 180);
    let factor = 0.82, pos, d;
    for (let at = 0; at < 480; at++) {
      if (at && at % 80 === 0) factor *= 0.92;
      const s = uni(slo, shi), c = Math.sqrt(1 - s * s), az = uni(0, TAU);
      d = [c * Math.cos(az), s, c * Math.sin(az)];
      pos = add(CEN, d, DOME * RADIAL[kind] * uni(0.97, 1.04));
      if (placed.every(([q, Rq]) => dist(pos, q) >= factor * (Rr + Rq))) break;
    }
    placed.push([pos, Rr]); slots.push([kind, pal, Rr, pos, d]);
  });
  slots.sort((a, b) => a[4][1] - b[4][1]);

  const flowers = [];
  slots.forEach(([kind, pal, Rr, pos, d], rank) => {
    const axis = norm([d[0] + uni(-0.18, 0.18), d[1] + uni(-0.08, 0.2), d[2] + uni(-0.18, 0.18)]), base = add(pos, axis, -0.03);
    if (base[1] > STEM_CUT) {
      const tcut = (base[1] - STEM_CUT) / (base[1] - NECK[1]), ns = n1(22);
      for (let j = 0; j < ns; j++) { const tt = (tcut * j) / (ns - 1);
        P(base[0] + (NECK[0] - base[0]) * tt, base[1] + (NECK[1] - base[1]) * tt, base[2] + (NECK[2] - base[2]) * tt, [axis[0], 0, axis[2]], GREENS, -0.25); }
    }
    if (kind === HYDRA) {
      for (let i = 0; i < n1(70); i++) { const v = norm([gauss(), gauss(), gauss()]), q = add(pos, v, Rr * uni(0.78, 1)); P(q[0], q[1], q[2], v, BLUE, uni(-0.1, 0.12), false, pick("*o+*")); }
      return;
    }
    const [cr, bs, slope, cup, petals, cpal] = SPEC[kind] || [0, 0.5, 0, 0, 0, null], [u, v] = basis(axis), [reach, tone] = tables(kind, petals);
    flowers.push({ kind, pos, axis, u, v, pal, R: Rr, seed: uni(0, 6.28), delay: 0.4 + rank * 0.15 + uni(0, 0.15), cr, base: bs, slope, cup, cpal, reach, tone });
  });

  const leaf = (q, e, f, ln, wd, tone) => { const n = norm(cross(e, f));
    for (const [a, b] of LEAF_OFFS) P(q[0] + e[0] * a * ln + f[0] * b * wd, q[1] + e[1] * a * ln + f[1] * b * wd, q[2] + e[2] * a * ln + f[2] * b * wd, n, EUCALYPTUS, tone - 0.1 + 0.1 * a - 0.05 * Math.abs(b)); };
  for (let i = 0; i < 10; i++) {
    const az = ((i + uni(0, 0.8)) / 10) * TAU, c = Math.cos(az), s = Math.sin(az), d = norm([c, uni(0.15, 0.7), s]), side = [-s, 0, c];
    const base = [0.3 * c, 0.27, 0.3 * s], Ls = uni(0.42, 0.58), droop = uni(0.1, 0.22);
    const sp = (u) => [base[0] + d[0] * Ls * u, base[1] + d[1] * Ls * u - droop * u * u, base[2] + d[2] * Ls * u];
    const nst = n1(12);
    for (let j = 0; j < nst; j++) { const p = sp(j / (nst - 1)); P(p[0], p[1], p[2], [c, 0.3, s], EUCALYPTUS, -0.2); }
    for (let k = 0; k < 6; k++) {
      const u = 0.28 + 0.12 * k, p = sp(u), p2 = sp(Math.min(1, u + 0.05)), tang = norm([p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]]);
      for (const sg of [-1, 1]) {
        const e = norm([tang[0] + side[0] * sg * 0.9, tang[1], tang[2] + side[2] * sg * 0.9]); let f = norm(cross(e, [0, 1, 0]));
        if (!f[0] && !f[1] && !f[2]) f = basis(e)[0];
        leaf(add(p, e, 0.03), e, f, 0.062 - (0.012 * k) / 5, 0.034, uni(-0.08, 0.08));
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU + uni(-0.1, 0.1), c = Math.cos(a), s = Math.sin(a), base = [0.3 * c, 0.27, 0.3 * s];
    const d = norm([c, 0.3 + uni(-0.1, 0.15), s]), side = [-s, 0, c], n = norm(cross(side, d)), Ll = uni(0.3, 0.4), W = 0.075, nu = n1(24), nv = n1(9) | 1;
    for (let ti = 0; ti < nu; ti++) { const t = ti / (nu - 1), wid = W * Math.sin(Math.PI * t ** 0.85) * (1 + 0.1 * Math.sin(26 * t));
      for (let wi = 0; wi < nv; wi++) { const w = (wi / (nv - 1)) * 2 - 1, rib = wi === (nv >> 1) ? 0.22 : 0;
        P(base[0] + d[0] * Ll * t + side[0] * wid * w + n[0] * 0.03 * w * w, base[1] + d[1] * Ll * t - 0.16 * t * t + n[1] * 0.03 * w * w,
          base[2] + d[2] * Ll * t + side[2] * wid * w + n[2] * 0.03 * w * w, n, GREENS, rib - 0.28 - 0.15 * Math.abs(w)); } }
  }
  for (let i = 0; i < 7; i++) {
    const az = (i / 7) * TAU + uni(-0.3, 0.3), el = (uni(48, 80) * Math.PI) / 180, d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
    const [bu, bv] = basis(d), rEnd = uni(0.95, 1.07), m = n1(14);
    for (let j = 0; j < m; j++) { const q = add(CEN, d, 0.45 + ((rEnd * 0.78 - 0.45) * j) / (m - 1)); P(q[0], q[1], q[2], [d[0], 0, d[2]], GREENS, -0.1); }
    const nb = n1(16);
    for (let j = 0; j < nb; j++) { const rr = rEnd * 0.76 + (rEnd - rEnd * 0.76) * (j / (nb - 1));
      for (let k = 0; k < 3; k++) { const ak = (k / 3) * TAU + j * 1.7, off = 0.013 * (1 - (0.5 * j) / nb);
        const q = add(add(add(CEN, d, rr), bu, off * Math.cos(ak)), bv, off * Math.sin(ak)); P(q[0], q[1], q[2], d, LAVENDER, uni(-0.1, 0.12), false, k ? ";" : ":", 0.01); } }
  }
  const rings = n1(52);
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1), r = R0 + (R1 - R0) * t, cnt = Math.max(10, Math.floor(170 * r * K));
    for (let j = 0; j < cnt; j++) {
      const ph = ((j + R() * 0.9) / cnt) * TAU, c = Math.cos(ph), s = Math.sin(ph), cuff = t > 0.9;
      let rr = r * (1 + 0.05 * (0.3 + 0.7 * t) * Math.sin(7 * ph + 1.3 * t)); if (cuff) rr *= 1 + (0.08 * (t - 0.9)) / 0.1;
      const y = Y0 + (Y1 - Y0) * t + 0.045 * (Math.abs(Math.sin(5 * ph + 0.3)) - 0.55) * t ** 4, d = mod(ph - (0.7 + 2.1 * t) + Math.PI, TAU) - Math.PI;
      let tone = 0.3 + 0.17 * Math.cos(7 * ph + 1.3 * t) - 0.14 * (1 - t), pal;
      if (cuff) { pal = PAPER_CREAM; tone += 0.1; } else if (Math.abs(d) < 0.55) { pal = PAPER_LAV; if (Math.abs(Math.abs(d) - 0.55) < 0.05) tone += 0.3; } else pal = PAPER_PINK;
      P(rr * c, y, rr * s, norm([c, -KC, s]), pal, tone);
    }
  }
  for (let k = 0; k < 7; k++) {
    const t = 0.14 + 0.11 * k, r = R0 + (R1 - R0) * t, cnt = Math.max(5, Math.floor(r * 17 * K));
    for (let j = 0; j < cnt; j++) {
      const ph = (j + 0.5 * (k % 2)) / cnt * TAU, d = mod(ph - (0.7 + 2.1 * t) + Math.PI, TAU) - Math.PI; if (Math.abs(d) < 0.68) continue;
      const c = Math.cos(ph), s = Math.sin(ph), rr = r * (1 + 0.05 * (0.3 + 0.7 * t) * Math.sin(7 * ph + 1.3 * t)) * 1.012;
      P(rr * c, Y0 + (Y1 - Y0) * t, rr * s, norm([c, -KC, s]), HEART_PRINT, 0.3, false, HEART, 0.03);
    }
  }
  const collar = (ya, yb, ra, rb, nrings, kc, pal, crink, rim, phase) => {
    const nr = n1(nrings), slope = (rb - ra) / (yb - ya);
    for (let i = 0; i < nr; i++) { const t = i / (nr - 1), r = ra + (rb - ra) * t ** 0.8, cnt = Math.max(10, Math.floor(kc * r * K));
      for (let j = 0; j < cnt; j++) { const ph = ((j + R()) / cnt) * TAU, c = Math.cos(ph), s = Math.sin(ph);
        const rr = r * (1 + crink * t * (Math.sin(9 * ph + 3 * t + phase) + 0.5 * Math.sin(23 * ph + phase)));
        const y = ya + (yb - ya) * t + rim * t ** 3 * (Math.abs(Math.sin(6.5 * ph + phase)) - 0.5);
        const tone = 0.18 + 0.22 * Math.cos(9 * ph + 3 * t + phase) + 0.1 * Math.sin(23 * ph) - 0.1 * (1 - t);
        P(rr * c, y, rr * s, norm([c, -slope * 0.8, s]), pal, tone); } }
  };
  collar(0.24, 0.45, 0.34, 0.66, 18, 120, TISSUE, 0.07, 0.07, 0.4);
  collar(0.24, 0.56, 0.32, 0.5, 14, 100, TISSUE_LAV, 0.06, 0.06, 2.0);
  const br = coneR(BY) + 0.012, nbr = n1(110);
  for (let j = 0; j < nbr; j++) { const ph = (j / nbr) * TAU, c = Math.cos(ph), s = Math.sin(ph);
    for (const dy of [-0.016, -0.005, 0.005, 0.016]) { const rr = br + KC * dy; P(rr * c, BY + dy, rr * s, [c, -0.1, s], RIBBON, 0.28 + 0.12 * Math.sin(3 * ph) + (dy === 0.005 ? 0.12 : 0)); } }
  const k0y = BY, k0z = coneR(BY) + 0.03, e2 = norm([0, 1, KC]), nB = norm([0, -KC, 1]);
  const bow = (xx, yy, h) => [xx + nB[0] * h + yy * 0, k0y + yy * e2[1] + nB[1] * h, k0z + yy * e2[2] + nB[2] * h];
  const Lb = 0.2, Wb = 0.075, nu2 = n1(24), nv2 = n1(9);
  for (const side of [-1, 1]) { const dx2 = side * Math.cos(0.42), dy2 = Math.sin(0.42), px = -dy2, py = dx2;
    for (let iu = 0; iu < nu2; iu++) { const u = 0.06 + (0.94 * iu) / (nu2 - 1), wv = Wb * Math.max(0, Math.sin(Math.PI * u ** 0.8)) ** 0.8 * Math.min(1, 0.35 + u * 1.2);
      for (let iv = 0; iv < nv2; iv++) { const v = (iv / (nv2 - 1)) * 2 - 1, p = bow(dx2 * Lb * u + px * wv * v, dy2 * Lb * u + py * wv * v, 0.01);
        P(p[0], p[1], p[2], nB, RIBBON, 0.26 - 0.34 * (1 - Math.abs(v)) * Math.sin(Math.PI * u) + (Math.abs(v) > 0.8 ? 0.1 : 0), true, null, 0.01); } } }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const p = bow((i / 5 * 2 - 1) * 0.03, (j / 5 * 2 - 1) * 0.026, 0.02); P(p[0], p[1], p[2], nB, RIBBON, 0.4 - (0.08 * j) / 5, true, null, 0.02); }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + uni(-0.2, 0.2), ca = Math.cos(a), sa = Math.sin(a), spread = uni(0.02, 0.07), ey = -0.56 - uni(0, 0.03), ns = n1(26);
    for (let j = 0; j < ns; j++) { const t = j / (ns - 1), rad = 0.02 + (spread - 0.02) * t; P(rad * ca, Y0 + 0.04 + (ey - Y0 - 0.04) * t, rad * sa, [ca, 0, sa], GREENS, 0); }
    P(spread * ca, ey, spread * sa, [ca, -1, sa], CUT_END, 0.2, true, "o", 0.01);
  }
  for (const yy of [-0.43, -0.445]) for (let j = 0; j < 24; j++) { const ph = (j / 24) * TAU; P(0.055 * Math.cos(ph), yy, 0.055 * Math.sin(ph), [Math.cos(ph), 0, Math.sin(ph)], TWINE, 0.25, true, null, 0.02); }

  const babies = [], sparkles = [], flies = [], stars = [];
  for (let i = 0; i < n1(130); i++) { const a = R() * TAU, el = uni(0.15, 1.45), rr = uni(0.62, 0.88); babies.push([rr * Math.cos(a) * Math.cos(el), CEN[1] + rr * Math.sin(el), rr * Math.sin(a) * Math.cos(el), uni(0, 6.28)]); }
  for (let i = 0; i < 40; i++) { const a = R() * TAU, rr = uni(0.8, 1.05); sparkles.push([rr * Math.cos(a), uni(-0.3, 1), rr * Math.sin(a), uni(0, 6.28), uni(1.5, 4)]); }
  for (let i = 0; i < 12; i++) flies.push([uni(0.85, 1.15), uni(-0.2, 0.9), uni(0.4, 0.9) * (R() < 0.5 ? -1 : 1), uni(0, 6.28)]);
  for (let i = 0; i < 70; i++) stars.push([R(), R(), uni(0, 6.28), uni(0.6, 2.2)]);
  return { pts, flowers, babies, sparkles, flies, stars, K };
}

function dynamicPoints(t, K) {
  const out = [], nu = Math.max(8, Math.floor(24 * K)), nv = Math.max(3, Math.floor(5 * K));
  for (const side of [-1, 1]) for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1), sway = 0.035 * Math.sin(t * 1.7 + side * 0.9 + u * 2) * u, xo = side * (0.04 + 0.065 * u) + sway, y = BY - 0.045 - 0.3 * u;
    for (let j = 0; j < nv; j++) { const v = (j / (nv - 1)) * 2 - 1; if (u > 1 - 0.14 * (1 - Math.abs(v))) continue;
      const [x, z, nn] = onCone(xo + 0.02 * v, y, 0.016); out.push([x, y, z, nn[0], nn[1], nn[2], RIBBON, 0.28 + 0.2 * Math.sin(5 * u + side) + 0.08 * (1 - Math.abs(v)), true, null, 0.015]); }
  }
  const nc = Math.max(14, Math.floor(28 * K));
  for (let k = 0; k < 4; k++) { const side = k % 2 === 0 ? -1 : 1, ph0 = k * 1.3;
    for (let i = 0; i < nc; i++) { const u = i / (nc - 1), sway = 0.03 * Math.sin(t * 1.9 + k) * u;
      const xo = side * (0.05 + 0.05 * u + 0.012 * k) + 0.016 * Math.sin(u * Math.PI * 7 + ph0) * (0.3 + u) + sway, y = BY - 0.05 - (0.2 + 0.03 * k) * u;
      const [x, z, nn] = onCone(xo, y, 0.018 + 0.018 * Math.cos(u * Math.PI * 7 + ph0) * u); out.push([x, y, z, nn[0], nn[1], nn[2], RIBBON, 0.32 + 0.2 * Math.cos(u * 20 + k), true, null, 0.02]); } }
  const th = 0.16 * Math.sin(t * 1.25), ax = Math.sin(th), ay = -Math.cos(th), px = Math.cos(th), py = Math.sin(th), p0y = BY - 0.02, ls = 0.07, tx = ax * ls, ty = p0y + ay * ls;
  for (let k = 0; k < 6; k++) { const u = k / 5, [x, z, nn] = onCone(ax * ls * u, p0y + ay * ls * u, 0.04); out.push([x, p0y + ay * ls * u, z, nn[0], nn[1], nn[2], TWINE, 0, true, null, 0.01]); }
  const hw = 0.05, hh = 0.068, gx = Math.max(5, Math.floor(6 * K)), gy = Math.max(7, Math.floor(8 * K));
  for (let i = 0; i < gx; i++) for (let j = 0; j < gy; j++) { const qx = ((i / (gx - 1)) * 2 - 1) * hw, qy = (j / (gy - 1)) * 2 * hh, edge = i === 0 || i === gx - 1 || j === 0 || j === gy - 1;
    const [x, z, nn] = onCone(tx + px * qx + ax * qy, ty + py * qx + ay * qy, 0.046); out.push([x, ty + py * qx + ay * qy, z, nn[0], nn[1], nn[2], TAG_PAL, edge ? 0 : 0.26, true, null, 0.02]); }
  const [x, z, nn] = onCone(tx + ax * hh, ty + ay * hh, 0.046); out.push([x, ty + ay * hh, z, nn[0], nn[1], nn[2], HEART_PRINT, 0.5, false, HEART, 0.06]);
  return out;
}

function makeRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  let scene = null, density = 0, hearts = [], petals = [];
  const shown = { size: "" };
  return (t, ang, dt) => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), font = clampN(w / 54 / 0.6, 8, 17);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `700 ${font}px ui-monospace, "SFMono-Regular", Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const cw = ctx.measureText("M").width, lh = cw * 2, cols = Math.floor(w / cw), rows = Math.floor(h / lh);
    const viewRows = Math.max(8, rows - 4), scale = Math.max(1, Math.min((viewRows - 2) / 1.8, (cols - 2) / 2.7)), dn = Math.round(clampN(scale / 24, 0.6, 1.6) * 4) / 4;
    if (!scene || dn !== density) { scene = buildScene(dn); density = dn; }
    const N = cols * rows, zbuf = new Float32Array(N).fill(-1e9), chars = new Array(N).fill(" "), colors = new Int16Array(N);
    const tilt = TILT + 0.035 * Math.sin(t * 0.5), ca = Math.cos(ang), sa = Math.sin(ang), ct = Math.cos(tilt), st = Math.sin(tilt);
    const sxs = scale * 2, cx = cols / 2, cy = Math.max(1, (viewRows - 1.8 * scale) / 2) + (TOP_Y - PIVOT_Y) * scale; // bouquet centred above the label
    const plot = (c, r, z, ch, col) => { if (r >= 0 && r < rows && c >= 0 && c < cols) { const i = r * cols + c; if (z > zbuf[i]) { zbuf[i] = z; chars[i] = ch; colors[i] = col; } } };
    const project = (x, y, z) => { const xr = x * ca - z * sa, zr = x * sa + z * ca, yp = y - PIVOT_Y, yt = yp * ct - zr * st, zt = yp * st + zr * ct, f = CAM_DIST / (CAM_DIST - zt);
      return [Math.floor(cx + xr * f * sxs), Math.floor(cy - yt * f * scale), zt]; };

    // falling hearts and petals
    while (hearts.length < 16) hearts.push([Math.random(), Math.random() * 1.25, 0.03 + Math.random() * 0.05, Math.random() * 6.28, HEART_COLORS[(Math.random() * 6) | 0]]);
    while (petals.length < 26) petals.push([Math.random(), Math.random() * 1.25, 0.05 + Math.random() * 0.06, Math.random() * 6.28, PETAL_COLORS[(Math.random() * 6) | 0]]);
    for (const [g, pal] of [[hearts, HEART_COLORS], [petals, PETAL_COLORS]]) for (const p of g) { p[1] -= p[2] * dt; if (p[1] < 0) { p[0] = Math.random(); p[1] = 1; p[4] = pal[(Math.random() * 6) | 0]; } }
    for (const [sx, sy, ph, spd] of scene.stars) { const tw = Math.sin(t * spd + ph), c = Math.floor(sx * cols), r = Math.floor(sy * rows);
      if (tw > 0.93) plot(c, r, -80, "+", 252); else if (tw > 0.5) plot(c, r, -80, "\u00b7", 247); else if (tw > 0) plot(c, r, -80, "\u00b7", 240); }
    for (const [x, y, , ph, col] of hearts) plot(Math.floor(mod(x + 0.015 * Math.sin(t * 1.2 + ph), 1) * cols), Math.floor(y * rows), -50, HEART, col);
    for (const [x, y, , ph, col] of petals) plot(Math.floor(mod(x + 0.04 * Math.sin(t * 0.9 + ph), 1) * cols), Math.floor(y * rows), -50, PETAL_CHARS[Math.floor(t * 2.2 + ph * 3) % 4], col);

    // the core (the dome the flowers sit on)
    { const [x, y, z] = CEN, xr = x * ca - z * sa, zr = x * sa + z * ca, yp = y - PIVOT_Y, yt = yp * ct - zr * st, zt = yp * st + zr * ct, f = CAM_DIST / (CAM_DIST - zt);
      const fx = cx + xr * f * sxs, fy = cy - yt * f * scale, rx = CORE_R * f * sxs, ry = CORE_R * f * scale;
      for (let row = Math.max(0, Math.floor(fy - ry) - 1); row < Math.min(rows, Math.floor(fy + ry) + 2); row++) {
        const dy = (row + 0.5 - fy) / ry;
        for (let col = Math.max(0, Math.floor(fx - rx) - 1); col < Math.min(cols, Math.floor(fx + rx) + 2); col++) {
          const dx = (col + 0.5 - fx) / rx, q = dx * dx + dy * dy; if (q >= 1) continue;
          const nzv = Math.sqrt(1 - q), zz = zt + CORE_R * nzv, i = row * cols + col; if (zz <= zbuf[i]) continue;
          const oy = -dy * CORE_R, oz = nzv * CORE_R, yw = CEN[1] + oy * ct + oz * st; if (yw < 0.27) continue;
          const ox = dx * CORE_R, zr2 = -oy * st + oz * ct, xo = ox * ca + zr2 * sa, zo = -ox * sa + zr2 * ca;
          const hsh = (Math.imul(Math.floor((xo + 4) * 20), 73856093) ^ Math.imul(Math.floor((yw + 4) * 20), 19349663) ^ Math.imul(Math.floor((zo + 4) * 20), 83492791)) & 7;
          const b = clampN(0.3 + 0.35 * Math.max(0, dx * LX - dy * LY + nzv * LZ) + (hsh - 3.5) * 0.035, 0, 0.999);
          zbuf[i] = zz; chars[i] = CORE_SHADE[Math.floor(b * CORE_SHADE.length)]; colors[i] = CORE_GREEN[Math.floor(b * CORE_GREEN.length)];
        } } }

    // the flowers
    for (const fl of scene.flowers) {
      const g = INTRO ? easeOutBack((t - fl.delay) / BLOOM) : 1; if (g <= 0.02) continue;
      const [x, y, z] = fl.pos, xr = x * ca - z * sa, zr = x * sa + z * ca, yp = y - PIVOT_Y, yt = yp * ct - zr * st, zt = yp * st + zr * ct, f = CAM_DIST / (CAM_DIST - zt);
      const fx = cx + xr * f * sxs, fy = cy - yt * f * scale, Rr = fl.R * g * (1 + 0.03 * Math.sin(t * 1.6 + fl.seed)), dim = -0.4 * (1 - clampN((zt + 0.6) / 1.2, 0, 1));
      const pal = fl.pal, npal = pal.length, Rx = Rr * f * sxs, Ry = Rr * f * scale, NP = PETAL_SHADE.length;
      const pg = (t - fl.delay) / BLOOM; // a burst of glitter as each flower opens
      if (INTRO && pg > 0.55 && pg < 1.6) for (let k = 0; k < 5; k++) { if (Math.sin(t * 9 + k * 2.3 + fl.seed) < 0.1) continue;
        const a = fl.seed * 3 + k * 1.26 + t * 1.5, rr = 1.2 + 0.25 * Math.sin(t * 3 + k);
        plot(Math.floor(fx + Math.cos(a) * Rx * rr), Math.floor(fy + Math.sin(a) * Ry * rr), zt + 0.6, "*+\u00b7"[k % 3], [231, 229, 225][k % 3]); }
      if (fl.kind === TULIP) {
        const rx = Rx * 0.8, ry = Ry * 1.35; if (ry < 0.5) continue;
        for (let row = Math.max(0, Math.floor(fy - ry) - 1); row < Math.min(rows, Math.floor(fy + ry) + 2); row++) {
          const dy = (row + 0.5 - fy) / ry, v = (1 - dy) / 2; if (v < 0 || v > 1) continue;
          const hw = 0.62 * Math.sin(Math.PI * 0.5 * Math.min(1, v * 1.5 + 0.05)); if (hw <= 0) continue;
          for (let col = Math.max(0, Math.floor(fx - rx) - 1); col < Math.min(cols, Math.floor(fx + rx) + 2); col++) {
            const dx = (col + 0.5 - fx) / rx; if (Math.abs(dx) > hw) continue; const xn = dx / hw;
            if (v > 0.72 + 0.28 * Math.cos(1.5 * Math.PI * xn) ** 2) continue; const i = row * cols + col; if (zt + 0.03 <= zbuf[i]) continue;
            const seam = Math.abs(Math.abs(xn) - 0.33) < 0.12 && v > 0.3 ? -0.25 : 0, rim = Math.abs(xn) > 0.84 || v < 0.06 ? -0.25 : 0;
            const b = clampN(0.52 - 0.3 * xn + 0.1 * v + seam + rim + dim, 0, 0.999); zbuf[i] = zt + 0.03; chars[i] = PETAL_SHADE[Math.floor(b * NP)]; colors[i] = pal[Math.floor(b * npal)]; } }
        continue;
      }
      const [uxr, uyt, uzt] = rot(fl.u, ca, sa, ct, st), [vxr, vyt, vzt] = rot(fl.v, ca, sa, ct, st), [axr, ayt, azt] = rot(fl.axis, ca, sa, ct, st);
      const m11 = uxr * Rx, m12 = vxr * Rx, m21 = -uyt * Ry, m22 = -vyt * Ry, big = Math.max(Math.abs(m11), Math.abs(m12), Math.abs(m21), Math.abs(m22));
      if (big < 0.55) { const c0 = Math.floor(fx), r0 = Math.floor(fy); if (r0 >= 0 && r0 < rows && c0 >= 0 && c0 < cols && big > 0.05 && zt > zbuf[r0 * cols + c0]) { zbuf[r0 * cols + c0] = zt; chars[r0 * cols + c0] = "o"; colors[r0 * cols + c0] = GREENS[7]; } continue; }
      let det = m11 * m22 - m12 * m21; const thr = 0.55 * big; if (Math.abs(det) < thr) det = det >= 0 ? thr : -thr;
      const inv = 1 / det, ex = Math.hypot(m11, m12), ey = Math.hypot(m21, m22), back = azt < -0.08, bl = 0.2 * (axr * LX + ayt * LY + azt * LZ), kz = Rr * fl.cup * azt;
      const opn = clampN(g, 0, 1), off = (fl.seed + t * 0.3 + (1 - Math.min(g, 1)) * 2.5) * INV_2PI, { kind, cr, base, slope, reach, tone, cpal } = fl, ncp = cpal ? cpal.length : 1;
      for (let row = Math.max(0, Math.floor(fy - ey) - 1); row < Math.min(rows, Math.floor(fy + ey) + 2); row++) {
        const sy = row + 0.5 - fy, shy = (-0.26 * sy) / ey;
        for (let col = Math.max(0, Math.floor(fx - ex) - 1); col < Math.min(cols, Math.floor(fx + ex) + 2); col++) {
          const sx = col + 0.5 - fx, a = (m22 * sx - m12 * sy) * inv, b2 = (m11 * sy - m21 * sx) * inv, s2 = a * a + b2 * b2; if (s2 > 1) continue;
          const i = row * cols + col, zc = zt + Rr * (a * uzt + b2 * vzt) + kz * (1 - s2); if (zc <= zbuf[i]) continue;
          const s = Math.sqrt(s2), u01 = Math.atan2(b2, a) * INV_2PI + off; let ti = Math.floor(mod(u01, 1) * NTAB); if (ti >= NTAB) ti = NTAB - 1;
          const rch = reach[ti] * (0.5 + 0.5 * opn); if (s > rch) continue; const sh = shy - (0.2 * sx) / ex; let ch, color, b;
          if (back) {
            if (s < 0.5) { b = clampN(0.3 + sh + dim * 0.5, 0, 0.999); ch = "%"; color = GREENS[Math.floor(b * GREENS.length)]; }
            else { b = clampN(0.3 + sh + dim - (s > rch - 0.1 ? 0.2 : 0), 0, 0.999); ch = PETAL_SHADE[Math.floor(b * NP)]; color = pal[Math.floor(b * npal)]; }
          } else if (kind === ROSE) {
            const sw = mod(s * 2.4 - u01, 1); b = base + sh + bl + dim;
            if (sw < 0.22) b -= 0.3; else if (sw > 0.82) b += 0.16; if (s < 0.14) b -= 0.22; else if (s > rch - 0.1) b -= 0.28;
            b = clampN(b, 0, 0.999); ch = PETAL_SHADE[Math.floor(b * NP)]; color = pal[Math.floor(b * npal)];
          } else if (s < cr) {
            if (kind === SUN) { const chk = (Math.floor(s * 9) + Math.floor(mod(u01, 1) * 23)) & 1; b = 0.3 + 0.38 * chk + 0.5 * sh + 0.5 * bl + 0.5 * dim; ch = chk ? "@" : "o"; }
            else { b = 0.55 + 1.5 * sh + dim; ch = s < cr * 0.55 ? "@" : "o"; }
            b = clampN(b, 0, 0.999); color = cpal[Math.floor(b * ncp)];
          } else {
            b = base + sh + tone[ti] + bl + dim + slope * (s - 0.5); if (s > rch - 0.1) b -= 0.25;
            b = clampN(b, 0, 0.999); ch = PETAL_SHADE[Math.floor(b * NP)]; color = pal[Math.floor(b * npal)];
          }
          zbuf[i] = zc; chars[i] = ch; colors[i] = color;
        } }
    }

    // stems, leaves, paper, ribbon, tag
    const drawPts = (list) => { const ns = SHADE.length;
      for (const [x, y, z, nx, ny, nz, pal, tone, two, ov, zb] of list) {
        const xr = x * ca - z * sa, zr = x * sa + z * ca, yt = (y - PIVOT_Y) * ct - zr * st, zt = (y - PIVOT_Y) * st + zr * ct, f = CAM_DIST / (CAM_DIST - zt);
        const col = Math.floor(cx + xr * f * sxs), row = Math.floor(cy - yt * f * scale); if (row < 0 || row >= rows || col < 0 || col >= cols) continue;
        const i = row * cols + col, zz = zt + zb; if (zz <= zbuf[i]) continue;
        const nxr = nx * ca - nz * sa, nzr = nx * sa + nz * ca, nyt = ny * ct - nzr * st, nzt = ny * st + nzr * ct; let dot = nxr * LX + nyt * LY + nzt * LZ;
        if (two && dot < 0) dot = -dot * 0.55; const b = clampN(AMBIENT + 0.7 * Math.max(0, dot) + tone, 0, 0.999);
        zbuf[i] = zz; chars[i] = ov || SHADE[Math.floor(b * ns)]; colors[i] = pal[Math.floor(b * pal.length)]; } };
    drawPts(scene.pts); drawPts(dynamicPoints(t, scene.K));

    // sparkles around it
    const show = INTRO ? clampN((t - 4.5) / 2.5, 0, 1) : 1;
    if (show > 0) {
      scene.babies.forEach(([x, y, z, ph], i) => { if (i / scene.babies.length > show) return; const [c, r, zt] = project(x, y, z), star = Math.sin(t * 2 + ph) > 0.6; plot(c, r, zt + 0.02, star ? "*" : "\u00b7", star ? 231 : 255); });
      for (const [x, y, z, ph, sp] of scene.sparkles) { const [c, r, zt] = project(x, y, z), tw = Math.sin(t * sp + ph); if (tw > 0.85) plot(c, r, zt, "*", 231); else if (tw > 0.4) plot(c, r, zt, "+", 225); else if (tw > 0) plot(c, r, zt, "\u00b7", 218); }
      for (const [rad, y0, om, ph] of scene.flies) [["*", 229], ["+", 223], ["\u00b7", 218], ["\u00b7", 175]].forEach(([chh, colr], k) => {
        const a = ph + t * om - k * 0.1 * (om > 0 ? 1 : -1), [c, r, zt] = project(rad * Math.cos(a), y0 + 0.08 * Math.sin(t * 0.9 + ph), rad * Math.sin(a)); plot(c, r, zt + 0.1, chh, colr); });
    }

    // "For Chin <3" appears out of glitter under the bouquet
    const big = []; // the label is drawn larger than the rest
    { const lr = viewRows + 1, c0 = Math.floor((cols - LABEL.length) / 2), glit = "*+x\u00b7o", glc = [231, 225, 229, 218];
      for (let i = 0; i < LABEL.length; i++) {
        const dtc = t - (LABEL_AT + i * 0.14), ch = LABEL[i]; if (ch === " ") continue;
        if (dtc < -0.6) continue;
        if (dtc < 0) { if (Math.sin(t * 17 + i * 3.1) > 0.2) big.push([i, "\u00b7+"[i % 2], 247]); }
        else if (dtc < 0.7) big.push([i, glit[Math.floor(t * 22 + i * 3) % glit.length], glc[Math.floor(t * 14 + i) % glc.length]]);
        else { const sweep = Math.floor(t * 9) % (LABEL.length + 16), pop = Math.sin(t * 3 + i * 1.7) > 0.97 || i === sweep;
          big.push([i, ch, pop ? 231 : LABEL_COLORS[(i + Math.floor(t * 6)) % LABEL_COLORS.length]]); }
      }
      if (t > LABEL_AT - 0.4) for (let k = 0; k < 4; k++) { // loose glitter drifting around the words
        const c = c0 - 3 + Math.floor(Math.random() * (LABEL.length + 6)), r = lr - 1 + Math.floor(Math.random() * 3);
        plot(c, r, 99, "*+\u00b7"[k % 3], glc[k % 4]); } }

    ctx.clearRect(0, 0, w, h);
    const ox = (w - cols * cw) / 2 + cw / 2, oy = (h - rows * lh) / 2 + lh / 2; let last = -1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c, ch = chars[i]; if (ch === " ") continue;
      if (colors[i] !== last) { last = colors[i]; ctx.fillStyle = XT[last]; } ctx.fillText(ch, ox + c * cw, oy + r * lh + lh * 0.05); }
    const lf = font * 1.9, ly = oy + (viewRows + 1) * lh;
    ctx.font = `700 ${lf}px ui-monospace, "SFMono-Regular", Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    for (const [i, gl, col] of big) { ctx.fillStyle = XT[col]; ctx.fillText(gl, w / 2 + (i - (LABEL.length - 1) / 2) * lf * 0.62, ly); }
  };
}

export default function BouquetPopup({ onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const draw = makeRenderer(ref.current), still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, t0 = 0, last = 0, ang = 0;
    const loop = (ms) => {
      raf = requestAnimationFrame(loop);
      if (ms - last < 1000 / FPS) return;
      const dt = last ? Math.min(0.1, (ms - last) / 1000) : 0; last = ms; t0 ||= ms;
      if (!still) ang += SPIN * dt;
      draw(still ? 12 : (ms - t0) / 1000, ang, dt);
    };
    raf = requestAnimationFrame(loop);
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", key); };
  }, []);
  return createPortal(
    <div className="popup" role="dialog" aria-modal="true" aria-label="Your flowers">
      <canvas ref={ref} className="bouquet-canvas" role="img" aria-label="A bouquet of roses, sunflowers, lilies and tulips blooming, with the words For Chin" />
      <div className="popup-bar">
        <p>Picked just for you. I wish I could hand them over in person.</p>
        <button autoFocus onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body
  );
}