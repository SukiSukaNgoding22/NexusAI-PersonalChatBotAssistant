import { useState, type FormEvent } from "react";
import type { AssistantSettings, ProviderId } from "@/types/settings";

interface ModelsSectionProps {
  settings: AssistantSettings;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
  onToggleFavorite: (modelId: string) => void;
  onAddCustomModel: (modelId: string) => void;
}

const CATALOG: { id: string; provider: ProviderId; tag: string; note: string }[] = [
  { id: "gemini-2.5-flash", provider: "gemini", tag: "Gemini", note: "Respons cepat untuk percakapan harian & tugas ringan." },
  { id: "gemini-2.5-pro", provider: "gemini", tag: "Gemini", note: "Analisis mendalam, dokumen panjang, dan coding kompleks." },
  { id: "gpt-4o-mini", provider: "openai", tag: "OpenAI", note: "Ringan dan hemat token untuk tugas cepat." },
  { id: "gpt-4o", provider: "openai", tag: "OpenAI", note: "Serba bisa untuk brainstorming, penulisan, dan kode." },
  { id: "claude-sonnet-4-20250514", provider: "anthropic", tag: "Anthropic", note: "Sangat kuat untuk software engineering & penjelasan terstruktur." },
  { id: "openai/gpt-4o-mini", provider: "openrouter", tag: "OpenRouter", note: "Akses GPT-4o Mini lewat 1 API key OpenRouter." },
  { id: "llama-3.3-70b-versatile", provider: "groq", tag: "Groq", note: "Inferensi super cepat untuk Llama 3.3 70B di Groq." },
  { id: "deepseek-chat", provider: "custom", tag: "Custom", note: "DeepSeek V3 lewat endpoint OpenAI-compatible." },
  { id: "llama3.2", provider: "ollama", tag: "Ollama", note: "Model lokal privat lewat Ollama tanpa kirim data ke cloud." },
];

export function ModelsSection({
  settings,
  onUpdateSettings,
  onToggleFavorite,
  onAddCustomModel,
}: ModelsSectionProps) {
  const [customInput, setCustomInput] = useState("");

  const allModels = [
    ...CATALOG,
    ...settings.customModels.map((id) => ({
      id,
      provider: settings.activeProvider,
      tag: "Custom",
      note: "Model kustom yang ditambahkan manual.",
    })),
  ];

  const handleAddCustom = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    onAddCustomModel(trimmed);
    onUpdateSettings({ model: trimmed });
    setCustomInput("");
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Model Favorit */}
      <div className="rounded-2xl border border-violet-300/15 bg-[#181326]/85 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-white">Model Favorit</h3>
            <p className="mt-0.5 text-xs text-white/50">
              Klik untuk langsung jadikan model default di semua percakapan baru.
            </p>
          </div>
          <span className="rounded-full border border-violet-300/20 bg-violet-500/15 px-3 py-1 text-[11px] text-violet-200">
            Default: {settings.model}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {settings.favoriteModels.length === 0 && (
            <p className="text-xs text-white/45">
              Belum ada model favorit. Klik ikon bintang pada daftar model di bawah.
            </p>
          )}
          {settings.favoriteModels.map((modelId) => {
            const isDefault = settings.model === modelId;
            return (
              <button
                key={modelId}
                type="button"
                onClick={() => onUpdateSettings({ model: modelId })}
                className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  isDefault
                    ? "border-violet-300/50 bg-gradient-to-r from-violet-500/35 to-fuchsia-500/25 text-white shadow-[0_0_18px_-6px_rgba(167,139,250,0.8)]"
                    : "border-white/10 bg-white/[0.04] text-white/75 hover:border-violet-300/30 hover:text-white"
                }`}
              >
                <span className="text-violet-300">★</span>
                <span>{modelId}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tambah Model Kustom */}
      <form onSubmit={handleAddCustom} className="flex gap-2">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          placeholder="Tambah ID model kustom (mis. deepseek-r1, qwen2.5:14b)..."
          className="flex-1 rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-2.5 text-xs text-white placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!customInput.trim()}
          className="rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 px-4 py-2.5 text-xs font-medium text-white shadow-[0_0_20px_-6px_rgba(167,139,250,0.8)] transition hover:brightness-110 disabled:opacity-40"
        >
          Tambah
        </button>
      </form>

      {/* Daftar Model */}
      <div className="space-y-2.5">
        <p className="text-xs font-medium text-white/75">Daftar Model Tersedia</p>
        {allModels.map((item) => {
          const isDefault = settings.model === item.id;
          const isFav = settings.favoriteModels.includes(item.id);
          return (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition ${
                isDefault
                  ? "border-violet-300/45 bg-[#221936]/90"
                  : "border-white/[0.06] bg-[#181326]/70 hover:border-violet-300/20"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-white">{item.id}</span>
                  <span className="rounded-full border border-violet-300/20 bg-violet-500/15 px-2 py-0.5 text-[10px] text-violet-200">
                    {item.tag}
                  </span>
                </div>
                <p className="mt-1 text-xs text-white/50">{item.note}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(item.id)}
                  aria-label={isFav ? "Hapus dari favorit" : "Jadikan favorit"}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                    isFav
                      ? "border-violet-300/40 bg-violet-500/25 text-violet-200"
                      : "border-white/10 bg-white/[0.03] text-white/45 hover:text-violet-200"
                  }`}
                >
                  {isFav ? "★" : "☆"}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ model: item.id })}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    isDefault
                      ? "bg-violet-500/30 text-violet-100"
                      : "border border-white/10 bg-white/[0.04] text-white/70 hover:border-violet-300/30 hover:text-white"
                  }`}
                >
                  {isDefault ? "Default" : "Pilih"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
