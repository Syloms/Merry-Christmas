// Web port of christmas_tree.py: rendered offscreen with WebGL2
import { useEffect, useRef, useState } from "react";
import { POINT_VERTEX, POINT_FRAGMENT } from "./treeShaders.js";

const TAU = Math.PI * 2, END = 16.5; // seconds until the tree is built
const GLYPHS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/\\|:;.,*+@#%&=-'^`<>~";
const [GROUND, NEEDLE, METAL, LIGHT, STAR, SNOW, PARCEL, TRUNK, WIRE, RIBBON, BOW, SEED, EMBER, GLINT, TRAIL] = Array(15).keys();
const GOLD = [1, 0.72, 0.31], RUBY = [0.85, 0.16, 0.23], SILVER = [0.74, 0.86, 0.91];
const mul = (v, k) => v.map((a) => a * k);
const add = (...v) => [0, 1, 2].map((i) => v.reduce((s, a) => s + a[i], 0));
const ring = (r, y, a) => [r * Math.cos(a), y, r * Math.sin(a)];

function compose() {
  let s = 251225;
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const uni = (a, b) => a + (b - a) * rnd();
  const normal = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(TAU * rnd());
  const points = [], halos = [];
  const dot = (p, c, size, abc, kind, { phase = uni(0, TAU), n = [0, 1, 0], cue = [0, 1, 0], at = [0, 0, 0] } = {}) =>
    points.push([...p, ...c, size, GLYPHS.indexOf(abc[(rnd() * abc.length) | 0]), kind, phase, ...n, ...cue, ...at]);
  const halo = (p, c, size, kind, phase, cue, at = [0, 0, 0]) => halos.push([...p, ...c, size, 0, kind, phase, 0, 1, 0, ...cue, ...at]);

  const bauble = (tip, radius, tint) => {
    const cue = [9 + uni(0, 1.68), uni(0.82, 1.21), uni(0, TAU)];
    const center = add(tip, [0, -radius - 0.065, 0]);
    for (const d of [0.01, 0.038, 0.065]) dot(add(tip, [0, -d, 0]), GOLD, 0.048, "|", METAL, { cue, at: tip });
    const count = Math.max(28, Math.round(5100 * radius ** 2));
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count, n = ring(Math.sqrt(1 - y * y), y, i * 2.4);
      dot(add(center, mul(n, radius)), mul(tint, Math.abs(y + 0.1) < 0.13 ? 0.86 : 1), radius * 0.86, "o8@%s03", METAL, { n, cue, at: tip });
    }
    halo(tip, GOLD, 0.44, GLINT, 0, cue, tip);
  };

  // trunk
  for (let y = 0.06; y < 5.79; y += 0.045)
    for (let k = 0; k < 7; k++) dot(ring(0.1 * (1 - y / 6), y, (k * TAU) / 7), [0.32, 0.2, 0.11], 0.12, "Il1|", TRUNK, { cue: [2 + y * 0.53, 0.32, 0] });
  // branches
  for (let tier = 0; tier < 15; tier++) {
    const h = 1 - (1 - tier / 14.8) ** 1.33, count = Math.round(15 - 9 * h);
    for (let b = 0; b < count; b++) {
      const angle = (TAU * (b + uni(-0.15, 0.15))) / count + tier * 2.4;
      const out = ring(1, 0, angle), side = [-out[2], 0, out[0]];
      const len = 1.94 * (1 - h) ** 0.82 * uni(0.88, 1.1), root = [0, 1.12 + h * 4.65 + uni(-0.09, 0.09), 0];
      const bend = uni(-0.12, 0.12), tint = uni(0.79, 1.12), pairs = Math.max(4, Math.round(len * 7.5));
      const spine = (t) => add(root, mul(add(mul(out, t), mul(side, bend * t * t)), len),
        [0, len * (0.3 * t ** 4 - 0.44 * t + 0.1 * Math.sin(t * Math.PI)), 0]);
      for (let k = 0; k < pairs; k++) {
        const t = (k + 0.7) / pairs, base = spine(t);
        for (const sign of [-1, 1]) {
          const span = len * (0.09 + 0.23 * Math.sin(Math.PI * t)) * (1 - 0.65 * t) * uni(0.75, 1.18);
          const sprig = mul(add(mul(side, sign), mul(out, 0.81)), span), steps = Math.max(3, Math.round(span * 20));
          for (let m = 0; m < steps; m++) {
            const u = (m + rnd() * 0.55) / steps;
            const p = add(base, mul(sprig, u), [normal() * 0.019, normal() * 0.019, normal() * 0.019]);
            p[1] += span * (0.52 * u * u - 0.64 * Math.sin(u * Math.PI)) + 0.066 * Math.sin(u * 2.2) * (1 - t);
            const f = (0.26 * t + 0.65 * u * u) * uni(0.75, 1.1);
            dot(p, mul([0.055 + 0.36 * f, 0.34 + 0.49 * f, 0.205 + 0.37 * f], tint), uni(0.094, 0.142), "vYrkfj71xil/\\|<>", NEEDLE,
              { n: add(mul(out, 0.8), mul(side, sign * 0.2)), cue: [2.47 + 2.46 * h + 0.41 * t + 0.1 * u, 0.51 + 0.1 * t, rnd()], at: root });
          }
        }
      }
      if ((b + tier) % 3 === 0 && h < 0.915) {
        const pick = rnd();
        bauble(spine(uni(0.94, 1.06)), uni(0.093, 0.145) * (1 - h * 0.42), pick < 0.49 ? RUBY : pick < 0.81 ? GOLD : SILVER);
      }
    }
  }
  // garland and lights
  for (let i = 0; i < 1450; i++) {
    const t = i / 1449, a = TAU * (4.72 * t + 0.08), drape = Math.sin(3.5 * a + 0.4) ** 2;
    const p = ring(1.87 * (1 - t * 0.94) ** 0.84 * (1 - 0.055 * drape), 0.76 + 4.78 * t - (0.07 + 0.15 * (1 - t)) * drape, a);
    dot(p, [0.55, 0.38, 0.16], 0.054, "o:~", WIRE, { cue: [6 + 2.73 * t, 0.22, t] });
    if (i % 9) continue;
    const c = [GOLD, [1, 0.87, 0.58], GOLD, [1, 0.53, 0.23]][(i / 9) % 4], phase = uni(0, TAU), cue = [6.07 + 2.73 * t, 0.2, t];
    dot(p, c, 0.12, "+*o", LIGHT, { phase, cue });
    halo(p, c, 0.31, LIGHT, phase, cue);
    dot(p, c, 0.1, "*", TRAIL, { phase, cue: [6.01 + 2.73 * t, 0.23, t] });
  }
  // star
  const top = [0, 6.04, 0];
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * TAU) / 10, r = i % 2 ? 0.174 : 0.405;
    return [r * Math.cos(a), r * Math.sin(a), 0];
  });
  rim.forEach((left, i) => {
    const right = rim[(i + 1) % 10];
    for (let row = 1; row < 15; row++) {
      const u = row / 14, n = Math.max(2, Math.round(row * 0.62));
      for (let k = 0; k < n; k++) {
        const v = k / (n - 1), seed = rnd(), cue = [14 + 0.31 * u + 0.19 * seed, 0.85 + 0.06 * seed, seed];
        const p = add(top, [0, 0, 0.115 * (1 - u)], mul(left, u * (1 - v)), mul(right, u * v));
        dot(p, i % 2 ? [0.82, 0.48, 0.18] : [1, 0.83, 0.47], 0.084, "*+x7/", STAR, { phase: i, cue });
        if ([4, 9, 13].includes(row) && !k) halo(p, GOLD, 0.37, STAR, i, cue);
      }
    }
  });
  halo(top, GOLD, 1.34, STAR, 0, [15, 0.36, -1]);
  // gifts
  [[-1.22, 0.68, 0.78, 0.45, 0.61, 0.24, RUBY, GOLD], [-1.63, 0.36, 0.49, 0.69, 0.44, -0.16, [0.85, 0.77, 0.62], RUBY],
    [0.97, 0.89, 0.78, 0.52, 0.59, -0.3, [0.57, 0.23, 0.27], GOLD], [1.59, 0.53, 0.45, 0.36, 0.42, 0.17, mul(GOLD, 0.75), RUBY],
    [0.11, 1.29, 0.49, 0.31, 0.44, 0.16, [0.09, 0.37, 0.25], SILVER], [0.03, -1.08, 0.76, 0.5, 0.55, -0.3, RUBY, GOLD]]
    .forEach(([x, z, w, h, d, yaw, paper, ribbon], g) => {
      const size = [w, h, d], start = 11 + g * 0.18, at = [x, 0, z], c = Math.cos(yaw), sn = Math.sin(yaw);
      const place = ([u, v, q]) => [x + c * u + sn * q, v + 0.018, z - sn * u + c * q];
      for (const [axis, sign] of [[0, -1], [0, 1], [1, 1], [2, -1], [2, 1]]) {
        const [a, b] = [0, 1, 2].filter((v) => v !== axis), na = Math.ceil(size[a] / 0.032), nb = Math.ceil(size[b] / 0.038);
        for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
          const l = [0, 0, 0];
          l[axis] = 0.5 * sign; l[a] = i / na - 0.5; l[b] = j / nb - 0.5;
          const band = Math.abs(l[0]) < 0.092 || Math.abs(l[2]) < 0.092, shade = [0.69, 1.14, 0.92][axis];
          l[1] += 0.5;
          const p = place(l.map((v, k) => v * size[k]));
          dot(p, mul(paper, shade), 0.075, "#o:", PARCEL, { cue: [start + 0.37 * l[1], 0.38, yaw], at });
          if (band) dot(p, mul(ribbon, shade), 0.08, "|H=", RIBBON, { cue: [start + 0.8 + 0.5 * l[1], 0.29, yaw], at });
        }
      }
      for (const sign of [-1, 1]) for (let k = 0; k < 30; k++) {
        const a = (k * TAU) / 29, u = sign * w * 0.12 * (1 - Math.cos(a));
        dot(place([u, h + w * (0.09 * (1 - Math.cos(a)) + 0.065 * Math.sin(a)), 0.36 * u]), ribbon, 0.065, "o%&", BOW,
          { cue: [start + 1.66 + (0.2 * a) / TAU, 0.24, yaw], at: [x, h, z] });
      }
    });
  // snowy ground, falling snow, opening sparks, final embers
  for (let i = 0; i < 4400; i++) {
    const x = normal() * 1.77, z = normal() * 1.27;
    dot([x, -0.028, z], mul(SILVER, uni(0.13, 0.55) * Math.exp(-0.15 * (x * x + z * z))), uni(0.043, 0.095), ".,:-`'", GROUND);
  }
  for (let i = 0; i < 1450; i++) dot([uni(-14, 14), uni(-2, 10), uni(-10, 5)], mul(SILVER, uni(0.24, 0.87)), uni(0.041, 0.12), ".*+'x", SNOW);
  for (let i = 0; i < 136; i++) {
    const seed = rnd(), p = ring(0.98 + 0.85 * seed, 0.27 + 0.65 * seed, ((i % 4) * TAU) / 4 + 0.42 * seed);
    const c = i % 4 === 2 ? [0.42, 0.81, 0.53] : GOLD, cue = [-0.1 + (1.02 * i) / 135, 1.02 + 0.21 * seed, seed];
    dot(p, c, 0.1 + 0.055 * seed, "+*v1:x", SEED, { cue });
    if (i % 8 === 0) halo(p, c, 0.31, SEED, 0, cue);
  }
  for (let i = 0; i < 38; i++) {
    const level = uni(0.1, 5.8), a = i * 2.4;
    dot(ring(2 * (1 - level / 6) + uni(0.3, 0.8), level, a), GOLD, 0.088, ".*+:", EMBER, { cue: [15.6 + i * 0.025, 0.95, a] });
  }
  return [points, halos];
}

