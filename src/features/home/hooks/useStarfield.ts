import { useEffect, type RefObject } from "react";

/* Bintang berkedip + debu kosmik. Dibatasi ±30fps agar ringan di laptop low-spec. */
export function useStarfield(ref: RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let stars: { x: number; y: number; r: number; a: number; s: number; p: number }[] = [];
    let dust: { x: number; y: number; r: number; vx: number; vy: number; a: number; c: string }[] = [];
    const tints = ["255,255,255", "255,190,130", "190,150,255"];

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
    };

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (t - last < 33) return;
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const tw = reduce ? 1 : 0.55 + 0.45 * Math.sin(t * s.s + s.p);
        ctx.fillStyle = `rgba(255,255,255,${s.a * tw})`;
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      for (const d of dust) {
        if (!reduce) {
          d.x += d.vx;
          d.y += d.vy;
          if (d.x < -4) d.x = w + 4;
          if (d.y < -4) d.y = h + 4;
          if (d.y > h + 4) d.y = -4;
        }
        ctx.fillStyle = `rgba(${d.c},${d.a})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };

    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [ref]);
}
