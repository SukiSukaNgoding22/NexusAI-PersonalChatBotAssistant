import { useState } from "react";
import { AccountSecuritySection } from "@/features/user/components/AccountSecuritySection";
import { PreferencesSection } from "@/features/user/components/PreferencesSection";
import { ProfileOverviewSection } from "@/features/user/components/ProfileOverviewSection";
import { UsageStatsSection } from "@/features/user/components/UsageStatsSection";
import {
  USER_NAV_ITEMS,
  UserSidebar,
} from "@/features/user/components/UserSidebar";
import type { ChatThread } from "@/types/chat";
import type { AssistantSettings } from "@/types/settings";
import type { UserProfileData, UserSectionId } from "@/types/user";

interface UserPageProps {
  profile: UserProfileData;
  settings: AssistantSettings;
  threads: ChatThread[];
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onCloseUser: () => void;
  onUpdateProfile: (patch: Partial<UserProfileData>) => void;
  onAddFact: (text: string) => void;
  onRemoveFact: (id: string) => void;
  onResetProfile: () => void;
}

export function UserPage({
  profile,
  settings,
  threads,
  sidebarOpen,
  onToggleSidebar,
  onCloseUser,
  onUpdateProfile,
  onAddFact,
  onRemoveFact,
  onResetProfile,
}: UserPageProps) {
  const [activeSection, setActiveSection] = useState<UserSectionId>("profile");
  const currentMeta =
    USER_NAV_ITEMS.find((item) => item.id === activeSection) ?? USER_NAV_ITEMS[0];

  return (
    <section className="relative z-10 flex h-full w-full pt-[80px] pr-2.5 pb-[calc(6rem+env(safe-area-inset-bottom))] pl-2.5 sm:pt-[96px] sm:pr-5 sm:pb-5 sm:pl-[100px]">
      {/* Container sidebar kiri — smooth folding-door collapse & expand */}
      <div
        className={`nx-sidebar-in hidden h-full shrink-0 overflow-hidden transition-[width,margin,opacity] duration-[460ms] ease-[cubic-bezier(0.16,1,0.3,1)] md:block ${
          sidebarOpen ? "mr-4 w-[250px] xl:w-[285px] opacity-100" : "mr-0 w-0 opacity-0"
        }`}
      >
        <div
          className={`h-full w-[250px] xl:w-[285px] transition-transform duration-[460ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
            sidebarOpen ? "translate-x-0 scale-100" : "-translate-x-6 scale-[0.96]"
          }`}
        >
          <UserSidebar
            activeSection={activeSection}
            displayName={profile.displayName}
            role={profile.role}
            avatarStyle={profile.avatarStyle}
            onSelectSection={setActiveSection}
          />
        </div>
      </div>

      {/* Panel konten User utama */}
      <div className="nx-main-in flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
        {/* Header dalam panel */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle menu User"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white md:flex"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`h-4 w-4 transition-transform duration-300 ${
                  sidebarOpen ? "" : "rotate-180"
                }`}
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-medium tracking-tight text-white">
                {currentMeta.title}
              </h1>
              <p className="truncate text-xs text-white/45">{currentMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-violet-300/15 bg-violet-500/10 px-2.5 py-1 text-[11px] text-violet-200/80 sm:inline-block">
              Tersimpan otomatis
            </span>
            <button
              type="button"
              onClick={onCloseUser}
              aria-label="Kembali ke Home"
              title="Kembali ke Home"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Navigasi horizontal ringkas khusus layar sempit (< md) */}
        <div className="flex gap-2 overflow-x-auto border-b border-white/[0.06] px-4 py-2.5 md:hidden">
          {USER_NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition ${
                activeSection === item.id
                  ? "border-violet-300/45 bg-violet-500/25 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/60"
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>

        {/* Isi section aktif — smooth micro-glide saat pindah kategori */}
        <div className="nx-scroll flex-1 overflow-y-auto px-6 py-6 sm:px-8">
          <div key={activeSection} className="nx-section-in">
            {activeSection === "profile" && (
              <ProfileOverviewSection
                profile={profile}
                onUpdateProfile={onUpdateProfile}
              />
            )}

            {activeSection === "usage" && (
              <UsageStatsSection threads={threads} settings={settings} />
            )}

            {activeSection === "preferences" && (
              <PreferencesSection
                profile={profile}
                onUpdateProfile={onUpdateProfile}
                onAddFact={onAddFact}
                onRemoveFact={onRemoveFact}
              />
            )}

            {activeSection === "security" && (
              <AccountSecuritySection
                profile={profile}
                onUpdateProfile={onUpdateProfile}
                onResetProfile={onResetProfile}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
