import { useEffect, useRef } from "react";
import { ChatInput } from "@/features/chat/components/ChatInput";
import { HistorySidebar } from "@/features/chat/components/HistorySidebar";
import { MessageBubble } from "@/features/chat/components/MessageBubble";
import { NotesDrawer } from "@/features/chat/components/NotesDrawer";
import type { PersonalNote, PersonalTask } from "@/store/notesStore";
import type { ChatThread, MessageAttachment } from "@/types/chat";
import type { AssistantSettings } from "@/types/settings";
import type { UserProfileData } from "@/types/user";

interface ChatPageProps {
  userName: string;
  settings: AssistantSettings;
  profile: UserProfileData;
  historyOpen: boolean;
  mobileHistoryOpen: boolean;
  notesOpen: boolean;
  notes: PersonalNote[];
  tasks: PersonalTask[];
  onToggleHistory: () => void;
  onCloseMobileHistory: () => void;
  onToggleNotes: () => void;
  onAddNote: (title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onAddTask: (text: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onCloseChat: () => void;
  threads: ChatThread[];
  activeThread: ChatThread | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isLoading: boolean;
  toolStatus: string | null;
  actionToast: string | null;
  memorySuggestion: string | null;
  onAcceptMemory: (fact: string) => void;
  onDismissMemory: () => void;
  error: string | null;
  onSend: (
    text: string,
    attachments?: MessageAttachment[],
    opts?: { webSearch?: boolean }
  ) => Promise<void>;
  onStop: () => void;
  onRegenerate: (messageId: string) => Promise<void>;
  onEditResend: (messageId: string, newContent: string) => Promise<void>;
  onSelectThread: (id: string) => void;
  onPinThread: (id: string) => void;
  onRenameThread: (id: string, title: string) => void;
  onDeleteThread: (id: string) => void;
  onFeedback: (id: string, value: "up" | "down") => void;
  onBookmark: (id: string) => void;
}

export function ChatPage({
  userName,
  settings,
  profile,
  historyOpen,
  mobileHistoryOpen,
  notesOpen,
  notes,
  tasks,
  onToggleHistory,
  onCloseMobileHistory,
  onToggleNotes,
  onAddNote,
  onDeleteNote,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onCloseChat,
  threads,
  activeThread,
  searchQuery,
  onSearchChange,
  isLoading,
  toolStatus,
  actionToast,
  memorySuggestion,
  onAcceptMemory,
  onDismissMemory,
  error,
  onSend,
  onStop,
  onRegenerate,
  onEditResend,
  onSelectThread,
  onPinThread,
  onRenameThread,
  onDeleteThread,
  onFeedback,
  onBookmark,
}: ChatPageProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const messages = activeThread?.messages ?? [];
  const listSpacing = settings.chatDensity === "compact" ? "space-y-3.5" : "space-y-6";
  const lastMsg = messages.at(-1);
  const isStreamingLast = isLoading && settings.streamResponse && lastMsg?.role === "assistant";
  const pendingTasksCount = tasks.filter((t) => !t.done).length;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: settings.reduceMotion || isStreamingLast ? "auto" : "smooth",
    });
  }, [messages.length, lastMsg?.content, isLoading, isStreamingLast, settings.reduceMotion]);

  return (
    <section className="relative z-10 flex h-full w-full pt-[84px] pr-3 pb-24 pl-3 sm:pt-[96px] sm:pr-5 sm:pb-5 sm:pl-[100px]">
      {/* Desktop History sidebar — smooth folding-door collapse & expand */}
      <div
        className={`nx-sidebar-in hidden h-full shrink-0 overflow-hidden transition-[width,margin,opacity] duration-[460ms] ease-[cubic-bezier(0.16,1,0.3,1)] md:block ${
          historyOpen ? "mr-4 w-[250px] xl:w-[285px] opacity-100" : "mr-0 w-0 opacity-0"
        }`}
      >
        <div
          className={`h-full w-[250px] xl:w-[285px] transition-transform duration-[460ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
            historyOpen ? "translate-x-0 scale-100" : "-translate-x-6 scale-[0.96]"
          }`}
        >
          <HistorySidebar
            threads={threads}
            activeThreadId={activeThread?.id ?? null}
            searchQuery={searchQuery}
            confirmBeforeDelete={profile.confirmBeforeDelete}
            maskPreview={profile.maskHistoryPreview}
            onSearchChange={onSearchChange}
            onSelectThread={onSelectThread}
            onPinThread={onPinThread}
            onRenameThread={onRenameThread}
            onDeleteThread={onDeleteThread}
          />
        </div>
      </div>

      {/* Mobile slide-over drawer History — smooth slide-in & slide-out */}
      <div
        aria-hidden={!mobileHistoryOpen}
        className={`fixed inset-0 z-40 flex md:hidden ${
          mobileHistoryOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <button
          type="button"
          tabIndex={mobileHistoryOpen ? 0 : -1}
          aria-label="Tutup drawer History"
          onClick={onCloseMobileHistory}
          className={`absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300 ${
            mobileHistoryOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          className={`relative z-10 h-full w-[290px] max-w-[82vw] p-3 transition-all duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
            mobileHistoryOpen
              ? "translate-x-0 scale-100 opacity-100"
              : "-translate-x-full scale-[0.97] opacity-0"
          }`}
        >
          <HistorySidebar
            threads={threads}
            activeThreadId={activeThread?.id ?? null}
            searchQuery={searchQuery}
            confirmBeforeDelete={profile.confirmBeforeDelete}
            maskPreview={profile.maskHistoryPreview}
            onSearchChange={onSearchChange}
            onSelectThread={(id) => {
              onSelectThread(id);
              onCloseMobileHistory();
            }}
            onPinThread={onPinThread}
            onRenameThread={onRenameThread}
            onDeleteThread={onDeleteThread}
          />
        </div>
      </div>

      {/* Panel Chat Utama */}
      <div className="nx-main-in flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
        {/* Header dalam panel Chat */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onToggleHistory}
              aria-label="Toggle History"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`h-4 w-4 transition-transform duration-300 ${
                  historyOpen ? "" : "rotate-180"
                }`}
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <h1 className="truncate text-base font-medium tracking-tight text-white">
              {activeThread?.title || "New Chat"}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleNotes}
              title="Notes & Tasks Personal"
              className="flex items-center gap-1.5 rounded-full border border-violet-300/20 bg-violet-500/10 px-3 py-1.5 text-xs text-violet-200 transition hover:bg-violet-500/20"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
              <span className="hidden sm:inline">Notes & Tasks</span>
              {(pendingTasksCount > 0 || notes.length > 0) && (
                <span className="rounded-full bg-violet-500/35 px-1.5 text-[10px] font-semibold">
                  {pendingTasksCount + notes.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onCloseChat}
              aria-label="Kembali ke Home"
              title="Kembali ke Home"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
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
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Area Pesan */}
        <div className={`nx-scroll flex-1 overflow-y-auto px-5 py-6 sm:px-8 ${listSpacing}`}>
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/25 bg-violet-500/15 text-violet-300 shadow-[0_0_28px_-6px_rgba(167,139,250,0.65)]">
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
                  <path d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3L12 2.5Z" />
                </svg>
              </div>
              <p className="text-base font-medium text-white">
                How can I help you today, {userName}?
              </p>
              <p className="mt-1.5 max-w-md text-xs text-white/50">
                Ketik <code className="text-violet-300">/</code> untuk slash commands (<code className="text-violet-300">/web</code>, <code className="text-violet-300">/note</code>, <code className="text-violet-300">/task</code>), tempel URL untuk dibaca otomatis, atau tekan <code className="text-violet-300">Ctrl+K</code>.
              </p>
            </div>
          )}

          {messages.map((msg, idx) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              userName={userName}
              avatarStyle={profile.avatarStyle}
              density={settings.chatDensity}
              fontSize={settings.fontSize}
              showTimestamps={settings.showTimestamps}
              language={profile.language}
              isBusy={isLoading}
              isStreaming={isStreamingLast && idx === messages.length - 1}
              onFeedback={onFeedback}
              onBookmark={onBookmark}
              onRegenerate={(id) => void onRegenerate(id)}
              onEditResend={(id, newText) => void onEditResend(id, newText)}
            />
          ))}

          {toolStatus && (
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-300/25 bg-violet-500/15 px-3.5 py-1.5 text-xs text-violet-200">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-violet-400" />
              <span>{toolStatus}</span>
            </div>
          )}

          {isLoading && !isStreamingLast && !toolStatus && (
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-violet-300/35 bg-gradient-to-br from-violet-500/35 via-purple-600/35 to-fuchsia-500/30 text-violet-200">
                <span className="h-2 w-2 animate-ping rounded-full bg-violet-300" />
              </div>
              <div
                style={{ backgroundColor: "var(--nx-ai-bubble)" }}
                className="rounded-2xl rounded-tl-sm border border-violet-200/[0.08] px-5 py-3.5 text-sm text-violet-200/75"
              >
                Nexus is thinking...
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Auto-Memory Suggestion & Toast */}
        <div className="space-y-2 px-5 pb-5 pt-2 sm:px-7">
          {actionToast && (
            <div className="flex items-center gap-2 rounded-xl border border-violet-300/25 bg-violet-500/15 px-3.5 py-2 text-xs text-violet-100">
              <span>✓</span>
              <span>{actionToast}</span>
            </div>
          )}

          {memorySuggestion && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-300/30 bg-violet-500/15 px-4 py-2.5 text-xs">
              <div className="min-w-0 flex-1">
                <span className="font-medium text-violet-200">✦ Simpan ke Memori Personal? </span>
                <span className="text-white/85">"{memorySuggestion}"</span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAcceptMemory(memorySuggestion)}
                  className="nx-keep-white nx-btn-primary rounded-full px-3 py-1 text-[11px] font-medium text-white"
                >
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={onDismissMemory}
                  className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/65 hover:text-white"
                >
                  Abaikan
                </button>
              </div>
            </div>
          )}

          <ChatInput
            isLoading={isLoading}
            language={profile.language}
            onSend={onSend}
            onStop={onStop}
          />
        </div>
      </div>

      {/* Drawer Notes & Tasks */}
      <NotesDrawer
        open={notesOpen}
        notes={notes}
        tasks={tasks}
        onClose={onToggleNotes}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
        onAddTask={onAddTask}
        onToggleTask={onToggleTask}
        onDeleteTask={onDeleteTask}
      />
    </section>
  );
}
