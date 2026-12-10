import { useState, type FormEvent } from "react";
import type {
  AnswerFormat,
  CommunicationTone,
  ResponseLanguage,
  UserProfileData,
} from "@/types/user";

interface PreferencesSectionProps {
  profile: UserProfileData;
  onUpdateProfile: (patch: Partial<UserProfileData>) => void;
  onAddFact: (text: string) => void;
  onRemoveFact: (id: string) => void;
}

const TONES: { id: CommunicationTone; label: string; desc: string }[] = [
  { id: "concise", label: "Ringkas & To-the-point", desc: "Langsung ke jawaban inti tanpa basa-basi." },
  { id: "casual", label: "Santai & Natural", desc: "Ramah seperti teman diskusi sehari-hari." },
  { id: "professional", label: "Profesional", desc: "Terstruktur, formal, cocok untuk pekerjaan." },
  { id: "detailed", label: "Detail & Edukatif", desc: "Menjelaskan konteks dan langkah secara mendalam." },
];

export function PreferencesSection({
  profile,
  onUpdateProfile,
  onAddFact,
  onRemoveFact,
}: PreferencesSectionProps) {
  const [factInput, setFactInput] = useState("");

  const handleAddFact = (e: FormEvent) => {
    e.preventDefault();
    if (!factInput.trim()) return;
    onAddFact(factInput);
    setFactInput("");
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Bahasa & Zona Waktu */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2.5 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4">
          <p className="text-xs font-medium text-white">Bahasa Utama AI</p>
          <div className="flex gap-2">
            {(
              [
                { id: "id", label: "Indonesia" },
                { id: "en", label: "English" },
                { id: "auto", label: "Auto" },
              ] as { id: ResponseLanguage; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateProfile({ language: opt.id })}
                className={`flex-1 rounded-xl border py-2 text-xs transition ${
                  profile.language === opt.id
                    ? "border-violet-300/50 bg-violet-500/25 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-2.5 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4">
          <span className="block text-xs font-medium text-white">Zona Waktu</span>
          <input
            type="text"
            value={profile.timezone}
            onChange={(e) => onUpdateProfile({ timezone: e.target.value })}
            className="w-full rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
          />
        </label>
      </div>

      {/* Gaya Komunikasi */}
      <div className="space-y-3">
        <p className="text-xs font-medium text-white/75">Gaya Komunikasi Nexus</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {TONES.map((tone) => {
            const active = profile.tone === tone.id;
            return (
              <button
                key={tone.id}
                type="button"
                onClick={() => onUpdateProfile({ tone: tone.id })}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-violet-300/50 bg-[#221936]/95 shadow-[0_0_24px_-12px_rgba(167,139,250,0.75)]"
                    : "border-white/[0.06] bg-[#181326]/70 hover:border-violet-300/25"
                }`}
              >
                <p className="text-xs font-medium text-white">{tone.label}</p>
                <p className="mt-1 text-[11px] leading-snug text-white/45">{tone.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Format Jawaban */}
      <div className="space-y-2.5 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-4">
        <p className="text-xs font-medium text-white">Format Jawaban Default</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "auto", label: "Adaptif (Auto)" },
              { id: "bullets", label: "Poin-poin Ringkas" },
              { id: "step-by-step", label: "Langkah Bertahap" },
            ] as { id: AnswerFormat; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateProfile({ answerFormat: opt.id })}
              className={`rounded-full border px-3.5 py-1.5 text-xs transition ${
                profile.answerFormat === opt.id
                  ? "border-violet-300/50 bg-violet-500/25 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Memori Personal (Fakta User) */}
      <div className="space-y-4 rounded-2xl border border-violet-300/15 bg-[#181326]/85 p-5">
        <div>
          <h3 className="text-sm font-medium text-white">Memori Personal</h3>
          <p className="mt-0.5 text-xs text-white/50">
            Catatan preferensi atau fakta singkat yang ingin selalu diingat Nexus.
          </p>
        </div>

        <form onSubmit={handleAddFact} className="flex gap-2">
          <input
            type="text"
            value={factInput}
            onChange={(e) => setFactInput(e.target.value)}
            placeholder="Mis. Aku developer TypeScript & React, prioritaskan contoh kode ringkas..."
            className="flex-1 rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!factInput.trim()}
            className="rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 px-4 py-2 text-xs font-medium text-white shadow-[0_0_18px_-6px_rgba(167,139,250,0.8)] transition hover:brightness-110 disabled:opacity-40"
          >
            Simpan
          </button>
        </form>

        <div className="space-y-2">
          {profile.personalFacts.length === 0 && (
            <p className="text-xs text-white/40">Belum ada catatan memori personal.</p>
          )}
          {profile.personalFacts.map((fact) => (
            <div
              key={fact.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#100d1a]/75 px-3.5 py-2.5"
            >
              <span className="text-xs text-white/85">{fact.text}</span>
              <button
                type="button"
                onClick={() => onRemoveFact(fact.id)}
                aria-label="Hapus catatan"
                className="shrink-0 rounded-lg px-2 py-1 text-[11px] text-white/45 transition hover:bg-white/10 hover:text-rose-300"
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
