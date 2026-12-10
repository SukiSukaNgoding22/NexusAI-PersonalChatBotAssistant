import { useState, type ReactNode } from "react";
import type { ChatThread, ThreadCategory } from "@/types/chat";

interface HistorySidebarProps {
  threads: ChatThread[];
  activeThreadId: string | null;
  searchQuery: string;
  confirmBeforeDelete?: boolean;
  maskPreview?: boolean;
  onSearchChange: (value: string) => void;
  onSelectThread: (id: string) => void;
  onDeleteThread: (id: string) => void;
}

const CATEGORY_BADGES: Record<ThreadCategory, { bg: string; icon: ReactNode }> = {
  doc: {
    bg: "bg-violet-500/20 text-violet-300 border-violet-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6" />
      </svg>
    ),
  },
  voice: {
    bg: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
        <rect x="9" y="2" width="6" height="12" rx="3" />
        <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
        <path d="M12 19v3" />
      </svg>
    ),
  },
  analytics: {
    bg: "bg-purple-500/25 text-purple-300 border-purple-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
        <path d="M3 3v18h18" />
        <path d="M7 16v-5" />
        <path d="M12 16V8" />
        <path d="M17 16v-8" />
      </svg>
    ),
  },
  creative: {
    bg: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-300/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
        <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
      </svg>
    ),
  },
  general: {
    bg: "bg-violet-500/20 text-violet-200 border-violet-300/20",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
        <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
      </svg>
    ),
  },
};

