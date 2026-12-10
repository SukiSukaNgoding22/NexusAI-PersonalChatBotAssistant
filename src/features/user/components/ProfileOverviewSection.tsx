import { AVATAR_GRADIENTS } from "@/features/user/components/UserSidebar";
import type { AvatarStyleId, UserProfileData } from "@/types/user";

interface ProfileOverviewSectionProps {
  profile: UserProfileData;
  onUpdateProfile: (patch: Partial<UserProfileData>) => void;
}

const AVATAR_OPTIONS: { id: AvatarStyleId; label: string }[] = [
  { id: "violet", label: "Violet Nebula" },
  { id: "fuchsia", label: "Fuchsia Glow" },
  { id: "amethyst", label: "Deep Amethyst" },
  { id: "aurora", label: "Aurora Violet" },
];

export function ProfileOverviewSection({
  profile,
  onUpdateProfile,
}: ProfileOverviewSectionProps) {
  const initials = (profile.displayName.trim().slice(0, 2) || "NX").toUpperCase();

  return (
    <div className="max-w-3xl space-y-6">
      {/* Kartu Hero Profil */}
      <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/15 via-[#181326]/90 to-fuchsia-500/10 p-6">
        <div
          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[profile.avatarStyle]} text-lg font-semibold text-slate-950 ring-4 ring-violet-300/20 shadow-[0_0_28px_-4px_rgba(167,139,250,0.8)]`}
        >
          {initials}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold tracking-tight text-white">
              {profile.displayName || "user"}
            </h3>
            <span className="rounded-full border border-violet-300/30 bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
              {profile.role || "Personal Workspace"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-white/50">
            @{profile.handle || "nexus_user"} · Bergabung sejak {profile.joinedAt}
          </p>
        </div>
      </div>

      {/* Pilihan Gaya Avatar */}
      <div className="space-y-2.5">
        <p className="text-xs font-medium text-white/75">Warna Avatar</p>
        <div className="flex flex-wrap gap-2.5">
          {AVATAR_OPTIONS.map((opt) => {
            const active = profile.avatarStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateProfile({ avatarStyle: opt.id })}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                  active
                    ? "border-violet-300/50 bg-[#221936] text-white shadow-[0_0_18px_-6px_rgba(167,139,250,0.8)]"
                    : "border-white/10 bg-[#181326]/70 text-white/65 hover:border-violet-300/25 hover:text-white"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[opt.id]}`}
                />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Form Identitas */}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-white/75">Nama Tampilan</span>
          <input
            type="text"
            value={profile.displayName}
            onChange={(e) => onUpdateProfile({ displayName: e.target.value })}
            placeholder="Nama kamu"
            className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-2.5 text-sm text-white focus:border-violet-400/60 focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-white/75">Username / Handle</span>
          <input
            type="text"
            value={profile.handle}
            onChange={(e) =>
              onUpdateProfile({ handle: e.target.value.replace(/^@+/, "") })
            }
            placeholder="nexus_user"
            className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-2.5 text-sm text-white focus:border-violet-400/60 focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-white/75">Peran / Fokus</span>
          <input
            type="text"
            value={profile.role}
            onChange={(e) => onUpdateProfile({ role: e.target.value })}
            placeholder="Mis. Software Engineer, Designer, Student"
            className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-2.5 text-sm text-white focus:border-violet-400/60 focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-white/75">Email (Opsional)</span>
          <input
            type="email"
            value={profile.email}
            onChange={(e) => onUpdateProfile({ email: e.target.value })}
            placeholder="nama@domain.com"
            className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
          />
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-white/75">Bio Singkat</span>
        <textarea
          rows={3}
          value={profile.bio}
          onChange={(e) => onUpdateProfile({ bio: e.target.value })}
          placeholder="Ceritakan singkat tentang fokus atau aktivitasmu agar Nexus lebih memahami konteks..."
          className="w-full rounded-2xl border border-violet-200/[0.1] bg-[#181326]/90 px-4 py-3 text-sm leading-relaxed text-white placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
        />
      </label>
    </div>
  );
}
