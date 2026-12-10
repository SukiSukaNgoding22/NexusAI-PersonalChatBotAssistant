export type ProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "ollama"
  | "custom"
  | "mock";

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
  keySource: "saved" | "env" | "none";
  maskedKey: string;
}

export interface ProviderTestResult {
  ok: boolean;
  provider: ProviderId;
  latencyMs: number;
  message: string;
  models?: string[];
}
