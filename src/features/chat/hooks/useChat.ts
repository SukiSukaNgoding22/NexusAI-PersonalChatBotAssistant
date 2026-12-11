import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchUrlTool,
  generateChatTitle,
  sendChatMessage,
  streamChatMessage,
  webSearchTool,
} from "@/services/ai/client";
import {
  buildFallbackSummary,
  calculateThreadContextStats,
  formatTokenCount,
} from "@/services/ai/context";
import {
  formatKnowledgeContext,
  retrieveRelevantKnowledge,
} from "@/services/knowledge";
import { detectMemoryCandidate } from "@/services/memory";
import { idbDelete, idbGet, idbSet } from "@/services/storage/indexedDb";
import { loadFromStorage } from "@/services/storage/localStorage";
import {
  extractPublicUrls,
  parseAssistantDirectives,
  TOOL_SYSTEM_INSTRUCTIONS,
} from "@/services/tools";
import { BUILTIN_PERSONAS } from "@/store/personaStore";
import type { ChatMessage, ChatThread, MessageAttachment } from "@/types/chat";
import type { KnowledgeDoc } from "@/types/knowledge";
import type { AssistantPersona } from "@/types/persona";
import type { AssistantSettings } from "@/types/settings";
import type { UserProfileData } from "@/types/user";

const IDB_THREADS_KEY = "nexus.threads.v2";
const LEGACY_LS_KEY = "nexus.threads.v1";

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
            "Hey there! I'm **Nexus**, your personal AI assistant.\n\n- Quick answers, coding, and formatted **Markdown** + code blocks\n- Multimodal attachments (images & code/text files) + voice input\n- **Web Search** (`/web`), baca link URL otomatis, serta **Notes & Tasks** personal\n\nKetik `/` di kolom chat untuk melihat slash commands atau tekan `Ctrl+K` untuk Command Palette.",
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
            "Tentu! Mulai dari 3 fokus utama:\n1. Selesaikan arsitektur UI Nexus\n2. Integrasikan provider AI di backend proxy\n3. Tambahkan memori personal untuk preferensi harianmu",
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
  profile?: UserProfileData,
  extraToolContext?: string,
  persona?: AssistantPersona,
  contextSummary?: string
): string {
  const parts: string[] = [];
  const basePrompt =
    persona && persona.id !== "general" && persona.systemPrompt.trim()
      ? persona.systemPrompt.trim()
      : settings.systemPrompt.trim();

  if (basePrompt) {
    parts.push(basePrompt);
  }

  parts.push(TOOL_SYSTEM_INSTRUCTIONS);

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

  if (contextSummary?.trim()) {
    parts.push(`Ringkasan konteks percakapan sebelumnya:\n${contextSummary.trim()}`);
  }

  if (extraToolContext?.trim()) {
    parts.push(extraToolContext.trim());
  }

  return parts.join("\n\n");
}

interface AssistantActionCallbacks {
  onAddNote?: (title: string, content: string) => void;
  onAddTask?: (text: string) => void;
}

