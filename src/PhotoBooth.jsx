import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./photobooth.css";

// ✏️ The four poses, in order
const POSES = ["Make half a heart with your hand", "Pucker up under the mistletoe", "Poke your cheeks, silly face", "Smile and point at me"];
// ✏️ Optional "other half" (like the video): put four photos of yourself at public/booth/me-1.jpg … me-4.jpg,
// one per pose. They fill the left half of every frame and the camera fills the right half.
// If the files aren't there, the strip is a normal solo strip.
const HALVES = [1, 2, 3, 4].map((n) => `/booth/me-${n}.jpeg`);
// Your photos are portrait (864x1152). Each one fills its half of the frame at full width and is trimmed a little
// top and bottom (centred), which keeps your head and hands in. FOCUS only matters if you swap in wider photos:
// it says where to centre a sideways crop (0 = left edge, 1 = right edge).
const FOCUS = [0.5, 0.5, 0.5, 0.5];
const KEEP = "mistletoe-strip-v1"; // where her finished strip is remembered (on her own device)
const CAPTION = "Under the mistletoe, Christmas 2026";
// ✏️ Space (in px) between your photo and her camera, on screen and on the printed strip. 0 = touching.
const DIVIDER = 0;

const MIS = `<path d="M100 0V26" stroke="#c9a24a" stroke-width="2"/><path d="M100 30C80 14 70 32 88 38ZM100 30C120 14 130 32 112 38Z" fill="#c23a4e"/><path d="M98 36L90 54M102 36L110 54" stroke="#c23a4e" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="32" r="5" fill="#a52e40"/><path d="M100 38Q70 50 40 68M100 38Q130 50 160 68M100 38V84" stroke="#4a7a4f" stroke-width="3" fill="none"/><g fill="#5f9a66"><ellipse cx="38" cy="62" rx="8" ry="16" transform="rotate(-50 38 62)"/><ellipse cx="48" cy="76" rx="8" ry="16" transform="rotate(-100 48 76)"/><ellipse cx="162" cy="62" rx="8" ry="16" transform="rotate(50 162 62)"/><ellipse cx="152" cy="76" rx="8" ry="16" transform="rotate(100 152 76)"/><ellipse cx="93" cy="90" rx="8" ry="15" transform="rotate(20 93 90)"/><ellipse cx="107" cy="90" rx="8" ry="15" transform="rotate(-20 107 90)"/></g><g fill="#f7f5ee"><circle cx="100" cy="58" r="4.5"/><circle cx="94" cy="66" r="4.5"/><circle cx="106" cy="66" r="4.5"/><circle cx="74" cy="58" r="4"/><circle cx="126" cy="58" r="4"/></g>`;

const PAPER = "#f5f1e8";
const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const TAU = Math.PI * 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

// One half of a frame. Phones, and any booth with your photos in it, use a tall half (432x480) so portrait photos fit.
// A solo strip on a computer keeps the wide webcam shape (633x375).
const cellSize = (tall) => (tall ? { w: 432, h: 480 } : { w: 633, h: 375 });
const frameSize = (tall, half) => { const { w, h } = cellSize(tall); return { W: half ? w * 2 : w, H: h }; };

