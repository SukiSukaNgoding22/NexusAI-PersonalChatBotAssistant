import { useEffect, useState } from "react";
import { CosmicBackground } from "@/components/layout/CosmicBackground";
import { FloatingNav } from "@/components/layout/FloatingNav";
import { WorkspaceHeader } from "@/components/layout/WorkspaceHeader";
import { ChatPage } from "@/features/chat/ChatPage";
import { useChat } from "@/features/chat/hooks/useChat";
import { HomePage } from "@/features/home/HomePage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { UserPage } from "@/features/user/UserPage";
import { useSettingsStore } from "@/store/settingsStore";
import { useUserStore } from "@/store/userStore";
import type { NavTab } from "@/types/navigation";
import type { AccentTheme, AssistantSettings } from "@/types/settings";
import type { IdleTimeoutOption, UserProfileData } from "@/types/user";

const IDLE_MS: Record<IdleTimeoutOption, number> = {
  off: 0,
  "15m": 15 * 60 * 1000,
  "30m": 30 * 60 * 1000,
  "60m": 60 * 60 * 1000,
};

const THEME_CYCLE: AccentTheme[] = ["default", "dark", "light"];

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [historyOpen, setHistoryOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [settingsSidebarOpen, setSettingsSidebarOpen] = useState(true);
  const [userSidebarOpen, setUserSidebarOpen] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  const {
    settings,
    updateSettings,
    syncServerProviders,
    toggleFavoriteModel,
    addCustomModel,
    resetSettings,
  } = useSettingsStore();

  const {
    profile,
    updateProfile,
    addPersonalFact,
    removePersonalFact,
    resetProfile,
  } = useUserStore();

  const chat = useChat(settings, profile);

  // Idle lock otomatis sesuai User -> Account & Security
  useEffect(() => {
    const duration = IDLE_MS[profile.idleLock];
    if (!duration || isLocked) return;

    let timer = window.setTimeout(() => setIsLocked(true), duration);
    const bump = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIsLocked(true), duration);
    };

    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, bump));
    };
  }, [profile.idleLock, isLocked]);

  // Sinkronkan nama user antara Settings & User Profile
  const handleUpdateSettings = (patch: Partial<AssistantSettings>) => {
    updateSettings(patch);
    if (patch.userName !== undefined && patch.userName !== profile.displayName) {
      updateProfile({ displayName: patch.userName });
    }
  };

  const handleUpdateProfile = (patch: Partial<UserProfileData>) => {
    updateProfile(patch);
    if (patch.displayName !== undefined && patch.displayName !== settings.userName) {
      updateSettings({ userName: patch.displayName });
    }
  };

  const handleHeaderAction = () => {
    if (activeTab === "chat") {
      chat.createNewChat();
    } else {
      setActiveTab("chat");
    }
  };

  const handleCycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(settings.accentTheme);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    updateSettings({ accentTheme: next });
  };

  const handleToggleChatHistory = () => {
    if (window.innerWidth < 768) {
      setMobileHistoryOpen((v) => !v);
    } else {
      setHistoryOpen((v) => !v);
    }
  };

  const sidebarOpen =
    activeTab === "settings"
      ? settingsSidebarOpen
      : activeTab === "user"
        ? userSidebarOpen
        : historyOpen;

  const handleToggleSidebar = () => {
    if (activeTab === "settings") {
      setSettingsSidebarOpen((v) => !v);
    } else if (activeTab === "user") {
      setUserSidebarOpen((v) => !v);
    } else {
      handleToggleChatHistory();
    }
  };

  const displayName = profile.displayName || settings.userName || "user";
  const isHome = activeTab === "home";

  return (
    <main
      data-theme={isHome ? "default" : settings.accentTheme}
      data-reduce-motion={settings.reduceMotion ? "true" : "false"}
      className={`nx-root font-sans text-white antialiased ${isHome ? "" : "nx-workspace"}`}
    >
      {isHome ? (
        <CosmicBackground />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 transition-colors duration-300"
          style={{
            backgroundColor: "var(--nx-bg)",
            backgroundImage: "var(--nx-bg-glow)",
          }}
        />
      )}

      {!isHome && (
        <WorkspaceHeader
          activeTab={activeTab}
          modelName={settings.model}
          theme={settings.accentTheme}
          onCycleTheme={handleCycleTheme}
          onGoHome={() => setActiveTab("home")}
          onNewChat={handleHeaderAction}
        />
      )}

      {isHome && <HomePage userName={displayName} />}

      {activeTab === "chat" && (
        <ChatPage
          userName={displayName}
          settings={settings}
          profile={profile}
          historyOpen={historyOpen}
          mobileHistoryOpen={mobileHistoryOpen}
          onToggleHistory={handleToggleChatHistory}
          onCloseMobileHistory={() => setMobileHistoryOpen(false)}
          onCloseChat={() => setActiveTab("home")}
          threads={chat.threads}
          activeThread={chat.activeThread}
          searchQuery={chat.searchQuery}
          onSearchChange={chat.setSearchQuery}
          isLoading={chat.isLoading}
          error={chat.error}
          onSend={chat.send}
          onSelectThread={chat.selectThread}
          onDeleteThread={chat.deleteThread}
          onFeedback={chat.toggleFeedback}
          onBookmark={chat.toggleBookmark}
        />
      )}

      {activeTab === "settings" && (
        <SettingsPage
          settings={settings}
          threads={chat.threads}
          sidebarOpen={settingsSidebarOpen}
          onToggleSidebar={() => setSettingsSidebarOpen((v) => !v)}
          onCloseSettings={() => setActiveTab("home")}
          onUpdateSettings={handleUpdateSettings}
          onSyncServerProviders={syncServerProviders}
          onToggleFavoriteModel={toggleFavoriteModel}
          onAddCustomModel={addCustomModel}
          onClearHistory={chat.clearAllThreads}
          onResetSettings={resetSettings}
        />
      )}

      {activeTab === "user" && (
        <UserPage
          profile={profile}
          settings={settings}
          threads={chat.threads}
          sidebarOpen={userSidebarOpen}
          onToggleSidebar={() => setUserSidebarOpen((v) => !v)}
          onCloseUser={() => setActiveTab("home")}
          onUpdateProfile={handleUpdateProfile}
          onAddFact={addPersonalFact}
          onRemoveFact={removePersonalFact}
          onResetProfile={resetProfile}
        />
      )}

      <FloatingNav
        activeTab={activeTab}
        onNavigate={(tab) => {
          setMobileHistoryOpen(false);
          setActiveTab(tab);
        }}
        userName={displayName}
        avatarStyle={profile.avatarStyle}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={handleToggleSidebar}
      />

      {/* Overlay kunci sesi otomatis (Idle Lock) */}
      {isLocked && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6 backdrop-blur-xl">
          <div className="nx-panel max-w-sm rounded-3xl border p-7 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-400 via-purple-500 to-fuchsia-500 text-white shadow-[0_0_24px_-4px_rgba(167,139,250,0.8)]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-6 w-6">
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-white">Sesi Nexus Terkunci</h2>
            <p className="mt-1.5 text-xs text-white/55">
              Terkunci otomatis karena tidak ada aktivitas selama {profile.idleLock}.
            </p>
            <button
              type="button"
              onClick={() => setIsLocked(false)}
              className="nx-keep-white nx-btn-primary mt-5 w-full rounded-full py-2.5 text-xs font-medium text-white transition hover:brightness-110"
            >
              Buka Kembali Sesi
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default App;
