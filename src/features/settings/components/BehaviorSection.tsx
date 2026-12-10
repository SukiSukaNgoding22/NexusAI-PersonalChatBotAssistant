import type { AssistantSettings } from "@/types/settings";

interface BehaviorSectionProps {
  settings: AssistantSettings;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
}

const PERSONA_PRESETS: { label: string; prompt: string }[] = [
  {
    label: "Balanced Assistant",
    prompt: "You are Nexus, a concise and helpful personal AI assistant.",
  },
  {
    label: "Coding Partner",
    prompt:
      "You are Nexus, a senior software engineer. Give clean, direct code examples and explain trade-offs concisely.",
  },
  {
    label: "Concise Writer",
    prompt:
      "You are Nexus, an editorial writing assistant. Keep responses crisp, structured, and easy to scan.",
  },
  {
    label: "Deep Researcher",
    prompt:
      "You are Nexus, a methodical research assistant. Break down complex topics clearly, note assumptions, and summarize key takeaways.",
  },
];

export function BehaviorSection({ settings, onUpdateSettings }: BehaviorSectionProps) {
  const tempLabel =
    settings.temperature <= 0.4
      ? "Presisi & faktual"
      : settings.temperature <= 1.0
        ? "Seimbang"
        : "Kreatif & eksploratif";

  return (
    <div className="max-w-3xl space-y-6">
      {/* Nama panggilan */}
      <label className="block space-y-2">
        <span className="text-xs font-medium text-white/75">Nama Panggilan User</span>
        <input
          type="text"
          value={settings.userName}
          onChange={(e) => onUpdateSettings({ userName: e.target.value })}
          className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-2.5 text-sm text-white focus:border-violet-400/60 focus:outline-none"
        />
      </label>

      {/* System Prompt + Presets */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-white/75">System Prompt</span>
          <div className="flex flex-wrap gap-1.5">
            {PERSONA_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdateSettings({ systemPrompt: preset.prompt })}
                className="rounded-full border border-violet-300/20 bg-violet-500/10 px-2.5 py-1 text-[11px] text-violet-200 transition hover:bg-violet-500/25"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <textarea
          rows={5}
          value={settings.systemPrompt}
          onChange={(e) => onUpdateSettings({ systemPrompt: e.target.value })}
          className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-3 text-sm leading-relaxed text-white focus:border-violet-400/60 focus:outline-none"
        />
      </div>

      {/* Parameter AI */}
      <div className="space-y-5 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <h3 className="text-sm font-medium text-white">Parameter Generasi</h3>

        {/* Temperature */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-white/75">Temperature</span>
            <span className="text-violet-200">
              {settings.temperature.toFixed(1)} · <span className="text-white/50">{tempLabel}</span>
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.1}
            value={settings.temperature}
            onChange={(e) => onUpdateSettings({ temperature: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </div>

        {/* Max Tokens */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-white/75">Max Output Tokens</span>
            <span className="text-violet-200">{settings.maxTokens} tokens</span>
          </div>
          <input
            type="range"
            min={256}
            max={8192}
            step={256}
            value={settings.maxTokens}
            onChange={(e) => onUpdateSettings({ maxTokens: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </div>

        {/* Stream response */}
        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/[0.07] pt-4">
          <div>
            <p className="text-xs font-medium text-white">Streaming Response</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Tampilkan jawaban AI kata demi kata secara real-time saat provider mendukung streaming.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.streamResponse}
            onChange={(e) => onUpdateSettings({ streamResponse: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
        </label>
      </div>
    </div>
  );
}
