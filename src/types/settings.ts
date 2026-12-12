export type SettingsSectionId =
  | "providers"
  | "models"
  | "behavior"
  | "appearance"
  | "privacy"
  | "about";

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
  keySource: ProviderKeySource;
  maskedKey: string;
  isLocalRouter?: boolean;
  routerKind?: string;
  dashboardUrl?: string;
  hasCustomHeaders?: boolean;
  customHeaderNames?: string[];
}

export interface CreateLocalRouterPayload {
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

export interface AssistantSettings {
  userName: string;

  // AI Providers
  activeProvider: ProviderId;
  proxyBaseUrl: string;
  providers: Record<string, ProviderConfig>;

  // Models
  model: string;
  favoriteModels: string[];
  customModels: string[];
  discoveredModels: Partial<Record<string, string[]>>;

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
