import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../config/env.js";
import type {
  ProviderId,
  ProviderRuntimeConfig,
  PublicProviderInfo,
} from "./types.js";

const ENC_PREFIX = "enc:v1:";

function deriveKey(): Buffer | null {
  const secret = env.encryptionKey.trim();
  if (!secret) return null;
  return createHash("sha256").update(secret).digest();
}

function encryptSecret(plain: string): string {
  const key = deriveKey();
  if (!key || !plain) return plain;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

function decryptSecret(stored: string): string {
  if (!stored.startsWith(ENC_PREFIX)) return stored;
  const key = deriveKey();
  if (!key) return "";
  try {
    const parts = stored.slice(ENC_PREFIX.length).split(":");
    if (parts.length !== 3) return "";
    const iv = Buffer.from(parts[0], "base64");
    const tag = Buffer.from(parts[1], "base64");
    const data = Buffer.from(parts[2], "base64");
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.resolve(__dirname, "../../.nexus-providers.json");

interface SavedProviderPatch {
  endpoint?: string;
  apiKey?: string;
  enabled?: boolean;
  defaultModel?: string;
}

interface PersistedProviderStore {
  activeProvider?: ProviderId;
  providers: Partial<Record<ProviderId, SavedProviderPatch>>;
}

export const PROVIDER_IDS: ProviderId[] = [
  "gemini",
  "openai",
  "anthropic",
  "openrouter",
  "groq",
  "ollama",
  "custom",
  "mock",
];

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === "string" && PROVIDER_IDS.includes(value as ProviderId);
}

const BASE_PROVIDERS: Record<ProviderId, Omit<ProviderRuntimeConfig, "apiKey">> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    description: "Cepat, multimodal, dan tersedia free tier lewat Google AI Studio.",
    endpoint: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.5-flash",
    requiresKey: true,
    envVar: "GEMINI_API_KEY",
    enabled: true,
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
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    description: "Satu API key untuk akses ratusan model (GPT, Claude, Gemini, DeepSeek).",
    endpoint: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    requiresKey: true,
    envVar: "OPENROUTER_API_KEY",
    enabled: false,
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
  },
  ollama: {
    id: "ollama",
    label: "Ollama (Local)",
    description: "Jalankan LLM lokal di perangkatmu tanpa API key atau cloud.",
    endpoint: env.ollamaBaseUrl,
    defaultModel: "llama3.2",
    requiresKey: false,
    envVar: "OLLAMA_BASE_URL",
    enabled: false,
  },
  custom: {
    id: "custom",
    label: "Custom (OpenAI-Compatible)",
    description: "Sambungkan provider lain (DeepSeek, Mistral, Together, LM Studio, dll.).",
    endpoint: env.customBaseUrl,
    defaultModel: "deepseek-chat",
    requiresKey: true,
    envVar: "CUSTOM_API_KEY",
    enabled: false,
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
  },
};

function getEnvApiKey(id: ProviderId): string {
  switch (id) {
    case "gemini":
      return env.geminiApiKey;
    case "openai":
      return env.openaiApiKey;
    case "anthropic":
      return env.anthropicApiKey;
    case "openrouter":
      return env.openrouterApiKey;
    case "groq":
      return env.groqApiKey;
    case "custom":
      return env.customApiKey;
    default:
      return "";
  }
}

function readStore(): PersistedProviderStore {
  try {
    if (!existsSync(STORE_PATH)) return { providers: {} };
    const raw = readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedProviderStore>;
    return {
      activeProvider: isProviderId(parsed.activeProvider) ? parsed.activeProvider : undefined,
      providers: parsed.providers ?? {},
    };
  } catch {
    return { providers: {} };
  }
}

function writeStore(store: PersistedProviderStore): void {
  writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), { encoding: "utf8", mode: 0o600 });
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••" + trimmed.slice(-2);
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function getActiveProviderId(): ProviderId {
  const store = readStore();
  if (store.activeProvider && isProviderId(store.activeProvider)) {
    return store.activeProvider;
  }
  return isProviderId(env.aiProvider) ? env.aiProvider : "mock";
}

export function setActiveProviderId(id: ProviderId): ProviderId {
  const store = readStore();
  store.activeProvider = id;
  writeStore(store);
  return id;
}

export function getProviderRuntimeConfig(id: ProviderId): ProviderRuntimeConfig {
  const store = readStore();
  const base = BASE_PROVIDERS[id];
  const saved = store.providers[id];
  const savedKey = decryptSecret(saved?.apiKey?.trim() ?? "").trim();
  const envKey = getEnvApiKey(id).trim();

  return {
    ...base,
    endpoint: saved?.endpoint?.trim() || base.endpoint,
    defaultModel: saved?.defaultModel?.trim() || base.defaultModel,
    enabled: saved?.enabled ?? base.enabled,
    apiKey: savedKey || envKey,
  };
}

export function getPublicProviderInfo(id: ProviderId): PublicProviderInfo {
  const store = readStore();
  const base = BASE_PROVIDERS[id];
  const saved = store.providers[id];
  const savedKey = decryptSecret(saved?.apiKey?.trim() ?? "").trim();
  const envKey = getEnvApiKey(id).trim();
  const effectiveKey = savedKey || envKey;
  const keySource = savedKey ? "saved" : envKey ? "env" : "none";

  return {
    id: base.id,
    label: base.label,
    description: base.description,
    endpoint: saved?.endpoint?.trim() || base.endpoint,
    defaultModel: saved?.defaultModel?.trim() || base.defaultModel,
    requiresKey: base.requiresKey,
    envVar: base.envVar,
    enabled: saved?.enabled ?? (effectiveKey ? true : base.enabled),
    hasApiKey: Boolean(effectiveKey),
    keySource,
    maskedKey: maskApiKey(effectiveKey),
  };
}

export function listPublicProviders(): {
  activeProvider: ProviderId;
  providers: PublicProviderInfo[];
} {
  return {
    activeProvider: getActiveProviderId(),
    providers: PROVIDER_IDS.map((id) => getPublicProviderInfo(id)),
  };
}

export function saveProviderConfig(
  id: ProviderId,
  patch: {
    endpoint?: string;
    apiKey?: string;
    enabled?: boolean;
    defaultModel?: string;
    setActive?: boolean;
  }
): PublicProviderInfo {
  const store = readStore();
  const current = store.providers[id] ?? {};
  const next: SavedProviderPatch = { ...current };

  if (typeof patch.endpoint === "string" && patch.endpoint.trim()) {
    next.endpoint = patch.endpoint.trim().replace(/\/+$/, "");
  }
  if (typeof patch.defaultModel === "string" && patch.defaultModel.trim()) {
    next.defaultModel = patch.defaultModel.trim();
  }
  if (typeof patch.enabled === "boolean") {
    next.enabled = patch.enabled;
  }
  if (typeof patch.apiKey === "string") {
    const trimmed = patch.apiKey.trim();
    if (trimmed) {
      next.apiKey = encryptSecret(trimmed);
      next.enabled = true;
    }
  }

  store.providers[id] = next;
  if (patch.setActive) {
    store.activeProvider = id;
  }
  writeStore(store);

  return getPublicProviderInfo(id);
}

export function deleteSavedProviderKey(id: ProviderId): PublicProviderInfo {
  const store = readStore();
  if (store.providers[id]) {
    delete store.providers[id]!.apiKey;
  }
  writeStore(store);
  return getPublicProviderInfo(id);
}
