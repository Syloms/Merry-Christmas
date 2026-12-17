import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./photobooth.css";

// ✏️ The four poses, in order
const POSES = ["Make half a heart with your hand", "Pucker up under the mistletoe", "Poke your cheeks, silly face", "Smile and point at me"];
// ✏️ Optional "other half" (like the video): put four photos of yourself at public/booth/me-1.jpg … me-4.jpg,
// one per pose. They fill the left half of every frame and the camera fills the right half.
// If the files aren't there, the strip is a normal solo strip.
const HALVES = [1, 2, 3, 4].map((n) => `/booth/me-${n}.jpg`);
// Your photos are portrait (864x1152). Each one fills its half of the frame at full width and is trimmed a little
// top and bottom (centred), which keeps your head and hands in. FOCUS only matters if you swap in wider photos:
// it says where to centre a sideways crop (0 = left edge, 1 = right edge).
const FOCUS = [0.5, 0.5, 0.5, 0.5];
const KEEP = "mistletoe-strip-v1"; // where her finished strip is remembered (on her own device)
const CAPTION = "Under the mistletoe, Christmas 2026";

const MIS = `<path d="M100 0V26" stroke="#c9a24a" stroke-width="2"/><path d="M100 30C80 14 70 32 88 38ZM100 30C120 14 130 32 112 38Z" fill="#c23a4e"/><path d="M98 36L90 54M102 36L110 54" stroke="#c23a4e" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="32" r="5" fill="#a52e40"/><path d="M100 38Q70 50 40 68M100 38Q130 50 160 68M100 38V84" stroke="#4a7a4f" stroke-width="3" fill="none"/><g fill="#5f9a66"><ellipse cx="38" cy="62" rx="8" ry="16" transform="rotate(-50 38 62)"/><ellipse cx="48" cy="76" rx="8" ry="16" transform="rotate(-100 48 76)"/><ellipse cx="162" cy="62" rx="8" ry="16" transform="rotate(50 162 62)"/><ellipse cx="152" cy="76" rx="8" ry="16" transform="rotate(100 152 76)"/><ellipse cx="93" cy="90" rx="8" ry="15" transform="rotate(20 93 90)"/><ellipse cx="107" cy="90" rx="8" ry="15" transform="rotate(-20 107 90)"/></g><g fill="#f7f5ee"><circle cx="100" cy="58" r="4.5"/><circle cx="94" cy="66" r="4.5"/><circle cx="106" cy="66" r="4.5"/><circle cx="74" cy="58" r="4"/><circle cx="126" cy="58" r="4"/></g>`;

const PAPER = "#f5f1e8";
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
  if (half) { g.fillStyle = PAPER; g.fillRect(w - 3, 0, 6, H); }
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

export default function PhotoBooth({ onClose }) {
  const [stage, setStage] = useState("intro"); // intro -> shoot -> print -> done
  const [idx, setIdx] = useState(0);
  const [count, setCount] = useState("");
  const [flash, setFlash] = useState(false);
  const [thumbs, setThumbs] = useState([]);
  const [strip, setStrip] = useState("");
  const [note, setNote] = useState("");
  const [halves, setHalves] = useState(null);
  const [mobile] = useState(() => window.matchMedia("(pointer: coarse)").matches); // phones: cropped halves, side by side
  const tall = mobile || !!halves; // tall halves whenever your photos are in, or on a phone
  const video = useRef(null), stream = useRef(null);

  const stopCam = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };

  useEffect(() => {
    let alive = true;
    try { const kept = localStorage.getItem(KEEP); if (kept) { setStrip(kept); setStage("print"); } } catch { /* storage blocked: she just retakes */ }
    Promise.all(HALVES.map(loadImg)).then((r) => alive && r.every(Boolean) && setHalves(r));
    return () => { alive = false; stopCam(); };
  }, []);

  useEffect(() => { // Escape closes the booth only, not the letter behind it
    const onKey = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const begin = async () => {
    setNote("");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false });
      setThumbs([]); setIdx(0); setStage("shoot");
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
    const keep = () => { try { localStorage.setItem(KEEP, strip); } catch { /* storage blocked: the file is still saved */ } };
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) { // phones: share sheet has "Save Image"
      try { await navigator.share({ files: [file] }); keep(); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); keep();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  return createPortal(
    <div className="pb" role="dialog" aria-modal="true" aria-label="Mistletoe photo booth">
      {stage === "intro" && (
        <div className="pb-intro">
          <span className="pb-star" aria-hidden="true">★</span>
          <h2>4 poses<br />1 mistletoe</h2>
          <p>{halves ? "My half is already inside. Step in and pose with me." : "Step inside. Four shots, black and white, just like a real booth."}</p>
          <div className="pb-btns">
            <button className="pb-btn" autoFocus onClick={begin}>Step inside</button>
            <button className="pb-btn ghost" onClick={onClose}>Close</button>
          </div>
          {note && <p className="pb-note">{note}</p>}
        </div>
      )}

      {stage === "shoot" && (
        <div className="pb-shoot">
          <p className="pb-step">Pose {idx + 1} / {POSES.length}</p>
          <h2 className="pb-pose">{POSES[idx]}</h2>
          <div className={`pb-view${tall ? " tall" : ""}`} style={{ "--hr": cellSize(tall).h / (cellSize(tall).w * (halves ? 2 : 1)), "--n": halves ? 2 : 1 }}>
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