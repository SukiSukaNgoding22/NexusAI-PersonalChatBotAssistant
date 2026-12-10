import type { NavTab } from "@/types/navigation";

interface WorkspaceHeaderProps {
  activeTab: NavTab;
  modelName: string;
  onGoHome: () => void;
  onNewChat: () => void;
}

export function WorkspaceHeader({
  activeTab,
  modelName,
  onGoHome,
  onNewChat,
}: WorkspaceHeaderProps) {
  return (
    <header className="nx-panel-in fixed inset-x-5 top-5 z-20 flex h-[60px] items-center justify-between rounded-[20px] border border-violet-200/[0.09] bg-[#100d1a]/88 px-5 backdrop-blur-2xl shadow-[0_14px_40px_-14px_rgba(0,0,0,0.85)]">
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
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-2 rounded-full border border-violet-300/15 bg-violet-500/10 px-3 py-1.5 text-xs text-violet-200/85 sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shadow-[0_0_10px_2px_rgba(167,139,250,0.9)]" />
          {modelName}
        </span>

        <button
          type="button"
          aria-label="Notifications"
          className="flex h-9 w-9 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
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
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onNewChat}
          className="flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 px-4 py-2 text-xs font-medium tracking-wide text-white shadow-[0_0_24px_-4px_rgba(167,139,250,0.85)] transition hover:brightness-110 active:scale-[0.98]"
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
