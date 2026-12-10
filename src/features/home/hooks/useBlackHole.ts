import { useEffect, type RefObject } from "react";
import type { HomeLagMode } from "@/types/settings";

/* ===== Black hole (Canvas 2D — Interaktif 3D di Mode Normal) =====
 * Satuan gambar = radius bayangan (R). Urutan layer meniru Gargantua:
 * bloom -> disk belakang -> bayangan -> photon ring -> busur lensa atas/bawah -> disk depan -> glare.
 * Di mode Normal (lagMode === "off"), user bisa menahan & menggeser black hole untuk memutarnya 3D
 * (pitch elevasi dari bawah -> samping -> atas, roll tilt, dan orbit azimuth), serta klik 2x untuk reset.
 */
const DEFAULT_PITCH = Math.asin(0.145);
const DEFAULT_TILT = (-17 * Math.PI) / 180;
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
const MAX_PITCH = (82 * Math.PI) / 180;

type Particle = { r: number; a: number; w: number; h: number; b: number; c: number };
type Paths = (Path2D | null)[];

function startBlackHole(
  canvas: HTMLCanvasElement,
  anchor: HTMLElement,
  lagMode: HomeLagMode,
  onDraggingChange?: (dragging: boolean) => void
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const reduce =
    lagMode === "ultra" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const balanced = lagMode === "balanced";
  const interactive = lagMode === "off" && !reduce;
  // ~30fps pada mode Normal agar tetap hemat GPU/RAM
  const frameInterval = balanced ? 72 : 33;
  const glowThreshold = balanced ? 5 : 2;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

  // State orientasi 3D kamera (target + current untuk redaman halus / inersia)
  let targetPitch = DEFAULT_PITCH;
  let curPitch = DEFAULT_PITCH;
  let targetTilt = DEFAULT_TILT;
  let curTilt = DEFAULT_TILT;
  let targetYaw = 0;
  let curYaw = 0;
  let dragging = false;
  let activePointerId: number | null = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let velPitch = 0;
  let velYaw = 0;
  let velTilt = 0;

  const isInsideHitZone = (clientX: number, clientY: number): boolean => {
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const dx = px - cx;
    const dy = py - cy;
    const hitRadius = R * 3.6;
    return dx * dx + dy * dy <= hitRadius * hitRadius;
  };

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
      if (i % BH_LEVELS >= glowThreshold) {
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

  const drawDiskHalf = (isBack: boolean, K: number, absK: number) => {
    if (!diskGlow) return;
    const clipTop = K >= 0 ? isBack : !isBack;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-10, clipTop ? -10 : 0, 20, 10);
    ctx.clip();
    ctx.scale(1, absK);
    ctx.drawImage(diskGlow, -BH_OUT, -BH_OUT, BH_OUT * 2, BH_OUT * 2);
    ctx.globalAlpha = 0.35;
    ctx.drawImage(diskGlow, -BH_OUT, -BH_OUT, BH_OUT * 2, BH_OUT * 2);
    ctx.restore();
  };

  const draw = (dt: number) => {
    if (!diskGlow || !topGlow || !botGlow || !outerGrad || !frontBloom || !flareGrad || !ringGrad) return;

    // Inersia & redaman halus saat user melepas drag
    if (!dragging && interactive) {
      targetPitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, targetPitch + velPitch));
      targetYaw += velYaw;
      targetTilt += velTilt;
      velPitch *= 0.91;
      velYaw *= 0.92;
      velTilt *= 0.9;
      if (Math.abs(velPitch) < 0.0001) velPitch = 0;
      if (Math.abs(velYaw) < 0.0001) velYaw = 0;
      if (Math.abs(velTilt) < 0.0001) velTilt = 0;
    }

    curPitch += (targetPitch - curPitch) * 0.14;
    curTilt += (targetTilt - curTilt) * 0.14;
    curYaw += (targetYaw - curYaw) * 0.14;

    const K = Math.sin(curPitch);
    const absK = Math.abs(K);
    const diskScaleY = Math.max(0.008, absK);
    const cosPitch = Math.cos(curPitch);
    const cosT = Math.cos(curTilt);
    const sinT = Math.sin(curTilt);
    // Faktor bias halus [-1..+1] saat melewati ekuator (K=0), tanpa flip/lompatan mendadak
    const bias = Math.tanh(K * 9);
    // Intensitas busur lensa gravitasi (halus dari 1.0 saat tampak samping -> 0 saat tampak atas/bawah)
    const lensVis = Math.min(1, Math.pow(Math.max(0, 1 - absK * 1.06), 1.35));

    for (const p of parts) {
      p.a += p.w * dt;
      if (p.a < 0) p.a += TAU;
      const a0 = p.a + curYaw;
      const a1 = a0 - p.w * BH_TRAIL;
      const am = a0 - p.w * BH_TRAIL * 0.5;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const cm = Math.cos(am);
      const sm = Math.sin(am);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const I = p.b * (1.15 - 0.48 * c0 * cosPitch);
      const far = s0 < 0;
      const hOff = p.h * cosPitch;

      addCurve(
        far ? back : front,
        p.c,
        I,
        p.r * c1,
        p.r * s1 * K - hOff,
        p.r * cm,
        p.r * sm * K - hOff,
        p.r * c0,
        p.r * s0 * K - hOff
      );

      if (lensVis > 0.03) {
        // Busur atas (s0 < 0) & busur bawah (s0 >= 0) menyusut/membesar mulus lewat bias tanpa flip
        const sg = far ? -1 : 1;
        const m0 = Math.pow(Math.max(0, sg * s0), 0.58);
        const mm = Math.pow(Math.max(0, sg * sm), 0.58);
        const m1 = Math.pow(Math.max(0, sg * s1), 0.58);
        const lMid = 0.5 * (lensTop(p.r) + lensBot(p.r));
        const lDiff = 0.5 * (lensTop(p.r) - lensBot(p.r)) * bias;
        const L = far ? lMid + lDiff : lMid - lDiff;
        const r0 = p.r + (L - p.r) * m0;
        const rm = p.r + (L - p.r) * mm;
        const r1 = p.r + (L - p.r) * m1;
        const k0 = diskScaleY + (1 - diskScaleY) * m0;
        const km = diskScaleY + (1 - diskScaleY) * mm;
        const k1 = diskScaleY + (1 - diskScaleY) * m1;
        const arcAlpha = far ? 0.67 + 0.19 * bias : 0.67 - 0.19 * bias;
        addCurve(
          far ? top : bot,
          p.c,
          I * m0 * arcAlpha * lensVis,
          r1 * c1,
          r1 * s1 * k1,
          rm * cm,
          rm * sm * km,
          r0 * c0,
          r0 * s0 * k0
        );
      }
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
    drawDiskHalf(true, K, diskScaleY);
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

    if (lensVis > 0.03) {
      // Radius & opacity busur atas/bawah diinterpolasi mulus via bias (simetris sempurna saat K=0)
      const topR = 1.885 + 0.265 * bias;
      const botR = 1.885 - 0.265 * bias;
      const topAlpha = lensVis * (0.86 + 0.14 * bias);
      const botAlpha = lensVis * (0.86 - 0.14 * bias);

      ctx.globalAlpha = topAlpha;
      ctx.drawImage(topGlow, -topR, -topR, topR * 2, topR * 2);
      ctx.globalAlpha = 0.3 * topAlpha;
      ctx.drawImage(topGlow, -topR, -topR, topR * 2, topR * 2);

      ctx.globalAlpha = botAlpha;
      ctx.drawImage(botGlow, -botR, -botR, botR * 2, botR * 2);
      ctx.globalAlpha = 0.25 * Math.max(0, -bias) * lensVis;
      ctx.drawImage(botGlow, -botR, -botR, botR * 2, botR * 2);

      ctx.globalAlpha = 1;
      flush(top, 3.2);
      flush(bot, 2.6);
    } else {
      for (let i = 0; i < top.length; i++) {
        top[i] = null;
        bot[i] = null;
      }
    }

    drawDiskHalf(false, K, diskScaleY);
    ctx.save();
    ctx.translate(-0.35, 0.24 * bias);
    ctx.scale(2.85, Math.max(0.22, diskScaleY * 0.55));
    ctx.globalAlpha = Math.max(0.18, 1 - absK * 0.65);
    ctx.fillStyle = frontBloom;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    flush(front, 3.5);

    ctx.globalAlpha = Math.max(0.25, cosPitch);
    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.arc(-1.52, 0.14 * bias, 1.25, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  };

  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    if (t - last < frameInterval) return;
    const dt = last ? Math.min(0.12, (t - last) / 1000) : 0;
    last = t;
    draw(dt);
  };

  const onVisibility = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (!document.hidden && !reduce) raf = requestAnimationFrame(frame);
  };

  // Interaksi mouse / touch 3D (hanya aktif di mode Normal)
  const onPointerDown = (e: PointerEvent) => {
    if (!interactive || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("nav, button, a, input, textarea, [role='dialog']")) return;
    if (!isInsideHitZone(e.clientX, e.clientY)) return;

    dragging = true;
    activePointerId = e.pointerId;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    velPitch = 0;
    velYaw = 0;
    velTilt = 0;
    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";
    onDraggingChange?.(true);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!interactive) return;
    if (dragging && e.pointerId === activePointerId) {
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      const dYaw = dx * 0.0085;
      const dPitch = dy * 0.0075;
      const dTilt = dx * 0.0038;

      targetYaw += dYaw;
      targetPitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, targetPitch + dPitch));
      targetTilt += dTilt;

      velYaw = dYaw * 0.7;
      velPitch = dPitch * 0.7;
      velTilt = dTilt * 0.55;
      return;
    }

    const target = e.target as HTMLElement | null;
    if (target?.closest("nav, button, a, input, textarea")) {
      document.body.style.cursor = "";
      return;
    }
    document.body.style.cursor = isInsideHitZone(e.clientX, e.clientY) ? "grab" : "";
  };

  const endDrag = (e?: PointerEvent) => {
    if (!dragging) return;
    if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
    dragging = false;
    activePointerId = null;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    onDraggingChange?.(false);
  };

  const onDoubleClick = (e: MouseEvent) => {
    if (!interactive) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("nav, button, a, input, textarea")) return;
    if (!isInsideHitZone(e.clientX, e.clientY)) return;
    targetPitch = DEFAULT_PITCH;
    targetTilt = DEFAULT_TILT;
    targetYaw = 0;
    velPitch = 0;
    velYaw = 0;
    velTilt = 0;
  };

  resize();
  if (!reduce) raf = requestAnimationFrame(frame);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibility);

  if (interactive) {
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    window.addEventListener("dblclick", onDoubleClick);
  }

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVisibility);
    if (interactive) {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      window.removeEventListener("dblclick", onDoubleClick);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      onDraggingChange?.(false);
    }
  };
}

export function useBlackHole(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  anchorRef: RefObject<HTMLDivElement | null>,
  lagMode: HomeLagMode = "off",
  onDraggingChange?: (dragging: boolean) => void
) {
  useEffect(() => {
    if (!canvasRef.current || !anchorRef.current) return;
    return startBlackHole(canvasRef.current, anchorRef.current, lagMode, onDraggingChange);
  }, [canvasRef, anchorRef, lagMode, onDraggingChange]);
}
