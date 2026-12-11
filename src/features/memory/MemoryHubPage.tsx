import { useMemo, useState } from "react";
import type { ChatThread } from "@/types/chat";
import type { KnowledgeDoc } from "@/types/knowledge";
import type { AssistantSettings } from "@/types/settings";
import type { UserProfileData } from "@/types/user";

type MemorySectionId = "facts" | "summaries" | "context";

interface MemoryHubPageProps {
  profile: UserProfileData;
  settings: AssistantSettings;
  threads: ChatThread[];
  docs: KnowledgeDoc[];
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onCloseMemory: () => void;
  onToggleMemoryEnabled: (enabled: boolean) => void;
  onAddFact: (text: string) => void;
  onUpdateFact: (id: string, text: string) => void;
  onRemoveFact: (id: string) => void;
  onOpenThread: (threadId: string) => void;
  onClearThreadSummary: (threadId: string) => void;
}

const MEMORY_NAV_ITEMS: { id: MemorySectionId; title: string; subtitle: string }[] = [
  {
    id: "facts",
    title: "Memori Personal",
    subtitle: "Fakta & preferensi yang diingat Nexus",
  },
  {
    id: "summaries",
    title: "Ringkasan Thread",
    subtitle: "Konteks terkompresi dari obrolan panjang",
  },
  {
    id: "context",
    title: "Pratinjau Konteks",
    subtitle: "Ringkasan profil & memori aktif ke AI",
  },
];

const QUICK_TEMPLATES = [
  "Saya bekerja sebagai ",
  "Tech stack utama saya adalah ",
  "Saat menjelaskan kode, berikan contoh singkat dulu sebelum teori.",
  "Saya lebih suka jawaban dalam Bahasa Indonesia yang santai namun teknis.",
];

