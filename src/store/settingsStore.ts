import { useCallback, useState } from "react";
import { loadFromStorage, saveToStorage } from "@/services/storage/localStorage";
import type {
  AssistantSettings,
  BuiltinProviderId,
  ProviderConfig,
  ProviderId,
} from "@/types/settings";

const STORAGE_KEY = "nexus.settings.v1";

export const DEFAULT_PROVIDERS: Record<BuiltinProviderId, ProviderConfig> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    description: "Cepat, multimodal, dan tersedia free tier lewat Google AI Studio.",
    endpoint: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.5-flash",
    requiresKey: true,
    envVar: "GEMINI_API_KEY",
    enabled: true,
    hasApiKey: false,
    keySource: "none",
    maskedKey: "",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    description: "Seri GPT-4o & o-series untuk reasoning, riset, dan coding.",
    endpoint: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    requiresKey: true,
    envVar: "OPENAI_API_KEY",
    enabled: false,
    hasApiKey: false,
    keySource: "none",
    maskedKey: "",
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic Claude",
    description: "Unggul untuk penulisan panjang, analisis tajam, dan coding.",
    endpoint: "https://api.anthropic.com/v1",
    defaultModel: "claude-sonnet-4-20250514",
    requiresKey: true,
    envVar: "ANTHROPIC_API_KEY",
    enabled: false,
    hasApiKey: false,
    keySource: "none",
    maskedKey: "",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    description: "Satu API key untuk ratusan model (GPT, Claude, Llama, DeepSeek, dll.).",
    endpoint: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    requiresKey: true,
    envVar: "OPENROUTER_API_KEY",
    enabled: false,
    hasApiKey: false,
    keySource: "none",
    maskedKey: "",
  },
  groq: {
    id: "groq",
    label: "Groq",
    description: "Inferensi ultra-cepat untuk Llama, Mixtral, dan DeepSeek.",
    endpoint: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    requiresKey: true,
    envVar: "GROQ_API_KEY",
    enabled: false,
    hasApiKey: false,
    keySource: "none",
    maskedKey: "",
  },
  ollama: {
    id: "ollama",
    label: "Ollama (Local)",
    description: "Jalankan LLM lokal di perangkatmu tanpa API key atau cloud.",
    endpoint: "http://localhost:11434",
    defaultModel: "llama3.2",
    requiresKey: false,
    envVar: "OLLAMA_BASE_URL",
    enabled: false,
    hasApiKey: false,
    keySource: "none",
    maskedKey: "",
  },
  custom: {
    id: "custom",
    label: "Custom (OpenAI-Compatible)",
    description: "Sambungkan provider lain (DeepSeek, Mistral, Together, dll.).",
    endpoint: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    requiresKey: true,
    envVar: "CUSTOM_API_KEY",
    enabled: false,
    hasApiKey: false,
    keySource: "none",
    maskedKey: "",
  },
  mock: {
    id: "mock",
    label: "Proxy Mock (Dev)",
    description: "Mode simulasi lokal untuk pengujian UI tanpa memanggil API eksternal.",
    endpoint: "/api/chat",
    defaultModel: "mock",
    requiresKey: false,
    envVar: "AI_PROVIDER=mock",
    enabled: true,
    hasApiKey: false,
    keySource: "none",
    maskedKey: "",
  },
};

export const DEFAULT_SETTINGS: AssistantSettings = {
  userName: "user",

  activeProvider: "mock",
  proxyBaseUrl: "/api",
  providers: DEFAULT_PROVIDERS,

  model: "gemini-2.5-flash",
  favoriteModels: ["gemini-2.5-flash", "gpt-4o-mini"],
  customModels: [],
  discoveredModels: {},

  systemPrompt: "You are Nexus, a concise and helpful personal AI assistant.",
  temperature: 0.7,
  maxTokens: 2048,
  streamResponse: true,

  accentTheme: "default",
  chatDensity: "comfortable",
  fontSize: "base",
  showTimestamps: false,
  reduceMotion: false,
  homeReduceLag: "off",

  saveHistoryLocally: true,
  sendContextMemory: true,
};

