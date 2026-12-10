import type { AccentTheme, AssistantSettings, ChatDensity, FontSizeOption } from "@/types/settings";

interface AppearanceSectionProps {
  settings: AssistantSettings;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
}

const THEMES: { id: AccentTheme; label: string; desc: string; swatch: string }[] = [
  {
    id: "violet",
    label: "Nexus Violet",
    desc: "Ungu khas halaman Home dengan glow lembut.",
    swatch: "from-violet-400 via-purple-500 to-fuchsia-500",
  },
  {
    id: "fuchsia",
    label: "Cosmic Fuchsia",
    desc: "Nuansa nebula magenta lebih cerah.",
    swatch: "from-fuchsia-400 via-pink-500 to-purple-600",
  },
  {
    id: "obsidian",
    label: "Pure Obsidian",
    desc: "Minimalis monokrom dengan aksen violet halus.",
    swatch: "from-slate-300 via-zinc-500 to-violet-500",
  },
];

export function AppearanceSection({ settings, onUpdateSettings }: AppearanceSectionProps) {
  return (
    <div className="max-w-3xl space-y-6">
      {/* Tema Aksen */}
      <div className="space-y-3">
        <p className="text-xs font-medium text-white/75">Tema Warna</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {THEMES.map((theme) => {
            const active = settings.accentTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onUpdateSettings({ accentTheme: theme.id })}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-violet-300/50 bg-[#221936]/95 shadow-[0_0_24px_-12px_rgba(167,139,250,0.8)]"
                    : "border-white/[0.06] bg-[#181326]/70 hover:border-violet-300/25"
                }`}
              >
                <div className={`mb-3 h-7 w-full rounded-xl bg-gradient-to-r ${theme.swatch}`} />
                <p className="text-xs font-medium text-white">{theme.label}</p>
                <p className="mt-1 text-[11px] leading-snug text-white/45">{theme.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Kerapatan & Ukuran Teks */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2.5 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4">
          <p className="text-xs font-medium text-white">Kerapatan Chat</p>
          <div className="flex gap-2">
            {(["comfortable", "compact"] as ChatDensity[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ chatDensity: mode })}
                className={`flex-1 rounded-xl border py-2 text-xs capitalize transition ${
                  settings.chatDensity === mode
                    ? "border-violet-300/50 bg-violet-500/25 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4">
          <p className="text-xs font-medium text-white">Ukuran Teks Chat</p>
          <div className="flex gap-2">
            {(
              [
                { id: "sm", label: "Kecil" },
                { id: "base", label: "Normal" },
                { id: "lg", label: "Besar" },
              ] as { id: FontSizeOption; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ fontSize: opt.id })}
                className={`flex-1 rounded-xl border py-2 text-xs transition ${
                  settings.fontSize === opt.id
                    ? "border-violet-300/50 bg-violet-500/25 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Toggle tampilan */}
      <div className="space-y-4 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-white">Tampilkan Waktu Pesan</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Menampilkan jam pengiriman di setiap gelembung pesan chat.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.showTimestamps}
            onChange={(e) => onUpdateSettings({ showTimestamps: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/[0.07] pt-4">
          <div>
            <p className="text-xs font-medium text-white">Kurangi Efek Animasi</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Meminimalkan transisi visual untuk performa ekstra ringan di laptop low-spec.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.reduceMotion}
            onChange={(e) => onUpdateSettings({ reduceMotion: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
        </label>
      </div>
    </div>
  );
}
