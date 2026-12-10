import { useState, type ReactNode } from "react";
import type { AvatarStyleId, UserSectionId } from "@/types/user";

export const AVATAR_GRADIENTS: Record<AvatarStyleId, string> = {
  violet: "from-violet-300 via-fuchsia-300 to-purple-500",
  fuchsia: "from-fuchsia-300 via-pink-400 to-purple-600",
  amethyst: "from-purple-300 via-violet-500 to-indigo-600",
  aurora: "from-violet-200 via-purple-400 to-fuchsia-600",
};

export interface UserNavItem {
  id: UserSectionId;
  title: string;
  subtitle: string;
  badgeClass: string;
  icon: ReactNode;
}

export const USER_NAV_ITEMS: UserNavItem[] = [
  {
    id: "profile",
    title: "Profile Overview",
    subtitle: "Identitas, bio & tampilan profil",
    badgeClass: "bg-violet-500/20 text-violet-300 border-violet-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <circle cx="12" cy="8" r="4" />
        <path d="M20 21a8 8 0 0 0-16 0" />
      </svg>
    ),
  },
  {
    id: "usage",
    title: "Usage Statistics",
    subtitle: "Statistik chat, pesan & token",
    badgeClass: "bg-purple-500/25 text-purple-300 border-purple-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <path d="M3 3v18h18" />
        <path d="M7 16v-5" />
        <path d="M12 16V8" />
        <path d="M17 16v-8" />
      </svg>
    ),
  },
  {
    id: "preferences",
    title: "Personal Preferences",
    subtitle: "Bahasa, gaya AI & memori personal",
    badgeClass: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
      </svg>
    ),
  },
  {
    id: "security",
    title: "Account & Security",
    subtitle: "Keamanan akses & sesi aktif",
    badgeClass: "bg-violet-500/20 text-violet-200 border-violet-300/25",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
];

interface UserSidebarProps {
  activeSection: UserSectionId;
  displayName: string;
  role: string;
  avatarStyle: AvatarStyleId;
  onSelectSection: (section: UserSectionId) => void;
}

export function UserSidebar({
  activeSection,
  displayName,
  role,
  avatarStyle,
  onSelectSection,
}: UserSidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const initials = (displayName.trim().slice(0, 2) || "NX").toUpperCase();
  const filtered = USER_NAV_ITEMS.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q)
    );
  });

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 p-5 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
      {/* Header container kiri — sama seperti History & Settings */}
      <div className="flex items-center justify-between pb-4">
        <h2 className="text-lg font-medium tracking-tight text-white">User</h2>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((v) => !v);
            if (searchOpen) setQuery("");
          }}
          aria-label="Cari menu user"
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
            placeholder="Cari menu user..."
            autoFocus
            className="w-full rounded-xl border border-violet-300/15 bg-[#181326]/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
          />
        </div>
      )}

      <div className="h-px w-full bg-white/[0.07]" />

      {/* Ringkasan profil di atas daftar menu */}
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-violet-300/15 bg-gradient-to-br from-violet-500/15 to-[#181326]/90 p-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[avatarStyle]} text-xs font-semibold text-slate-950 ring-2 ring-violet-300/25`}
        >
          {initials}
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-white">{displayName || "user"}</p>
          <p className="truncate text-[11px] text-violet-200/70">{role || "Personal Workspace"}</p>
        </div>
      </div>

      {/* Daftar kategori User */}
      <nav aria-label="User sections" className="nx-scroll mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
        <p className="text-[11px] font-medium tracking-wide text-white/45">Account</p>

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
