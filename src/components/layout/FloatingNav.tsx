import type { CSSProperties, ReactNode } from "react";
import { AVATAR_GRADIENTS } from "@/features/user/components/UserSidebar";
import type { NavTab } from "@/types/navigation";
import type { AccentTheme } from "@/types/settings";
import type { AvatarStyleId } from "@/types/user";

type HomePillTab = "chat" | "home" | "settings";
type RailItemId = "home" | "chat" | "search" | "library" | "memory" | "settings";

const ICONS: Record<RailItemId, ReactNode> = {
  chat: (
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
  home: (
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
  search: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[19px] w-[19px]"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  ),
  library: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[19px] w-[19px]"
    >
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      <path d="M8 7h8" />
      <path d="M8 11h5" />
    </svg>
  ),
  memory: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[19px] w-[19px]"
    >
      <circle cx="12" cy="5" r="2.1" />
      <circle cx="5.5" cy="12" r="2.1" />
      <circle cx="18.5" cy="12" r="2.1" />
      <circle cx="12" cy="19" r="2.1" />
      <circle cx="12" cy="12" r="1.8" />
      <path d="M12 7.1v3.1M12 13.8v3.1M7.6 12h2.6M13.8 12h2.6M7.1 10.4l3.3-3.8M16.9 10.4l-3.3-3.8M7.1 13.6l3.3 3.8M16.9 13.6l-3.3 3.8" />
    </svg>
  ),
  settings: (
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
};

const HORIZONTAL_ITEMS: { id: HomePillTab; label: string; offsetX: number; width: number }[] = [
  { id: "chat", label: "Chat", offsetX: -60, width: 48 },
  { id: "home", label: "Home", offsetX: 0, width: 56 },
  { id: "settings", label: "Settings", offsetX: 60, width: 48 },
];

const VERTICAL_ITEMS: { id: RailItemId; label: string; offsetY: number; delayMs: number }[] = [
  { id: "home", label: "Home", offsetY: -130, delayMs: 210 },
  { id: "chat", label: "Chat", offsetY: -78, delayMs: 180 },
  { id: "search", label: "Quick Search (Ctrl+K)", offsetY: -26, delayMs: 150 },
  { id: "library", label: "Library / Knowledge Base", offsetY: 26, delayMs: 150 },
  { id: "memory", label: "Memory Hub", offsetY: 78, delayMs: 180 },
  { id: "settings", label: "Settings", offsetY: 130, delayMs: 210 },
];

const OPEN_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const CLOSE_EASE = "cubic-bezier(0.4, 0, 0.2, 1)";

const THEME_STYLES: Record<
  AccentTheme,
  {
    shell: string;
    activeBtn: string;
    inactiveBtn: string;
    activeDot: string;
    tooltip: string;
    sidebarBtnActive: string;
    sidebarBtnIdle: string;
    avatarRingActive: string;
    avatarRingIdle: string;
  }
> = {
  default: {
    shell:
      "border-violet-200/[0.12] bg-[#100d1a]/88 shadow-[0_16px_44px_-10px_rgba(0,0,0,0.85),0_0_32px_-12px_rgba(167,139,250,0.45)] before:via-violet-300/45",
    activeBtn:
      "nx-keep-white border-violet-300/50 bg-gradient-to-b from-violet-500/40 to-fuchsia-500/25 text-white shadow-[0_0_24px_-4px_rgba(167,139,250,0.85)]",
    inactiveBtn:
      "border-transparent text-white/60 hover:border-white/10 hover:bg-white/10 hover:text-white",
    activeDot: "bg-violet-200 shadow-[0_0_8px_2px_rgba(196,181,253,0.9)]",
    tooltip: "border-violet-200/15 bg-[#100d1a]/95 text-violet-100",
    sidebarBtnActive: "bg-violet-500/25 text-violet-200",
    sidebarBtnIdle: "text-white/55 hover:bg-white/10 hover:text-white",
    avatarRingActive:
      "ring-2 ring-violet-300 ring-offset-2 ring-offset-[#100d1a] shadow-[0_0_24px_-2px_rgba(167,139,250,0.95)]",
    avatarRingIdle:
      "ring-2 ring-violet-300/25 shadow-[0_0_18px_-4px_rgba(167,139,250,0.7)]",
  },
  dark: {
    shell:
      "border-white/[0.12] bg-[#121216]/94 shadow-[0_16px_44px_-10px_rgba(0,0,0,0.92)] before:via-white/25",
    activeBtn:
      "nx-keep-white border-zinc-300/35 bg-gradient-to-b from-zinc-600/80 to-zinc-700/80 text-white shadow-[0_0_18px_-6px_rgba(255,255,255,0.35)]",
    inactiveBtn:
      "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/10 hover:text-white",
    activeDot: "bg-zinc-200 shadow-[0_0_6px_1px_rgba(255,255,255,0.7)]",
    tooltip: "border-white/12 bg-[#18181c]/95 text-zinc-100",
    sidebarBtnActive: "bg-white/12 text-white",
    sidebarBtnIdle: "text-zinc-400 hover:bg-white/10 hover:text-white",
    avatarRingActive:
      "ring-2 ring-zinc-200 ring-offset-2 ring-offset-[#121216] shadow-[0_0_18px_-4px_rgba(255,255,255,0.5)]",
    avatarRingIdle: "ring-2 ring-white/15",
  },
  light: {
    shell:
      "border-slate-900/[0.12] bg-white/92 shadow-[0_16px_40px_-12px_rgba(15,23,42,0.22)] before:via-violet-400/40",
    activeBtn:
      "nx-keep-white border-violet-500/30 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 text-white shadow-[0_6px_20px_-6px_rgba(124,58,237,0.7)]",
    inactiveBtn:
      "border-transparent text-slate-600 hover:border-slate-900/10 hover:bg-slate-900/[0.06] hover:text-slate-900",
    activeDot: "bg-white/95 shadow-[0_0_6px_1px_rgba(255,255,255,0.85)]",
    tooltip: "border-slate-900/10 bg-white/95 text-slate-800 shadow-lg",
    sidebarBtnActive: "bg-violet-500/15 text-violet-700",
    sidebarBtnIdle: "text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-900",
    avatarRingActive:
      "ring-2 ring-violet-600 ring-offset-2 ring-offset-white shadow-[0_0_18px_-4px_rgba(124,58,237,0.6)]",
    avatarRingIdle: "ring-2 ring-violet-500/25",
  },
};

interface FloatingNavProps {
  activeTab: NavTab;
  theme: AccentTheme;
  searchOpen?: boolean;
  onNavigate: (tab: NavTab) => void;
  onOpenSearch: () => void;
  userName: string;
  avatarStyle?: AvatarStyleId;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

export function FloatingNav({
  activeTab,
  theme,
  searchOpen = false,
  onNavigate,
  onOpenSearch,
  userName,
  avatarStyle = "violet",
  sidebarOpen = true,
  onToggleSidebar,
}: FloatingNavProps) {
  const isHome = activeTab === "home";
  const isUserActive = activeTab === "user";
  const initials = (userName.trim().slice(0, 2) || "NX").toUpperCase();
  const styles = THEME_STYLES[theme];

  const handleRailAction = (id: RailItemId) => {
    if (id === "search") {
      onOpenSearch();
      return;
    }
    onNavigate(id);
  };

  // 1. Bottom Horizontal Pill — membuka dari tengah ke kiri & kanan, menutup dari kedua sisi ke tengah
  const bottomShellStyle: CSSProperties = {
    width: isHome ? "184px" : "48px",
    height: "64px",
    opacity: isHome ? 1 : 0,
    transform: isHome ? "scale(1)" : "scale(0.84)",
    transition: isHome
      ? `width 460ms ${OPEN_EASE} 140ms, transform 460ms ${OPEN_EASE} 140ms, opacity 280ms ease-out 140ms, background-color 280ms ease, border-color 280ms ease`
      : `width 280ms ${CLOSE_EASE} 0ms, transform 280ms ${CLOSE_EASE} 0ms, opacity 210ms ease-in 50ms, background-color 280ms ease, border-color 280ms ease`,
  };

  // 2. Left Vertical Rail — membuka dari tengah ke atas & bawah, menutup dari atas & bawah ke tengah
  const leftShellStyle: CSSProperties = {
    width: "64px",
    height: !isHome ? "328px" : "48px",
    opacity: !isHome ? 1 : 0,
    transform: !isHome ? "scale(1)" : "scale(0.84)",
    transition: !isHome
      ? `height 480ms ${OPEN_EASE} 140ms, transform 460ms ${OPEN_EASE} 140ms, opacity 280ms ease-out 140ms, background-color 280ms ease, border-color 280ms ease`
      : `height 280ms ${CLOSE_EASE} 0ms, transform 280ms ${CLOSE_EASE} 0ms, opacity 210ms ease-in 50ms, background-color 280ms ease, border-color 280ms ease`,
  };

  // 3. Bottom-Left Utility Capsule — ikut center-out / both-sides-in selaras dengan rail kiri
  const utilityShellStyle: CSSProperties = {
    width: "64px",
    height: !isHome ? "116px" : "44px",
    opacity: !isHome ? 1 : 0,
    transform: !isHome ? "scale(1)" : "scale(0.84)",
    transition: !isHome
      ? `height 460ms ${OPEN_EASE} 200ms, transform 460ms ${OPEN_EASE} 200ms, opacity 280ms ease-out 200ms, background-color 280ms ease, border-color 280ms ease`
      : `height 260ms ${CLOSE_EASE} 0ms, transform 260ms ${CLOSE_EASE} 0ms, opacity 190ms ease-in 40ms, background-color 280ms ease, border-color 280ms ease`,
  };

  return (
    <>
      {/* 1. Bottom Horizontal Pill (Home) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-7 z-30 flex justify-center px-4 sm:bottom-9">
        <nav
          aria-label="Home navigation"
          aria-hidden={!isHome}
          style={bottomShellStyle}
          className={`relative rounded-full border backdrop-blur-2xl before:pointer-events-none before:absolute before:inset-x-6 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:to-transparent ${
            styles.shell
          } ${isHome ? "pointer-events-auto" : "pointer-events-none"}`}
        >
          {HORIZONTAL_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const itemStyle: CSSProperties = {
              width: `${item.width}px`,
              height: "48px",
              transform: isHome
                ? `translate3d(calc(-50% + ${item.offsetX}px), 0, 0) scale(1)`
                : "translate3d(-50%, 0, 0) scale(0.55)",
              opacity: isHome ? 1 : 0,
              transition: isHome
                ? `transform 460ms ${OPEN_EASE} ${item.offsetX === 0 ? 150 : 190}ms, opacity 300ms ease-out ${item.offsetX === 0 ? 150 : 200}ms, background-color 220ms ease, border-color 220ms ease, color 220ms ease`
                : `transform 260ms ${CLOSE_EASE} 0ms, opacity 180ms ease-in 0ms, background-color 220ms ease, border-color 220ms ease, color 220ms ease`,
            };

            return (
              <button
                key={item.id}
                type="button"
                tabIndex={isHome ? 0 : -1}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
                style={itemStyle}
                className={`group absolute top-2 left-1/2 flex items-center justify-center rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ${
                  isActive ? styles.activeBtn : styles.inactiveBtn
                }`}
              >
                <span className="transition-transform duration-200 group-hover:scale-110">
                  {ICONS[item.id]}
                </span>
                {isActive && (
                  <span
                    className={`absolute bottom-1.5 h-1 w-1 rounded-full ${styles.activeDot}`}
                  />
                )}
                <span
                  className={`pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] tracking-wider opacity-0 backdrop-blur-md transition-all duration-200 group-hover:-translate-y-0.5 group-hover:opacity-100 ${styles.tooltip}`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* 2. Left Vertical Rail (Workspace — desktop & tablet >= sm) */}
      <div className="pointer-events-none fixed top-[96px] left-5 z-30 hidden h-[328px] w-16 items-center justify-center sm:flex">
        <nav
          aria-label="Workspace navigation"
          aria-hidden={isHome}
          style={leftShellStyle}
          className={`relative rounded-full border backdrop-blur-2xl before:pointer-events-none before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:to-transparent ${
            styles.shell
          } ${!isHome ? "pointer-events-auto" : "pointer-events-none"}`}
        >
          {VERTICAL_ITEMS.map((item) => {
            const isActive = item.id === "search" ? searchOpen : activeTab === item.id;
            const itemStyle: CSSProperties = {
              width: "44px",
              height: "44px",
              transform: !isHome
                ? `translate3d(0, calc(-50% + ${item.offsetY}px), 0) scale(1)`
                : "translate3d(0, -50%, 0) scale(0.55)",
              opacity: !isHome ? 1 : 0,
              transition: !isHome
                ? `transform 460ms ${OPEN_EASE} ${item.delayMs}ms, opacity 300ms ease-out ${item.delayMs}ms, background-color 220ms ease, border-color 220ms ease, color 220ms ease`
                : `transform 260ms ${CLOSE_EASE} 0ms, opacity 180ms ease-in 0ms, background-color 220ms ease, border-color 220ms ease, color 220ms ease`,
            };

            return (
              <button
                key={item.id}
                type="button"
                tabIndex={!isHome ? 0 : -1}
                aria-label={item.label}
                aria-current={item.id !== "search" && isActive ? "page" : undefined}
                onClick={() => handleRailAction(item.id)}
                style={itemStyle}
                className={`group absolute top-1/2 left-2.5 flex items-center justify-center rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ${
                  isActive ? styles.activeBtn : styles.inactiveBtn
                }`}
              >
                <span className="transition-transform duration-200 group-hover:scale-110">
                  {ICONS[item.id]}
                </span>
                <span
                  className={`pointer-events-none absolute top-1/2 left-[calc(100%+12px)] -translate-y-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] tracking-wider opacity-0 backdrop-blur-md transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 ${styles.tooltip}`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* 3. Kapsul utilitas kiri-bawah (avatar -> halaman User + toggle sidebar — desktop & tablet >= sm) */}
      <div className="pointer-events-none fixed bottom-5 left-5 z-30 hidden h-[116px] w-16 items-center justify-center sm:flex">
        <div
          aria-hidden={isHome}
          style={utilityShellStyle}
          className={`relative rounded-full border backdrop-blur-2xl ${styles.shell} ${
            !isHome ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          <button
            type="button"
            tabIndex={!isHome ? 0 : -1}
            onClick={() => onNavigate("user")}
            aria-label="User Profile"
            aria-current={isUserActive ? "page" : undefined}
            style={{
              transform: !isHome
                ? "translate3d(-50%, calc(-50% - 26px), 0) scale(1)"
                : "translate3d(-50%, -50%, 0) scale(0.55)",
              opacity: !isHome ? 1 : 0,
              transition: !isHome
                ? `transform 460ms ${OPEN_EASE} 230ms, opacity 280ms ease-out 230ms`
                : `transform 240ms ${CLOSE_EASE} 0ms, opacity 170ms ease-in 0ms`,
            }}
            className={`group absolute top-1/2 left-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${
              AVATAR_GRADIENTS[avatarStyle]
            } text-xs font-semibold text-slate-950 ${
              isUserActive ? styles.avatarRingActive : styles.avatarRingIdle
            }`}
          >
            {initials}
            <span
              className={`pointer-events-none absolute top-1/2 left-[calc(100%+14px)] -translate-y-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-normal tracking-wider opacity-0 backdrop-blur-md transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 ${styles.tooltip}`}
            >
              User Profile
            </span>
          </button>

          {onToggleSidebar && (
            <button
              type="button"
              tabIndex={!isHome ? 0 : -1}
              onClick={onToggleSidebar}
              aria-label={sidebarOpen ? "Sembunyikan panel kiri" : "Tampilkan panel kiri"}
              title={sidebarOpen ? "Sembunyikan panel kiri" : "Tampilkan panel kiri"}
              style={{
                transform: !isHome
                  ? "translate3d(-50%, calc(-50% + 26px), 0) scale(1)"
                  : "translate3d(-50%, -50%, 0) scale(0.55)",
                opacity: !isHome ? 1 : 0,
                transition: !isHome
                  ? `transform 460ms ${OPEN_EASE} 230ms, opacity 280ms ease-out 230ms, background-color 200ms ease, color 200ms ease`
                  : `transform 240ms ${CLOSE_EASE} 0ms, opacity 170ms ease-in 0ms, background-color 200ms ease, color 200ms ease`,
              }}
              className={`absolute top-1/2 left-1/2 flex h-10 w-10 items-center justify-center rounded-full ${
                sidebarOpen ? styles.sidebarBtnActive : styles.sidebarBtnIdle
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
      </div>

      {/* 4. Mobile Workspace Bottom Dock (< sm) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-3 sm:hidden">
        <nav
          aria-label="Mobile workspace navigation"
          aria-hidden={isHome}
          style={{
            opacity: !isHome ? 1 : 0,
            transform: !isHome ? "translate3d(0, 0, 0) scale(1)" : "translate3d(0, 14px, 0) scale(0.9)",
            transition: !isHome
              ? `transform 420ms ${OPEN_EASE} 140ms, opacity 260ms ease-out 140ms, background-color 280ms ease, border-color 280ms ease`
              : `transform 240ms ${CLOSE_EASE} 0ms, opacity 180ms ease-in 0ms, background-color 280ms ease, border-color 280ms ease`,
          }}
          className={`flex items-center gap-1 rounded-full border px-1.5 py-1.5 backdrop-blur-2xl ${styles.shell} ${
            !isHome ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          {VERTICAL_ITEMS.map((item) => {
            const isActive = item.id === "search" ? searchOpen : activeTab === item.id;
            return (
              <button
                key={`mobile-${item.id}`}
                type="button"
                tabIndex={!isHome ? 0 : -1}
                aria-label={item.label}
                aria-current={item.id !== "search" && isActive ? "page" : undefined}
                onClick={() => handleRailAction(item.id)}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  isActive ? styles.activeBtn : styles.inactiveBtn
                }`}
              >
                {ICONS[item.id]}
              </button>
            );
          })}

          <span className="mx-0.5 h-5 w-px bg-white/10" aria-hidden="true" />

          <button
            type="button"
            tabIndex={!isHome ? 0 : -1}
            onClick={() => onNavigate("user")}
            aria-label="User Profile"
            aria-current={isUserActive ? "page" : undefined}
            className={`flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br ${
              AVATAR_GRADIENTS[avatarStyle]
            } text-[10px] font-semibold text-slate-950 transition ${
              isUserActive ? styles.avatarRingActive : styles.avatarRingIdle
            }`}
          >
            {initials}
          </button>

          {onToggleSidebar && (
            <button
              type="button"
              tabIndex={!isHome ? 0 : -1}
              onClick={onToggleSidebar}
              aria-label={sidebarOpen ? "Sembunyikan panel kiri" : "Tampilkan panel kiri"}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                sidebarOpen ? styles.sidebarBtnActive : styles.sidebarBtnIdle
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
        </nav>
      </div>
    </>
  );
}
