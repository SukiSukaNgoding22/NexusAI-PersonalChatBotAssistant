import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { ArtifactPreviewPanel } from "@/features/chat/components/ArtifactPreviewPanel";
import {
  detectArtifactKind,
  getArtifactTitle,
  type PreviewArtifact,
} from "@/services/artifacts";
import type { ChatThread } from "@/types/chat";
import type { KnowledgeDoc } from "@/types/knowledge";

type LibrarySectionId = "docs" | "bookmarks" | "artifacts";

interface LibraryPageProps {
  docs: KnowledgeDoc[];
  threads: ChatThread[];
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onCloseLibrary: () => void;
  onAddDoc: (input: {
    title: string;
    content: string;
    tags?: string[];
    mimeType?: string;
  }) => void;
  onToggleDocEnabled: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onOpenThread: (threadId: string) => void;
}

const LIBRARY_NAV_ITEMS: { id: LibrarySectionId; title: string; subtitle: string }[] = [
  {
    id: "docs",
    title: "Knowledge Base",
    subtitle: "Dokumen lokal untuk konteks otomatis AI",
  },
  {
    id: "bookmarks",
    title: "Pesan Tersimpan",
    subtitle: "Daftar jawaban AI yang kamu bookmark",
  },
  {
    id: "artifacts",
    title: "Artifact & Lampiran",
    subtitle: "Kode HTML/SVG/Mermaid & file obrolan",
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extractArtifactsFromThreads(
  threads: ChatThread[]
): { artifact: PreviewArtifact; threadId: string; threadTitle: string; createdAt: number }[] {
  const results: {
    artifact: PreviewArtifact;
    threadId: string;
    threadTitle: string;
    createdAt: number;
  }[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;

  for (const thread of threads) {
    for (const msg of thread.messages) {
      if (msg.role !== "assistant" || !msg.content.includes("```")) continue;
      let match: RegExpExecArray | null;
      let idx = 0;
      fenceRegex.lastIndex = 0;
      while ((match = fenceRegex.exec(msg.content)) !== null) {
        const lang = (match[1] || "").trim();
        const code = (match[2] || "").trim();
        const kind = detectArtifactKind(lang, code);
        if (kind) {
          results.push({
            artifact: {
              id: `${msg.id}-${idx++}`,
              kind,
              title: `${getArtifactTitle(kind)} — ${thread.title}`,
              code,
              language: lang || kind,
            },
            threadId: thread.id,
            threadTitle: thread.title,
            createdAt: msg.createdAt,
          });
        }
      }
    }
  }

  return results.sort((a, b) => b.createdAt - a.createdAt);
}

export function LibraryPage({
  docs,
  threads,
  sidebarOpen,
  onToggleSidebar,
  onCloseLibrary,
  onAddDoc,
  onToggleDocEnabled,
  onDeleteDoc,
  onOpenThread,
}: LibraryPageProps) {
  const [activeSection, setActiveSection] = useState<LibrarySectionId>("docs");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [content, setContent] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [previewArtifact, setPreviewArtifact] = useState<PreviewArtifact | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentMeta =
    LIBRARY_NAV_ITEMS.find((item) => item.id === activeSection) ?? LIBRARY_NAV_ITEMS[0];

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.content.toLowerCase().includes(q) ||
        d.tags.some((t) => t.includes(q))
    );
  }, [docs, query]);

  const bookmarks = useMemo(() => {
    const list: {
      id: string;
      threadId: string;
      threadTitle: string;
      content: string;
      createdAt: number;
    }[] = [];
    for (const thread of threads) {
      for (const msg of thread.messages) {
        if (msg.bookmarked) {
          list.push({
            id: msg.id,
            threadId: thread.id,
            threadTitle: thread.title,
            content: msg.content,
            createdAt: msg.createdAt,
          });
        }
      }
    }
    const q = query.trim().toLowerCase();
    const sorted = list.sort((a, b) => b.createdAt - a.createdAt);
    return q
      ? sorted.filter(
          (b) =>
            b.threadTitle.toLowerCase().includes(q) || b.content.toLowerCase().includes(q)
        )
      : sorted;
  }, [threads, query]);

  const artifacts = useMemo(() => extractArtifactsFromThreads(threads), [threads]);

  const attachments = useMemo(() => {
    const items: {
      id: string;
      name: string;
      kind: "image" | "text";
      size: number;
      dataUrl?: string;
      threadId: string;
      threadTitle: string;
    }[] = [];
    for (const thread of threads) {
      for (const msg of thread.messages) {
        for (const att of msg.attachments ?? []) {
          items.push({
            id: `${msg.id}-${att.id}`,
            name: att.name,
            kind: att.kind,
            size: att.size,
            dataUrl: att.dataUrl,
            threadId: thread.id,
            threadTitle: thread.title,
          });
        }
      }
    }
    return items;
  }, [threads]);

  const enabledDocsCount = docs.filter((d) => d.enabled).length;

  const handleUploadFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    let added = 0;
    for (const file of files) {
      if (file.size > 512 * 1024) {
        setNotice(`File "${file.name}" melebihi batas 512 KB.`);
        continue;
      }
      try {
        const text = await file.text();
        if (text.trim()) {
          const ext = file.name.split(".").pop()?.toLowerCase() || "doc";
          onAddDoc({
            title: file.name,
            content: text,
            tags: [ext],
            mimeType: file.type || "text/plain",
          });
          added++;
        }
      } catch {
        setNotice(`Gagal membaca file "${file.name}".`);
      }
    }
    if (added > 0) {
      setNotice(`${added} dokumen ditambahkan ke Knowledge Base.`);
      window.setTimeout(() => setNotice(null), 3200);
    }
  };

  const handleCreateManualDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onAddDoc({
      title,
      content,
      tags: tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    });
    setTitle("");
    setTagsRaw("");
    setContent("");
    setCreating(false);
    setNotice("Dokumen berhasil disimpan ke Knowledge Base.");
    window.setTimeout(() => setNotice(null), 3000);
  };

  const renderSectionIcon = (id: LibrarySectionId) => {
    if (id === "docs") {
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4">
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      );
    }
    if (id === "bookmarks") {
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4">
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4">
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="m9 9 6 3-6 3V9Z" />
      </svg>
    );
  };

  return (
    <section className="relative z-10 flex h-full w-full pt-[80px] pr-2.5 pb-[calc(6rem+env(safe-area-inset-bottom))] pl-2.5 sm:pt-[96px] sm:pr-5 sm:pb-5 sm:pl-[100px]">
      {/* Sidebar kiri Library */}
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
            <h2 className="text-base font-semibold tracking-tight text-white">Library</h2>
            <p className="mt-0.5 text-xs text-white/45">
              Knowledge Base, Bookmarks &amp; Artifacts
            </p>
          </div>

          <nav className="space-y-1.5" aria-label="Kategori Library">
            {LIBRARY_NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              const badge =
                item.id === "docs"
                  ? docs.length
                  : item.id === "bookmarks"
                    ? bookmarks.length
                    : artifacts.length + attachments.length;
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
                      <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-white/70">
                        {badge}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-white/45">{item.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-2xl border border-violet-300/15 bg-violet-500/10 p-3.5 text-[11px] leading-relaxed text-violet-200/85">
            <p className="font-medium text-violet-100">RAG Lokal Aktif</p>
            <p className="mt-1 text-white/60">
              {enabledDocsCount} dari {docs.length} dokumen akan dicocokkan otomatis saat kamu bertanya di Chat.
            </p>
          </div>
        </div>
      </div>

      {/* Panel utama Library */}
      <div className="nx-main-in flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle menu Library"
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

          <div className="flex items-center gap-2">
            {activeSection === "docs" && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".md,.txt,.json,.csv,.js,.ts,.tsx,.jsx,.py,.html,.css,.sql,.yaml,.yml,.xml,.log"
                  onChange={(e) => void handleUploadFiles(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  Unggah File
                </button>
                <button
                  type="button"
                  onClick={() => setCreating((v) => !v)}
                  className="nx-keep-white nx-btn-primary rounded-full px-3.5 py-1.5 text-xs font-medium text-white transition hover:brightness-110"
                >
                  {creating ? "Tutup" : "+ Dokumen"}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onCloseLibrary}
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
          {LIBRARY_NAV_ITEMS.map((item) => (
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
          <div key={activeSection} className="nx-section-in mx-auto max-w-4xl space-y-5">
            {notice && (
              <div className="rounded-2xl border border-violet-300/25 bg-violet-500/15 px-4 py-2.5 text-xs text-violet-100">
                {notice}
              </div>
            )}

            {(activeSection === "docs" || activeSection === "bookmarks") && (
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  activeSection === "docs"
                    ? "Cari dokumen atau tag di Knowledge Base..."
                    : "Cari pesan yang di-bookmark..."
                }
                className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
              />
            )}

            {activeSection === "docs" && (
              <>
                {creating && (
                  <form
                    onSubmit={handleCreateManualDoc}
                    className="space-y-3 rounded-2xl border border-violet-300/25 bg-[#181326]/90 p-5"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-white/70">Judul Dokumen</span>
                        <input
                          type="text"
                          required
                          placeholder="Mis. Catatan Arsitektur Backend"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-[#100d1a] px-3 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-white/70">Tag (pisahkan koma)</span>
                        <input
                          type="text"
                          placeholder="kerja, api, referensi"
                          value={tagsRaw}
                          onChange={(e) => setTagsRaw(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-[#100d1a] px-3 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-white/70">Isi Dokumen / Catatan Referensi</span>
                      <textarea
                        rows={5}
                        required
                        placeholder="Tempel catatan, dokumentasi, atau materi referensi agar Nexus bisa merujuknya otomatis saat chat..."
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-[#100d1a] px-3 py-2 text-xs leading-relaxed text-white focus:border-violet-400/60 focus:outline-none"
                      />
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setCreating(false)}
                        className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-white/65 hover:text-white"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="nx-keep-white nx-btn-primary rounded-full px-4 py-1.5 text-xs font-medium text-white"
                      >
                        Simpan Dokumen
                      </button>
                    </div>
                  </form>
                )}

                {filteredDocs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
                    <p className="text-sm font-medium text-white">Knowledge Base masih kosong</p>
                    <p className="mt-1 text-xs text-white/50">
                      Unggah file `.md`, `.txt`, atau kode, atau klik <strong>+ Dokumen</strong> untuk menambahkan referensi lokal yang otomatis dibaca AI.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {filteredDocs.map((doc) => {
                      const isExpanded = expandedDocId === doc.id;
                      return (
                        <div
                          key={doc.id}
                          className="flex flex-col justify-between rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="truncate text-sm font-medium text-white">
                                {doc.title}
                              </h3>
                              <span className="shrink-0 rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] text-white/55">
                                {formatBytes(doc.size)}
                              </span>
                            </div>

                            {doc.tags.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {doc.tags.map((t) => (
                                  <span
                                    key={t}
                                    className="rounded-full border border-violet-300/20 bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-200"
                                  >
                                    #{t}
                                  </span>
                                ))}
                              </div>
                            )}

                            <p
                              className={`mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-white/65 ${
                                isExpanded ? "" : "line-clamp-3"
                              }`}
                            >
                              {doc.content}
                            </p>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-white/75">
                              <input
                                type="checkbox"
                                checked={doc.enabled}
                                onChange={() => onToggleDocEnabled(doc.id)}
                                className="h-3.5 w-3.5 accent-violet-500"
                              />
                              <span>Aktif untuk AI</span>
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDocId(isExpanded ? null : doc.id)
                                }
                                className="text-[11px] text-violet-300 hover:underline"
                              >
                                {isExpanded ? "Ringkas" : "Baca"}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteDoc(doc.id)}
                                className="text-[11px] text-rose-300/80 hover:text-rose-200"
                              >
                                Hapus
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {activeSection === "bookmarks" && (
              <>
                {bookmarks.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
                    <p className="text-sm font-medium text-white">Belum ada pesan yang disimpan</p>
                    <p className="mt-1 text-xs text-white/50">
                      Klik ikon bookmark pada jawaban AI di halaman Chat untuk menyimpannya di sini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {bookmarks.map((bm) => (
                      <div
                        key={bm.id}
                        className="rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium text-violet-200">
                            {bm.threadTitle}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenThread(bm.threadId)}
                            className="shrink-0 rounded-full border border-violet-300/25 bg-violet-500/15 px-3 py-1 text-[11px] text-violet-100 transition hover:bg-violet-500/30"
                          >
                            Buka Chat
                          </button>
                        </div>
                        <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-white/75">
                          {bm.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeSection === "artifacts" && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300/80">
                    Artifact Visual ({artifacts.length})
                  </h3>
                  {artifacts.length === 0 ? (
                    <p className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-xs text-white/50">
                      Belum ada blok kode `html`, `svg`, atau `mermaid` dari percakapan. Minta Nexus membuat diagram atau komponen HTML di Chat untuk muncul otomatis di sini.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {artifacts.map((item) => (
                        <div
                          key={item.artifact.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4"
                        >
                          <div className="min-w-0">
                            <span className="rounded-md bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] uppercase text-violet-200">
                              {item.artifact.kind}
                            </span>
                            <p className="mt-1.5 truncate text-xs font-medium text-white">
                              {item.threadTitle}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPreviewArtifact(item.artifact)}
                            className="nx-keep-white nx-btn-primary shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-medium text-white"
                          >
                            Preview
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300/80">
                    Lampiran Obrolan ({attachments.length})
                  </h3>
                  {attachments.length === 0 ? (
                    <p className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-xs text-white/50">
                      Belum ada gambar atau file yang diunggah di percakapan.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-3">
                      {attachments.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => onOpenThread(att.threadId)}
                          className="flex items-center gap-3 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-3 text-left transition hover:border-violet-300/35"
                        >
                          {att.kind === "image" && att.dataUrl ? (
                            <img
                              src={att.dataUrl}
                              alt={att.name}
                              className="h-10 w-10 shrink-0 rounded-xl object-cover"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-[10px] font-semibold text-violet-200">
                              DOC
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-white">{att.name}</p>
                            <p className="truncate text-[10px] text-white/45">
                              {att.threadTitle} · {formatBytes(att.size)}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ArtifactPreviewPanel
        artifact={previewArtifact}
        onClose={() => setPreviewArtifact(null)}
      />
    </section>
  );
}