export function MemoryHubPage({
  profile,
  settings,
  threads,
  docs,
  sidebarOpen,
  onToggleSidebar,
  onCloseMemory,
  onToggleMemoryEnabled,
  onAddFact,
  onUpdateFact,
  onRemoveFact,
  onOpenThread,
  onClearThreadSummary,
}: MemoryHubPageProps) {
  const [activeSection, setActiveSection] = useState<MemorySectionId>("facts");
  const [search, setSearch] = useState("");
  const [newFact, setNewFact] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const currentMeta =
    MEMORY_NAV_ITEMS.find((item) => item.id === activeSection) ?? MEMORY_NAV_ITEMS[0];

  const filteredFacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return profile.personalFacts;
    return profile.personalFacts.filter((f) => f.text.toLowerCase().includes(q));
  }, [profile.personalFacts, search]);

  const summarizedThreads = useMemo(
    () => threads.filter((t) => Boolean(t.contextSummary?.trim())),
    [threads]
  );

  const activeDocsCount = docs.filter((d) => d.enabled).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFact.trim()) return;
    onAddFact(newFact.trim());
    setNewFact("");
  };

  const handleSaveEdit = (id: string) => {
    if (!editDraft.trim()) return;
    onUpdateFact(id, editDraft.trim());
    setEditingId(null);
    setEditDraft("");
  };

  const renderSectionIcon = (id: MemorySectionId) => {
    if (id === "facts") {
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4">
          <circle cx="12" cy="5" r="2.2" />
          <circle cx="5" cy="12" r="2.2" />
          <circle cx="19" cy="12" r="2.2" />
          <circle cx="12" cy="19" r="2.2" />
          <path d="M10.4 6.6 6.6 10.4M13.6 6.6l3.8 3.8M6.6 13.6l3.8 3.8M17.4 13.6l-3.8 3.8" />
        </svg>
      );
    }
    if (id === "summaries") {
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4">
          <path d="M4 6h16M4 12h10M4 18h6" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  };

  return (
    <section className="relative z-10 flex h-full w-full pt-[80px] pr-2.5 pb-[calc(6rem+env(safe-area-inset-bottom))] pl-2.5 sm:pt-[96px] sm:pr-5 sm:pb-5 sm:pl-[100px]">
      {/* Sidebar kiri Memory Hub */}
      <div
        className={`nx-sidebar-in hidden h-full shrink-0 overflow-hidden transition-[width,margin,opacity] duration-[460ms] ease-[cubic-bezier(0.16,1,0.3,1)] md:block ${
          sidebarOpen ? "mr-4 w-[250px] xl:w-[285px] opacity-100" : "mr-0 w-0 opacity-0"
        }`}
      >
        <div
          className={`flex h-full w-[250px] flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 p-4 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)] transition-transform duration-[460ms] ease-[cubic-bezier(0.16,1,0.3,1)] xl:w-[285px] ${
            sidebarOpen ? "translate-x-0 scale-100" : "-translate-x-6 scale-[0.96]"
          }`}
        >
          <div className="mb-4 px-1">
            <h2 className="text-base font-semibold tracking-tight text-white">Memory Hub</h2>
            <p className="mt-0.5 text-xs text-white/45">
              Kelola memori personal &amp; konteks AI
            </p>
          </div>

          <nav className="space-y-1.5" aria-label="Kategori Memory Hub">
            {MEMORY_NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              const badge =
                item.id === "facts"
                  ? profile.personalFacts.length
                  : item.id === "summaries"
                    ? summarizedThreads.length
                    : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${
                    active
                      ? "border-violet-300/35 bg-violet-500/20 text-white shadow-[0_0_24px_-8px_rgba(167,139,250,0.65)]"
                      : "border-transparent bg-transparent text-white/65 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      active ? "bg-violet-500/30 text-violet-200" : "bg-white/[0.05] text-white/60"
                    }`}
                  >
                    {renderSectionIcon(item.id)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">{item.title}</span>
                      {badge !== null && (
                        <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-white/70">
                          {badge}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[10px] text-white/45">{item.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-2xl border border-violet-300/15 bg-violet-500/10 p-3.5 text-[11px] leading-relaxed">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="font-medium text-violet-100">Injeksi Memori ke AI</span>
              <input
                type="checkbox"
                checked={settings.sendContextMemory}
                onChange={(e) => onToggleMemoryEnabled(e.target.checked)}
                className="h-4 w-4 accent-violet-500"
              />
            </label>
            <p className="mt-1 text-white/55">
              {settings.sendContextMemory
                ? `${profile.personalFacts.length} fakta aktif dikirim sebagai konteks personal.`
                : "Nonaktif — Nexus tidak akan mengirim memori personal ke provider AI."}
            </p>
          </div>
        </div>
      </div>

      {/* Panel utama Memory Hub */}
      <div className="nx-main-in flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle menu Memory Hub"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white md:flex"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`h-4 w-4 transition-transform duration-300 ${
                  sidebarOpen ? "" : "rotate-180"
                }`}
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-medium tracking-tight text-white">
                {currentMeta.title}
              </h1>
              <p className="truncate text-xs text-white/45">{currentMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden rounded-full border px-2.5 py-1 text-[11px] sm:inline-block ${
                settings.sendContextMemory
                  ? "border-emerald-400/25 bg-emerald-500/15 text-emerald-200"
                  : "border-white/10 bg-white/[0.04] text-white/55"
              }`}
            >
              {settings.sendContextMemory ? "Memori Aktif" : "Memori Dijeda"}
            </span>
            <button
              type="button"
              onClick={onCloseMemory}
              aria-label="Kembali ke Home"
              title="Kembali ke Home"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Navigasi horizontal mobile (< md) */}
        <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-white/[0.06] px-4 py-2.5 md:hidden">
          {MEMORY_NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition ${
                activeSection === item.id
                  ? "border-violet-300/45 bg-violet-500/25 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/60"
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>

        <div className="nx-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6">
          <div key={activeSection} className="nx-section-in mx-auto max-w-3xl space-y-5">
            {activeSection === "facts" && (
              <>
                <form
                  onSubmit={handleAdd}
                  className="space-y-3 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newFact}
                      onChange={(e) => setNewFact(e.target.value)}
                      placeholder="Tambahkan fakta atau preferensi baru yang ingin Nexus ingat..."
                      className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#100d1a] px-3.5 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!newFact.trim()}
                      className="nx-keep-white nx-btn-primary shrink-0 rounded-xl px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
                    >
                      Simpan
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setNewFact(tpl)}
                        className="rounded-full border border-violet-300/20 bg-violet-500/10 px-2.5 py-1 text-[10px] text-violet-200/85 transition hover:bg-violet-500/20"
                      >
                        + {tpl.slice(0, 34)}
                        {tpl.length > 34 ? "..." : ""}
                      </button>
                    ))}
                  </div>
                </form>

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter memori personal..."
                  className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
                />

                {filteredFacts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center text-xs text-white/50">
                    Belum ada memori yang cocok. Tambahkan di atas atau biarkan Auto-Memory menawarkannya saat kamu mengobrol di Chat.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredFacts.map((fact) => {
                      const isEditing = editingId === fact.id;
                      return (
                        <div
                          key={fact.id}
                          className="rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4"
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                autoFocus
                                className="w-full rounded-xl border border-violet-400/50 bg-[#100d1a] px-3 py-2 text-xs text-white focus:outline-none"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="rounded-full border border-white/10 px-3 py-1 text-[11px] text-white/65"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(fact.id)}
                                  className="nx-keep-white nx-btn-primary rounded-full px-3.5 py-1 text-[11px] font-medium text-white"
                                >
                                  Simpan
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-xs leading-relaxed text-white/90">{fact.text}</p>
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(fact.id);
                                    setEditDraft(fact.text);
                                  }}
                                  className="text-[11px] text-violet-300 hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoveFact(fact.id)}
                                  className="text-[11px] text-rose-300/80 hover:text-rose-200"
                                >
                                  Hapus
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {activeSection === "summaries" && (
              <>
                {summarizedThreads.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
                    <p className="text-sm font-medium text-white">Belum ada ringkasan thread</p>
                    <p className="mt-1 text-xs text-white/50">
                      Klik indikator token di header Chat lalu pilih <strong>Ringkas Konteks Sekarang</strong> pada obrolan panjang (6+ pesan) untuk menyimpannya di sini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {summarizedThreads.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-2xl border border-emerald-400/20 bg-[#181326]/85 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold text-white">{t.title}</h3>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenThread(t.id)}
                              className="rounded-full border border-violet-300/25 bg-violet-500/15 px-3 py-1 text-[11px] text-violet-100 hover:bg-violet-500/30"
                            >
                              Buka Chat
                            </button>
                            <button
                              type="button"
                              onClick={() => onClearThreadSummary(t.id)}
                              className="text-[11px] text-rose-300/80 hover:text-rose-200"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                        <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-white/70">
                          {t.contextSummary}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeSection === "context" && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4">
                    <p className="text-[11px] text-white/50">Memori Personal</p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {settings.sendContextMemory ? profile.personalFacts.length : 0} aktif
                    </p>
                  </div>
                  <div className="rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4">
                    <p className="text-[11px] text-white/50">Knowledge Base</p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {activeDocsCount} dokumen
                    </p>
                  </div>
                  <div className="rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4">
                    <p className="text-[11px] text-white/50">Ringkasan Thread</p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {summarizedThreads.length} thread
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300/80">
                    Ringkasan Konteks yang Dikenali Nexus
                  </h3>
                  <pre className="nx-scroll mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-black/30 p-3.5 font-mono text-[11px] leading-relaxed text-slate-200/85">
{[
  `Profil: ${profile.displayName} (${profile.role || "Personal Workspace"})`,
  `Bahasa: ${profile.language.toUpperCase()} · Gaya: ${profile.tone} · Format: ${profile.answerFormat}`,
  settings.sendContextMemory && profile.personalFacts.length > 0
    ? `\nMemori Personal:\n${profile.personalFacts.map((f) => `- ${f.text}`).join("\n")}`
    : "\nMemori Personal: (kosong / dijeda)",
  activeDocsCount > 0
    ? `\nKnowledge Base Aktif (${activeDocsCount}):\n${docs
        .filter((d) => d.enabled)
        .map((d) => `- ${d.title}`)
        .join("\n")}`
    : "\nKnowledge Base Aktif: (belum ada dokumen)",
].join("\n")}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
