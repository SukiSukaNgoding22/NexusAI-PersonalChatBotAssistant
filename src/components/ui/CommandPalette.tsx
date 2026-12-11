import { useEffect, useMemo, useRef, useState } from "react";
import type { ChatThread } from "@/types/chat";
import type { NavTab } from "@/types/navigation";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  threads: ChatThread[];
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onNewChat: () => void;
  onSelectThread: (id: string) => void;
  onOpenNotes: () => void;
  onCycleTheme: () => void;
}

export function CommandPalette({
  open,
  threads,
  onClose,
  onNavigate,
  onNewChat,
  onSelectThread,
  onOpenNotes,
  onCycleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: "act-new-chat",
        group: "Aksi Cepat",
        label: "Buat Percakapan Baru (New Chat)",
        hint: "Ctrl+Shift+N",
        run: () => {
          onNavigate("chat");
          onNewChat();
        },
      },
      {
        id: "act-notes",
        group: "Aksi Cepat",
        label: "Buka Notes & Tasks Personal",
        run: () => {
          onNavigate("chat");
          onOpenNotes();
        },
      },
      {
        id: "act-theme",
        group: "Aksi Cepat",
        label: "Ganti Tema (Default / Dark / Light)",
        run: onCycleTheme,
      },
      {
        id: "nav-home",
        group: "Navigasi",
        label: "Ke Halaman Home",
        run: () => onNavigate("home"),
      },
      {
        id: "nav-chat",
        group: "Navigasi",
        label: "Ke Halaman Chat",
        run: () => onNavigate("chat"),
      },
      {
        id: "nav-library",
        group: "Navigasi",
        label: "Ke Library / Knowledge Base",
        run: () => onNavigate("library"),
      },
      {
        id: "nav-memory",
        group: "Navigasi",
        label: "Ke Memory Hub",
        run: () => onNavigate("memory"),
      },
      {
        id: "nav-settings",
        group: "Navigasi",
        label: "Ke Halaman Settings",
        run: () => onNavigate("settings"),
      },
      {
        id: "nav-user",
        group: "Navigasi",
        label: "Ke Halaman User Profile",
        run: () => onNavigate("user"),
      },
    ];

    const threadItems: CommandItem[] = threads.slice(0, 12).map((t) => ({
      id: `thread-${t.id}`,
      group: "Riwayat Percakapan",
      label: t.title,
      hint: `${t.messages.length} pesan`,
      run: () => {
        onNavigate("chat");
        onSelectThread(t.id);
      },
    }));

    return [...base, ...threadItems];
  }, [onCycleTheme, onNavigate, onNewChat, onOpenNotes, onSelectThread, threads]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh] transition-opacity duration-250 ${
        open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-label="Tutup Command Palette"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-md"
      />

      <div
        className={`nx-panel relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border bg-[#100d1a]/95 shadow-2xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? "translate-y-0 scale-100 opacity-100" : "-translate-y-3 scale-95 opacity-0"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="h-4 w-4 shrink-0 text-violet-300"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            tabIndex={open ? 0 : -1}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && filtered[0]) {
                filtered[0].run();
                onClose();
              }
            }}
            placeholder="Cari percakapan, halaman, atau aksi..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
          />
          <kbd className="rounded-md border border-white/15 px-1.5 py-0.5 text-[10px] text-white/50">
            ESC
          </kbd>
        </div>

        <div className="nx-scroll max-h-80 space-y-1 overflow-y-auto p-2">
          {filtered.length === 0 && (
            <p className="py-8 text-center text-xs text-white/45">Tidak ada hasil cocok.</p>
          )}
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.run();
                onClose();
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition hover:bg-violet-500/20"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-white">{item.label}</p>
                <p className="text-[10px] text-white/45">{item.group}</p>
              </div>
              {item.hint && (
                <span className="shrink-0 rounded-md border border-white/10 px-2 py-0.5 text-[10px] text-white/50">
                  {item.hint}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
