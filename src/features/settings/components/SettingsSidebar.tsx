import { useState, type ReactNode } from "react";
import type { SettingsSectionId } from "@/types/settings";

export interface SettingsNavItem {
  id: SettingsSectionId;
  title: string;
  subtitle: string;
  badgeClass: string;
  icon: ReactNode;
}

export const SETTINGS_NAV_ITEMS: SettingsNavItem[] = [
  {
    id: "providers",
    title: "AI Providers",
    subtitle: "API key dan koneksi provider",
    badgeClass: "bg-violet-500/20 text-violet-300 border-violet-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <path d="M12 2v4" />
        <path d="m16.2 7.8 2.9-2.9" />
        <path d="M18 12h4" />
        <path d="m16.2 16.2 2.9 2.9" />
        <path d="M12 18v4" />
        <path d="m4.9 19.1 2.9-2.9" />
        <path d="M2 12h4" />
        <path d="m4.9 4.9 2.9 2.9" />
      </svg>
    ),
  },
  {
    id: "models",
    title: "Models",
    subtitle: "Model default dan model favorit",
    badgeClass: "bg-purple-500/25 text-purple-300 border-purple-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <path d="M12 2 2 7l10 5 10-5-10-5Z" />
        <path d="m2 17 10 5 10-5" />
        <path d="m2 12 10 5 10-5" />
      </svg>
    ),
  },
  {
    id: "behavior",
    title: "AI Behavior",
    subtitle: "System prompt dan parameter AI",
    badgeClass: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <path d="M4 21v-7" />
        <path d="M4 10V3" />
        <path d="M12 21v-9" />
        <path d="M12 8V3" />
        <path d="M20 21v-5" />
        <path d="M20 12V3" />
        <path d="M2 14h4" />
        <path d="M10 8h4" />
        <path d="M18 16h4" />
      </svg>
    ),
  },
  {
    id: "appearance",
    title: "Appearance",
    subtitle: "Tema dan tampilan chat",
    badgeClass: "bg-violet-500/20 text-violet-200 border-violet-300/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
        <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
        <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
        <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6Z" />
      </svg>
    ),
  },
  {
    id: "privacy",
    title: "Privacy & Data",
    subtitle: "Privasi dan pengelolaan riwayat",
    badgeClass: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-300/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      </svg>
    ),
  },
  {
    id: "about",
    title: "About",
    subtitle: "Versi aplikasi dan informasi project",
    badgeClass: "bg-purple-500/20 text-violet-200 border-violet-300/20",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </svg>
    ),
  },
];

interface SettingsSidebarProps {
  activeSection: SettingsSectionId;
  onSelectSection: (section: SettingsSectionId) => void;
}

export function SettingsSidebar({
  activeSection,
  onSelectSection,
}: SettingsSidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = SETTINGS_NAV_ITEMS.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q)
    );
  });

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 p-5 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
      {/* Header container kiri — sama persis seperti History di halaman Chat */}
      <div className="flex items-center justify-between pb-4">
        <h2 className="text-lg font-medium tracking-tight text-white">Settings</h2>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((v) => !v);
            if (searchOpen) setQuery("");
          }}
          aria-label="Cari pengaturan"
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
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu settings..."
            autoFocus
            className="w-full rounded-xl border border-violet-300/15 bg-[#181326]/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
          />
        </div>
      )}

      <div className="h-px w-full bg-white/[0.07]" />

      {/* Daftar kategori Settings */}
      <nav aria-label="Settings sections" className="nx-scroll mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
        <p className="text-[11px] font-medium tracking-wide text-white/45">Workspace</p>

        {filtered.map((item) => {
          const isActive = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`group flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition ${
                isActive
                  ? "border-violet-300/45 bg-[#221936]/95 text-white shadow-[0_0_20px_-10px_rgba(167,139,250,0.75)]"
                  : "border-white/[0.05] bg-[#181326]/70 text-white/80 hover:border-violet-300/20 hover:bg-[#201833]/85 hover:text-white"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${item.badgeClass}`}
              >
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-white/95">
                  {item.title}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-white/45">
                  {item.subtitle}
                </span>
              </span>
            </button>
          );
        })}

        {filtered.length === 0 && (
          <p className="py-10 text-center text-xs text-white/45">Menu tidak ditemukan.</p>
        )}
      </nav>
    </aside>
  );
}
