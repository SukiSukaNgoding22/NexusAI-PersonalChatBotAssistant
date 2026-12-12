import { useEffect, useRef, useState } from "react";
import { getAvailableModelGroups } from "@/services/ai/models";
import type { NavTab } from "@/types/navigation";
import type { AccentTheme, AssistantSettings, ProviderId } from "@/types/settings";

interface WorkspaceHeaderProps {
  activeTab: NavTab;
  settings: AssistantSettings;
  onSelectModel: (modelId: string, providerId: ProviderId) => void;
  onOpenSettings: () => void;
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
  settings,
  onSelectModel,
  onOpenSettings,
  onCycleTheme,
  onGoHome,
  onNewChat,
}: WorkspaceHeaderProps) {
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!modelMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [modelMenuOpen]);

  const activeProvider = settings.providers[settings.activeProvider];
  const groups = getAvailableModelGroups(settings);

  // Petakan model tersedia -> providerId-nya agar Favorit HANYA menampilkan model yang benar-benar tersedia
  const availableModelToProvider = new Map<string, ProviderId>();
  for (const g of groups) {
    for (const m of g.models) {
      if (!availableModelToProvider.has(m)) {
        availableModelToProvider.set(m, g.providerId);
      }
    }
  }

  const availableFavorites = settings.favoriteModels.filter((m) =>
    availableModelToProvider.has(m)
  );
  const favoriteSet = new Set(availableFavorites);
  const hasAnyRealProvider = groups.some((g) => g.providerId !== "mock");

  return (
    <header className="nx-header-in fixed inset-x-3 top-3 z-20 flex h-[60px] items-center justify-between rounded-[20px] border border-violet-200/[0.09] bg-[#100d1a]/88 px-3.5 backdrop-blur-2xl shadow-[0_14px_40px_-14px_rgba(0,0,0,0.45)] sm:inset-x-5 sm:top-5 sm:px-5">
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
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Quick Model Switcher Dropdown — hanya model dari provider yang tersedia */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setModelMenuOpen((v) => !v)}
            aria-expanded={modelMenuOpen}
            aria-haspopup="listbox"
            className="inline-flex max-w-[140px] items-center gap-2 rounded-full border border-violet-300/20 bg-violet-500/10 px-2.5 py-1.5 text-xs text-violet-200 transition hover:border-violet-300/40 hover:bg-violet-500/20 sm:max-w-[240px] sm:px-3"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400 shadow-[0_0_10px_2px_rgba(167,139,250,0.9)]" />
            <span className="truncate">{settings.model}</span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`h-3 w-3 shrink-0 transition-transform ${modelMenuOpen ? "rotate-180" : ""}`}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {modelMenuOpen && (
            <div className="nx-dropdown-in absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-violet-200/[0.12] bg-[#100d1a]/95 p-2 backdrop-blur-2xl shadow-[0_18px_50px_-12px_rgba(0,0,0,0.7)]">
              <div className="flex items-center justify-between border-b border-white/[0.07] px-2.5 py-2 text-[11px] text-white/55">
                <span className="truncate">
                  Aktif: {activeProvider?.label ?? settings.activeProvider}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setModelMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="shrink-0 text-violet-300 hover:underline"
                >
                  Atur Provider →
                </button>
              </div>

              <div className="nx-scroll max-h-64 space-y-1 overflow-y-auto py-1.5">
                {availableFavorites.length > 0 && (
                  <>
                    <p className="px-2.5 pt-1 text-[10px] font-medium uppercase tracking-wider text-white/40">
                      Favorit Tersedia
                    </p>
                    {availableFavorites.map((m) => {
                      const provId = availableModelToProvider.get(m) ?? settings.activeProvider;
                      const isSelected =
                        settings.model === m && settings.activeProvider === provId;
                      return (
                        <button
                          key={`fav-${provId}-${m}`}
                          type="button"
                          onClick={() => {
                            onSelectModel(m, provId);
                            setModelMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition ${
                            isSelected
                              ? "bg-violet-500/25 font-medium text-white"
                              : "text-white/80 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <span className="truncate">★ {m}</span>
                          {isSelected && <span className="text-[10px] text-violet-300">Aktif</span>}
                        </button>
                      );
                    })}
                  </>
                )}

                {groups.map((group) => {
                  const list = group.models.filter((m) => !favoriteSet.has(m));
                  if (list.length === 0) return null;
                  return (
                    <div key={group.providerId} className="space-y-0.5">
                      <p className="px-2.5 pt-2 text-[10px] font-medium uppercase tracking-wider text-white/40">
                        {group.providerLabel}
                      </p>
                      {list.map((m) => {
                        const isSelected =
                          settings.model === m && settings.activeProvider === group.providerId;
                        return (
                          <button
                            key={`${group.providerId}-${m}`}
                            type="button"
                            onClick={() => {
                              onSelectModel(m, group.providerId);
                              setModelMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition ${
                              isSelected
                                ? "bg-violet-500/25 font-medium text-white"
                                : "text-white/75 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            <span className="truncate">{m}</span>
                            {isSelected && (
                              <span className="text-[10px] text-violet-300">Aktif</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}

                {!hasAnyRealProvider && (
                  <p className="px-2.5 pt-2 text-[11px] leading-relaxed text-white/45">
                    Belum ada provider AI yang terhubung (Router Lokal / API Key). Tambahkan di{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setModelMenuOpen(false);
                        onOpenSettings();
                      }}
                      className="text-violet-300 underline"
                    >
                      Settings → AI Providers
                    </button>{" "}
                    agar model provider tampil di sini.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tombol cepat ganti tema (Default -> Dark -> Light) */}
        <button
          type="button"
          onClick={onCycleTheme}
          aria-label={THEME_LABELS[settings.accentTheme]}
          title={`${THEME_LABELS[settings.accentTheme]} — klik untuk ganti`}
          className="flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-xs text-white/75 transition hover:bg-white/10 hover:text-white"
        >
          {settings.accentTheme === "light" && (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          )}
          {settings.accentTheme === "dark" && (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          )}
          {settings.accentTheme === "default" && (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 text-violet-300">
              <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
            </svg>
          )}
          <span className="hidden capitalize md:inline">{settings.accentTheme}</span>
        </button>

        <button
          type="button"
          onClick={onNewChat}
          aria-label={activeTab === "chat" ? "New Chat" : "Open Chat"}
          className="nx-keep-white nx-btn-primary flex items-center gap-2 rounded-full px-3 py-2 text-xs font-medium tracking-wide text-white transition hover:brightness-110 active:scale-[0.98] sm:px-4"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
            <path d="M12 2l2.1 6.3L20.4 10l-6.3 2.1L12 18.4l-2.1-6.3L3.6 10l6.3-1.7L12 2Z" />
          </svg>
          <span className="hidden sm:inline">
            {activeTab === "chat" ? "New Chat" : "Open Chat"}
          </span>
        </button>
      </div>
    </header>
  );
}
