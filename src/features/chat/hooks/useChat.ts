import { useCallback, useEffect, useMemo, useState } from "react";
import { generateChatTitle, sendChatMessage } from "@/services/ai/client";
import { loadFromStorage, saveToStorage } from "@/services/storage/localStorage";
import type { ChatMessage, ChatThread } from "@/types/chat";
import type { AssistantSettings } from "@/types/settings";
import type { UserProfileData } from "@/types/user";

const THREADS_KEY = "nexus.threads.v1";

function createInitialThreads(): ChatThread[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  return [
    {
      id: "welcome-thread",
      title: "Pengenalan Kemampuan Nexus",
      category: "general",
      updatedAt: now,
      messages: [
        {
          id: "m-1",
          role: "user",
          content: "Hey, what can you do?",
          createdAt: now - 120_000,
        },
        {
          id: "m-2",
          role: "assistant",
          content:
            "Hey there! I'm Nexus, your personal AI assistant here to make things easier for you. Whether you need quick answers, help with tasks, research, or brainstorming ideas, I've got you covered. Just type your request below and let's get started.",
          createdAt: now - 110_000,
        },
      ],
    },
    {
      id: "sample-today-2",
      title: "Weekly Focus & Schedule Plan",
      category: "voice",
      updatedAt: now - 3 * 60 * 60 * 1000,
      messages: [
        {
          id: "m-3",
          role: "user",
          content: "Bantu susun prioritas kerja minggu ini secara ringkas.",
          createdAt: now - 3 * 60 * 60 * 1000,
        },
        {
          id: "m-4",
          role: "assistant",
          content:
            "Tentu! Mulai dari 3 fokus utama: selesaikan arsitektur UI Nexus, integrasikan provider AI di backend proxy, lalu tambahkan memori personal untuk preferensi harianmu.",
          createdAt: now - 3 * 60 * 60 * 1000 + 5000,
        },
      ],
    },
    {
      id: "sample-today-3",
      title: "Analyze Project Architecture",
      category: "analytics",
      updatedAt: now - 5 * 60 * 60 * 1000,
      messages: [],
    },
    {
      id: "sample-yday-1",
      title: "Brainstorm Personal Assistant Tools",
      category: "creative",
      updatedAt: now - day - 2 * 60 * 60 * 1000,
      messages: [],
    },
    {
      id: "sample-yday-2",
      title: "Summarize Reading Notes",
      category: "doc",
      updatedAt: now - day - 5 * 60 * 60 * 1000,
      messages: [],
    },
  ];
}

function composeSystemPrompt(
  settings: AssistantSettings,
  profile?: UserProfileData
): string {
  const parts: string[] = [];
  if (settings.systemPrompt.trim()) {
    parts.push(settings.systemPrompt.trim());
  }

  if (profile) {
    const prefLines: string[] = [];
    if (profile.language === "id") {
      prefLines.push("Utamakan menjawab dalam Bahasa Indonesia yang natural.");
    } else if (profile.language === "en") {
      prefLines.push("Respond primarily in clear English.");
    }

    const toneInstructions: Record<UserProfileData["tone"], string> = {
      concise: "Gaya jawaban: ringkas, jelas, dan langsung ke inti.",
      casual: "Gaya jawaban: santai, hangat, dan natural seperti teman diskusi.",
      professional: "Gaya jawaban: profesional, terstruktur, dan formal.",
      detailed: "Gaya jawaban: detail, edukatif, dan menjelaskan konteks langkah demi langkah.",
    };
    prefLines.push(toneInstructions[profile.tone]);

    if (profile.answerFormat === "bullets") {
      prefLines.push("Gunakan format poin-poin ringkas jika memungkinkan.");
    } else if (profile.answerFormat === "step-by-step") {
      prefLines.push("Susun jawaban secara bertahap (step-by-step).");
    }

    if (profile.role.trim() || profile.bio.trim()) {
      prefLines.push(
        `Profil user (${profile.displayName || "user"}): ${[profile.role.trim(), profile.bio.trim()]
          .filter(Boolean)
          .join(" — ")}`
      );
    }

    if (prefLines.length > 0) {
      parts.push(`Communication preferences:\n- ${prefLines.join("\n- ")}`);
    }

    if (settings.sendContextMemory && profile.personalFacts.length > 0) {
      const facts = profile.personalFacts.map((f) => `- ${f.text}`).join("\n");
      parts.push(`Personal memory & facts:\n${facts}`);
    }
  }

  return parts.join("\n\n");
}

