export type SettingsSectionId =
  | "providers"
  | "models"
  | "behavior"
  | "appearance"
  | "privacy"
  | "about";

export type ProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "ollama"
  | "custom"
  | "mock";

export type ChatDensity = "comfortable" | "compact";
export type FontSizeOption = "sm" | "base" | "lg";
export type AccentTheme = "default" | "dark" | "light";
export type HomeLagMode = "off" | "balanced" | "ultra";

export interface ProviderConfig {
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

export interface AssistantSettings {
  userName: string;

  // AI Providers
  activeProvider: ProviderId;
  proxyBaseUrl: string;
  providers: Record<ProviderId, ProviderConfig>;

  // Models
  model: string;
  favoriteModels: string[];
  customModels: string[];
  discoveredModels: Partial<Record<ProviderId, string[]>>;

  // AI Behavior
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  streamResponse: boolean;

  // Appearance
  accentTheme: AccentTheme;
  chatDensity: ChatDensity;
  fontSize: FontSizeOption;
  showTimestamps: boolean;
  reduceMotion: boolean;
  homeReduceLag: HomeLagMode;

  // Privacy & Data
  saveHistoryLocally: boolean;
  sendContextMemory: boolean;
}
