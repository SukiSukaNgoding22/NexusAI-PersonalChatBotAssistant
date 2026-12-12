import type { AssistantSettings, ProviderId } from "@/types/settings";

export interface ModelCatalogItem {
  id: string;
  provider: ProviderId;
  tag: string;
  note: string;
}

export const MODEL_CATALOG: ModelCatalogItem[] = [
  { id: "gemini-2.5-flash", provider: "gemini", tag: "Gemini", note: "Respons cepat untuk percakapan harian & tugas ringan." },
  { id: "gemini-2.5-pro", provider: "gemini", tag: "Gemini", note: "Analisis mendalam, dokumen panjang, dan coding kompleks." },
  { id: "gemini-2.0-flash", provider: "gemini", tag: "Gemini", note: "Model cepat serba guna untuk chat & multimodal." },
  { id: "gpt-4o-mini", provider: "openai", tag: "OpenAI", note: "Ringan dan hemat token untuk tugas cepat." },
  { id: "gpt-4o", provider: "openai", tag: "OpenAI", note: "Serba bisa untuk brainstorming, penulisan, dan kode." },
  { id: "claude-sonnet-4-20250514", provider: "anthropic", tag: "Anthropic", note: "Sangat kuat untuk software engineering & penjelasan terstruktur." },
  { id: "claude-3-5-haiku-latest", provider: "anthropic", tag: "Anthropic", note: "Ringan dan sangat responsif untuk tugas harian." },
  { id: "openai/gpt-4o-mini", provider: "openrouter", tag: "OpenRouter", note: "Akses GPT-4o Mini lewat 1 API key OpenRouter." },
  { id: "meta-llama/llama-3.3-70b-instruct:free", provider: "openrouter", tag: "OpenRouter Free", note: "Model gratis (:free) di OpenRouter." },
  { id: "anthropic/claude-3.7-sonnet", provider: "openrouter", tag: "OpenRouter", note: "Akses Claude 3.7 Sonnet lewat OpenRouter." },
  { id: "llama-3.3-70b-versatile", provider: "groq", tag: "Groq", note: "Inferensi super cepat untuk Llama 3.3 70B di Groq." },
  { id: "deepseek-r1-distill-llama-70b", provider: "groq", tag: "Groq", note: "Reasoning cepat lewat Groq." },
  { id: "deepseek-chat", provider: "custom", tag: "Custom", note: "DeepSeek V3 lewat endpoint OpenAI-compatible." },
  { id: "llama3.2", provider: "ollama", tag: "Ollama", note: "Model lokal privat lewat Ollama tanpa kirim data ke cloud." },
];

export interface AvailableModelGroup {
  providerId: ProviderId;
  providerLabel: string;
  models: string[];
}

export function getAvailableModelGroups(settings: AssistantSettings): AvailableModelGroup[] {
  const allProviders = Object.values(settings.providers);

  // Provider dianggap tersedia jika:
  // - router lokal dinamis (isLocalRouter) yang aktif/enabled
  // - sudah menyimpan API key (hasApiKey === true)
  // - tidak butuh API key (ollama) dan enabled / sedang activeProvider
  // - mock hanya jika tidak ada provider sungguhan lain yang siap
  const realReady = allProviders.filter((p) => {
    if (p.id === "mock") return false;
    if (p.isLocalRouter) return p.enabled || p.id === settings.activeProvider;
    if (p.hasApiKey) return true;
    if (!p.requiresKey) {
      return p.enabled || p.id === settings.activeProvider;
    }
    return false;
  });

  const activeProviders =
    realReady.length > 0
      ? realReady
      : allProviders.filter((p) => p.id === settings.activeProvider);

  // Urutkan agar activeProvider tampil paling atas, diikuti router lokal
  activeProviders.sort((a, b) => {
    if (a.id === settings.activeProvider) return -1;
    if (b.id === settings.activeProvider) return 1;
    if (a.isLocalRouter && !b.isLocalRouter) return -1;
    if (!a.isLocalRouter && b.isLocalRouter) return 1;
    return 0;
  });

  return activeProviders.map((provider) => {
    const discovered = settings.discoveredModels?.[provider.id] ?? [];
    const catalogIds = MODEL_CATALOG.filter((m) => m.provider === provider.id).map((m) => m.id);
    const customForActive =
      provider.id === settings.activeProvider ? settings.customModels : [];

    // Prioritaskan daftar model live hasil Deteksi / Test Koneksi
    const rawList =
      discovered.length > 0
        ? [provider.defaultModel, ...discovered, ...customForActive]
        : [provider.defaultModel, ...catalogIds, ...customForActive];

    const models = Array.from(new Set(rawList.filter((m) => m && m.trim().length > 0)));
    return {
      providerId: provider.id,
      providerLabel: provider.label,
      models,
    };
  });
}
