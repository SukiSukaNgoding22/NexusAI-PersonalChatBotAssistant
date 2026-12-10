import type { NavTab } from "@/types/navigation";
import type { AccentTheme } from "@/types/settings";

interface WorkspaceHeaderProps {
  activeTab: NavTab;
  modelName: string;
  theme: AccentTheme;
  onCycleTheme: () => void;
  onGoHome: () => void;
  onNewChat: () => void;
}

const THEME_LABELS: Record<AccentTheme, string> = {
  default: "Tema: Default (Ungu)",
  dark: "Tema: Dark",
  light: "Tema: Light",
};

export function WorkspaceHeader({
  activeTab,
  modelName,
  theme,
  onCycleTheme,
  onGoHome,
  onNewChat,
}: WorkspaceHeaderProps) {
  return (
    <header className="nx-panel-in fixed inset-x-5 top-5 z-20 flex h-[60px] items-center justify-between rounded-[20px] border border-violet-200/[0.09] bg-[#100d1a]/88 px-5 backdrop-blur-2xl shadow-[0_14px_40px_-14px_rgba(0,0,0,0.45)]">
      {/* Brand kiri */}
      <button
        type="button"
        onClick={onGoHome}
        className="group flex items-center gap-3 text-left focus:outline-none"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-300 via-fuchsia-200 to-purple-400 text-[#0c0816] shadow-[0_0_20px_-4px_rgba(167,139,250,0.85)] transition-transform duration-300 group-hover:scale-105">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
            <path d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3L12 2.5Z" />
          </svg>
        </span>
        <span className="text-lg font-semibold tracking-tight text-white">Nexus</span>
      </button>

      {/* Aksi kanan */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <span className="hidden items-center gap-2 rounded-full border border-violet-300/15 bg-violet-500/10 px-3 py-1.5 text-xs text-violet-200/85 sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shadow-[0_0_10px_2px_rgba(167,139,250,0.9)]" />
          {modelName}
        </span>

        {/* Tombol cepat ganti tema (Default -> Dark -> Light) */}
        <button
          type="button"
          onClick={onCycleTheme}
          aria-label={THEME_LABELS[theme]}
          title={`${THEME_LABELS[theme]} — klik untuk ganti`}
          className="flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-xs text-white/75 transition hover:bg-white/10 hover:text-white"
        >
          {theme === "light" && (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          )}
          {theme === "dark" && (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          )}
          {theme === "default" && (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 text-violet-300">
              <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
            </svg>
          )}
          <span className="hidden capitalize md:inline">{theme}</span>
        </button>

        <button
          type="button"
          onClick={onNewChat}
          className="nx-keep-white nx-btn-primary flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium tracking-wide text-white transition hover:brightness-110 active:scale-[0.98]"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
            <path d="M12 2l2.1 6.3L20.4 10l-6.3 2.1L12 18.4l-2.1-6.3L3.6 10l6.3-1.7L12 2Z" />
          </svg>
          <span>{activeTab === "chat" ? "New Chat" : "Open Chat"}</span>
        </button>
      </div>
    </header>
  );
}