function isToday(timestamp: number): boolean {
  const now = new Date();
  const d = new Date(timestamp);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function HistorySidebar({
  threads,
  activeThreadId,
  searchQuery,
  confirmBeforeDelete = true,
  maskPreview = false,
  onSearchChange,
  onSelectThread,
  onDeleteThread,
}: HistorySidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const todayThreads = threads.filter((t) => isToday(t.updatedAt));
  const earlierThreads = threads.filter((t) => !isToday(t.updatedAt));
  const featured = todayThreads[0] ?? null;
  const restToday = todayThreads.slice(1);

  const handleRequestDelete = (id: string) => {
    if (!confirmBeforeDelete) {
      onDeleteThread(id);
      return;
    }
    if (pendingDeleteId === id) {
      onDeleteThread(id);
      setPendingDeleteId(null);
    } else {
      setPendingDeleteId(id);
    }
  };

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 p-5 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
      {/* Header History */}
      <div className="flex items-center justify-between pb-4">
        <h2 className="text-lg font-medium tracking-tight text-white">History</h2>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((v) => !v);
            if (searchOpen) onSearchChange("");
          }}
          aria-label="Cari riwayat chat"
          className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
            searchOpen
              ? "bg-violet-500/25 text-violet-200"
              : "text-white/65 hover:bg-white/10 hover:text-white"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>
      </div>

      {searchOpen && (
        <div className="mb-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari percakapan..."
            autoFocus
            className="w-full rounded-xl border border-violet-300/15 bg-[#181326]/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
          />
        </div>
      )}

      <div className="h-px w-full bg-white/[0.07]" />

      {/* Daftar riwayat */}
      <div className="nx-scroll mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
        {todayThreads.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-[11px] font-medium tracking-wide text-white/45">Today</p>

            {/* Kartu utama (featured card) */}
            {featured && (
              <div
                onClick={() => {
                  setPendingDeleteId(null);
                  onSelectThread(featured.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelectThread(featured.id);
                }}
                className={`group relative cursor-pointer overflow-hidden rounded-2xl border p-3.5 transition ${
                  featured.id === activeThreadId
                    ? "nx-card-active border-violet-300/45 bg-[#221936]/95"
                    : "border-white/[0.06] bg-[#181326]/75 hover:border-violet-300/20"
                }`}
              >
                <div className="mb-3 flex h-16 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/20 via-purple-500/15 to-fuchsia-500/20">
                  <div className="relative flex h-10 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-violet-400 via-purple-500 to-fuchsia-500 shadow-[0_6px_18px_-4px_rgba(167,139,250,0.7)]">
                    <div className="h-1 w-6 rounded-full bg-white/85" />
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${CATEGORY_BADGES[featured.category].bg}`}
                  >
                    {CATEGORY_BADGES[featured.category].icon}
                  </span>
                  <span
                    className={`line-clamp-2 flex-1 text-xs font-medium leading-snug text-white/90 transition ${
                      maskPreview ? "blur-[4px] group-hover:blur-0" : ""
                    }`}
                  >
                    {featured.title}
                  </span>
                  <button
                    type="button"
                    aria-label="Hapus percakapan"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRequestDelete(featured.id);
                    }}
                    className={`shrink-0 rounded-full transition ${
                      pendingDeleteId === featured.id
                        ? "bg-rose-500/85 px-2 py-0.5 text-[10px] font-medium text-white opacity-100"
                        : "flex h-6 w-6 items-center justify-center text-white/40 opacity-0 hover:bg-white/10 hover:text-rose-300 group-hover:opacity-100"
                    }`}
                  >
                    {pendingDeleteId === featured.id ? (
                      "Hapus?"
                    ) : (
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
                        <circle cx="5" cy="12" r="1.7" />
                        <circle cx="12" cy="12" r="1.7" />
                        <circle cx="19" cy="12" r="1.7" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            )}

            {restToday.map((thread) => (
              <ThreadRow
                key={thread.id}
                thread={thread}
                isActive={thread.id === activeThreadId}
                maskPreview={maskPreview}
                isConfirmingDelete={pendingDeleteId === thread.id}
                onSelect={() => {
                  setPendingDeleteId(null);
                  onSelectThread(thread.id);
                }}
                onDelete={() => handleRequestDelete(thread.id)}
              />
            ))}
          </div>
        )}

        {earlierThreads.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-[11px] font-medium tracking-wide text-white/45">Yesterday</p>
            {earlierThreads.map((thread) => (
              <ThreadRow
                key={thread.id}
                thread={thread}
                isActive={thread.id === activeThreadId}
                maskPreview={maskPreview}
                isConfirmingDelete={pendingDeleteId === thread.id}
                onSelect={() => {
                  setPendingDeleteId(null);
                  onSelectThread(thread.id);
                }}
                onDelete={() => handleRequestDelete(thread.id)}
              />
            ))}
          </div>
        )}

        {threads.length === 0 && (
          <p className="py-10 text-center text-xs text-white/45">Tidak ada percakapan ditemukan.</p>
        )}
      </div>
    </aside>
  );
}

interface ThreadRowProps {
  thread: ChatThread;
  isActive: boolean;
  maskPreview: boolean;
  isConfirmingDelete: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

function ThreadRow({
  thread,
  isActive,
  maskPreview,
  isConfirmingDelete,
  onSelect,
  onDelete,
}: ThreadRowProps) {
  const badge = CATEGORY_BADGES[thread.category];

  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onSelect();
      }}
      className={`group flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition ${
        isActive
          ? "nx-card-active border-violet-300/45 bg-[#221936]/95 text-white"
          : "border-white/[0.05] bg-[#181326]/70 text-white/80 hover:border-violet-300/20 hover:text-white"
      }`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${badge.bg}`}
      >
        {badge.icon}
      </span>
      <span
        className={`line-clamp-2 flex-1 text-xs leading-snug transition ${
          maskPreview ? "blur-[4px] group-hover:blur-0" : ""
        }`}
      >
        {thread.title}
      </span>
      <button
        type="button"
        aria-label="Hapus percakapan"
        title={isConfirmingDelete ? "Klik lagi untuk hapus" : "Hapus percakapan"}
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className={`shrink-0 rounded-full transition ${
          isConfirmingDelete
            ? "bg-rose-500/85 px-2 py-0.5 text-[10px] font-medium text-white opacity-100"
            : "flex h-6 w-6 items-center justify-center text-white/35 opacity-0 hover:bg-white/10 hover:text-rose-300 group-hover:opacity-100"
        }`}
      >
        {isConfirmingDelete ? (
          "Hapus?"
        ) : (
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
            <circle cx="5" cy="12" r="1.7" />
            <circle cx="12" cy="12" r="1.7" />
            <circle cx="19" cy="12" r="1.7" />
          </svg>
        )}
      </button>
    </div>
  );
}
