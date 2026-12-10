import { useEffect, useRef } from "react";
import { ChatInput } from "@/features/chat/components/ChatInput";
import { HistorySidebar } from "@/features/chat/components/HistorySidebar";
import { MessageBubble } from "@/features/chat/components/MessageBubble";
import type { ChatThread } from "@/types/chat";

interface ChatPageProps {
  userName: string;
  historyOpen: boolean;
  onToggleHistory: () => void;
  onCloseChat: () => void;
  threads: ChatThread[];
  activeThread: ChatThread | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isLoading: boolean;
  error: string | null;
  onSend: (text: string) => Promise<void>;
  onSelectThread: (id: string) => void;
  onDeleteThread: (id: string) => void;
  onFeedback: (id: string, value: "up" | "down") => void;
  onBookmark: (id: string) => void;
}

export function ChatPage({
  userName,
  historyOpen,
  onToggleHistory,
  onCloseChat,
  threads,
  activeThread,
  searchQuery,
  onSearchChange,
  isLoading,
  error,
  onSend,
  onSelectThread,
  onDeleteThread,
  onFeedback,
  onBookmark,
}: ChatPageProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const messages = activeThread?.messages ?? [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isLoading]);

  return (
    <section className="nx-panel-in relative z-10 flex h-full w-full gap-4 pt-[96px] pr-5 pb-5 pl-[100px]">
      {/* Panel History (collapsible dengan transisi lebar halus) */}
      <div
        className={`hidden h-full shrink-0 overflow-hidden transition-all duration-300 ease-out md:block ${
          historyOpen ? "w-[250px] xl:w-[285px] opacity-100" : "w-0 opacity-0"
        }`}
      >
        <div className="h-full w-[250px] xl:w-[285px]">
          <HistorySidebar
            threads={threads}
            activeThreadId={activeThread?.id ?? null}
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onSelectThread={onSelectThread}
            onDeleteThread={onDeleteThread}
          />
        </div>
      </div>

      {/* Panel Chat Utama */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
        {/* Header dalam panel Chat */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleHistory}
              aria-label="Toggle History"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white"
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

          <button
            type="button"
            onClick={onCloseChat}
            aria-label="Kembali ke Home"
            title="Kembali ke Home"
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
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

        {/* Area Pesan */}
        <div className="nx-scroll flex-1 space-y-6 overflow-y-auto px-6 py-6 sm:px-8">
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
              <p className="mt-1.5 max-w-sm text-xs text-white/50">
                Ketik pertanyaan atau tugas di bawah. Semua permintaan diteruskan aman lewat proxy{" "}
                <code className="text-violet-300">/api/chat</code>.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              userName={userName}
              onFeedback={onFeedback}
              onBookmark={onBookmark}
            />
          ))}

          {isLoading && (
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-violet-300/35 bg-gradient-to-br from-violet-500/35 via-purple-600/35 to-fuchsia-500/30 text-violet-200">
                <span className="h-2 w-2 animate-ping rounded-full bg-violet-300" />
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-violet-200/[0.08] bg-[#181326]/90 px-5 py-3.5 text-sm text-violet-200/75">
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

        {/* Input kapsul bawah */}
        <div className="px-5 pb-5 pt-2 sm:px-7">
          <ChatInput isLoading={isLoading} onSend={onSend} />
        </div>
      </div>
    </section>
  );
}
