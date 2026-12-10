import { useEffect, type RefObject } from "react";

/* ===== Black hole (Canvas 2D) =====
 * Satuan gambar = radius bayangan (R). Urutan layer meniru Gargantua:
 * bloom -> disk belakang -> bayangan -> photon ring -> busur lensa atas/bawah -> disk depan -> glare.
 * Disk = sheet plasma berlapis + filamen melengkung orbit Kepler + Doppler beaming (sisi kiri lebih terang).
 */
const BH_K = 0.145;
const BH_TILT = (-17 * Math.PI) / 180;
const BH_IN = 1.18;
const BH_OUT = 4.1;
const BH_TRAIL = 0.42;
const BH_LEVELS = 8;
const BH_COLORS = ["255,252,244", "255,224,178", "245,168,96", "198,104,46"];
const BH_STYLES = BH_COLORS.flatMap((c) =>
  Array.from({ length: BH_LEVELS }, (_, i) => `rgba(${c},${(((i + 1) / BH_LEVELS) * 0.78).toFixed(3)})`)
);
const lensTop = (r: number) => 1.12 + (r - BH_IN) * 0.34;
const lensBot = (r: number) => 1.11 + (r - BH_IN) * 0.17;

type Particle = { r: number; a: number; w: number; h: number; b: number; c: number };
type Paths = (Path2D | null)[];