// Draw src into the box (x, y, w, h), cropped like object-fit: cover. fx picks where the crop sits (0 to 1).
function cover(g, src, sw, sh, x, y, w, h, mirror, fx = 0.5) {
  const k = Math.max(w / sw, h / sh), dw = sw * k, dh = sh * k;
  const ox = Math.min(0, Math.max(w - dw, w / 2 - fx * dw));
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (mirror) { g.translate(x + w, 0); g.scale(-1, 1); g.drawImage(src, (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
  else g.drawImage(src, x + ox, y + (h - dh) / 2, dw, dh);
  g.restore();
}

// The same crop for the live preview (CSS object-position)
function focusPos(im, fx, tall) {
  const { w, h } = cellSize(tall), dw = (im.naturalWidth / im.naturalHeight) * h;
  return dw > w + 1 ? `${Math.min(1, Math.max(0, (fx * dw - w / 2) / (dw - w))) * 100}% 50%` : "50% 50%";
}

// One black and white frame: your photo on the left, the camera on the right (or the camera alone)
function grab(video, half, tall, fx) {
  const { w, h } = cellSize(tall), { W, H } = frameSize(tall, half);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  cover(g, video, video.videoWidth || W, video.videoHeight || H, half ? w : 0, 0, half ? w : W, H, true);
  if (half) cover(g, half, half.naturalWidth, half.naturalHeight, 0, 0, w, h, false, fx);
  const d = g.getImageData(0, 0, W, H), p = d.data;
  for (let i = 0; i < p.length; i += 4) { // grayscale + contrast + a little film grain
    const y = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2] - 128) * 1.18 + 134 + (Math.random() - 0.5) * 14;
    p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, y));
  }
  g.putImageData(d, 0, 0);
  if (half && DIVIDER) { g.fillStyle = PAPER; g.fillRect(w - DIVIDER / 2, 0, DIVIDER, H); }
  return c;
}

