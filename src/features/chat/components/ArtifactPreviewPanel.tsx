import { useMemo, useState } from "react";
import {
  buildArtifactSrcDoc,
  getArtifactFileExt,
  type PreviewArtifact,
} from "@/services/artifacts";

interface ArtifactPreviewPanelProps {
  artifact: PreviewArtifact | null;
  onClose: () => void;
}

export function ArtifactPreviewPanel({ artifact, onClose }: ArtifactPreviewPanelProps) {
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
  const [canvasBg, setCanvasBg] = useState<"dark" | "light">("dark");
  const [expanded, setExpanded] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copied, setCopied] = useState(false);

  const srcDoc = useMemo(() => {
    if (!artifact) return "";
    return buildArtifactSrcDoc(artifact.kind, artifact.code, canvasBg);
  }, [artifact, canvasBg]);

  if (!artifact) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Abaikan jika clipboard tidak tersedia
    }
  };

  const handleDownload = () => {
    const ext = getArtifactFileExt(artifact.kind);
    const mime =
      artifact.kind === "html"
        ? "text/html"
        : artifact.kind === "svg"
          ? "image/svg+xml"
          : "text/plain";
    const blob = new Blob([artifact.code], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nexus-artifact-${artifact.kind}${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const panelInner = (
    <div className="flex h-full flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.12] bg-[#100d1a]/95 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded-md border border-violet-300/30 bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-200">
            {artifact.kind}
          </span>
          <h2 className="truncate text-xs font-medium text-white">{artifact.title}</h2>
        </div>

        <div className="flex items-center gap-1">
          {/* Switch Preview / Code */}
          <div className="mr-1 flex rounded-full border border-white/10 bg-white/[0.04] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`rounded-full px-2.5 py-0.5 transition ${
                viewMode === "preview"
                  ? "bg-violet-500/35 font-medium text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode("code")}
              className={`rounded-full px-2.5 py-0.5 transition ${
                viewMode === "code"
                  ? "bg-violet-500/35 font-medium text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              Kode
            </button>
          </div>

          {/* Toggle Canvas Dark / Light */}
          {viewMode === "preview" && (
            <button
              type="button"
              onClick={() => setCanvasBg((b) => (b === "dark" ? "light" : "dark"))}
              title={canvasBg === "dark" ? "Ubah latar kanvas ke terang" : "Ubah latar kanvas ke gelap"}
              aria-label="Ganti latar kanvas"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              {canvasBg === "dark" ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
            </button>
          )}

          {/* Reload sandbox */}
          {viewMode === "preview" && (
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              title="Muat ulang preview"
              aria-label="Muat ulang preview"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
                <path d="M21 3v5h-5" />
                <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
                <path d="M8 16H3v5" />
              </svg>
            </button>
          )}

          {/* Copy */}
          <button
            type="button"
            onClick={handleCopy}
            title="Salin kode"
            aria-label="Salin kode"
            className="flex h-7 items-center gap-1 rounded-full px-2 text-[11px] text-white/65 transition hover:bg-white/10 hover:text-white"
          >
            {copied ? (
              <span className="text-violet-300">Copied</span>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
              </svg>
            )}
          </button>

          {/* Download */}
          <button
            type="button"
            onClick={handleDownload}
            title="Unduh file artifact"
            aria-label="Unduh file artifact"
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" x2="12" y1="15" y2="3" />
            </svg>
          </button>

          {/* Expand / Compact (desktop only) */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? "Perkecil panel" : "Perlebar panel"}
            aria-label={expanded ? "Perkecil panel" : "Perlebar panel"}
            className="hidden h-7 w-7 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white lg:flex"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
              {expanded ? (
                <>
                  <polyline points="4 14 10 14 10 20" />
                  <polyline points="20 10 14 10 14 4" />
                  <line x1="14" x2="21" y1="10" y2="3" />
                  <line x1="3" x2="10" y1="21" y2="14" />
                </>
              ) : (
                <>
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" x2="14" y1="3" y2="10" />
                  <line x1="3" x2="10" y1="21" y2="14" />
                </>
              )}
            </svg>
          </button>

          {/* Close */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel preview"
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="relative flex-1 overflow-hidden bg-[#0b0a14]">
        {viewMode === "preview" ? (
          <iframe
            key={`${artifact.id}-${canvasBg}-${reloadNonce}`}
            title={artifact.title}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className="h-full w-full border-0 bg-transparent"
          />
        ) : (
          <pre className="nx-scroll nx-keep-white h-full overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{artifact.code}</code>
          </pre>
        )}
      </div>

      {/* Footer keamanan sandbox */}
      <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2 text-[10px] text-white/45">
        <span>Terisolasi di sandboxed iframe (tanpa akses data aplikasi)</span>
        <span>{artifact.code.split("\n").length} baris</span>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Split Panel (>= lg) */}
      <aside
        className={`nx-main-in ml-4 hidden h-full shrink-0 transition-[width] duration-300 lg:block ${
          expanded ? "w-[56%] max-w-[780px]" : "w-[42%] max-w-[560px]"
        }`}
      >
        {panelInner}
      </aside>

      {/* Mobile / Tablet Modal Overlay (< lg) */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm lg:hidden">
        <div className="h-[84vh] w-full max-w-2xl">{panelInner}</div>
      </div>
    </>
  );
}