function mergeSettings(raw: Partial<AssistantSettings> | null): AssistantSettings {
  if (!raw) return DEFAULT_SETTINGS;

  const mergedProviders: Record<string, ProviderConfig> = { ...DEFAULT_PROVIDERS };
  if (raw.providers) {
    for (const [id, entry] of Object.entries(raw.providers)) {
      if (!entry) continue;
      if (id in DEFAULT_PROVIDERS) {
        mergedProviders[id] = {
          ...DEFAULT_PROVIDERS[id as BuiltinProviderId],
          ...entry,
        };
      } else if (id.startsWith("router:")) {
        mergedProviders[id] = entry;
      }
    }
  }

  const activeProvider: ProviderId =
    raw.activeProvider && raw.activeProvider in mergedProviders
      ? raw.activeProvider
      : DEFAULT_SETTINGS.activeProvider;

  const rawTheme = raw.accentTheme as string | undefined;
  const normalizedTheme: AssistantSettings["accentTheme"] =
    rawTheme === "dark" || rawTheme === "obsidian"
      ? "dark"
      : rawTheme === "light"
        ? "light"
        : "default";

  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    accentTheme: normalizedTheme,
    activeProvider,
    providers: mergedProviders,
    favoriteModels: Array.isArray(raw.favoriteModels)
      ? raw.favoriteModels
      : DEFAULT_SETTINGS.favoriteModels,
    customModels: Array.isArray(raw.customModels)
      ? raw.customModels
      : DEFAULT_SETTINGS.customModels,
    discoveredModels:
      raw.discoveredModels && typeof raw.discoveredModels === "object"
        ? raw.discoveredModels
        : {},
  };
}

export function useSettingsStore() {
  const [settings, setSettings] = useState<AssistantSettings>(() =>
    mergeSettings(loadFromStorage<Partial<AssistantSettings> | null>(STORAGE_KEY, null))
  );

  const updateSettings = useCallback((patch: Partial<AssistantSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const syncServerProviders = useCallback(
    (activeProvider: ProviderId, serverList: ProviderConfig[]) => {
      setSettings((prev) => {
        // Mulai dari built-in agar router:* yang sudah dihapus di server ikut terhapus
        const providers: Record<string, ProviderConfig> = { ...DEFAULT_PROVIDERS };
        for (const item of serverList) {
          if (item.id in providers) {
            providers[item.id] = { ...providers[item.id], ...item };
          } else {
            providers[item.id] = item;
          }
        }
        const resolvedActive: ProviderId =
          activeProvider in providers ? activeProvider : "mock";
        const next: AssistantSettings = {
          ...prev,
          activeProvider: resolvedActive,
          providers,
        };
        saveToStorage(STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const updateProvider = useCallback(
    (id: ProviderId, patch: Partial<ProviderConfig>) => {
      setSettings((prev) => {
        const existing = prev.providers[id];
        if (!existing) return prev;
        const next: AssistantSettings = {
          ...prev,
          providers: {
            ...prev.providers,
            [id]: { ...existing, ...patch },
          },
        };
        saveToStorage(STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const toggleFavoriteModel = useCallback((modelId: string) => {
    setSettings((prev) => {
      const exists = prev.favoriteModels.includes(modelId);
      const favoriteModels = exists
        ? prev.favoriteModels.filter((m) => m !== modelId)
        : [...prev.favoriteModels, modelId];
      const next = { ...prev, favoriteModels };
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const addCustomModel = useCallback((modelId: string) => {
    const trimmed = modelId.trim();
    if (!trimmed) return;
    setSettings((prev) => {
      if (prev.customModels.includes(trimmed)) return prev;
      const next = { ...prev, customModels: [...prev.customModels, trimmed] };
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const setDiscoveredModels = useCallback((providerId: ProviderId, models: string[]) => {
    setSettings((prev) => {
      const next: AssistantSettings = {
        ...prev,
        discoveredModels: {
          ...prev.discoveredModels,
          [providerId]: models,
        },
      };
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    saveToStorage(STORAGE_KEY, DEFAULT_SETTINGS);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  return {
    settings,
    updateSettings,
    syncServerProviders,
    updateProvider,
    toggleFavoriteModel,
    addCustomModel,
    setDiscoveredModels,
    resetSettings,
  };
}