export function useChat(settings: AssistantSettings, profile?: UserProfileData) {
  const [threads, setThreads] = useState<ChatThread[]>(() =>
    settings.saveHistoryLocally
      ? loadFromStorage(THREADS_KEY, createInitialThreads())
      : createInitialThreads()
  );
  const [activeThreadId, setActiveThreadId] = useState<string>(() => threads[0]?.id ?? "");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!settings.saveHistoryLocally) {
      try {
        window.localStorage.removeItem(THREADS_KEY);
      } catch {
        // Abaikan
      }
    } else {
      saveToStorage(THREADS_KEY, threads);
    }
  }, [settings.saveHistoryLocally, threads]);

  const persistThreads = useCallback(
    (updater: (prev: ChatThread[]) => ChatThread[]) => {
      setThreads((prev) => {
        const next = updater(prev);
        if (settings.saveHistoryLocally) {
          saveToStorage(THREADS_KEY, next);
        }
        return next;
      });
    },
    [settings.saveHistoryLocally]
  );

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? null,
    [threads, activeThreadId]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [threads, searchQuery]);

  const createNewChat = useCallback(() => {
    const newThread: ChatThread = {
      id: crypto.randomUUID(),
      title: "New Chat",
      category: "general",
      updatedAt: Date.now(),
      messages: [],
    };
    persistThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    setError(null);
  }, [persistThreads]);

  const selectThread = useCallback((id: string) => {
    setActiveThreadId(id);
    setError(null);
  }, []);

  const deleteThread = useCallback(
    (id: string) => {
      persistThreads((prev) => {
        const remaining = prev.filter((t) => t.id !== id);
        if (remaining.length === 0) {
          const fresh: ChatThread = {
            id: crypto.randomUUID(),
            title: "New Chat",
            category: "general",
            updatedAt: Date.now(),
            messages: [],
          };
          setActiveThreadId(fresh.id);
          return [fresh];
        }
        if (id === activeThreadId) {
          setActiveThreadId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeThreadId, persistThreads]
  );

  const clearAllThreads = useCallback(() => {
    const fresh: ChatThread = {
      id: crypto.randomUUID(),
      title: "New Chat",
      category: "general",
      updatedAt: Date.now(),
      messages: [],
    };
    persistThreads(() => [fresh]);
    setActiveThreadId(fresh.id);
    setError(null);
  }, [persistThreads]);

  const toggleFeedback = useCallback(
    (messageId: string, value: "up" | "down") => {
      if (!activeThread) return;
      const targetId = activeThread.id;
      persistThreads((prev) =>
        prev.map((t) =>
          t.id !== targetId
            ? t
            : {
                ...t,
                messages: t.messages.map((m) =>
                  m.id === messageId
                    ? { ...m, feedback: m.feedback === value ? null : value }
                    : m
                ),
              }
        )
      );
    },
    [activeThread, persistThreads]
  );

  const toggleBookmark = useCallback(
    (messageId: string) => {
      if (!activeThread) return;
      const targetId = activeThread.id;
      persistThreads((prev) =>
        prev.map((t) =>
          t.id !== targetId
            ? t
            : {
                ...t,
                messages: t.messages.map((m) =>
                  m.id === messageId ? { ...m, bookmarked: !m.bookmarked } : m
                ),
              }
        )
      );
    },
    [activeThread, persistThreads]
  );

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || isLoading) return;

      let targetThread = activeThread;
      if (!targetThread) {
        targetThread = {
          id: crypto.randomUUID(),
          title: "New Chat",
          category: "general",
          updatedAt: Date.now(),
          messages: [],
        };
        const created = targetThread;
        persistThreads((prev) => [created, ...prev]);
        setActiveThreadId(created.id);
      }

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content,
        createdAt: Date.now(),
      };

      const threadId = targetThread.id;
      const currentTitle = targetThread.title;
      const nextMessages = [...targetThread.messages, userMsg];

      persistThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? { ...t, updatedAt: Date.now(), messages: nextMessages }
            : t
        )
      );

      setIsLoading(true);
      setError(null);

      try {
        const res = await sendChatMessage(
          {
            provider: settings.activeProvider,
            messages: nextMessages.map(({ role, content: c }) => ({ role, content: c })),
            model: settings.model,
            systemPrompt: composeSystemPrompt(settings, profile),
            temperature: settings.temperature,
            maxTokens: settings.maxTokens,
          },
          settings.proxyBaseUrl
        );

        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: res.reply,
          createdAt: Date.now(),
        };

        const conversationAfterReply = [...nextMessages, assistantMsg];

        persistThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? { ...t, updatedAt: Date.now(), messages: conversationAfterReply }
              : t
          )
        );

        // Ringkas konteks obrolan (user + AI) menjadi judul & kategori history
        const shouldRefreshContext =
          currentTitle === "New Chat" ||
          currentTitle === "Diskusi Baru" ||
          conversationAfterReply.length === 2 ||
          conversationAfterReply.length === 4 ||
          conversationAfterReply.length === 6;

        if (shouldRefreshContext) {
          void generateChatTitle(
            {
              provider: settings.activeProvider,
              model: settings.model,
              messages: conversationAfterReply.map(({ role, content: c }) => ({
                role,
                content: c,
              })),
            },
            settings.proxyBaseUrl
          )
            .then((summary) => {
              if (!summary.title?.trim()) return;
              persistThreads((prev) =>
                prev.map((t) =>
                  t.id === threadId
                    ? { ...t, title: summary.title.trim(), category: summary.category }
                    : t
                )
              );
            })
            .catch(() => {
              // Abaikan jika gagal meringkas judul agar chat tetap mulus
            });
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Gagal menghubungi server proxy (/api/chat). Pastikan server berjalan."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [
      activeThread,
      isLoading,
      persistThreads,
      profile,
      settings,
    ]
  );

  return {
    threads: filteredThreads,
    activeThread,
    searchQuery,
    setSearchQuery,
    isLoading,
    error,
    send,
    createNewChat,
    selectThread,
    deleteThread,
    clearAllThreads,
    toggleFeedback,
    toggleBookmark,
  };
}