function start(screen) {
  const canvas = document.createElement("canvas"); // offscreen 3D tree
  const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); return null; }
    return p;
  };
  const main = program(POINT_VERTEX, POINT_FRAGMENT);
  if (!main) return null;

  const sheet = document.createElement("canvas");
  sheet.width = 1024; sheet.height = 384;
  const g = sheet.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 384);
  g.fillStyle = "#fff"; g.font = "700 54px ui-monospace, Menlo, Consolas, monospace"; g.textAlign = "center"; g.textBaseline = "middle";
  [...GLYPHS].forEach((c, i) => g.fillText(c, ((i % 16) + 0.5) * 64, (((i / 16) | 0) + 0.5) * 64));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  gl.generateMipmap(gl.TEXTURE_2D);

  const layout = [["position", 3], ["pigment", 3], ["size", 1], ["glyph", 1], ["material", 1], ["phase", 1], ["normal", 3], ["cue", 3], ["anchor", 3]];
  // the site has its own falling snow, so the script's snow points are left out
  const clouds = compose().map((c) => c.filter((p) => p[8] !== SNOW)).map((cloud) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cloud.flat()), gl.STATIC_DRAW);
    let offset = 0;
    for (const [name, n] of layout) {
      const loc = gl.getAttribLocation(main, name);
      if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 76, offset); }
      offset += n * 4;
    }
    return { vao, count: cloud.length };
  });
  const out = screen.getContext("2d");

  return (time) => {
    const w = screen.clientWidth, h = screen.clientHeight;
    if (!w || !h) return;
    // 1. draw the 3D tree
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    let q = Math.min(1, Math.max(0, (time - 0.8) / 5.2));
    q = q ** 3 * (10 + q * (6 * q - 15));
    gl.viewport(0, 0, W, H);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    gl.useProgram(main);
    gl.uniform2f(gl.getUniformLocation(main, "viewport"), W, H);
    gl.uniform2f(gl.getUniformLocation(main, "framing"), 1.88 + 1.16 * q, 0.79 + 0.21 * q);
    gl.uniform1f(gl.getUniformLocation(main, "time"), time);
    clouds.forEach(({ vao, count }, halo) => { // the tree, then its glows
      gl.depthMask(!halo);
      gl.depthFunc(halo ? gl.LEQUAL : gl.LESS);
      gl.blendFuncSeparate(gl.SRC_ALPHA, halo ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(gl.getUniformLocation(main, "halos"), halo);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.POINTS, 0, count);
    });

    // 2. shrink it to one pixel per character, with the same character size as the forest
    const font = Math.max(9, Math.min(15, Math.round(Math.min(window.innerWidth / 70, window.innerHeight / 45))));
    screen.width = W; screen.height = H;
    out.setTransform(dpr, 0, 0, dpr, 0, 0);
    out.drawImage(canvas, 0, 0, w, h); // the original design
  };
}

// The big tree: builds alone in the middle, then moves to the right of the cat
export default function TreeIntro({ built, onBuilt }) {
  const ref = useRef(null);
  const skipped = useRef(built);
  skipped.current = built;

  useEffect(() => {
    const draw = start(ref.current);
    if (!draw) { onBuilt(); return; }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = skipped.current || still ? END : 0; // replay: already built
    let raf = 0, t0 = 0, last = 0, told = false;
    const loop = (ms) => {
      raf = requestAnimationFrame(loop);
      if (ms - last < 41) return;
      last = ms;
      t0 ||= ms;
      let t = from + (ms - t0) / 1000;
      if (skipped.current && t < END) { t0 = ms - (END - from) * 1000; t = END; }
      draw(still ? END : t);
      if (t >= END && !told) { told = true; onBuilt(); }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className={`hero${built ? " docked" : ""}`} role="img" aria-label="A decorated ASCII Christmas tree" />;
}