import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../config/env.js";
import type {
  BuiltinProviderId,
  CreateLocalRouterInput,
  LocalRouterId,
  ProviderId,
  ProviderKeySource,
  ProviderRuntimeConfig,
  PublicProviderInfo,
  SaveProviderPatchInput,
} from "./types.js";

const ENC_PREFIX = "enc:v1:";
const ROUTER_ID_PATTERN = /^router:[a-z0-9][a-z0-9_-]{1,39}$/;

const FORBIDDEN_HEADER_NAMES = new Set([
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
  "keep-alive",
  "upgrade",
  "proxy-authorization",
  "proxy-connection",
]);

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

export function sanitizeCustomHeaders(
  input?: Record<string, string>
): Record<string, string> {
  if (!input || typeof input !== "object") return {};
  const result: Record<string, string> = {};
  for (const [rawKey, rawVal] of Object.entries(input)) {
    const key = rawKey.trim();
    const val = typeof rawVal === "string" ? rawVal.trim() : "";
    if (!key || !val) continue;
    if (!/^[A-Za-z0-9-]+$/.test(key)) continue;
    if (FORBIDDEN_HEADER_NAMES.has(key.toLowerCase())) continue;
    result[key] = val;
  }
  return result;
}

function encryptHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sanitizeCustomHeaders(headers))) {
    out[k] = encryptSecret(v);
  }
  return out;
}

function decryptHeaders(stored?: Record<string, string>): Record<string, string> {
  if (!stored || typeof stored !== "object") return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(stored)) {
    if (typeof v !== "string") continue;
    const dec = decryptSecret(v).trim();
    if (dec) out[k] = dec;
  }
  return out;
}

function normalizeEndpoint(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (/\/chat\/completions$/i.test(trimmed)) {
    return trimmed.replace(/\/chat\/completions$/i, "");
  }
  if (/\/models$/i.test(trimmed)) {
    return trimmed.replace(/\/models$/i, "");
  }
  return trimmed;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.resolve(__dirname, "../../.nexus-providers.json");

interface SavedProviderPatch {
  endpoint?: string;
  apiKey?: string;
  customHeaders?: Record<string, string>;
  enabled?: boolean;
  defaultModel?: string;
}

interface SavedLocalRouter extends SavedProviderPatch {
  id: LocalRouterId;
  label: string;
  routerKind: string;
  description: string;
  endpoint: string;
  dashboardUrl?: string;
  defaultModel: string;
  createdAt: number;
}

interface PersistedProviderStore {
  activeProvider?: ProviderId;
  providers: Partial<Record<BuiltinProviderId, SavedProviderPatch>>;
  localRouters?: Record<string, SavedLocalRouter>;
}

export const BUILTIN_PROVIDER_IDS: BuiltinProviderId[] = [
  "gemini",
  "openai",
  "anthropic",
  "openrouter",
  "groq",
  "ollama",
  "custom",
  "mock",
];

// Alias untuk kompatibilitas mundur
export const PROVIDER_IDS = BUILTIN_PROVIDER_IDS;

export function isBuiltinProviderId(value: unknown): value is BuiltinProviderId {
  return typeof value === "string" && BUILTIN_PROVIDER_IDS.includes(value as BuiltinProviderId);
}

export function isLocalRouterIdFormat(value: unknown): value is LocalRouterId {
  return typeof value === "string" && ROUTER_ID_PATTERN.test(value);
}

export function slugifyLocalRouterId(labelOrSlug: string): LocalRouterId {
  const cleaned = labelOrSlug
    .toLowerCase()
    .replace(/^router:/, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const slug = cleaned.length >= 2 ? cleaned : `local-${randomBytes(3).toString("hex")}`;
  return `router:${slug}`;
}

type BaseProviderDef = Omit<ProviderRuntimeConfig, "apiKey" | "customHeaders">;

const BASE_PROVIDERS: Record<BuiltinProviderId, BaseProviderDef> = {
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
    description: "Satu API key untuk ratusan model (GPT, Claude, Llama, DeepSeek, dll.).",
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
    description: "Sambungkan provider lain (DeepSeek, Mistral, Together, dll.).",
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

function getEnvApiKey(id: BuiltinProviderId): string {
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
    if (!existsSync(STORE_PATH)) return { providers: {}, localRouters: {} };
    const raw = readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedProviderStore>;
    const localRouters: Record<string, SavedLocalRouter> = {};

    if (parsed.localRouters && typeof parsed.localRouters === "object") {
      for (const [k, v] of Object.entries(parsed.localRouters)) {
        if (isLocalRouterIdFormat(k) && v && typeof v === "object") {
          localRouters[k] = {
            ...v,
            id: k,
            label: typeof v.label === "string" && v.label.trim() ? v.label.trim() : k,
            routerKind:
              typeof v.routerKind === "string" && v.routerKind.trim()
                ? v.routerKind.trim()
                : "custom",
            description: typeof v.description === "string" ? v.description : "",
            endpoint: typeof v.endpoint === "string" ? v.endpoint : "",
            dashboardUrl:
              typeof v.dashboardUrl === "string" && v.dashboardUrl.trim()
                ? v.dashboardUrl.trim()
                : undefined,
            defaultModel:
              typeof v.defaultModel === "string" && v.defaultModel.trim()
                ? v.defaultModel.trim()
                : "auto",
            createdAt: typeof v.createdAt === "number" ? v.createdAt : Date.now(),
          };
        }
      }
    }

    const activeRaw = parsed.activeProvider;
    const validActive =
      isBuiltinProviderId(activeRaw) ||
      (isLocalRouterIdFormat(activeRaw) && activeRaw in localRouters)
        ? activeRaw
        : undefined;

    return {
      activeProvider: validActive,
      providers: parsed.providers ?? {},
      localRouters,
    };
  } catch {
    return { providers: {}, localRouters: {} };
  }
}

function writeStore(store: PersistedProviderStore): void {
  writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), { encoding: "utf8", mode: 0o600 });
}

