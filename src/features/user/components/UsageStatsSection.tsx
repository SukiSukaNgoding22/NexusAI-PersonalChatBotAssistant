import type { ChatThread, ThreadCategory } from "@/types/chat";
import type { AssistantSettings } from "@/types/settings";

interface UsageStatsSectionProps {
  threads: ChatThread[];
  settings: AssistantSettings;
}

const CATEGORY_LABELS: Record<ThreadCategory, string> = {
  doc: "Dokumen & Ringkasan",
  voice: "Voice & Perencanaan",
  analytics: "Analisis & Arsitektur",
  creative: "Brainstorming & Kreatif",
  general: "Percakapan Umum",
};

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function UsageStatsSection({ threads, settings }: UsageStatsSectionProps) {
  const allMessages = threads.flatMap((t) => t.messages);
  const userMessages = allMessages.filter((m) => m.role === "user").length;
  const aiMessages = allMessages.filter((m) => m.role === "assistant").length;
  const bookmarkedCount = allMessages.filter((m) => m.bookmarked).length;

  const hasRealUsage = allMessages.some((m) => typeof m.usage?.totalTokens === "number");
  const totalTokens = allMessages.reduce((sum, m) => {
    if (typeof m.usage?.totalTokens === "number") return sum + m.usage.totalTokens;
    return sum + Math.max(1, Math.ceil(m.content.length / 4));
  }, 0);

  // Distribusi kategori thread
  const categoryCounts = (Object.keys(CATEGORY_LABELS) as ThreadCategory[]).map((cat) => ({
    cat,
    label: CATEGORY_LABELS[cat],
    count: threads.filter((t) => t.category === cat).length,
  }));
  const maxCategory = Math.max(1, ...categoryCounts.map((c) => c.count));

  // Aktivitas 7 hari terakhir
  const now = new Date();
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (6 - i));
    const dayStr = d.toLocaleDateString("id-ID", { weekday: "short" });
    const count = allMessages.filter((m) => {
      const md = new Date(m.createdAt);
      return (
        md.getFullYear() === d.getFullYear() &&
        md.getMonth() === d.getMonth() &&
        md.getDate() === d.getDate()
      );
    }).length;
    return { label: dayStr, count };
  });
  const maxDayCount = Math.max(1, ...last7Days.map((d) => d.count));

  return (
    <div className="max-w-3xl space-y-6">
      {/* Kartu Metrik Utama */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total Percakapan",
            value: String(threads.length),
            sub: "Thread aktif di browser",
          },
          {
            label: "Total Pesan",
            value: String(allMessages.length),
            sub: `${userMessages} kamu · ${aiMessages} Nexus`,
          },
          {
            label: hasRealUsage ? "Total Token" : "Estimasi Token",
            value: formatCompact(totalTokens),
            sub: hasRealUsage ? "Data API + estimasi lokal" : "Perkiraan teks lokal",
          },
          {
            label: "Pesan Disimpan",
            value: String(bookmarkedCount),
            sub: "Ditandai bookmark",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-violet-200/[0.09] bg-[#181326]/85 p-4"
          >
            <p className="text-[11px] text-white/50">{stat.label}</p>
            <p className="mt-2 bg-gradient-to-r from-violet-200 via-fuchsia-200 to-white bg-clip-text text-2xl font-semibold text-transparent">
              {stat.value}
            </p>
            <p className="mt-1 text-[11px] text-white/40">{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Aktivitas 7 Hari Terakhir */}
      <div className="rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-white">Aktivitas 7 Hari Terakhir</h3>
            <p className="mt-0.5 text-xs text-white/45">
              Jumlah pesan dikirim dan dibalas per hari.
            </p>
          </div>
          <span className="rounded-full border border-violet-300/20 bg-violet-500/15 px-3 py-1 text-[11px] text-violet-200">
            Model: {settings.model}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-7 items-end gap-2.5 pt-2">
          {last7Days.map((day, idx) => {
            const pct = day.count === 0 ? 8 : Math.max(18, Math.round((day.count / maxDayCount) * 100));
            return (
              <div key={`${day.label}-${idx}`} className="flex flex-col items-center gap-2">
                <span className="text-[10px] text-white/45">{day.count}</span>
                <div className="flex h-24 w-full items-end justify-center rounded-xl bg-white/[0.03] p-1">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-lg transition-all duration-300 ${
                      day.count > 0
                        ? "bg-gradient-to-t from-violet-600 via-purple-500 to-fuchsia-400 shadow-[0_0_16px_-4px_rgba(167,139,250,0.8)]"
                        : "bg-white/10"
                    }`}
                  />
                </div>
                <span className="text-[11px] text-white/55">{day.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Distribusi Kategori Percakapan */}
      <div className="space-y-4 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <h3 className="text-sm font-medium text-white">Distribusi Kategori Percakapan</h3>
        <div className="space-y-3">
          {categoryCounts.map((item) => {
            const width = Math.round((item.count / maxCategory) * 100);
            return (
              <div key={item.cat} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/75">{item.label}</span>
                  <span className="text-violet-200">{item.count} thread</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    style={{ width: `${width}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-400 transition-all duration-300"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
