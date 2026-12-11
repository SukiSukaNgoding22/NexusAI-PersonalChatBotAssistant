import { useState } from "react";
import { PersonaIcon } from "@/components/ui/PersonaIcon";
import type { AssistantPersona, PersonaIconId } from "@/types/persona";
import type { AssistantSettings } from "@/types/settings";

interface BehaviorSectionProps {
  settings: AssistantSettings;
  personas: AssistantPersona[];
  defaultPersonaId: string;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
  onSetDefaultPersona: (id: string) => void;
  onAddPersona: (input: {
    name: string;
    description: string;
    systemPrompt: string;
    temperature: number;
    icon: PersonaIconId;
  }) => void;
  onDeletePersona: (id: string) => void;
}

const ICON_OPTIONS: { id: PersonaIconId; label: string }[] = [
  { id: "sparkles", label: "Sparkles" },
  { id: "code", label: "Code" },
  { id: "pen", label: "Write" },
  { id: "book", label: "Study" },
  { id: "compass", label: "Research" },
  { id: "terminal", label: "Terminal" },
];

export function BehaviorSection({
  settings,
  personas,
  defaultPersonaId,
  onUpdateSettings,
  onSetDefaultPersona,
  onAddPersona,
  onDeletePersona,
}: BehaviorSectionProps) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [temperature, setTemperature] = useState(0.6);
  const [icon, setIcon] = useState<PersonaIconId>("sparkles");

  const tempLabel =
    settings.temperature <= 0.4
      ? "Presisi & faktual"
      : settings.temperature <= 1.0
        ? "Seimbang"
        : "Kreatif & eksploratif";

  const handleCreatePersona = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !systemPrompt.trim()) return;
    onAddPersona({
      name,
      description,
      systemPrompt,
      temperature,
      icon,
    });
    setName("");
    setDescription("");
    setSystemPrompt("");
    setTemperature(0.6);
    setIcon("sparkles");
    setCreating(false);
  };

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

      {/* Custom Personas / Specialized Agents */}
      <div className="space-y-3.5 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium text-white">Custom Personas & Agents</h3>
            <p className="mt-0.5 text-[11px] text-white/50">
              Pilih persona default untuk chat baru atau buat agen khusus dengan prompt &amp; temperature sendiri.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="rounded-full border border-violet-300/30 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/25"
          >
            {creating ? "Tutup Form" : "+ Buat Persona"}
          </button>
        </div>

        {creating && (
          <form
            onSubmit={handleCreatePersona}
            className="space-y-3 rounded-2xl border border-violet-300/20 bg-black/25 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] text-white/70">Nama Persona</span>
                <input
                  type="text"
                  required
                  placeholder="Mis. UI/UX Critic"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#120e1e] px-3 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-white/70">Deskripsi Singkat</span>
                <input
                  type="text"
                  placeholder="Review desain dan aksesibilitas antarmuka"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#120e1e] px-3 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <span className="text-[11px] text-white/70">Ikon</span>
                <div className="flex flex-wrap gap-1.5">
                  {ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setIcon(opt.id)}
                      title={opt.label}
                      className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                        icon === opt.id
                          ? "border-violet-400/60 bg-violet-500/25 text-violet-200"
                          : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
                      }`}
                    >
                      <PersonaIcon icon={opt.id} className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-white/70">Temperature</span>
                  <span className="text-violet-200">{temperature.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="mt-1.5 w-full accent-violet-500"
                />
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">System Prompt Persona</span>
              <textarea
                rows={3}
                required
                placeholder="Instruksi peran, gaya bahasa, dan aturan khusus untuk persona ini..."
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#120e1e] px-3 py-2 text-xs leading-relaxed text-white focus:border-violet-400/60 focus:outline-none"
              />
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-white/65 hover:text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                className="nx-keep-white nx-btn-primary rounded-full px-4 py-1.5 text-xs font-medium text-white"
              >
                Simpan Persona
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          {personas.map((p) => {
            const isDefault = p.id === defaultPersonaId;
            return (
              <div
                key={p.id}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 transition ${
                  isDefault
                    ? "border-violet-400/45 bg-violet-500/15"
                    : "border-white/[0.08] bg-white/[0.02]"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-violet-300/20 bg-violet-500/15 text-violet-200">
                    <PersonaIcon icon={p.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-white">{p.name}</p>
                      <span className="rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-white/55">
                        T:{p.temperature.toFixed(1)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-white/55">
                      {p.description}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                  <button
                    type="button"
                    onClick={() => onSetDefaultPersona(p.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      isDefault
                        ? "bg-violet-500/30 text-violet-100"
                        : "text-white/60 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {isDefault ? "Default Aktif" : "Jadikan Default"}
                  </button>

                  {!p.builtIn && (
                    <button
                      type="button"
                      onClick={() => onDeletePersona(p.id)}
                      className="rounded-full px-2 py-1 text-[11px] text-rose-300/80 transition hover:bg-rose-500/15 hover:text-rose-200"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* System Prompt Default (dipakai oleh General Assistant) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-white/75">
            System Prompt Default (General Assistant)
          </span>
        </div>
        <textarea
          rows={4}
          value={settings.systemPrompt}
          onChange={(e) => onUpdateSettings({ systemPrompt: e.target.value })}
          className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-3 text-sm leading-relaxed text-white focus:border-violet-400/60 focus:outline-none"
        />
      </div>

      {/* Parameter AI */}
      <div className="space-y-5 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <h3 className="text-sm font-medium text-white">Parameter Generasi Default</h3>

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
