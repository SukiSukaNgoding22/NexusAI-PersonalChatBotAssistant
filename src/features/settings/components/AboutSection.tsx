export function AboutSection() {
  return (
    <div className="max-w-3xl space-y-6">
      {/* Hero Brand Card */}
      <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/15 via-[#181326]/90 to-fuchsia-500/10 p-6">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-300 via-fuchsia-200 to-purple-400 text-[#0c0816] shadow-[0_0_28px_-4px_rgba(167,139,250,0.85)]">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7">
            <path d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3L12 2.5Z" />
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-lg font-semibold tracking-tight text-white">Nexus AI</h3>
            <span className="rounded-full border border-violet-300/30 bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
              v2.1.0
            </span>
          </div>
          <p className="mt-1 text-xs text-white/60">
            Beyond Intelligence. Beyond Limits. — Personal AI Assistant di web browser dengan
            arsitektur proxy backend yang aman.
          </p>
        </div>
      </div>

      {/* Informasi Project */}
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { label: "Frontend", value: "Vite 6 · React 18 · TypeScript · Tailwind CSS v4" },
          { label: "Backend Proxy", value: "Node.js · Express · SSE Streaming · AES-256-GCM · Rate Limit" },
          { label: "Penyimpanan", value: "IndexedDB (Riwayat, Notes & Tasks) + Local Storage" },
          { label: "Fitur Asisten", value: "Custom Personas, Live Artifact Preview, Context Meter, Web Search, Auto-Memory, PWA" },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-violet-200/[0.08] bg-[#181326]/75 p-4"
          >
            <p className="text-[11px] uppercase tracking-wider text-violet-300/75">{item.label}</p>
            <p className="mt-1 text-xs font-medium text-white/90">{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