// The finished strip: frames stacked on cream paper, a red-and-green mistletoe on top, caption at the bottom
async function buildStrip(frames) {
  const P = 48, G = 24, TOP = 180, FOOT = 120, n = frames.length, fw = frames[0].width, fh = frames[0].height;
  const c = document.createElement("canvas");
  c.width = fw + P * 2; c.height = TOP + n * fh + (n - 1) * G + FOOT;
  const g = c.getContext("2d");
  g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height);
  frames.forEach((f, i) => g.drawImage(f, P, TOP + i * (fh + G)));
  const mis = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="400" height="200">${MIS}</svg>`));
  if (mis) g.drawImage(mis, c.width / 2 - 160, 8, 320, 160);
  g.fillStyle = "#161412"; g.textAlign = "center";
  g.font = '900 42px "Arial Narrow", "Helvetica Neue", Impact, sans-serif';
  g.fillText(CAPTION.toUpperCase(), c.width / 2, c.height - 48);
  return c;
}

// Falling ASCII snow behind the booth, the same snow as the first page
function BoothSnow() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, font = 12, flakes = [], raf = 0, last = 0;
    const GLYPH = [".", "+", "*"]; // far, middle, near
    const draw = (t) => {
      if (!still && t - last < 33) { raf = requestAnimationFrame(draw); return; } // about 30 frames a second
      const dt = Math.min((t - last) / 1000 || 0, 0.05);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff";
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
      const n = Math.min(240, Math.max(70, Math.round((w * h) / 6000)));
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
  return <canvas ref={ref} className="pb-snow" aria-hidden="true" />;
}

// ---------- Hanging ASCII mistletoe ----------
// Made like the trees on the first page: a picture of a sprig is read cell by cell and each cell becomes a character.
// Leaves are letters, the bow is symbols, berries are numbers and the stem is little strokes. Shading picks the character
// (brighter = denser), the berries twinkle like the tree ornaments, and each sprig sways on a string of gold dots.
// <garland-core>
const SPRIG = `<defs>
<g id="pb-leaf"><path d="M0 0C-7 4-9 14-6 24C-4 30 0 31 0 31Z" fill="#74c882" stroke="#2c6a39" stroke-width=".6"/><path d="M0 0C7 4 9 14 6 24C4 30 0 31 0 31Z" fill="#4c9c5b" stroke="#2c6a39" stroke-width=".6"/><path d="M0 2V28" stroke="#2c6a39" stroke-width="1.1" stroke-linecap="round"/></g>
<g id="pb-berry"><circle r="4.6" fill="#fffdf3" stroke="#b9b39b" stroke-width=".9"/><circle cx="-1.5" cy="-1.5" r="1.4" fill="#fff"/></g>
<g id="pb-mistle">
<g fill="none" stroke="#a8bd62" stroke-width="3" stroke-linecap="round"><path d="M60 36V98"/><path d="M60 62Q44 66 30 80"/><path d="M60 62Q76 66 90 80"/><path d="M60 80Q50 90 42 108"/><path d="M60 80Q70 90 78 108"/></g>
<use href="#pb-leaf" transform="translate(30 80) rotate(50)"/><use href="#pb-leaf" transform="translate(30 80) rotate(92)"/>
<use href="#pb-leaf" transform="translate(90 80) rotate(-50)"/><use href="#pb-leaf" transform="translate(90 80) rotate(-92)"/>
<use href="#pb-leaf" transform="translate(42 108) rotate(18)"/><use href="#pb-leaf" transform="translate(42 108) rotate(62)"/>
<use href="#pb-leaf" transform="translate(78 108) rotate(-18)"/><use href="#pb-leaf" transform="translate(78 108) rotate(-62)"/>
<use href="#pb-leaf" transform="translate(60 98) rotate(14)"/><use href="#pb-leaf" transform="translate(60 98) rotate(-14)"/>
<use href="#pb-berry" x="55" y="70"/><use href="#pb-berry" x="65" y="70"/><use href="#pb-berry" x="60" y="76"/>
<use href="#pb-berry" x="54" y="88"/><use href="#pb-berry" x="66" y="88"/><use href="#pb-berry" x="60" y="94"/>
<use href="#pb-berry" x="36" y="87"/><use href="#pb-berry" x="84" y="87"/>
<g stroke="#7d1426" stroke-width=".8" fill="#c8283e">
<path d="M57 32C52 42 46 52 40 60L51 55L57 62C58 52 60 42 60 34Z"/><path d="M63 32C68 42 74 52 80 60L69 55L63 62C62 52 60 42 60 34Z"/>
<path d="M60 30C44 11 20 15 24 31C27 43 48 40 60 30Z"/><path d="M60 30C76 11 100 15 96 31C93 43 72 40 60 30Z"/>
</g>
<g fill="none" stroke="#ea5a72" stroke-width="1.8" stroke-linecap="round"><path d="M57 28C46 17 33 19 31 27"/><path d="M63 28C74 17 87 19 89 27"/></g>
<ellipse cx="60" cy="31" rx="6.5" ry="5.5" fill="#a81f33" stroke="#7d1426" stroke-width=".8"/><path d="M56 29Q60 27 64 29" stroke="#ea5a72" stroke-width="1.2" fill="none" stroke-linecap="round"/>
</g>
</defs>`;
const GREEN_C = ["#1f7a3a", "#2a9a48", "#35b85a", "#55d070", "#8ae89a"];
const RED_C = ["#a3182a", "#c8283e", "#e8394f", "#ff5d73", "#ff9aa8"];
const STEM_C = ["#7d8c3c", "#a8bd62", "#c8d880"];
const GOLD_C = "#e8c766";
const GREEN_CH = "cvyVAEWM", RED_CH = "-=+x%#&@", STEM_CH = "!ilI|";
const SPRITE_COLS = 38, SPRITE_ROWS = 23;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const noise = (c, r) => { const v = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453; return v - Math.floor(v); };

// Turn the sprig picture into characters. Returns the still part (leaves, bow, stem) as one picture,
// plus the berry cells, which are redrawn every frame so they can twinkle.
async function bakeSprig(font, dpr) {
  const g0 = document.createElement("canvas").getContext("2d");
  g0.font = `700 ${font}px ${MONO}`;
  const cw = g0.measureText("M").width, ch = font, W = SPRITE_COLS * cw, H = SPRITE_ROWS * ch;
  const img = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 14 132 132" width="264" height="264">${SPRIG}<use href="#pb-mistle"/></svg>`));
  if (!img) return null;
  const SX = 12, SY = 20; // sample pixels per character cell (a cell is 0.6 as wide as it is tall)
  const sc = document.createElement("canvas");
  sc.width = SPRITE_COLS * SX; sc.height = SPRITE_ROWS * SY;
  const sg = sc.getContext("2d", { willReadFrequently: true });
  sg.drawImage(img, 0, 0, sc.width, sc.height);
  const px = sg.getImageData(0, 0, sc.width, sc.height).data;
  const pic = document.createElement("canvas");
  pic.width = Math.round(W * dpr); pic.height = Math.round(H * dpr);
  const g = pic.getContext("2d");
  g.scale(dpr, dpr);
  g.font = `700 ${font}px ${MONO}`; g.textAlign = "center"; g.textBaseline = "middle";
  const berries = [];
  const pick = (chars, pal, b, cov, n) => {
    b = clamp((cov < 0.6 ? b * 0.7 : b) + n * 0.2, 0, 0.999); // soft edges get lighter characters, plus a little grain
    return [chars[(b * chars.length) | 0], pal[(b * pal.length) | 0]];
  };
  for (let r = 0; r < SPRITE_ROWS; r++) {
    for (let c = 0; c < SPRITE_COLS; c++) {
      let a = 0, R = 0, G = 0, B = 0;
      for (let y = 0; y < SY; y++) {
        let i = ((r * SY + y) * sc.width + c * SX) * 4;
        for (let x = 0; x < SX; x++, i += 4) { const al = px[i + 3]; a += al; R += px[i] * al; G += px[i + 1] * al; B += px[i + 2] * al; }
      }
      const cov = a / (255 * SX * SY);
      if (cov < 0.3) continue;
      R /= a; G /= a; B /= a;
      const lum = 0.299 * R + 0.587 * G + 0.114 * B, n = noise(c, r) - 0.5, X = (c + 0.5) * cw, Y = (r + 0.5) * ch;
      if (R > 140 && G > 140 && B > 115 && Math.abs(R - G) < 26) { berries.push({ x: X, y: Y, ph: noise(c + 9, r) * TAU, sp: 1.5 + noise(c, r + 9) * 2.5 }); continue; }
      const [chr, col] = R > G + 40 && R > B + 25 ? pick(RED_CH, RED_C, (lum - 50) / 90, cov, n)
        : G - R < 45 && R > 110 ? pick(STEM_CH, STEM_C, (lum - 130) / 60, cov, n)
        : pick(GREEN_CH, GREEN_C, (lum - 70) / 105, cov, n);
      g.fillStyle = col; g.fillText(chr, X, Y);
    }
  }
  return { pic, berries, W, H, ch };
}
// </garland-core>