export function isProviderId(value: unknown): value is ProviderId {
  if (isBuiltinProviderId(value)) return true;
  if (!isLocalRouterIdFormat(value)) return false;
  const store = readStore();
  return Boolean(store.localRouters && value in store.localRouters);
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••" + trimmed.slice(-2);
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function getActiveProviderId(): ProviderId {
  const store = readStore();
  if (store.activeProvider) {
    if (
      isBuiltinProviderId(store.activeProvider) ||
      (store.localRouters && store.activeProvider in store.localRouters)
    ) {
      return store.activeProvider;
    }
  }
  return isBuiltinProviderId(env.aiProvider) ? env.aiProvider : "mock";
}

export function setActiveProviderId(id: ProviderId): ProviderId {
  const store = readStore();
  store.activeProvider = id;
  writeStore(store);
  return id;
}

function buildRuntimeFromLocalRouter(saved: SavedLocalRouter): ProviderRuntimeConfig {
  const apiKey = decryptSecret(saved.apiKey?.trim() ?? "").trim();
  const customHeaders = decryptHeaders(saved.customHeaders);

  return {
    id: saved.id,
    label: saved.label,
    description:
      saved.description || `Router AI lokal OpenAI-compatible (${saved.endpoint}).`,
    endpoint: saved.endpoint,
    defaultModel: saved.defaultModel || "auto",
    requiresKey: false,
    envVar: "LOCAL_ROUTER",
    apiKey,
    enabled: saved.enabled ?? true,
    isLocalRouter: true,
    routerKind: saved.routerKind || "custom",
    dashboardUrl: saved.dashboardUrl,
    customHeaders,
  };
}

export function getProviderRuntimeConfig(id: ProviderId): ProviderRuntimeConfig {
  const store = readStore();

  if (isLocalRouterIdFormat(id)) {
    const router = store.localRouters?.[id];
    if (!router) {
      throw new Error(`Router lokal '${id}' tidak ditemukan.`);
    }
    return buildRuntimeFromLocalRouter(router);
  }

  const base = BASE_PROVIDERS[id];
  const saved = store.providers[id];
  const savedKey = decryptSecret(saved?.apiKey?.trim() ?? "").trim();
  const envKey = getEnvApiKey(id).trim();
  const customHeaders = decryptHeaders(saved?.customHeaders);

  return {
    ...base,
    endpoint: saved?.endpoint?.trim() || base.endpoint,
    defaultModel: saved?.defaultModel?.trim() || base.defaultModel,
    enabled: saved?.enabled ?? base.enabled,
    apiKey: savedKey || envKey,
    customHeaders,
  };
}

function computePublicInfo(
  runtime: ProviderRuntimeConfig,
  savedPatch?: SavedProviderPatch,
  envKey = ""
): PublicProviderInfo {
  const hasToken = Boolean(runtime.apiKey);
  const headerNames = Object.keys(runtime.customHeaders);
  const hasCustomHeaders = headerNames.length > 0;

  let keySource: ProviderKeySource = "none";
  if (savedPatch?.apiKey?.trim()) {
    keySource = "saved";
  } else if (envKey) {
    keySource = "env";
  }

  const effectiveEnabled =
    savedPatch?.enabled ?? (hasToken || runtime.isLocalRouter ? true : runtime.enabled);

  return {
    id: runtime.id,
    label: runtime.label,
    description: runtime.description,
    endpoint: runtime.endpoint,
    defaultModel: runtime.defaultModel,
    requiresKey: runtime.requiresKey,
    envVar: runtime.envVar,
    enabled: effectiveEnabled,
    hasApiKey: hasToken,
    keySource,
    maskedKey: hasToken ? maskApiKey(runtime.apiKey) : "",
    isLocalRouter: runtime.isLocalRouter,
    routerKind: runtime.routerKind,
    dashboardUrl: runtime.dashboardUrl,
    hasCustomHeaders,
    customHeaderNames: headerNames,
  };
}

export function getPublicProviderInfo(id: ProviderId): PublicProviderInfo {
  const store = readStore();
  const runtime = getProviderRuntimeConfig(id);
  if (isLocalRouterIdFormat(id)) {
    return computePublicInfo(runtime, store.localRouters?.[id], "");
  }
  return computePublicInfo(runtime, store.providers[id], getEnvApiKey(id).trim());
}

export function listLocalRouterEndpoints(): Array<{ id: LocalRouterId; endpoint: string }> {
  const store = readStore();
  return Object.values(store.localRouters ?? {}).map((r) => ({
    id: r.id,
    endpoint: r.endpoint,
  }));
}

export function listPublicProviders(): {
  activeProvider: ProviderId;
  providers: PublicProviderInfo[];
} {
  const store = readStore();
  const builtinList = BUILTIN_PROVIDER_IDS.map((id) => getPublicProviderInfo(id));
  const routerList = Object.keys(store.localRouters ?? {})
    .filter((id): id is LocalRouterId => isLocalRouterIdFormat(id))
    .sort(
      (a, b) =>
        (store.localRouters?.[a]?.createdAt ?? 0) - (store.localRouters?.[b]?.createdAt ?? 0)
    )
    .map((id) => getPublicProviderInfo(id));

  return {
    activeProvider: getActiveProviderId(),
    providers: [...routerList, ...builtinList],
  };
}

export function createLocalRouter(input: CreateLocalRouterInput): PublicProviderInfo {
  const label = input.label?.trim();
  const endpoint = normalizeEndpoint(input.endpoint ?? "");
  if (!label) {
    throw new Error("Nama router lokal wajib diisi.");
  }
  if (!endpoint || !/^https?:\/\//i.test(endpoint)) {
    throw new Error(
      "Endpoint API router wajib berupa URL http:// atau https:// (contoh: http://127.0.0.1:20128/v1)."
    );
  }

  const store = readStore();
  if (!store.localRouters) store.localRouters = {};

  let candidateId: LocalRouterId =
    input.id && isLocalRouterIdFormat(input.id)
      ? input.id
      : slugifyLocalRouterId(label);

  if (candidateId in store.localRouters) {
    const suffix = randomBytes(2).toString("hex");
    candidateId = slugifyLocalRouterId(`${candidateId.slice(7, 30)}-${suffix}`);
  }

  const cleanHeaders = sanitizeCustomHeaders(input.customHeaders);
  const hasToken = Boolean(input.apiKey?.trim());
  const hasHeaders = Object.keys(cleanHeaders).length > 0;
  const routerKind = input.routerKind?.trim() || "custom";

  const entry: SavedLocalRouter = {
    id: candidateId,
    label,
    routerKind,
    description:
      input.description?.trim() || `Router AI lokal OpenAI-compatible (${endpoint}).`,
    endpoint,
    dashboardUrl: input.dashboardUrl?.trim() || undefined,
    defaultModel: input.defaultModel?.trim() || "auto",
    enabled: true,
    createdAt: Date.now(),
    ...(hasToken ? { apiKey: encryptSecret(input.apiKey!.trim()) } : {}),
    ...(hasHeaders ? { customHeaders: encryptHeaders(cleanHeaders) } : {}),
  };

  store.localRouters[candidateId] = entry;
  if (input.setActive) {
    store.activeProvider = candidateId;
  }
  writeStore(store);

  return getPublicProviderInfo(candidateId);
}

export function deleteLocalRouter(id: LocalRouterId): boolean {
  const store = readStore();
  if (!store.localRouters || !(id in store.localRouters)) {
    return false;
  }
  delete store.localRouters[id];
  if (store.activeProvider === id) {
    store.activeProvider = "mock";
  }
  writeStore(store);
  return true;
}

export function saveProviderConfig(
  id: ProviderId,
  patch: SaveProviderPatchInput
): PublicProviderInfo {
  const store = readStore();

  if (isLocalRouterIdFormat(id)) {
    const current = store.localRouters?.[id];
    if (!current) {
      throw new Error(`Router lokal '${id}' tidak ditemukan.`);
    }
    const next: SavedLocalRouter = { ...current };

    if (typeof patch.label === "string" && patch.label.trim()) {
      next.label = patch.label.trim();
    }
    if (typeof patch.routerKind === "string" && patch.routerKind.trim()) {
      next.routerKind = patch.routerKind.trim();
    }
    if (typeof patch.description === "string") {
      next.description = patch.description.trim();
    }
    if (typeof patch.dashboardUrl === "string") {
      next.dashboardUrl = patch.dashboardUrl.trim() || undefined;
    }
    if (typeof patch.endpoint === "string" && patch.endpoint.trim()) {
      next.endpoint = normalizeEndpoint(patch.endpoint);
    }
    if (typeof patch.defaultModel === "string" && patch.defaultModel.trim()) {
      next.defaultModel = patch.defaultModel.trim();
    }
    if (typeof patch.enabled === "boolean") {
      next.enabled = patch.enabled;
    }
    if (typeof patch.apiKey === "string" && patch.apiKey.trim()) {
      next.apiKey = encryptSecret(patch.apiKey.trim());
      next.enabled = true;
    }
    if (patch.clearCustomHeaders) {
      delete next.customHeaders;
    } else if (patch.customHeaders && typeof patch.customHeaders === "object") {
      const cleaned = sanitizeCustomHeaders(patch.customHeaders);
      if (Object.keys(cleaned).length > 0) {
        next.customHeaders = encryptHeaders(cleaned);
      }
    }

    store.localRouters![id] = next;
    if (patch.setActive) {
      store.activeProvider = id;
    }
    writeStore(store);
    return getPublicProviderInfo(id);
  }

  const current = store.providers[id] ?? {};
  const next: SavedProviderPatch = { ...current };

  if (typeof patch.endpoint === "string" && patch.endpoint.trim()) {
    next.endpoint = normalizeEndpoint(patch.endpoint);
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
  if (patch.clearCustomHeaders) {
    delete next.customHeaders;
  } else if (patch.customHeaders && typeof patch.customHeaders === "object") {
    const cleaned = sanitizeCustomHeaders(patch.customHeaders);
    if (Object.keys(cleaned).length > 0) {
      next.customHeaders = encryptHeaders(cleaned);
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
  if (isLocalRouterIdFormat(id)) {
    const router = store.localRouters?.[id];
    if (router) {
      delete router.apiKey;
      delete router.customHeaders;
    }
  } else if (store.providers[id]) {
    delete store.providers[id]!.apiKey;
    delete store.providers[id]!.customHeaders;
  }
  writeStore(store);
  return getPublicProviderInfo(id);
}
