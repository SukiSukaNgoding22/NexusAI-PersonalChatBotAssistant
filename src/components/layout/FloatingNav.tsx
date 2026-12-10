import type { CSSProperties, ReactNode } from "react";
import { AVATAR_GRADIENTS } from "@/features/user/components/UserSidebar";
import type { NavTab } from "@/types/navigation";
import type { AvatarStyleId } from "@/types/user";

type PrimaryPillTab = Exclude<NavTab, "user">;

const NAV_ITEMS: { id: PrimaryPillTab; label: string; icon: ReactNode }[] = [
  {
    id: "home",
    label: "Home",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H15v-6a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v6H4.5A1.5 1.5 0 0 1 3 20v-9.5Z" />
      </svg>
    ),
  },
  {
    id: "chat",
    label: "Chat",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
        <path d="M8 12h.01" />
        <path d="M12 12h.01" />
        <path d="M16 12h.01" />
      </svg>
    ),
  },
  {
    id: "settings",
    label: "Settings",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
      </svg>
    ),
  },
];

const HORIZONTAL_SLOTS: Record<PrimaryPillTab, { x: number; y: number; w: number }> = {
  chat: { x: 8, y: 8, w: 48 },
  home: { x: 64, y: 8, w: 56 },
  settings: { x: 128, y: 8, w: 48 },
};

const VERTICAL_SLOTS: Record<PrimaryPillTab, { x: number; y: number; w: number }> = {
  home: { x: 8, y: 8, w: 48 },
  chat: { x: 8, y: 68, w: 48 },
  settings: { x: 8, y: 128, w: 48 },
};

const MORPH_TRANSITION =
  "left 560ms cubic-bezier(0.22, 1, 0.36, 1), top 560ms cubic-bezier(0.22, 1, 0.36, 1), width 560ms cubic-bezier(0.22, 1, 0.36, 1), height 560ms cubic-bezier(0.22, 1, 0.36, 1), transform 560ms cubic-bezier(0.22, 1, 0.36, 1), background-color 350ms ease, border-color 350ms ease, box-shadow 350ms ease";

const ITEM_TRANSITION =
  "transform 560ms cubic-bezier(0.22, 1, 0.36, 1), width 560ms cubic-bezier(0.22, 1, 0.36, 1), background-color 300ms ease, border-color 300ms ease, color 300ms ease, box-shadow 300ms ease";

interface FloatingNavProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  userName: string;
  avatarStyle?: AvatarStyleId;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

export function FloatingNav({
  activeTab,
  onNavigate,
  userName,
  avatarStyle = "violet",
  sidebarOpen = true,
  onToggleSidebar,
}: FloatingNavProps) {
  const isDockedLeft = activeTab !== "home";
  const isUserActive = activeTab === "user";
  const initials = (userName.trim().slice(0, 2) || "NX").toUpperCase();

  const navStyle: CSSProperties = isDockedLeft
    ? {
        left: "20px",
        top: "96px",
        width: "64px",
        height: "184px",
        transform: "translate3d(0, 0, 0)",
        transition: MORPH_TRANSITION,
      }
    : {
        left: "50%",
        top: "calc(100% - 58px)",
        width: "184px",
        height: "64px",
        transform: "translate3d(-50%, -50%, 0)",
        transition: MORPH_TRANSITION,
      };

  return (
    <>
      <nav
        aria-label="Primary navigation"
        style={navStyle}
        className={`fixed z-30 rounded-full border backdrop-blur-2xl before:pointer-events-none before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-violet-300/45 before:to-transparent ${
          isDockedLeft
            ? "border-violet-200/[0.09] bg-[#100d1a]/90 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45),0_0_32px_-14px_rgba(167,139,250,0.35)]"
            : "border-white/15 bg-black/55 shadow-[0_14px_44px_-8px_rgba(0,0,0,.9),0_0_32px_-12px_rgba(167,139,250,.45)]"
        }`}
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const slot = isDockedLeft ? VERTICAL_SLOTS[item.id] : HORIZONTAL_SLOTS[item.id];

          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onNavigate(item.id)}
              style={{
                width: `${slot.w}px`,
                height: "48px",
                transform: `translate3d(${slot.x}px, ${slot.y}px, 0)`,
                transition: ITEM_TRANSITION,
              }}
              className={`group absolute top-0 left-0 flex items-center justify-center rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ${
                isActive
                  ? isDockedLeft
                    ? "nx-keep-white nx-btn-primary border-violet-300/50 text-white"
                    : "border-violet-300/50 bg-gradient-to-b from-violet-500/35 to-fuchsia-500/20 text-white shadow-[0_0_24px_-4px_rgba(167,139,250,.85)]"
                  : "border-transparent text-white/60 hover:border-white/10 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="transition-transform duration-300 group-hover:scale-110">
                {item.icon}
              </span>

              {isActive && !isDockedLeft && (
                <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-violet-200 shadow-[0_0_8px_2px_rgba(196,181,253,.9)]" />
              )}

              <span
                className={`pointer-events-none absolute whitespace-nowrap rounded-full border border-violet-200/15 bg-[#100d1a]/95 px-2.5 py-1 text-[11px] tracking-wider text-violet-100 opacity-0 backdrop-blur-md transition-all duration-200 group-hover:opacity-100 ${
                  isDockedLeft
                    ? "top-1/2 left-[calc(100%+12px)] -translate-y-1/2 group-hover:translate-x-0.5"
                    : "-top-10 left-1/2 -translate-x-1/2 group-hover:-translate-y-0.5"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Kapsul utilitas kiri-bawah (avatar → halaman User + toggle sidebar) saat mode workspace */}
      <div
        aria-hidden={!isDockedLeft}
        className={`fixed bottom-5 left-5 z-30 flex w-16 flex-col items-center gap-3 rounded-full border border-violet-200/[0.09] bg-[#100d1a]/90 py-3 backdrop-blur-2xl shadow-[0_18px_48px_-12px_rgba(0,0,0,0.85)] transition-all duration-500 ease-out ${
          isDockedLeft
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none translate-y-6 opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={() => onNavigate("user")}
          aria-label="User Profile"
          aria-current={isUserActive ? "page" : undefined}
          className={`group relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[avatarStyle]} text-xs font-semibold text-slate-950 transition hover:scale-105 ${
            isUserActive
              ? "ring-2 ring-violet-300 ring-offset-2 ring-offset-[#100d1a] shadow-[0_0_24px_-2px_rgba(167,139,250,0.95)]"
              : "ring-2 ring-violet-300/25 shadow-[0_0_18px_-4px_rgba(167,139,250,0.7)]"
          }`}
        >
          {initials}
          <span className="pointer-events-none absolute top-1/2 left-[calc(100%+14px)] -translate-y-1/2 whitespace-nowrap rounded-full border border-violet-200/15 bg-[#100d1a]/95 px-2.5 py-1 text-[11px] font-normal tracking-wider text-violet-100 opacity-0 backdrop-blur-md transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100">
            User Profile
          </span>
        </button>

        {isDockedLeft && onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? "Sembunyikan panel kiri" : "Tampilkan panel kiri"}
            title={sidebarOpen ? "Sembunyikan panel kiri" : "Tampilkan panel kiri"}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
              sidebarOpen
                ? "bg-violet-500/25 text-violet-200"
                : "text-white/55 hover:bg-white/10 hover:text-white"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-[18px] w-[18px]"
            >
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M9 4v16" />
            </svg>
          </button>
        )}
      </div>
    </>
  );
}