const SPRIG_SIZES = [1, 0.82, 0.68]; // big, medium, small sprigs

// A row of mistletoe hanging from the top edge of the screen
function Garland() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true, raf = 0, timer = 0, lastDraw = 0, lastW = 0, st = null;

    const draw = (ms) => {
      if (!st) return;
      const t = ms / 1000;
      ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      ctx.clearRect(0, 0, st.w, st.h);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const m of st.sprigs) {
        const spr = st.sprites[m.k];
        ctx.save();
        ctx.translate(m.x, 0);
        ctx.rotate(still ? 0 : Math.sin(t * m.sp + m.ph) * 0.05); // sway from the top of the string
        ctx.font = `700 ${spr.ch}px ${MONO}`;
        ctx.fillStyle = GOLD_C;
        for (let y = spr.ch * 0.5; y < m.len + 2; y += spr.ch * 0.85) ctx.fillText("|", 0, y);
        ctx.drawImage(spr.pic, -spr.W / 2, m.len, spr.W, spr.H);
        for (const b of spr.berries) {
          const tw = 0.5 + 0.5 * Math.sin(t * b.sp + b.ph);
          let chr, col;
          if (still) { chr = "0"; col = "#e8e4d2"; }
          else if (tw > 0.9) { chr = "O"; col = "#ffffff"; }
          else if (tw > 0.3) { chr = "0"; col = "#e8e4d2"; }
          else { chr = "o"; col = "#b5b09a"; }
          ctx.fillStyle = col;
          ctx.fillText(chr, b.x - spr.W / 2, m.len + b.y);
        }
        ctx.restore();
      }
    };

    const loop = (ms) => {
      raf = requestAnimationFrame(loop);
      if (ms - lastDraw < (lastW < 600 ? 50 : 41)) return; // 24 frames a second, 20 on phones
      lastDraw = ms;
      draw(ms);
    };

    const setup = async () => {
      const w = canvas.clientWidth;
      if (!w) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2), font = clamp(w / 170, 5.5, 8.5);
      const sprites = await Promise.all(SPRIG_SIZES.map((k) => bakeSprig(font * k, dpr)));
      if (!alive || sprites.some((x) => !x)) return;
      const step = sprites[0].W * 0.8, n = Math.ceil(w / step) + 1, lens = [4, 26, 10, 36, 16, 30, 8];
      const sprigs = Array.from({ length: n }, (_, i) => ({
        x: (i + 0.5) * step - (n * step - w) / 2 + (noise(i, 3) - 0.5) * step * 0.25,
        k: [0, 1, 0, 2, 1, 2, 0, 1][i % 8],
        len: lens[i % 7] * (font / 7.5),
        ph: noise(i, 5) * TAU, sp: 1.1 + noise(i, 7) * 0.9,
      }));
      const h = Math.ceil(Math.max(...sprigs.map((m) => m.len + sprites[m.k].H)) + 4);
      canvas.style.height = `${h}px`;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      st = { w, h, dpr, sprites, sprigs };
      lastW = w;
      if (still) draw(2000);
    };

    setup();
    if (!still) raf = requestAnimationFrame(loop);
    const onResize = () => { clearTimeout(timer); timer = setTimeout(() => { if (canvas.clientWidth !== lastW) setup(); }, 150); };
    window.addEventListener("resize", onResize);
    return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); window.removeEventListener("resize", onResize); };
  }, []);
  return <canvas ref={ref} className="pb-garland" aria-hidden="true" />;
}

