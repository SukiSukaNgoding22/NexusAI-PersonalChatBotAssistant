import { useState } from "react";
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
import type { AssistantSettings } from "@/types/settings";
import type { UserProfileData } from "@/types/user";

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [historyOpen, setHistoryOpen] = useState(true);
  const [settingsSidebarOpen, setSettingsSidebarOpen] = useState(true);
  const [userSidebarOpen, setUserSidebarOpen] = useState(true);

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
      setHistoryOpen((v) => !v);
    }
  };

  const displayName = profile.displayName || settings.userName || "user";

  return (
    <main className="nx-root font-sans text-white antialiased">
      {activeTab === "home" ? (
        <CosmicBackground />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 bg-[#08070d]"
          style={{
            backgroundImage:
              "radial-gradient(60% 45% at 50% 0%, rgba(124, 58, 237, 0.14), transparent 70%), radial-gradient(40% 40% at 100% 100%, rgba(88, 28, 135, 0.12), transparent 70%)",
          }}
        />
      )}

      {activeTab !== "home" && (
        <WorkspaceHeader
          activeTab={activeTab}
          modelName={settings.model}
          onGoHome={() => setActiveTab("home")}
          onNewChat={handleHeaderAction}
        />
      )}

      {activeTab === "home" && <HomePage userName={displayName} />}

      {activeTab === "chat" && (
        <ChatPage
          userName={displayName}
          historyOpen={historyOpen}
          onToggleHistory={() => setHistoryOpen((v) => !v)}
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
        onNavigate={setActiveTab}
        userName={displayName}
        avatarStyle={profile.avatarStyle}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={handleToggleSidebar}
      />
    </main>
  );
}

export default App;