function startBlackHole(canvas: HTMLCanvasElement, anchor: HTMLElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const cosT = Math.cos(BH_TILT);
  const sinT = Math.sin(BH_TILT);
  const TAU = Math.PI * 2;
  let cx = 0;
  let cy = 0;
  let R = 1;
  let lw = 0.01;
  let raf = 0;
  let last = 0;
  let parts: Particle[] = [];
  let diskGlow: HTMLCanvasElement | null = null;
  let topGlow: HTMLCanvasElement | null = null;
  let botGlow: HTMLCanvasElement | null = null;
  let outerGrad: CanvasGradient | null = null;
  let frontBloom: CanvasGradient | null = null;
  let flareGrad: CanvasGradient | null = null;
  let ringGrad: CanvasGradient | null = null;
  const back: Paths = new Array(BH_COLORS.length * BH_LEVELS).fill(null);
  const front: Paths = back.slice();
  const top: Paths = back.slice();
  const bot: Paths = back.slice();

  const makeGlow = (
    rad: number,
    stops: [number, string][],
    vfade: -1 | 0 | 1,
    rightAlpha = 0.56
  ) => {
    const size = Math.max(2, Math.ceil(rad * R * dpr));
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    const half = size / 2;
    const rg = g.createRadialGradient(half, half, 0, half, half, half);
    for (const [o, col] of stops) rg.addColorStop(o, col);
    g.fillStyle = rg;
    g.fillRect(0, 0, size, size);
    g.globalCompositeOperation = "destination-in";
    const lg = g.createLinearGradient(0, 0, size, 0);
    lg.addColorStop(0, "#000");
    lg.addColorStop(0.45, "rgba(0,0,0,.92)");
    lg.addColorStop(1, `rgba(0,0,0,${rightAlpha})`);
    g.fillStyle = lg;
    g.fillRect(0, 0, size, size);
    if (vfade) {
      const vg = g.createLinearGradient(0, vfade < 0 ? 0 : size, 0, half);
      vg.addColorStop(0, "#000");
      vg.addColorStop(0.55, "rgba(0,0,0,.88)");
      vg.addColorStop(0.9, "rgba(0,0,0,.18)");
      vg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = vg;
      g.fillRect(0, 0, size, size);
    }
    return c;
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const S = anchor.offsetWidth;
    cx = anchor.offsetLeft + S / 2;
    cy = anchor.offsetTop + anchor.offsetHeight / 2;
    R = Math.max(1, S * 0.17);
    lw = Math.min(1.85, Math.max(0.85, R * 0.0095)) / R;

    const n = Math.round(Math.min(2000, Math.max(900, S * 2.0)));
    parts = Array.from({ length: n }, () => {
      const u = Math.random();
      const r = BH_IN + (BH_OUT - BH_IN) * u ** 1.55;
      const t = (r - BH_IN) / (BH_OUT - BH_IN);
      const fall = Math.min(1, (r - BH_IN) / 0.1) * (1 - t) ** 1.05;
      return {
        r,
        a: Math.random() * TAU,
        w: -1.55 * r ** -1.5 * (0.9 + Math.random() * 0.2),
        h: (Math.random() + Math.random() + Math.random() - 1.5) * 0.018 * r,
        b: fall * (0.45 + Math.random() * 0.55),
        c: Math.max(0, Math.min(3, Math.floor(t * 3.8 + (Math.random() - 0.5) * 0.75))),
      };
    });

    const qd = 0.7;
    const glowRes = (rad: number) => rad * 2 * qd;
    diskGlow = makeGlow(
      glowRes(BH_OUT),
      [
        [0.275, "rgba(255,250,240,0)"],
        [0.305, "rgba(255,252,244,.95)"],
        [0.355, "rgba(255,240,214,.86)"],
        [0.42, "rgba(255,212,158,.72)"],
        [0.48, "rgba(255,218,162,.74)"],
        [0.57, "rgba(245,172,102,.58)"],
        [0.67, "rgba(225,134,64,.44)"],
        [0.77, "rgba(205,114,52,.32)"],
        [0.88, "rgba(165,78,30,.16)"],
        [1, "rgba(110,42,14,0)"],
      ],
      0,
      0.6
    );
    topGlow = makeGlow(
      glowRes(2.15),
      [
        [0.495, "rgba(255,250,240,0)"],
        [0.53, "rgba(255,250,238,.9)"],
        [0.59, "rgba(255,232,196,.76)"],
        [0.65, "rgba(255,204,148,.58)"],
        [0.71, "rgba(245,186,128,.5)"],
        [0.78, "rgba(225,144,82,.32)"],
        [0.88, "rgba(180,94,42,.14)"],
        [1, "rgba(120,52,20,0)"],
      ],
      -1,
      0.65
    );
    botGlow = makeGlow(
      glowRes(1.62),
      [
        [0.665, "rgba(255,248,236,0)"],
        [0.7, "rgba(255,246,230,.72)"],
        [0.77, "rgba(255,208,152,.46)"],
        [0.86, "rgba(220,132,68,.24)"],
        [0.94, "rgba(165,78,32,.09)"],
        [1, "rgba(120,48,18,0)"],
      ],
      1,
      0.58
    );

    outerGrad = ctx.createRadialGradient(-0.3, -0.05, 0.85, -0.1, 0, 3.8);
    outerGrad.addColorStop(0, "rgba(255,224,182,.38)");
    outerGrad.addColorStop(0.24, "rgba(255,176,108,.22)");
    outerGrad.addColorStop(0.55, "rgba(180,96,48,.09)");
    outerGrad.addColorStop(0.8, "rgba(124,58,237,.05)");
    outerGrad.addColorStop(1, "rgba(0,0,0,0)");

    frontBloom = ctx.createRadialGradient(-0.18, 0, 0, 0, 0, 1);
    frontBloom.addColorStop(0, "rgba(255,252,242,.5)");
    frontBloom.addColorStop(0.38, "rgba(255,236,204,.3)");
    frontBloom.addColorStop(0.7, "rgba(245,172,104,.12)");
    frontBloom.addColorStop(1, "rgba(220,125,55,0)");

    flareGrad = ctx.createRadialGradient(-1.52, 0.14, 0.05, -1.52, 0.14, 1.25);
    flareGrad.addColorStop(0, "rgba(255,252,244,.42)");
    flareGrad.addColorStop(0.32, "rgba(255,224,178,.2)");
    flareGrad.addColorStop(0.68, "rgba(245,165,95,.07)");
    flareGrad.addColorStop(1, "rgba(220,120,55,0)");

    ringGrad = ctx.createLinearGradient(-1.05, -0.25, 1.05, 0.25);
    ringGrad.addColorStop(0, "rgba(255,255,255,1)");
    ringGrad.addColorStop(0.55, "rgba(255,244,226,.92)");
    ringGrad.addColorStop(1, "rgba(255,212,162,.68)");

    if (reduce) draw(0);
  };

  const addCurve = (
    paths: Paths,
    c: number,
    I: number,
    x0: number,
    y0: number,
    xm: number,
    ym: number,
    x1: number,
    y1: number
  ) => {
    if (I < 0.04) return;
    const i = c * BH_LEVELS + Math.min(BH_LEVELS - 1, (I * BH_LEVELS) | 0);
    const p = paths[i] ?? (paths[i] = new Path2D());
    p.moveTo(x0, y0);
    p.quadraticCurveTo(xm, ym, x1, y1);
  };

  const flush = (paths: Paths, glowScale = 3.2) => {
    for (let i = 0; i < paths.length; i++) {
      const p = paths[i];
      if (!p) continue;
      ctx.strokeStyle = BH_STYLES[i];
      if (i % BH_LEVELS >= 2) {
        ctx.lineWidth = lw * glowScale;
        ctx.globalAlpha = 0.2;
        ctx.stroke(p);
      }
      ctx.lineWidth = lw * 1.05;
      ctx.globalAlpha = 0.9;
      ctx.stroke(p);
      paths[i] = null;
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = lw;
  };

  const disk = (y: number) => {
    if (!diskGlow) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-10, y, 20, 10);
    ctx.clip();
    ctx.scale(1, BH_K);
    ctx.drawImage(diskGlow, -BH_OUT, -BH_OUT, BH_OUT * 2, BH_OUT * 2);
    ctx.globalAlpha = 0.35;
    ctx.drawImage(diskGlow, -BH_OUT, -BH_OUT, BH_OUT * 2, BH_OUT * 2);
    ctx.restore();
  };

  const draw = (dt: number) => {
    if (!diskGlow || !topGlow || !botGlow || !outerGrad || !frontBloom || !flareGrad || !ringGrad) return;

    for (const p of parts) {
      p.a += p.w * dt;
      if (p.a < 0) p.a += TAU;
      const a1 = p.a - p.w * BH_TRAIL;
      const am = p.a - p.w * BH_TRAIL * 0.5;
      const c0 = Math.cos(p.a);
      const s0 = Math.sin(p.a);
      const cm = Math.cos(am);
      const sm = Math.sin(am);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const I = p.b * (1.15 - 0.48 * c0);
      const far = s0 < 0;
      addCurve(
        far ? back : front,
        p.c,
        I,
        p.r * c1,
        p.r * s1 * BH_K - p.h,
        p.r * cm,
        p.r * sm * BH_K - p.h,
        p.r * c0,
        p.r * s0 * BH_K - p.h
      );

      const sg = far ? -1 : 1;
      const m0 = Math.pow(Math.max(0, sg * s0), 0.58);
      const mm = Math.pow(Math.max(0, sg * sm), 0.58);
      const m1 = Math.pow(Math.max(0, sg * s1), 0.58);
      const L = far ? lensTop(p.r) : lensBot(p.r);
      const r0 = p.r + (L - p.r) * m0;
      const rm = p.r + (L - p.r) * mm;
      const r1 = p.r + (L - p.r) * m1;
      const k0 = BH_K + (1 - BH_K) * m0;
      const km = BH_K + (1 - BH_K) * mm;
      const k1 = BH_K + (1 - BH_K) * m1;
      addCurve(
        far ? top : bot,
        p.c,
        I * m0 * (far ? 0.85 : 0.48),
        r1 * c1,
        r1 * s1 * k1,
        rm * cm,
        rm * sm * km,
        r0 * c0,
        r0 * s0 * k0
      );
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const s = dpr * R;
    ctx.setTransform(s * cosT, s * sinT, -s * sinT, s * cosT, cx * dpr, cy * dpr);
    ctx.lineCap = "round";
    ctx.lineWidth = lw;

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.arc(-0.1, 0, 3.8, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = "lighter";
    disk(-10);
    flush(back, 2.8);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 1.008, 0, TAU);
    ctx.lineWidth = lw * 5.2;
    ctx.globalAlpha = 0.22;
    ctx.stroke();
    ctx.lineWidth = lw * 1.3;
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.lineWidth = lw;

    ctx.drawImage(topGlow, -2.15, -2.15, 4.3, 4.3);
    ctx.globalAlpha = 0.3;
    ctx.drawImage(topGlow, -2.15, -2.15, 4.3, 4.3);
    ctx.globalAlpha = 1;
    flush(top, 3.2);

    ctx.drawImage(botGlow, -1.62, -1.62, 3.24, 3.24);
    flush(bot, 2.6);

    disk(0);
    ctx.save();
    ctx.translate(-0.35, 0.24);
    ctx.scale(2.85, 0.24);
    ctx.fillStyle = frontBloom;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
    flush(front, 3.5);

    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.arc(-1.52, 0.14, 1.25, 0, TAU);
    ctx.fill();
  };

  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    if (t - last < 33) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    draw(dt);
  };

  const onVisibility = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (!document.hidden && !reduce) raf = requestAnimationFrame(frame);
  };

  resize();
  if (!reduce) raf = requestAnimationFrame(frame);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

export function useBlackHole(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  anchorRef: RefObject<HTMLDivElement | null>
) {
  useEffect(() => {
    if (!canvasRef.current || !anchorRef.current) return;
    return startBlackHole(canvasRef.current, anchorRef.current);
  }, [canvasRef, anchorRef]);
}
