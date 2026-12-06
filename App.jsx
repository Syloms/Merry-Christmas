import { useEffect, useRef, useState } from "react";
import { CAT_COLS, CAT_ROWS } from "./catArt.js";

// ✏️ Edit your Christmas message here
const MESSAGE = {
  title: "Merry Christmas!",
  body: [
    "Wishing you a warm, cozy and joyful Christmas, with good food, good people and plenty of rest.",
    "With love, from me and the cat.",
  ],
};

// Dots of a braille character: [bit mask, column, row]
const DOTS = [[1, 0, 0], [2, 0, 1], [4, 0, 2], [8, 1, 0], [16, 1, 1], [32, 1, 2], [64, 0, 3], [128, 1, 3]];

// Draws the braille art as plain dots on a canvas, so it looks identical on every phone
// (no font needed) and stays sharp on high-density screens.
function CatCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      const cw = width / CAT_COLS, ch = height / CAT_ROWS.length, r = ch * 0.105;
      ctx.beginPath();
      CAT_ROWS.forEach((row, y) => {
        [...row].forEach((c, x) => {
          const bits = c.codePointAt(0) - 0x2800;
          if (bits <= 0) return;
          for (const [mask, dx, dy] of DOTS) {
            if (!(bits & mask)) continue;
            const cx = (x + (dx + 0.5) / 2) * cw, cy = (y + (dy + 0.5) / 4) * ch;
            ctx.moveTo(cx + r, cy);
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
          }
        });
      });
      const g = ctx.createLinearGradient(0, 0, 0, height);
      g.addColorStop(0, "#fff4da");
      g.addColorStop(0.5, "#f8c98a");
      g.addColorStop(1, "#ee8a6b");
      ctx.fillStyle = g;
      ctx.fill();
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
      aria-label="ASCII art of a cat"
    />
  );
}

// ASCII envelope (plain characters only, so it lines up on every device)
const ENVELOPE = String.raw`.________.
|\      /|
| \    / |
|  \@@/  |
|________|`;

// ASCII floor: three rows, each with its own rhythm so it doesn't look tiled
const FLOOR = [
  "_.-~-._".repeat(120),
  ". ' , . ".repeat(100),
  ", . ' . , ".repeat(90),
].join("\n");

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
      <p className={`caption${landed ? " show" : ""}`}>The cat has something for you. Tap the letter.</p>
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
  return <Scene key={run} onReplay={() => setRun((r) => r + 1)} />;
}