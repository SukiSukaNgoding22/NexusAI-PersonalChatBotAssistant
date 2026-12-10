import { useCallback, useRef, useState } from "react";
import { useBlackHole } from "@/features/home/hooks/useBlackHole";
import { useParallax } from "@/features/home/hooks/useParallax";
import { useStarfield } from "@/features/home/hooks/useStarfield";
import type { HomeLagMode } from "@/types/settings";

interface CosmicBackgroundProps {
  lagMode?: HomeLagMode;
}

export function CosmicBackground({ lagMode = "off" }: CosmicBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const starsLayer = useRef<HTMLDivElement>(null);
  const holeLayer = useRef<HTMLDivElement>(null);
  const holeCanvas = useRef<HTMLCanvasElement>(null);
  const holeAnchor = useRef<HTMLDivElement>(null);
  const [isDraggingHole, setIsDraggingHole] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const handleDraggingChange = useCallback((dragging: boolean) => {
    setIsDraggingHole(dragging);
    if (dragging) setHasInteracted(true);
  }, []);

  useStarfield(canvasRef, lagMode);
  useBlackHole(holeCanvas, holeAnchor, lagMode, handleDraggingChange);
  useParallax(
    [
      { ref: starsLayer, x: -8, y: -6 },
      { ref: holeLayer, x: -28, y: -18 },
    ],
    lagMode !== "off",
    isDraggingHole
  );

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
        className="nx-reveal absolute -inset-10 will-change-transform"
        style={{ animationDelay: ".3s" }}
      >
        <div ref={holeAnchor} className="nx-hole">
          <div className="nx-amb nx-breathe" />
        </div>
        <canvas ref={holeCanvas} className="absolute inset-0 h-full w-full" />
      </div>

      <div aria-hidden className="nx-scrim" />

      {/* Petunjuk halus interaksi 3D black hole (hanya di mode Normal) */}
      {lagMode === "off" && !hasInteracted && (
        <div className="pointer-events-none fixed right-6 bottom-8 z-10 hidden items-center gap-2 rounded-full border border-white/10 bg-black/45 px-3 py-1.5 text-[11px] text-white/55 backdrop-blur-md transition-opacity duration-500 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400/80" />
          <span>Tahan & geser black hole untuk putar 3D · Klik 2x reset</span>
        </div>
      )}
    </>
  );
}