export default function PhotoBooth({ onClose }) {
  const [stage, setStage] = useState("intro"); // intro -> shoot -> print -> done
  const [idx, setIdx] = useState(0);
  const [count, setCount] = useState("");
  const [flash, setFlash] = useState(false);
  const [thumbs, setThumbs] = useState([]);
  const [strip, setStrip] = useState("");
  const [note, setNote] = useState("");
  const [halves, setHalves] = useState(null);
  const [last, setLast] = useState(""); // the strip from her previous session, offered but never loaded by itself
  const [mobile] = useState(() => window.matchMedia("(pointer: coarse)").matches); // phones: cropped halves, side by side
  const tall = mobile || !!halves; // tall halves whenever your photos are in, or on a phone
  const video = useRef(null), stream = useRef(null);

  const stopCam = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };

  useEffect(() => {
    let alive = true;
    try { const kept = localStorage.getItem(KEEP); if (kept) setLast(kept); } catch { /* storage blocked: nothing to offer */ }
    Promise.all(HALVES.map(loadImg)).then((r) => alive && r.every(Boolean) && setHalves(r));
    return () => { alive = false; stopCam(); };
  }, []);

  useEffect(() => { // Escape closes the booth only, not the letter behind it
    const onKey = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  // A new session wipes the right side: old camera stream, old shots, countdown, flash and finished strip
  const begin = async () => {
    stopCam();
    setNote("");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false });
      setThumbs([]); setIdx(0); setCount(""); setFlash(false); setStrip(""); setStage("shoot");
    } catch {
      setNote("The camera isn’t available. Allow camera access in your browser, then try again.");
    }
  };

  // The shoot: show the pose, count 3-2-1, flash, grab the frame. Four times, then print the strip.
  useEffect(() => {
    if (stage !== "shoot") return;
    let alive = true;
    (async () => {
      const v = video.current;
      try { v.srcObject = stream.current; await v.play(); } catch { /* the countdown still runs */ }
      const frames = [];
      for (let i = 0; i < POSES.length; i++) {
        setIdx(i);
        await sleep(i ? 1500 : 2200);
        for (let n = 3; n > 0; n--) { if (!alive) return; setCount(n); await sleep(850); }
        if (!alive) return;
        setCount(""); setFlash(true); setTimeout(() => setFlash(false), 350);
        frames.push(grab(v, halves && halves[i], tall, FOCUS[i]));
        setThumbs(frames.map((f) => f.toDataURL("image/jpeg", 0.6)));
        await sleep(450);
      }
      const c = await buildStrip(frames);
      if (!alive) return;
      const url = c.toDataURL("image/jpeg", 0.88);
      stopCam(); setStrip(url);
      setStage("print");
    })();
    return () => { alive = false; };
  }, [stage]);

  useEffect(() => { // the strip slides out for a few seconds, then the buttons appear
    if (stage !== "print") return;
    const t = setTimeout(() => setStage("done"), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 4300);
    return () => clearTimeout(t);
  }, [stage]);

  const save = async () => {
    const blob = await (await fetch(strip)).blob();
    const file = new File([blob], "mistletoe-strip.jpg", { type: "image/jpeg" });
    const keep = () => { try { localStorage.setItem(KEEP, strip); setLast(strip); } catch { /* storage blocked: the file is still saved */ } };
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) { // phones: share sheet has "Save Image"
      try { await navigator.share({ files: [file] }); keep(); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); keep();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  return createPortal(
    <div className="pb" role="dialog" aria-modal="true" aria-label="Mistletoe photo booth">
      <BoothSnow />
      <Garland />
      {stage === "intro" && (
        <div className="pb-intro">
          <span className="pb-star" aria-hidden="true">★</span>
          <h2>4 poses<br />1 mistletoe</h2>
          <p>{halves ? "My half is already inside. Step in and pose with me." : "Step inside. Four shots, black and white, just like a real booth."}</p>
          <div className="pb-btns">
            <button className="pb-btn" autoFocus onClick={begin}>Step inside</button>
            <button className="pb-btn ghost" onClick={onClose}>Close</button>
          </div>
          {last && <button className="pb-link" onClick={() => { setStrip(last); setStage("print"); }}>See my last strip</button>}
          {note && <p className="pb-note">{note}</p>}
        </div>
      )}

      {stage === "shoot" && (
        <div className="pb-shoot">
          <p className="pb-step">Pose {idx + 1} / {POSES.length}</p>
          <h2 className="pb-pose">{POSES[idx]}</h2>
          <div className={`pb-view${tall ? " tall" : ""}`} style={{ "--hr": cellSize(tall).h / (cellSize(tall).w * (halves ? 2 : 1)), "--n": halves ? 2 : 1, "--gap": `${DIVIDER}px` }}>
            {halves && <img src={halves[idx].src} alt="" style={{ objectPosition: focusPos(halves[idx], FOCUS[idx], tall) }} />}
            <video ref={video} playsInline muted />
            <svg className="pb-mis" viewBox="0 0 200 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MIS }} />
            <div className="pb-count" aria-live="polite">{count}</div>
            {flash && <div className="pb-flash" />}
          </div>
          <div className="pb-thumbs" style={{ "--tw": mobile ? "5.2rem" : "6.4rem", "--ta": `${frameSize(tall, !!halves).W} / ${frameSize(tall, !!halves).H}` }}>
            {POSES.map((p, i) => <span key={p} className={i === idx ? "on" : ""}>{thumbs[i] && <img src={thumbs[i]} alt="" />}</span>)}
          </div>
        </div>
      )}

      {(stage === "print" || stage === "done") && (
        <div className={`pb-out${tall ? " tall" : ""}`}>
          <div className="pb-rail">
            <div className="pb-slot" />
            <div className="pb-win"><img className="pb-strip" src={strip} alt="Your four-pose photo strip under the mistletoe" /></div>
            <div className="pb-tray" />
          </div>
          <div className={`pb-side${stage === "done" ? " show" : ""}`}>
            <h2>Fresh<br />from the<br />booth</h2>
            <button className="pb-btn" onClick={save}>Save this strip</button>
            <button className="pb-btn ghost" onClick={onClose}>Close</button>
            <button className="pb-link" onClick={begin}>Take it again</button>
            {note && <p className="pb-note">{note}</p>}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}