export function useChat(
  settings: AssistantSettings,
  profile?: UserProfileData,
  actions?: AssistantActionCallbacks,
  personas: AssistantPersona[] = BUILTIN_PERSONAS,
  defaultPersonaId = "general",
  knowledgeDocs: KnowledgeDoc[] = []
) {
  const [threads, setThreads] = useState<ChatThread[]>(() => createInitialThreads());
  const [hydrated, setHydrated] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string>("welcome-thread");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [toolStatus, setToolStatus] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [memorySuggestion, setMemorySuggestion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const wasLoadingRef = useRef(false);

  // Muat dari IndexedDB + migrasi otomatis 1x dari localStorage lama
  useEffect(() => {
    let active = true;
    void (async () => {
      if (!settings.saveHistoryLocally) {
        if (active) setHydrated(true);
        return;
      }

      const idbData = await idbGet<ChatThread[]>(IDB_THREADS_KEY);
      if (!active) return;

      if (Array.isArray(idbData) && idbData.length > 0) {
        setThreads(idbData);
        setActiveThreadId(idbData[0].id);
      } else {
        const legacy = loadFromStorage<ChatThread[] | null>(LEGACY_LS_KEY, null);
        if (Array.isArray(legacy) && legacy.length > 0) {
          setThreads(legacy);
          setActiveThreadId(legacy[0].id);
          await idbSet(IDB_THREADS_KEY, legacy);
          try {
            window.localStorage.removeItem(LEGACY_LS_KEY);
          } catch {
            // Abaikan
          }
        }
      }
      setHydrated(true);
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkronkan ke IndexedDB dengan debounce & jeda saat SSE streaming aktif
  useEffect(() => {
    if (!hydrated) return;
    if (!settings.saveHistoryLocally) {
      wasLoadingRef.current = false;
      void idbDelete(IDB_THREADS_KEY);
      try {
        window.localStorage.removeItem(LEGACY_LS_KEY);
      } catch {
        // Abaikan
      }
      return;
    }

    // Hindari penulisan IndexedDB berulang di setiap chunk streaming
    if (isLoading) {
      wasLoadingRef.current = true;
      return;
    }

    // Flush langsung begitu streaming selesai atau dihentikan
    if (wasLoadingRef.current) {
      wasLoadingRef.current = false;
      void idbSet(IDB_THREADS_KEY, threads);
      return;
    }

    // Debounce 450ms untuk perubahan cepat (rename, pin, edit, dll.)
    const timer = window.setTimeout(() => {
      void idbSet(IDB_THREADS_KEY, threads);
    }, 450);

    return () => {
      window.clearTimeout(timer);
    };
  }, [hydrated, isLoading, settings.saveHistoryLocally, threads]);

  const showToast = useCallback((text: string) => {
    setActionToast(text);
    window.setTimeout(() => {
      setActionToast((cur) => (cur === text ? null : cur));
    }, 3500);
  }, []);

  const persistThreads = useCallback(
    (updater: (prev: ChatThread[]) => ChatThread[]) => {
      setThreads((prev) => updater(prev));
    },
    []
  );

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? null,
    [threads, activeThreadId]
  );

  const resolvePersona = useCallback(
    (personaId?: string): AssistantPersona => {
      const targetId = personaId || defaultPersonaId;
      return (
        personas.find((p) => p.id === targetId) ??
        personas.find((p) => p.id === defaultPersonaId) ??
        personas[0] ??
        BUILTIN_PERSONAS[0]
      );
    },
    [defaultPersonaId, personas]
  );

  const activePersona = useMemo(
    () => resolvePersona(activeThread?.personaId),
    [activeThread?.personaId, resolvePersona]
  );

  const contextStats = useMemo(() => {
    const sysPrompt = composeSystemPrompt(
      settings,
      profile,
      undefined,
      activePersona,
      undefined
    );
    return calculateThreadContextStats({
      messages: activeThread?.messages ?? [],
      systemPrompt: sysPrompt,
      contextSummary: activeThread?.contextSummary,
      model: settings.model,
    });
  }, [activePersona, activeThread?.contextSummary, activeThread?.messages, profile, settings]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? threads.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.messages.some((m) => m.content.toLowerCase().includes(q))
        )
      : threads;

    // Thread yang di-pin selalu di urutan paling atas
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
  }, [threads, searchQuery]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    setToolStatus(null);
  }, []);

  const createNewChat = useCallback(
    (personaId?: string) => {
      stop();
      const newThread: ChatThread = {
        id: crypto.randomUUID(),
        title: "New Chat",
        category: "general",
        personaId: personaId ?? defaultPersonaId,
        updatedAt: Date.now(),
        messages: [],
      };
      persistThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(newThread.id);
      setError(null);
    },
    [defaultPersonaId, persistThreads, stop]
  );

  const setThreadPersona = useCallback(
    (personaId: string) => {
      if (!activeThread) return;
      const targetId = activeThread.id;
      const picked = resolvePersona(personaId);
      persistThreads((prev) =>
        prev.map((t) => (t.id === targetId ? { ...t, personaId: picked.id } : t))
      );
      showToast(`Persona aktif: ${picked.name}`);
    },
    [activeThread, persistThreads, resolvePersona, showToast]
  );

  const clearContextSummary = useCallback(
    (targetThreadId?: string) => {
      const targetId = targetThreadId ?? activeThread?.id;
      if (!targetId) return;
      persistThreads((prev) =>
        prev.map((t) => (t.id === targetId ? { ...t, contextSummary: undefined } : t))
      );
      showToast("Ringkasan konteks dihapus.");
    },
    [activeThread, persistThreads, showToast]
  );

  const selectThread = useCallback(
    (id: string) => {
      stop();
      setActiveThreadId(id);
      setError(null);
    },
    [stop]
  );

  const pinThread = useCallback(
    (id: string) => {
      persistThreads((prev) =>
        prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t))
      );
    },
    [persistThreads]
  );

  const renameThread = useCallback(
    (id: string, newTitle: string) => {
      const clean = newTitle.trim();
      if (!clean) return;
      persistThreads((prev) =>
        prev.map((t) => (t.id === id ? { ...t, title: clean.slice(0, 64) } : t))
      );
    },
    [persistThreads]
  );

  const deleteThread = useCallback(
    (id: string) => {
      if (id === activeThreadId) stop();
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
    [activeThreadId, persistThreads, stop]
  );

  const clearAllThreads = useCallback(() => {
    stop();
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
  }, [persistThreads, stop]);

  const importThreads = useCallback(
    (incoming: ChatThread[]) => {
      if (!Array.isArray(incoming) || incoming.length === 0) return 0;
      const valid = incoming.filter(
        (t) =>
          t &&
          typeof t.id === "string" &&
          typeof t.title === "string" &&
          Array.isArray(t.messages)
      );
      if (valid.length === 0) return 0;

      persistThreads((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const deduped = valid.map((t) =>
          existingIds.has(t.id) ? { ...t, id: crypto.randomUUID() } : t
        );
        return [...deduped, ...prev];
      });
      return valid.length;
    },
    [persistThreads]
  );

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

  const runCompletion = useCallback(
    async (
      threadId: string,
      currentTitle: string,
      historyMessages: ChatMessage[],
      options?: {
        forceTitleRefresh?: boolean;
        webSearch?: boolean;
        searchQuery?: string;
        personaId?: string;
        contextSummary?: string;
      }
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);
      setError(null);

      // 1. Pre-LLM Tools (Web Search & URL Reader)
      let extraToolContext = "";
      const lastUserText =
        [...historyMessages].reverse().find((m) => m.role === "user")?.content ?? "";

      try {
        const toolBlocks: string[] = [];

        if (options?.webSearch) {
          const q = (options.searchQuery || lastUserText).trim();
          if (q) {
            setToolStatus(`Mencari di web: "${q.slice(0, 40)}"...`);
            const searchRes = await webSearchTool(q, settings.proxyBaseUrl);
            if (searchRes.results.length > 0) {
              const formatted = searchRes.results
                .map((r, idx) => `${idx + 1}. ${r.title} (${r.url})\n   ${r.snippet}`)
                .join("\n");
              toolBlocks.push(
                `Hasil pencarian web terbaru untuk "${q}":\n${formatted}\nGunakan informasi di atas dan sertakan sumber URL bila relevan.`
              );
            }
          }
        }

        const urls = extractPublicUrls(lastUserText);
        if (urls.length > 0 && !controller.signal.aborted) {
          setToolStatus(`Membaca halaman ${urls[0]}...`);
          for (const url of urls) {
            try {
              const page = await fetchUrlTool(url, settings.proxyBaseUrl);
              toolBlocks.push(
                `Konten dari URL ${page.url} (Judul: ${page.title}):\n${page.excerpt}`
              );
            } catch {
              // Lanjut meski URL gagal diakses
            }
          }
        }

        // Cocokkan Knowledge Base lokal secara otomatis jika ada dokumen aktif yang relevan
        if (knowledgeDocs.length > 0 && lastUserText.trim()) {
          const kbMatches = retrieveRelevantKnowledge(lastUserText, knowledgeDocs);
          if (kbMatches.length > 0) {
            toolBlocks.push(formatKnowledgeContext(kbMatches));
          }
        }

        extraToolContext = toolBlocks.join("\n\n");
      } catch {
        // Kegagalan tool tidak memblokir chat utama
      } finally {
        setToolStatus(null);
      }

      if (controller.signal.aborted) {
        setIsLoading(false);
        return;
      }

      const persona = resolvePersona(options?.personaId);
      const effectiveTemp =
        persona.id !== "general" ? persona.temperature : settings.temperature;

      const payload = {
        provider: settings.activeProvider,
        messages: historyMessages.map(({ role, content, attachments }) => ({
          role,
          content,
          ...(attachments && attachments.length > 0 ? { attachments } : {}),
        })),
        model: settings.model,
        systemPrompt: composeSystemPrompt(
          settings,
          profile,
          extraToolContext,
          persona,
          options?.contextSummary
        ),
        temperature: effectiveTemp,
        maxTokens: settings.maxTokens,
      };

      const assistantId = crypto.randomUUID();
      let finalReply = "";
      let finalUsage: ChatMessage["usage"] = undefined;

      try {
        if (settings.streamResponse) {
          const placeholder: ChatMessage = {
            id: assistantId,
            role: "assistant",
            content: "",
            createdAt: Date.now(),
          };
          persistThreads((prev) =>
            prev.map((t) =>
              t.id === threadId
                ? { ...t, updatedAt: Date.now(), messages: [...historyMessages, placeholder] }
                : t
            )
          );

          await streamChatMessage(
            payload,
            {
              onChunk: (delta) => {
                finalReply += delta;
                persistThreads((prev) =>
                  prev.map((t) =>
                    t.id !== threadId
                      ? t
                      : {
                          ...t,
                          updatedAt: Date.now(),
                          messages: t.messages.map((m) =>
                            m.id === assistantId ? { ...m, content: finalReply } : m
                          ),
                        }
                  )
                );
              },
              onDone: (meta) => {
                finalUsage = meta.usage;
                if (meta.usage) {
                  persistThreads((prev) =>
                    prev.map((t) =>
                      t.id !== threadId
                        ? t
                        : {
                            ...t,
                            messages: t.messages.map((m) =>
                              m.id === assistantId ? { ...m, usage: meta.usage } : m
                            ),
                          }
                    )
                  );
                }
              },
            },
            settings.proxyBaseUrl,
            controller.signal
          );
        } else {
          const res = await sendChatMessage(
            payload,
            settings.proxyBaseUrl,
            controller.signal
          );
          finalReply = res.reply;
          finalUsage = res.usage;
          const assistantMsg: ChatMessage = {
            id: assistantId,
            role: "assistant",
            content: res.reply,
            createdAt: Date.now(),
            usage: res.usage,
          };
          persistThreads((prev) =>
            prev.map((t) =>
              t.id === threadId
                ? { ...t, updatedAt: Date.now(), messages: [...historyMessages, assistantMsg] }
                : t
            )
          );
        }

        if (!finalReply.trim()) {
          persistThreads((prev) =>
            prev.map((t) =>
              t.id !== threadId
                ? t
                : { ...t, messages: t.messages.filter((m) => m.id !== assistantId) }
            )
          );
          if (!controller.signal.aborted) {
            setError(
              "AI tidak mengembalikan teks jawaban. Cek status proxy server & provider di Settings -> AI Providers."
            );
          }
          return;
        }

        // 2. Post-LLM Tool Directives (Notes, Tasks, Auto-Memory)
        const parsed = parseAssistantDirectives(finalReply);
        const visibleReply = parsed.cleanReply || finalReply;
        if (visibleReply !== finalReply) {
          persistThreads((prev) =>
            prev.map((t) =>
              t.id !== threadId
                ? t
                : {
                    ...t,
                    messages: t.messages.map((m) =>
                      m.id === assistantId ? { ...m, content: visibleReply } : m
                    ),
                  }
            )
          );
        }

        if (parsed.notes.length > 0 && actions?.onAddNote) {
          parsed.notes.forEach((n) => actions.onAddNote?.(n.title, n.content));
          showToast(`Catatan disimpan: "${parsed.notes[0].title}"`);
        }
        if (parsed.tasks.length > 0 && actions?.onAddTask) {
          parsed.tasks.forEach((t) => actions.onAddTask?.(t));
          showToast(`Tugas ditambahkan: "${parsed.tasks[0]}"`);
        }

        if (parsed.memories.length > 0) {
          const fact = parsed.memories[0];
          const exists = profile?.personalFacts.some(
            (f) => f.text.toLowerCase() === fact.toLowerCase()
          );
          if (!exists) setMemorySuggestion(fact);
        } else if (profile) {
          const heuristicFact = detectMemoryCandidate(lastUserText, profile.personalFacts);
          if (heuristicFact) setMemorySuggestion(heuristicFact);
        }

        const conversationAfterReply: ChatMessage[] = [
          ...historyMessages,
          {
            id: assistantId,
            role: "assistant",
            content: visibleReply,
            createdAt: Date.now(),
            usage: finalUsage,
          },
        ];

        const shouldRefreshContext =
          options?.forceTitleRefresh ||
          currentTitle === "New Chat" ||
          currentTitle === "Diskusi Baru" ||
          conversationAfterReply.length === 2 ||
          conversationAfterReply.length === 4 ||
          conversationAfterReply.length === 6;

        if (shouldRefreshContext && !controller.signal.aborted) {
          void generateChatTitle(
            {
              provider: settings.activeProvider,
              model: settings.model,
              messages: conversationAfterReply.map(({ role, content }) => ({
                role,
                content,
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
              // Abaikan error ringkas judul
            });
        }
      } catch (err) {
        if (controller.signal.aborted) {
          if (!finalReply.trim()) {
            persistThreads((prev) =>
              prev.map((t) =>
                t.id !== threadId
                  ? t
                  : { ...t, messages: t.messages.filter((m) => m.id !== assistantId) }
              )
            );
          }
          return;
        }
        if (!finalReply.trim()) {
          persistThreads((prev) =>
            prev.map((t) =>
              t.id !== threadId
                ? t
                : { ...t, messages: t.messages.filter((m) => m.id !== assistantId) }
            )
          );
        }
        setError(
          err instanceof Error
            ? err.message
            : "Gagal menghubungi server proxy (/api/chat). Pastikan server berjalan."
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsLoading(false);
        setToolStatus(null);
      }
    },
    [actions, knowledgeDocs, persistThreads, profile, resolvePersona, settings, showToast]
  );

  const send = useCallback(
    async (
      text: string,
      attachments?: MessageAttachment[],
      opts?: { webSearch?: boolean }
    ) => {
      const rawContent = text.trim();
      const hasAttachments = Boolean(attachments && attachments.length > 0);
      if ((!rawContent && !hasAttachments) || isLoading) return;

      // Tangani slash commands langsung untuk Notes & Tasks
      if (rawContent.startsWith("/note ")) {
        const body = rawContent.slice(6).trim();
        if (body && actions?.onAddNote) {
          const [title, ...rest] = body.split("|");
          if (rest.length > 0) {
            actions.onAddNote(title.trim(), rest.join("|").trim());
          } else {
            actions.onAddNote(body.slice(0, 38), body);
          }
          showToast("Catatan berhasil disimpan ke Notes & Tasks.");
          return;
        }
      }

      if (rawContent.startsWith("/task ")) {
        const taskText = rawContent.slice(6).trim();
        if (taskText && actions?.onAddTask) {
          actions.onAddTask(taskText);
          showToast(`Tugas ditambahkan: "${taskText}"`);
          return;
        }
      }

      // Tangani slash command /web <query> dan preset prompt
      let content = rawContent;
      let useWebSearch = Boolean(opts?.webSearch);
      let explicitQuery: string | undefined;

      if (rawContent.startsWith("/web ")) {
        useWebSearch = true;
        explicitQuery = rawContent.slice(5).trim();
        content = explicitQuery;
      } else if (rawContent.startsWith("/ringkas ")) {
        content = `Ringkas teks berikut menjadi poin-poin utama yang padat dan jelas:\n\n${rawContent.slice(9).trim()}`;
      } else if (rawContent.startsWith("/kode ")) {
        content = `Bantu review atau tuliskan kode yang bersih, efisien, dan terstruktur untuk kebutuhan ini:\n\n${rawContent.slice(6).trim()}`;
      } else if (rawContent.startsWith("/translate ")) {
        content = `Terjemahkan teks berikut secara natural (jika Inggris ke Indonesia, jika Indonesia ke Inggris):\n\n${rawContent.slice(11).trim()}`;
      }

      let targetThread = activeThread;
      if (!targetThread) {
        targetThread = {
          id: crypto.randomUUID(),
          title: "New Chat",
          category: "general",
          personaId: defaultPersonaId,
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
        ...(hasAttachments ? { attachments } : {}),
      };

      const nextMessages = [...targetThread.messages, userMsg];
      persistThreads((prev) =>
        prev.map((t) =>
          t.id === targetThread.id
            ? { ...t, updatedAt: Date.now(), messages: nextMessages }
            : t
        )
      );

      await runCompletion(targetThread.id, targetThread.title, nextMessages, {
        webSearch: useWebSearch,
        searchQuery: explicitQuery,
        personaId: targetThread.personaId,
        contextSummary: targetThread.contextSummary,
      });
    },
    [actions, activeThread, defaultPersonaId, isLoading, persistThreads, runCompletion, showToast]
  );

  const regenerate = useCallback(
    async (assistantMessageId: string) => {
      if (!activeThread || isLoading) return;
      const idx = activeThread.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx <= 0) return;

      const truncated = activeThread.messages.slice(0, idx);
      persistThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? { ...t, updatedAt: Date.now(), messages: truncated }
            : t
        )
      );

      await runCompletion(activeThread.id, activeThread.title, truncated, {
        personaId: activeThread.personaId,
        contextSummary: activeThread.contextSummary,
      });
    },
    [activeThread, isLoading, persistThreads, runCompletion]
  );

  const editAndResend = useCallback(
    async (userMessageId: string, newContent: string) => {
      const trimmed = newContent.trim();
      if (!activeThread || !trimmed || isLoading) return;
      const idx = activeThread.messages.findIndex((m) => m.id === userMessageId);
      if (idx < 0) return;

      const updatedMsg: ChatMessage = {
        ...activeThread.messages[idx],
        content: trimmed,
        createdAt: Date.now(),
      };
      const truncated = [...activeThread.messages.slice(0, idx), updatedMsg];

      persistThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? { ...t, updatedAt: Date.now(), messages: truncated }
            : t
        )
      );

      await runCompletion(activeThread.id, activeThread.title, truncated, {
        forceTitleRefresh: idx === 0,
        personaId: activeThread.personaId,
        contextSummary: activeThread.contextSummary,
      });
    },
    [activeThread, isLoading, persistThreads, runCompletion]
  );

  const summarizeContext = useCallback(async () => {
    if (!activeThread || isLoading || isSummarizing || activeThread.messages.length < 4) return;
    const threadId = activeThread.id;
    const beforeTokens = contextStats.estimatedTokens;
    const olderMessages = activeThread.messages.slice(0, -2);
    const recentMessages = activeThread.messages.slice(-2);

    setIsSummarizing(true);
    try {
      let summaryText = "";
      if (settings.activeProvider !== "mock") {
        const transcript = olderMessages
          .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content.slice(0, 600)}`)
          .join("\n\n");
        const promptParts = [
          activeThread.contextSummary
            ? `Ringkasan sebelumnya:\n${activeThread.contextSummary}`
            : "",
          `Transkrip percakapan yang akan diringkas:\n${transcript}`,
        ].filter(Boolean);

        try {
          const res = await sendChatMessage(
            {
              provider: settings.activeProvider,
              model: settings.model,
              temperature: 0.2,
              maxTokens: 420,
              systemPrompt:
                "Ringkas konteks percakapan berikut menjadi 4-7 poin ringkas dan padat berisi fakta, keputusan, kode, dan tujuan user agar percakapan dapat dilanjutkan tanpa kehilangan konteks penting.",
              messages: [{ role: "user", content: promptParts.join("\n\n") }],
            },
            settings.proxyBaseUrl
          );
          summaryText = res.reply.trim();
        } catch {
          summaryText = "";
        }
      }

      if (!summaryText) {
        summaryText = buildFallbackSummary(olderMessages, activeThread.contextSummary);
      }

      persistThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                contextSummary: summaryText,
                messages: recentMessages,
                updatedAt: Date.now(),
              }
            : t
        )
      );

      const afterStats = calculateThreadContextStats({
        messages: recentMessages,
        systemPrompt: composeSystemPrompt(settings, profile, undefined, activePersona),
        contextSummary: summaryText,
        model: settings.model,
      });
      const saved = Math.max(0, beforeTokens - afterStats.estimatedTokens);
      showToast(
        saved > 0
          ? `Konteks diringkas! Menghemat ~${formatTokenCount(saved)} token.`
          : "Konteks obrolan berhasil diringkas."
      );
    } finally {
      setIsSummarizing(false);
    }
  }, [
    activePersona,
    activeThread,
    contextStats.estimatedTokens,
    isLoading,
    isSummarizing,
    persistThreads,
    profile,
    settings,
    showToast,
  ]);

  return {
    threads: filteredThreads,
    allThreads: threads,
    activeThread,
    activePersona,
    contextStats,
    searchQuery,
    setSearchQuery,
    isLoading,
    isSummarizing,
    toolStatus,
    actionToast,
    memorySuggestion,
    dismissMemorySuggestion: () => setMemorySuggestion(null),
    error,
    send,
    stop,
    regenerate,
    editAndResend,
    createNewChat,
    setThreadPersona,
    summarizeContext,
    clearContextSummary,
    selectThread,
    pinThread,
    renameThread,
    deleteThread,
    clearAllThreads,
    importThreads,
    toggleFeedback,
    toggleBookmark,
  };
}
