import { useEffect, useRef, useState } from "react";
import { formatTokenCount, type ThreadContextStats } from "@/services/ai/context";

interface ContextMeterProps {
  stats: ThreadContextStats;
  contextSummary?: string;
  isSummarizing: boolean;
  isBusy: boolean;
  onSummarize: () => void;
  onClearSummary: () => void;
}

export function ContextMeter({
  stats,
  contextSummary,
  isSummarizing,
  isBusy,
  onSummarize,
  onClearSummary,
}: ContextMeterProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  const barColor =
    stats.level === "high"
      ? "bg-rose-400"
      : stats.level === "warn"
        ? "bg-amber-400"
        : "bg-violet-400";

  const pillBorder =
    stats.level === "high"
      ? "border-rose-400/35 bg-rose-500/12 text-rose-200"
      : stats.level === "warn"
        ? "border-amber-400/35 bg-amber-500/12 text-amber-200"
        : "border-white/10 bg-white/[0.04] text-white/75";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={`Context Window: ~${stats.formattedTokens} / ${stats.formattedLimit} tokens (${stats.percent}%)`}
        className={`flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-[11px] transition hover:bg-white/10 ${pillBorder}`}
      >
        <span className="h-1.5 w-8 overflow-hidden rounded-full bg-white/15">
          <span
            className={`block h-full rounded-full transition-[width] duration-300 ${barColor}`}
            style={{ width: `${Math.max(4, Math.min(100, stats.percent))}%` }}
          />
        </span>
        <span className="font-mono text-[10px]">
          {stats.formattedTokens}
          <span className="hidden opacity-55 sm:inline">/{stats.formattedLimit}</span>
        </span>
        {contextSummary && (
          <span
            className="h-1.5 w-1.5 rounded-full bg-emerald-400"
            title="Ringkasan konteks aktif"
          />
        )}
      </button>

      {open && (
        <div className="nx-dropdown-in absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-violet-200/[0.14] bg-[#100d1a]/96 p-3.5 backdrop-blur-2xl shadow-[0_18px_50px_-12px_rgba(0,0,0,0.75)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-white">Context Window</p>
            <span className="font-mono text-[11px] text-violet-200">{stats.percent}%</span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${barColor}`}
              style={{ width: `${Math.max(3, Math.min(100, stats.percent))}%` }}
            />
          </div>

          <div className="mt-3 space-y-1 text-[11px] text-white/65">
            <div className="flex justify-between">
              <span>System &amp; Persona</span>
              <span className="font-mono text-white/85">{formatTokenCount(stats.systemTokens)}</span>
            </div>
            <div className="flex justify-between">
              <span>Pesan Obrolan</span>
              <span className="font-mono text-white/85">{formatTokenCount(stats.messageTokens)}</span>
            </div>
            {stats.summaryTokens > 0 && (
              <div className="flex justify-between text-emerald-300/90">
                <span>Ringkasan Konteks</span>
                <span className="font-mono">{formatTokenCount(stats.summaryTokens)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-white/[0.08] pt-1.5 font-medium text-white">
              <span>Estimasi Total / Batas</span>
              <span className="font-mono">
                {stats.formattedTokens} / {stats.formattedLimit}
              </span>
            </div>
          </div>

          {contextSummary && (
            <div className="mt-3 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-100/90">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-medium text-emerald-200">Ringkasan Aktif</span>
                <button
                  type="button"
                  onClick={onClearSummary}
                  className="text-[10px] text-white/60 underline hover:text-white"
                >
                  Hapus
                </button>
              </div>
              <p className="line-clamp-3 whitespace-pre-wrap text-[10px] leading-relaxed opacity-85">
                {contextSummary}
              </p>
            </div>
          )}

          <div className="mt-3 border-t border-white/[0.08] pt-2.5">
            <button
              type="button"
              disabled={!stats.canSummarize || isSummarizing || isBusy}
              onClick={() => {
                onSummarize();
                setOpen(false);
              }}
              className="nx-keep-white nx-btn-primary flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                <path d="M4 6h16M4 12h10M4 18h6" />
              </svg>
              <span>
                {isSummarizing
                  ? "Meringkas konteks..."
                  : stats.canSummarize
                    ? "Ringkas Konteks Sekarang"
                    : "Tersedia mulai 6+ pesan"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
