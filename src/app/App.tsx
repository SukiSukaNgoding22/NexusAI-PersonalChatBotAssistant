import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CosmicBackground } from "@/components/layout/CosmicBackground";
import { FloatingNav } from "@/components/layout/FloatingNav";
import { WorkspaceHeader } from "@/components/layout/WorkspaceHeader";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { ChatPage } from "@/features/chat/ChatPage";
import { useChat } from "@/features/chat/hooks/useChat";
import { HomePage } from "@/features/home/HomePage";
import { LibraryPage } from "@/features/library/LibraryPage";
import { MemoryHubPage } from "@/features/memory/MemoryHubPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { UserPage } from "@/features/user/UserPage";
import {
  fetchProvidersFromServer,
  setActiveProviderOnServer,
} from "@/services/ai/client";
import { useKnowledgeStore } from "@/store/knowledgeStore";
import { useNotesStore } from "@/store/notesStore";
import { usePersonaStore } from "@/store/personaStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useUserStore } from "@/store/userStore";
import type { NavTab } from "@/types/navigation";
import type { AccentTheme, AssistantSettings, ProviderId } from "@/types/settings";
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
  const [displayedTab, setDisplayedTab] = useState<NavTab>("home");
  const [exitingToHome, setExitingToHome] = useState(false);
  const exitTimerRef = useRef<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsSidebarOpen, setSettingsSidebarOpen] = useState(true);
  const [librarySidebarOpen, setLibrarySidebarOpen] = useState(true);
  const [memorySidebarOpen, setMemorySidebarOpen] = useState(true);
  const [userSidebarOpen, setUserSidebarOpen] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  const {
    settings,
    updateSettings,
    syncServerProviders,
    toggleFavoriteModel,
    addCustomModel,
    setDiscoveredModels,
    resetSettings,
  } = useSettingsStore();

  const {
    profile,
    updateProfile,
    addPersonalFact,
    updatePersonalFact,
    removePersonalFact,
    resetProfile,
  } = useUserStore();

  const notesStore = useNotesStore();
  const personaStore = usePersonaStore();
  const knowledgeStore = useKnowledgeStore();
  const chatActions = useMemo(
    () => ({
      onAddNote: notesStore.addNote,
      onAddTask: notesStore.addTask,
    }),
    [notesStore.addNote, notesStore.addTask]
  );

  const chat = useChat(
    settings,
    profile,
    chatActions,
    personaStore.personas,
    personaStore.defaultPersonaId,
    knowledgeStore.docs
  );

  const navigateTo = useCallback(
    (nextTab: NavTab) => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }

      setMobileHistoryOpen(false);
      setNotesOpen(false);
      setActiveTab(nextTab);

      // Saat keluar dari halaman workspace menuju Home, jalankan animasi collapse dulu
      if (nextTab === "home" && displayedTab !== "home" && !settings.reduceMotion) {
        setExitingToHome(true);
        exitTimerRef.current = window.setTimeout(() => {
          setDisplayedTab("home");
          setExitingToHome(false);
          exitTimerRef.current = null;
        }, 340);
        return;
      }

      setExitingToHome(false);
      setDisplayedTab(nextTab);
    },
    [displayedTab, settings.reduceMotion]
  );

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  // Sinkronkan status provider (router lokal, API key tersimpan & activeProvider) dari backend saat app dimuat
  useEffect(() => {
    void fetchProvidersFromServer(settings.proxyBaseUrl)
      .then((data) => {
        syncServerProviders(data.activeProvider, data.providers);
      })
      .catch(() => {
        // Proxy mungkin belum dijalankan
      });
  }, [settings.proxyBaseUrl, syncServerProviders]);

  // Global keyboard shortcuts: Ctrl+K (Command Palette) & Ctrl+Shift+N (New Chat)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        navigateTo("chat");
        chat.createNewChat();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [chat, navigateTo]);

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

  const handleSelectModel = (model: string, providerId: ProviderId) => {
    updateSettings({ model, activeProvider: providerId });
    if (providerId !== settings.activeProvider) {
      void setActiveProviderOnServer(providerId, settings.proxyBaseUrl)
        .then((data) => syncServerProviders(data.activeProvider, data.providers))
        .catch(() => {
          // Abaikan jika server sedang offline
        });
    }
  };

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
      navigateTo("chat");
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
      : activeTab === "library"
        ? librarySidebarOpen
        : activeTab === "memory"
          ? memorySidebarOpen
          : activeTab === "user"
            ? userSidebarOpen
            : historyOpen;

  const handleToggleSidebar = () => {
    if (activeTab === "settings") {
      setSettingsSidebarOpen((v) => !v);
    } else if (activeTab === "library") {
      setLibrarySidebarOpen((v) => !v);
    } else if (activeTab === "memory") {
      setMemorySidebarOpen((v) => !v);
    } else if (activeTab === "user") {
      setUserSidebarOpen((v) => !v);
    } else {
      handleToggleChatHistory();
    }
  };

  const handleOpenThreadFromHub = (threadId: string) => {
    chat.selectThread(threadId);
    navigateTo("chat");
  };

  const displayName = profile.displayName || settings.userName || "user";
  const isDisplayedHome = displayedTab === "home";

  return (
    <main
      data-theme={isDisplayedHome ? "default" : settings.accentTheme}
      data-reduce-motion={settings.reduceMotion ? "true" : "false"}
      className={`nx-root font-sans text-white antialiased ${
        isDisplayedHome ? "" : "nx-workspace"
      } ${exitingToHome ? "nx-workspace-exiting" : ""}`}
    >
      {isDisplayedHome ? (
        <CosmicBackground
          lagMode={settings.reduceMotion ? "ultra" : settings.homeReduceLag}
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            backgroundColor: "var(--nx-bg)",
            backgroundImage: "var(--nx-bg-glow)",
            opacity: exitingToHome ? 0 : 1,
          }}
        />
      )}

      {!isDisplayedHome && (
        <WorkspaceHeader
          activeTab={displayedTab}
          settings={settings}
          onSelectModel={handleSelectModel}
          onOpenSettings={() => navigateTo("settings")}
          onCycleTheme={handleCycleTheme}
          onGoHome={() => navigateTo("home")}
          onNewChat={handleHeaderAction}
        />
      )}

      {isDisplayedHome && (
        <HomePage userName={displayName} reduceMotion={settings.reduceMotion} />
      )}

      {displayedTab === "chat" && (
        <ChatPage
          userName={displayName}
          settings={settings}
          profile={profile}
          historyOpen={historyOpen}
          mobileHistoryOpen={mobileHistoryOpen}
          notesOpen={notesOpen}
          notes={notesStore.notes}
          tasks={notesStore.tasks}
          onToggleHistory={handleToggleChatHistory}
          onCloseMobileHistory={() => setMobileHistoryOpen(false)}
          onToggleNotes={() => setNotesOpen((v) => !v)}
          onAddNote={notesStore.addNote}
          onDeleteNote={notesStore.deleteNote}
          onAddTask={notesStore.addTask}
          onToggleTask={notesStore.toggleTask}
          onDeleteTask={notesStore.deleteTask}
          onCloseChat={() => navigateTo("home")}
          threads={chat.threads}
          activeThread={chat.activeThread}
          personas={personaStore.personas}
          activePersona={chat.activePersona}
          contextStats={chat.contextStats}
          isSummarizing={chat.isSummarizing}
          onSelectPersona={chat.setThreadPersona}
          onNewChatWithPersona={(personaId) => chat.createNewChat(personaId)}
          onSummarizeContext={() => void chat.summarizeContext()}
          onClearContextSummary={() => chat.clearContextSummary()}
          searchQuery={chat.searchQuery}
          onSearchChange={chat.setSearchQuery}
          isLoading={chat.isLoading}
          toolStatus={chat.toolStatus}
          actionToast={chat.actionToast}
          memorySuggestion={chat.memorySuggestion}
          onAcceptMemory={(fact) => {
            addPersonalFact(fact);
            chat.dismissMemorySuggestion();
          }}
          onDismissMemory={chat.dismissMemorySuggestion}
          error={chat.error}
          onSend={chat.send}
          onStop={chat.stop}
          onRegenerate={chat.regenerate}
          onEditResend={chat.editAndResend}
          onSelectThread={chat.selectThread}
          onPinThread={chat.pinThread}
          onRenameThread={chat.renameThread}
          onDeleteThread={chat.deleteThread}
          onFeedback={chat.toggleFeedback}
          onBookmark={chat.toggleBookmark}
        />
      )}

      {displayedTab === "library" && (
        <LibraryPage
          docs={knowledgeStore.docs}
          threads={chat.allThreads}
          sidebarOpen={librarySidebarOpen}
          onToggleSidebar={() => setLibrarySidebarOpen((v) => !v)}
          onCloseLibrary={() => navigateTo("home")}
          onAddDoc={knowledgeStore.addDoc}
          onToggleDocEnabled={knowledgeStore.toggleDocEnabled}
          onDeleteDoc={knowledgeStore.deleteDoc}
          onOpenThread={handleOpenThreadFromHub}
        />
      )}

      {displayedTab === "memory" && (
        <MemoryHubPage
          profile={profile}
          settings={settings}
          threads={chat.allThreads}
          docs={knowledgeStore.docs}
          sidebarOpen={memorySidebarOpen}
          onToggleSidebar={() => setMemorySidebarOpen((v) => !v)}
          onCloseMemory={() => navigateTo("home")}
          onToggleMemoryEnabled={(enabled) => updateSettings({ sendContextMemory: enabled })}
          onAddFact={addPersonalFact}
          onUpdateFact={updatePersonalFact}
          onRemoveFact={removePersonalFact}
          onOpenThread={handleOpenThreadFromHub}
          onClearThreadSummary={(threadId) => chat.clearContextSummary(threadId)}
        />
      )}

      {displayedTab === "settings" && (
        <SettingsPage
          settings={settings}
          personas={personaStore.personas}
          defaultPersonaId={personaStore.defaultPersonaId}
          threads={chat.allThreads}
          sidebarOpen={settingsSidebarOpen}
          onToggleSidebar={() => setSettingsSidebarOpen((v) => !v)}
          onCloseSettings={() => navigateTo("home")}
          onUpdateSettings={handleUpdateSettings}
          onSetDefaultPersona={personaStore.setDefaultPersonaId}
          onAddPersona={personaStore.addPersona}
          onDeletePersona={personaStore.deletePersona}
          onSyncServerProviders={syncServerProviders}
          onToggleFavoriteModel={toggleFavoriteModel}
          onAddCustomModel={addCustomModel}
          onSetDiscoveredModels={setDiscoveredModels}
          onImportHistory={chat.importThreads}
          onClearHistory={chat.clearAllThreads}
          onResetSettings={resetSettings}
        />
      )}

      {displayedTab === "user" && (
        <UserPage
          profile={profile}
          settings={settings}
          threads={chat.allThreads}
          sidebarOpen={userSidebarOpen}
          onToggleSidebar={() => setUserSidebarOpen((v) => !v)}
          onCloseUser={() => navigateTo("home")}
          onUpdateProfile={handleUpdateProfile}
          onAddFact={addPersonalFact}
          onRemoveFact={removePersonalFact}
          onResetProfile={resetProfile}
        />
      )}

      <FloatingNav
        activeTab={activeTab}
        theme={settings.accentTheme}
        searchOpen={paletteOpen}
        onNavigate={navigateTo}
        onOpenSearch={() => setPaletteOpen((v) => !v)}
        userName={displayName}
        avatarStyle={profile.avatarStyle}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={handleToggleSidebar}
      />

      <CommandPalette
        open={paletteOpen}
        threads={chat.allThreads}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigateTo}
        onNewChat={chat.createNewChat}
        onSelectThread={chat.selectThread}
        onOpenNotes={() => setNotesOpen(true)}
        onCycleTheme={handleCycleTheme}
      />

      {/* Overlay kunci sesi otomatis (Idle Lock) */}
      <div
        aria-hidden={!isLocked}
        className={`nx-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-6 ${
          isLocked ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div
          className={`nx-panel nx-modal-box max-w-sm rounded-3xl border p-7 text-center shadow-2xl ${
            isLocked ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-[0.96] opacity-0"
          }`}
        >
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
            tabIndex={isLocked ? 0 : -1}
            onClick={() => setIsLocked(false)}
            className="nx-keep-white nx-btn-primary mt-5 w-full rounded-full py-2.5 text-xs font-medium text-white transition hover:brightness-110"
          >
            Buka Kembali Sesi
          </button>
        </div>
      </div>
    </main>
  );
}

export default App;
