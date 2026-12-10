export type ProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "ollama"
  | "custom"
  | "mock";

export interface ProviderMessage {
  role: "user" | "assistant" | "system";
  content: string;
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
