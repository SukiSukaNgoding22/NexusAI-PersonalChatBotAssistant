import { useState } from "react";
import type { IdleTimeoutOption, UserProfileData } from "@/types/user";

interface AccountSecuritySectionProps {
  profile: UserProfileData;
  onUpdateProfile: (patch: Partial<UserProfileData>) => void;
  onResetProfile: () => void;
}

function getDeviceSummary(): string {
  const ua = navigator.userAgent;
  const browser = ua.includes("Edg")
    ? "Microsoft Edge"
    : ua.includes("Chrome")
      ? "Google Chrome"
      : ua.includes("Firefox")
        ? "Mozilla Firefox"
        : ua.includes("Safari")
          ? "Safari"
          : "Web Browser";
  const os = ua.includes("Windows")
    ? "Windows"
    : ua.includes("Mac")
      ? "macOS"
      : ua.includes("Linux")
        ? "Linux"
        : "Desktop";
  return `${browser} · ${os}`;
}

export function AccountSecuritySection({
  profile,
  onUpdateProfile,
  onResetProfile,
}: AccountSecuritySectionProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const deviceLabel = getDeviceSummary();

  return (
    <div className="max-w-3xl space-y-6">
      {/* Status Keamanan */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-violet-300/20 bg-violet-500/10 p-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_10px_2px_rgba(167,139,250,0.9)]" />
            <p className="text-xs font-medium text-violet-100">Mode Local-First</p>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-white/55">
            Profil & riwayat disimpan langsung di browser perangkatmu tanpa dikirim ke server pihak ketiga.
          </p>
        </div>

        <div className="rounded-2xl border border-violet-300/20 bg-violet-500/10 p-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-fuchsia-400 shadow-[0_0_10px_2px_rgba(232,121,249,0.85)]" />
            <p className="text-xs font-medium text-violet-100">Proxy API Shield</p>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-white/55">
            Kredensial LLM dikelola di backend proxy (<code className="text-violet-300">server/.env</code>) sehingga tidak terekspos di bundle frontend.
          </p>
        </div>
      </div>

      {/* Kontrol Keamanan */}
      <div className="space-y-4 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <div className="space-y-2">
          <p className="text-xs font-medium text-white">Kunci Sesi Otomatis (Idle Lock)</p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "off", label: "Nonaktif" },
                { id: "15m", label: "15 Menit" },
                { id: "30m", label: "30 Menit" },
                { id: "60m", label: "1 Jam" },
              ] as { id: IdleTimeoutOption; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateProfile({ idleLock: opt.id })}
                className={`rounded-full border px-3.5 py-1.5 text-xs transition ${
                  profile.idleLock === opt.id
                    ? "border-violet-300/50 bg-violet-500/25 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/[0.07] pt-4">
          <div>
            <p className="text-xs font-medium text-white">Konfirmasi Sebelum Hapus Data</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Mencegah penghapusan riwayat atau pengaturan secara tidak sengaja.
            </p>
          </div>
          <input
            type="checkbox"
            checked={profile.confirmBeforeDelete}
            onChange={(e) => onUpdateProfile({ confirmBeforeDelete: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/[0.07] pt-4">
          <div>
            <p className="text-xs font-medium text-white">Samarkan Preview Riwayat</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Menjaga privasi judul percakapan saat berbagi layar atau bekerja di tempat umum.
            </p>
          </div>
          <input
            type="checkbox"
            checked={profile.maskHistoryPreview}
            onChange={(e) => onUpdateProfile({ maskHistoryPreview: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/[0.07] pt-4">
          <div>
            <p className="text-xs font-medium text-white">Autentikasi Token Proxy</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Kirim header <code className="text-violet-300">X-Nexus-Token</code> jika <code className="text-violet-300">NEXUS_PROXY_TOKEN</code> diaktifkan di <code className="text-violet-300">server/.env</code>.
            </p>
          </div>
          <input
            type="checkbox"
            checked={profile.proxyAuthEnabled}
            onChange={(e) => onUpdateProfile({ proxyAuthEnabled: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
        </label>

        {profile.proxyAuthEnabled && (
          <label className="block space-y-1.5 pt-1">
            <span className="text-xs text-white/70">Proxy Auth Token</span>
            <input
              type="password"
              value={profile.proxyAuthToken}
              onChange={(e) => onUpdateProfile({ proxyAuthToken: e.target.value })}
              placeholder="Masukkan token sesuai NEXUS_PROXY_TOKEN di server/.env"
              className="w-full rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
            />
          </label>
        )}
      </div>

      {/* Sesi Aktif */}
      <div className="space-y-3 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <h3 className="text-sm font-medium text-white">Sesi Perangkat Aktif</h3>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-300/20 bg-[#100d1a]/80 px-4 py-3">
          <div>
            <p className="text-xs font-medium text-white">{deviceLabel}</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Sesi lokal aktif · {profile.timezone}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/25 bg-violet-500/15 px-3 py-1 text-[11px] text-violet-200">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
            Sesi Saat Ini
          </span>
        </div>
      </div>

      {/* Reset Profil */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/[0.05] p-5">
        <div>
          <p className="text-xs font-medium text-white">Reset Data Profil Lokal</p>
          <p className="mt-0.5 text-[11px] text-white/45">
            Mengembalikan identitas, preferensi, dan pengaturan keamanan akun ke awal.
          </p>
        </div>

        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetProfile();
                setConfirmReset(false);
              }}
              className="rounded-full bg-rose-500/80 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-rose-500"
            >
              Ya, Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:text-white"
            >
              Batal
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="rounded-full border border-rose-400/30 bg-rose-500/15 px-4 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25"
          >
            Reset Profil
          </button>
        )}
      </div>
    </div>
  );
}
