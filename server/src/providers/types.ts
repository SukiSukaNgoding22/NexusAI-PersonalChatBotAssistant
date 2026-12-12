export type BuiltinProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "ollama"
  | "custom"
  | "mock";

export type LocalRouterId = `router:${string}`;
export type ProviderId = BuiltinProviderId | LocalRouterId;

export type ProviderKeySource = "saved" | "env" | "none";

export interface MessageAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "text";
  dataUrl?: string; // base64 data URL untuk gambar
  textContent?: string; // isi file teks/kode/csv/md
}

export interface TokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ProviderMessage {
  role: "user" | "assistant" | "system";
  content: string;
  attachments?: MessageAttachment[];
}

export interface ChatCompletionInput {
  provider?: ProviderId;
  messages: ProviderMessage[];
  model?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatCompletionOutput {
  reply: string;
  model: string;
  provider: ProviderId;
  usage?: TokenUsage;
}

export interface ProviderRuntimeConfig {
  id: ProviderId;
  label: string;
  description: string;
  endpoint: string;
  defaultModel: string;
  requiresKey: boolean;
  envVar: string;
  apiKey: string;
  enabled: boolean;
  isLocalRouter?: boolean;
  routerKind?: string;
  dashboardUrl?: string;
  customHeaders: Record<string, string>;
}

export interface PublicProviderInfo {
  id: ProviderId;
  label: string;
  description: string;
  endpoint: string;
  defaultModel: string;
  requiresKey: boolean;
  envVar: string;
  enabled: boolean;
  hasApiKey: boolean;
  keySource: ProviderKeySource;
  maskedKey: string;
  isLocalRouter?: boolean;
  routerKind?: string;
  dashboardUrl?: string;
  hasCustomHeaders?: boolean;
  customHeaderNames?: string[];
}

export interface CreateLocalRouterInput {
  id?: string;
  label: string;
  routerKind?: string;
  description?: string;
  endpoint: string;
  dashboardUrl?: string;
  defaultModel?: string;
  apiKey?: string;
  customHeaders?: Record<string, string>;
  setActive?: boolean;
}

export interface SaveProviderPatchInput {
  label?: string;
  routerKind?: string;
  description?: string;
  dashboardUrl?: string;
  endpoint?: string;
  apiKey?: string;
  customHeaders?: Record<string, string>;
  clearCustomHeaders?: boolean;
  enabled?: boolean;
  defaultModel?: string;
  setActive?: boolean;
}

export interface LocalRouterPreset {
  id: string;
  label: string;
  routerKind: string;
  badge: string;
  description: string;
  endpoint: string;
  dashboardUrl?: string;
  defaultModel: string;
  guide: string;
}

export interface LocalRouterProbeResult {
  ok: boolean;
  reachable: boolean;
  requiresAuth: boolean;
  latencyMs: number;
  resolvedEndpoint: string;
  models: string[];
  message: string;
}

export interface DetectedLocalRouter {
  presetId: string;
  label: string;
  routerKind: string;
  badge: string;
  description: string;
  endpoint: string;
  dashboardUrl?: string;
  reachable: boolean;
  requiresAuth: boolean;
  latencyMs: number;
  models: string[];
  suggestedModel: string;
  alreadyAddedId?: LocalRouterId;
}

export interface ProviderTestResult {
  ok: boolean;
  provider: ProviderId;
  latencyMs: number;
  message: string;
  models?: string[];
}
