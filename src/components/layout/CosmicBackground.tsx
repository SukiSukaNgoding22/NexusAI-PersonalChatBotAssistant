import { useRef } from "react";
import { useStarfield } from "@/features/home/hooks/useStarfield";
import { useBlackHole } from "@/features/home/hooks/useBlackHole";
import { useParallax } from "@/features/home/hooks/useParallax";

export function CosmicBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const starsLayer = useRef<HTMLDivElement>(null);
  const holeLayer = useRef<HTMLDivElement>(null);
  const holeCanvas = useRef<HTMLCanvasElement>(null);
  const holeAnchor = useRef<HTMLDivElement>(null);

  useStarfield(canvasRef);
  useBlackHole(holeCanvas, holeAnchor);
  useParallax([
    { ref: starsLayer, x: -8, y: -6 },
    { ref: holeLayer, x: -28, y: -18 },
  ]);

  return (
    <>
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(55% 55% at 76% 40%, rgba(88,28,135,.28), transparent 70%), radial-gradient(40% 40% at 10% 100%, rgba(49,20,92,.25), transparent 70%)",
        }}
      />

      <div ref={starsLayer} aria-hidden className="absolute -inset-6 will-change-transform">
        <canvas ref={canvasRef} className="nx-reveal h-full w-full" />
      </div>

      <div
        ref={holeLayer}
        aria-hidden
        className="nx-reveal absolute inset-0 will-change-transform"
        style={{ animationDelay: ".3s" }}
      >
        <div ref={holeAnchor} className="nx-hole">
          <div className="nx-amb nx-breathe" />
        </div>
        <canvas ref={holeCanvas} className="absolute inset-0 h-full w-full" />
      </div>

      <div aria-hidden className="nx-scrim" />
    </>
  );
}
