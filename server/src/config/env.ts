import "dotenv/config";

export const env = {
  host: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 3001),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  aiProvider: process.env.AI_PROVIDER ?? "mock",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
  openrouterApiKey: process.env.OPENROUTER_API_KEY ?? "",
  groqApiKey: process.env.GROQ_API_KEY ?? "",
  customApiKey: process.env.CUSTOM_API_KEY ?? "",
  customBaseUrl: process.env.CUSTOM_BASE_URL ?? "https://api.deepseek.com/v1",
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  proxyToken: process.env.NEXUS_PROXY_TOKEN ?? "",
  encryptionKey: process.env.NEXUS_ENCRYPTION_KEY ?? "",
  rateLimitRpm: Number(process.env.RATE_LIMIT_RPM ?? 60),
};
