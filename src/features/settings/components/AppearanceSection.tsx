import type {
  AccentTheme,
  AssistantSettings,
  ChatDensity,
  FontSizeOption,
  HomeLagMode,
} from "@/types/settings";

interface AppearanceSectionProps {
  settings: AssistantSettings;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
}

const THEMES: {
  id: AccentTheme;
  label: string;
  desc: string;
  previewBg: string;
  previewBar: string;
  previewAccent: string;
}[] = [
  {
    id: "default",
    label: "Default (Nexus Purple)",
    desc: "Aksen ungu khas halaman Home di atas permukaan obsidian.",
    previewBg: "bg-[#0e0b18] border-violet-400/25",
    previewBar: "bg-[#1b142d]",
    previewAccent: "bg-gradient-to-r from-violet-400 via-purple-500 to-fuchsia-500",
  },
  {
    id: "dark",
    label: "Dark",
    desc: "Tema gelap netral monokrom yang tenang untuk fokus lama.",
    previewBg: "bg-[#0d0d10] border-zinc-700",
    previewBar: "bg-[#1d1d22]",
    previewAccent: "bg-gradient-to-r from-zinc-400 via-zinc-300 to-white",
  },
  {
    id: "light",
    label: "Light",
    desc: "Tema terang bersih dengan kontras tinggi untuk ruang cerah.",
    previewBg: "bg-[#f4f5f9] border-slate-300",
    previewBar: "bg-white border border-slate-200",
    previewAccent: "bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500",
  },
];

export function AppearanceSection({ settings, onUpdateSettings }: AppearanceSectionProps) {
  return (
    <div className="max-w-3xl space-y-6">
      {/* Tema Tampilan: Default, Dark, Light */}
      <div className="space-y-3">
        <p className="text-xs font-medium text-white/75">Tema Tampilan</p>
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
                    ? "nx-card-active border-violet-300/50 bg-[#221936]/95"
                    : "border-white/[0.06] bg-[#181326]/70 hover:border-violet-300/25"
                }`}
              >
                {/* Mini UI preview card */}
                <div className={`mb-3 space-y-1.5 rounded-xl border p-2.5 ${theme.previewBg}`}>
                  <div className={`h-2.5 w-2/3 rounded-full ${theme.previewAccent}`} />
                  <div className={`h-5 w-full rounded-lg ${theme.previewBar}`} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-white">{theme.label}</p>
                  {active && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]" />
                  )}
                </div>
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

      {/* Kurangi Lag di Halaman Home (kualitas black hole tetap 100% penuh) */}
      <div className="space-y-3 rounded-2xl border border-violet-300/15 bg-[#181326]/85 p-5">
        <div>
          <p className="text-xs font-medium text-white">Kurangi Lag — Halaman Home</p>
          <p className="mt-0.5 text-[11px] text-white/50">
            Menjaga kualitas visual black hole tetap 100% penuh (ketajaman, jumlah partikel, & photon ring utuh) sambil memangkas beban CPU/GPU.
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {(
            [
              {
                id: "off",
                label: "Normal",
                desc: "Animasi ~30fps + interaksi 3D black hole & parallax kursor.",
              },
              {
                id: "balanced",
                label: "Kurangi Lag",
                desc: "Kualitas penuh, orbit halus ~14fps, hemat stroke & tanpa parallax.",
              },
              {
                id: "ultra",
                label: "Ultra Ringan",
                desc: "Kualitas penuh dirender statis sekali (0% beban loop CPU/GPU).",
              },
            ] as { id: HomeLagMode; label: string; desc: string }[]
          ).map((mode) => {
            const active = settings.homeReduceLag === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onUpdateSettings({ homeReduceLag: mode.id })}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "nx-card-active border-violet-300/50 bg-[#221936]/95"
                    : "border-white/[0.06] bg-[#100d1a]/65 hover:border-violet-300/25"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white">{mode.label}</span>
                  {active && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]" />
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-white/45">{mode.desc}</p>
              </button>
            );
          })}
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
