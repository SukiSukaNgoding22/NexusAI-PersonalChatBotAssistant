import { useEffect, useRef, type RefObject } from "react";

/* Parallax halus mengikuti mouse, langsung ke style (tanpa re-render React). */
export function useParallax(
  layers: { ref: RefObject<HTMLElement | null>; x: number; y: number }[],
  disabled = false,
  paused = false
) {
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (disabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const l of layers) {
        if (l.ref.current) l.ref.current.style.transform = "translate3d(0,0,0)";
      }
      return;
    }

    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let raf = 0;

    const tick = () => {
      if (pausedRef.current) {
        raf = 0;
        return;
      }
      cur.x += (target.x - cur.x) * 0.06;
      cur.y += (target.y - cur.y) * 0.06;
      for (const l of layers) {
        if (l.ref.current) {
          l.ref.current.style.transform = `translate3d(${cur.x * l.x}px,${cur.y * l.y}px,0)`;
        }
      }
      raf =
        Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.001
          ? requestAnimationFrame(tick)
          : 0;
    };

    const onMove = (e: PointerEvent) => {
      if (pausedRef.current) return;
      target.x = (e.clientX / window.innerWidth - 0.5) * 2;
      target.y = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);
}
