import { useEffect, type RefObject } from "react";
import type { HomeLagMode } from "@/types/settings";

/* Bintang berkedip + debu kosmik. Mendukung mode Kurangi Lag tanpa mengurangi ketajaman visual. */
export function useStarfield(
  ref: RefObject<HTMLCanvasElement | null>,
  lagMode: HomeLagMode = "off"
) {
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const isStatic =
      lagMode === "ultra" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isBalanced = lagMode === "balanced";
    const frameInterval = isBalanced ? 84 : 33;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let stars: { x: number; y: number; r: number; a: number; s: number; p: number }[] = [];
    let dust: { x: number; y: number; r: number; vx: number; vy: number; a: number; c: string }[] = [];
    const tints = ["255,255,255", "255,190,130", "190,150,255"];

    const drawFrame = (t: number, dtScale: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const tw = isStatic ? 1 : 0.55 + 0.45 * Math.sin(t * s.s + s.p);
        ctx.fillStyle = `rgba(255,255,255,${s.a * tw})`;
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      for (const d of dust) {
        if (!isStatic) {
          d.x += d.vx * dtScale;
          d.y += d.vy * dtScale;
          if (d.x < -4) d.x = w + 4;
          if (d.y < -4) d.y = h + 4;
          if (d.y > h + 4) d.y = -4;
        }
        ctx.fillStyle = `rgba(${d.c},${d.a})`;
        if (isBalanced) {
          const size = d.r * 1.6;
          ctx.fillRect(d.x, d.y, size, size);
        } else {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(320, Math.floor((w * h) / 5500));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() < 0.08 ? 1.6 : Math.random() * 0.9 + 0.4,
        a: Math.random() * 0.6 + 0.35,
        s: Math.random() * 0.0012 + 0.0004,
        p: Math.random() * Math.PI * 2,
      }));
      const m = Math.min(70, Math.floor((w * h) / 26000));
      dust = Array.from({ length: m }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.4 + 0.4,
        vx: -(Math.random() * 0.12 + 0.03),
        vy: Math.random() * 0.05 - 0.025,
        a: Math.random() * 0.35 + 0.1,
        c: tints[Math.floor(Math.random() * tints.length)],
      }));

      if (isStatic) drawFrame(0, 0);
    };

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (t - last < frameInterval) return;
      const dtMs = last ? Math.min(120, t - last) : 16.67;
      last = t;
      drawFrame(t, dtMs / 33);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !isStatic) raf = requestAnimationFrame(frame);
    };

    resize();
    if (!isStatic) raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [ref, lagMode]);
}
