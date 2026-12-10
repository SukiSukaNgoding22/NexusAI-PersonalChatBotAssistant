import { useEffect, useState, type ReactNode } from "react";
import type { ChatThread, ThreadCategory } from "@/types/chat";

interface HistorySidebarProps {
  threads: ChatThread[];
  activeThreadId: string | null;
  searchQuery: string;
  confirmBeforeDelete?: boolean;
  maskPreview?: boolean;
  onSearchChange: (value: string) => void;
  onSelectThread: (id: string) => void;
  onPinThread: (id: string) => void;
  onRenameThread: (id: string, title: string) => void;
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

function PinIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

function PencilIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TrashIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function DotsIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <circle cx="5" cy="12" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="19" cy="12" r="1.7" />
    </svg>
  );
}

function isToday(timestamp: number): boolean {
  const now = new Date();
  const d = new Date(timestamp);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

interface ThreadActionMenuProps {
  thread: ChatThread;
  isOpen: boolean;
  isConfirmingDelete: boolean;
  onToggleOpen: () => void;
  onPin: () => void;
  onRename: () => void;
  onDelete: () => void;
}

function ThreadActionMenu({
  thread,
  isOpen,
  isConfirmingDelete,
  onToggleOpen,
  onPin,
  onRename,
  onDelete,
}: ThreadActionMenuProps) {
  return (
    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label="Opsi percakapan"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={onToggleOpen}
        className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
          isOpen
            ? "bg-white/15 text-white opacity-100"
            : "text-white/45 opacity-0 hover:bg-white/10 hover:text-white group-hover:opacity-100 focus-visible:opacity-100"
        }`}
      >
        <DotsIcon />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="nx-dropdown-in absolute right-0 top-[calc(100%+6px)] z-30 w-44 overflow-hidden rounded-2xl border border-violet-200/[0.12] bg-[#100d1a]/95 p-1.5 backdrop-blur-2xl shadow-[0_16px_40px_-10px_rgba(0,0,0,0.75)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={onPin}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-white/85 transition hover:bg-white/10 hover:text-white"
          >
            <PinIcon className="h-3.5 w-3.5 text-violet-300" />
            <span>{thread.pinned ? "Lepas Pin" : "Pin ke Atas"}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={onRename}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-white/85 transition hover:bg-white/10 hover:text-white"
          >
            <PencilIcon className="h-3.5 w-3.5 text-violet-300" />
            <span>Ubah Judul</span>
          </button>

          <div className="my-1 h-px bg-white/[0.07]" />

          <button
            type="button"
            role="menuitem"
            onClick={onDelete}
            className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition ${
              isConfirmingDelete
                ? "bg-rose-500/25 font-medium text-rose-200 hover:bg-rose-500/35"
                : "text-rose-300/90 hover:bg-rose-500/15 hover:text-rose-200"
            }`}
          >
            <TrashIcon className="h-3.5 w-3.5" />
            <span>{isConfirmingDelete ? "Klik Lagi untuk Hapus" : "Hapus"}</span>
          </button>
        </div>
      )}
    </div>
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
  onPinThread,
  onRenameThread,
  onDeleteThread,
}: HistorySidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"chats" | "bookmarks">("chats");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  useEffect(() => {
    if (!openMenuId) return;
    const onClose = () => {
      setOpenMenuId(null);
      setPendingDeleteId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("click", onClose);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", onClose);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenuId]);

  const pinnedThreads = threads.filter((t) => t.pinned);
  const unpinnedThreads = threads.filter((t) => !t.pinned);
  const todayThreads = unpinnedThreads.filter((t) => isToday(t.updatedAt));
  const earlierThreads = unpinnedThreads.filter((t) => !isToday(t.updatedAt));
  const featured = pinnedThreads.length === 0 ? (todayThreads[0] ?? null) : null;
  const restToday = featured ? todayThreads.slice(1) : todayThreads;

  const bookmarkedItems = threads.flatMap((t) =>
    t.messages
      .filter((m) => m.bookmarked)
      .map((m) => ({
        threadId: t.id,
        threadTitle: t.title,
        messageId: m.id,
        content: m.content,
      }))
  );

  const handleRequestDelete = (id: string) => {
    if (!confirmBeforeDelete) {
      onDeleteThread(id);
      setOpenMenuId(null);
      return;
    }
    if (pendingDeleteId === id) {
      onDeleteThread(id);
      setPendingDeleteId(null);
      setOpenMenuId(null);
    } else {
      setPendingDeleteId(id);
    }
  };

  const handlePin = (id: string) => {
    onPinThread(id);
    setOpenMenuId(null);
    setPendingDeleteId(null);
  };

  const startRename = (thread: ChatThread) => {
    setOpenMenuId(null);
    setPendingDeleteId(null);
    setEditingId(thread.id);
    setEditDraft(thread.title);
  };

  const commitRename = (id: string) => {
    if (editDraft.trim()) onRenameThread(id, editDraft);
    setEditingId(null);
  };

  const toggleMenu = (id: string) => {
    setPendingDeleteId(null);
    setOpenMenuId((cur) => (cur === id ? null : id));
  };

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 p-5 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
      {/* Header History */}
      <div className="flex items-center justify-between pb-3">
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

      {/* Tab ringkas: Chats | Bookmarks */}
      <div className="mb-3 flex gap-1.5 rounded-xl border border-white/[0.06] bg-[#181326]/70 p-1">
        <button
          type="button"
          onClick={() => setViewMode("chats")}
          className={`flex-1 rounded-lg py-1 text-[11px] font-medium transition ${
            viewMode === "chats" ? "bg-violet-500/25 text-white" : "text-white/55 hover:text-white"
          }`}
        >
          Chats
        </button>
        <button
          type="button"
          onClick={() => setViewMode("bookmarks")}
          className={`flex-1 rounded-lg py-1 text-[11px] font-medium transition ${
            viewMode === "bookmarks"
              ? "bg-violet-500/25 text-white"
              : "text-white/55 hover:text-white"
          }`}
        >
          Bookmarks ({bookmarkedItems.length})
        </button>
      </div>

      {searchOpen && viewMode === "chats" && (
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

      {viewMode === "bookmarks" ? (
        <div className="nx-scroll mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
          {bookmarkedItems.length === 0 && (
            <p className="py-10 text-center text-xs text-white/45">
              Belum ada pesan yang di-bookmark. Klik ikon bookmark pada balasan Nexus untuk menyimpannya di sini.
            </p>
          )}
          {bookmarkedItems.map((item) => (
            <button
              key={item.messageId}
              type="button"
              onClick={() => {
                onSelectThread(item.threadId);
                setViewMode("chats");
              }}
              className="w-full rounded-2xl border border-white/[0.06] bg-[#181326]/75 p-3 text-left transition hover:border-violet-300/30"
            >
              <p className="truncate text-[11px] font-semibold text-violet-300">
                {item.threadTitle}
              </p>
              <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-white/80">
                {item.content}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div className="nx-scroll mt-4 flex-1 space-y-5 overflow-y-auto pr-1 pb-24">
          {pinnedThreads.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-violet-300/80">
                <PinIcon className="h-3 w-3" />
                <span>Pinned</span>
              </p>
              {pinnedThreads.map((thread) => (
                <ThreadRow
                  key={thread.id}
                  thread={thread}
                  isActive={thread.id === activeThreadId}
                  maskPreview={maskPreview}
                  menuOpen={openMenuId === thread.id}
                  isConfirmingDelete={pendingDeleteId === thread.id}
                  isEditing={editingId === thread.id}
                  editDraft={editDraft}
                  onEditDraftChange={setEditDraft}
                  onCommitRename={() => commitRename(thread.id)}
                  onCancelRename={() => setEditingId(null)}
                  onToggleMenu={() => toggleMenu(thread.id)}
                  onStartRename={() => startRename(thread)}
                  onSelect={() => {
                    setOpenMenuId(null);
                    setPendingDeleteId(null);
                    onSelectThread(thread.id);
                  }}
                  onPin={() => handlePin(thread.id)}
                  onDelete={() => handleRequestDelete(thread.id)}
                />
              ))}
            </div>
          )}

          {todayThreads.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-medium tracking-wide text-white/45">Today</p>

              {featured && (
                <div
                  onClick={() => {
                    setOpenMenuId(null);
                    setPendingDeleteId(null);
                    onSelectThread(featured.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") onSelectThread(featured.id);
                  }}
                  className={`group relative cursor-pointer rounded-2xl border p-3.5 transition ${
                    featured.id === activeThreadId
                      ? "nx-card-active border-violet-300/45 bg-[#221936]/95"
                      : "border-white/[0.06] bg-[#181326]/75 hover:border-violet-300/20"
                  }`}
                >
                  <div className="mb-3 flex h-16 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-500/20 via-purple-500/15 to-fuchsia-500/20">
                    <div className="relative flex h-10 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-violet-400 via-purple-500 to-fuchsia-500 shadow-[0_6px_18px_-4px_rgba(167,139,250,0.7)]">
                      <div className="h-1 w-6 rounded-full bg-white/85" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${CATEGORY_BADGES[featured.category].bg}`}
                    >
                      {CATEGORY_BADGES[featured.category].icon}
                    </span>
                    {editingId === featured.id ? (
                      <input
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => commitRename(featured.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename(featured.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                        className="min-w-0 flex-1 rounded-md border border-violet-400/50 bg-[#100d1a] px-1.5 py-0.5 text-xs text-white focus:outline-none"
                      />
                    ) : (
                      <span
                        className={`line-clamp-2 flex-1 text-xs font-medium leading-snug text-white/90 transition ${
                          maskPreview ? "blur-[4px] group-hover:blur-0" : ""
                        }`}
                      >
                        {featured.title}
                      </span>
                    )}
                    <ThreadActionMenu
                      thread={featured}
                      isOpen={openMenuId === featured.id}
                      isConfirmingDelete={pendingDeleteId === featured.id}
                      onToggleOpen={() => toggleMenu(featured.id)}
                      onPin={() => handlePin(featured.id)}
                      onRename={() => startRename(featured)}
                      onDelete={() => handleRequestDelete(featured.id)}
                    />
                  </div>
                </div>
              )}

              {restToday.map((thread) => (
                <ThreadRow
                  key={thread.id}
                  thread={thread}
                  isActive={thread.id === activeThreadId}
                  maskPreview={maskPreview}
                  menuOpen={openMenuId === thread.id}
                  isConfirmingDelete={pendingDeleteId === thread.id}
                  isEditing={editingId === thread.id}
                  editDraft={editDraft}
                  onEditDraftChange={setEditDraft}
                  onCommitRename={() => commitRename(thread.id)}
                  onCancelRename={() => setEditingId(null)}
                  onToggleMenu={() => toggleMenu(thread.id)}
                  onStartRename={() => startRename(thread)}
                  onSelect={() => {
                    setOpenMenuId(null);
                    setPendingDeleteId(null);
                    onSelectThread(thread.id);
                  }}
                  onPin={() => handlePin(thread.id)}
                  onDelete={() => handleRequestDelete(thread.id)}
                />
              ))}
            </div>
          )}

          {earlierThreads.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-medium tracking-wide text-white/45">Earlier</p>
              {earlierThreads.map((thread) => (
                <ThreadRow
                  key={thread.id}
                  thread={thread}
                  isActive={thread.id === activeThreadId}
                  maskPreview={maskPreview}
                  menuOpen={openMenuId === thread.id}
                  isConfirmingDelete={pendingDeleteId === thread.id}
                  isEditing={editingId === thread.id}
                  editDraft={editDraft}
                  onEditDraftChange={setEditDraft}
                  onCommitRename={() => commitRename(thread.id)}
                  onCancelRename={() => setEditingId(null)}
                  onToggleMenu={() => toggleMenu(thread.id)}
                  onStartRename={() => startRename(thread)}
                  onSelect={() => {
                    setOpenMenuId(null);
                    setPendingDeleteId(null);
                    onSelectThread(thread.id);
                  }}
                  onPin={() => handlePin(thread.id)}
                  onDelete={() => handleRequestDelete(thread.id)}
                />
              ))}
            </div>
          )}

          {threads.length === 0 && (
            <p className="py-10 text-center text-xs text-white/45">
              Tidak ada percakapan ditemukan.
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

interface ThreadRowProps {
  thread: ChatThread;
  isActive: boolean;
  maskPreview: boolean;
  menuOpen: boolean;
  isConfirmingDelete: boolean;
  isEditing: boolean;
  editDraft: string;
  onEditDraftChange: (v: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onToggleMenu: () => void;
  onStartRename: () => void;
  onSelect: () => void;
  onPin: () => void;
  onDelete: () => void;
}

function ThreadRow({
  thread,
  isActive,
  maskPreview,
  menuOpen,
  isConfirmingDelete,
  isEditing,
  editDraft,
  onEditDraftChange,
  onCommitRename,
  onCancelRename,
  onToggleMenu,
  onStartRename,
  onSelect,
  onPin,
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
      className={`group relative flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition ${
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

      {isEditing ? (
        <input
          type="text"
          value={editDraft}
          onChange={(e) => onEditDraftChange(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onBlur={onCommitRename}
          onKeyDown={(e) => {
            if (e.key === "Enter") onCommitRename();
            if (e.key === "Escape") onCancelRename();
          }}
          autoFocus
          className="min-w-0 flex-1 rounded-md border border-violet-400/50 bg-[#100d1a] px-1.5 py-0.5 text-xs text-white focus:outline-none"
        />
      ) : (
        <span
          className={`line-clamp-2 flex-1 text-xs leading-snug transition ${
            maskPreview ? "blur-[4px] group-hover:blur-0" : ""
          }`}
        >
          {thread.title}
        </span>
      )}

      <ThreadActionMenu
        thread={thread}
        isOpen={menuOpen}
        isConfirmingDelete={isConfirmingDelete}
        onToggleOpen={onToggleMenu}
        onPin={onPin}
        onRename={onStartRename}
        onDelete={onDelete}
      />
    </div>
  );
}
