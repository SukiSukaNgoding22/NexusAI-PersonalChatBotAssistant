import { useState } from "react";
import { AboutSection } from "@/features/settings/components/AboutSection";
import { AppearanceSection } from "@/features/settings/components/AppearanceSection";
import { BehaviorSection } from "@/features/settings/components/BehaviorSection";
import { ModelsSection } from "@/features/settings/components/ModelsSection";
import { PrivacySection } from "@/features/settings/components/PrivacySection";
import { ProvidersSection } from "@/features/settings/components/ProvidersSection";
import {
  SETTINGS_NAV_ITEMS,
  SettingsSidebar,
} from "@/features/settings/components/SettingsSidebar";
import type { ChatThread } from "@/types/chat";
import type { AssistantPersona, PersonaIconId } from "@/types/persona";
import type {
  AssistantSettings,
  ProviderConfig,
  ProviderId,
  SettingsSectionId,
} from "@/types/settings";

interface SettingsPageProps {
  settings: AssistantSettings;
  personas: AssistantPersona[];
  defaultPersonaId: string;
  threads: ChatThread[];
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onCloseSettings: () => void;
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
  onSyncServerProviders: (activeProvider: ProviderId, providers: ProviderConfig[]) => void;
  onToggleFavoriteModel: (modelId: string) => void;
  onAddCustomModel: (modelId: string) => void;
  onSetDiscoveredModels: (providerId: ProviderId, models: string[]) => void;
  onImportHistory: (threads: ChatThread[]) => number;
  onClearHistory: () => void;
  onResetSettings: () => void;
}

export function SettingsPage({
  settings,
  personas,
  defaultPersonaId,
  threads,
  sidebarOpen,
  onToggleSidebar,
  onCloseSettings,
  onUpdateSettings,
  onSetDefaultPersona,
  onAddPersona,
  onDeletePersona,
  onSyncServerProviders,
  onToggleFavoriteModel,
  onAddCustomModel,
  onSetDiscoveredModels,
  onImportHistory,
  onClearHistory,
  onResetSettings,
}: SettingsPageProps) {
  const [activeSection, setActiveSection] = useState<SettingsSectionId>("providers");
  const currentMeta =
    SETTINGS_NAV_ITEMS.find((item) => item.id === activeSection) ?? SETTINGS_NAV_ITEMS[0];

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
          <SettingsSidebar
            activeSection={activeSection}
            onSelectSection={setActiveSection}
          />
        </div>
      </div>

      {/* Panel konten Settings utama */}
      <div className="nx-main-in flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-violet-200/[0.09] bg-[#100d1a]/88 backdrop-blur-2xl shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)]">
        {/* Header dalam panel */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle menu Settings"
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
              onClick={onCloseSettings}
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
          {SETTINGS_NAV_ITEMS.map((item) => (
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
            {activeSection === "providers" && (
              <ProvidersSection
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onSyncServerProviders={onSyncServerProviders}
                onAddCustomModel={onAddCustomModel}
                onSetDiscoveredModels={onSetDiscoveredModels}
              />
            )}

            {activeSection === "models" && (
              <ModelsSection
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onToggleFavorite={onToggleFavoriteModel}
                onAddCustomModel={onAddCustomModel}
              />
            )}

            {activeSection === "behavior" && (
              <BehaviorSection
                settings={settings}
                personas={personas}
                defaultPersonaId={defaultPersonaId}
                onUpdateSettings={onUpdateSettings}
                onSetDefaultPersona={onSetDefaultPersona}
                onAddPersona={onAddPersona}
                onDeletePersona={onDeletePersona}
              />
            )}

            {activeSection === "appearance" && (
              <AppearanceSection
                settings={settings}
                onUpdateSettings={onUpdateSettings}
              />
            )}

            {activeSection === "privacy" && (
              <PrivacySection
                settings={settings}
                threads={threads}
                onUpdateSettings={onUpdateSettings}
                onImportHistory={onImportHistory}
                onClearHistory={onClearHistory}
                onResetSettings={onResetSettings}
              />
            )}

            {activeSection === "about" && <AboutSection />}
          </div>
        </div>
      </div>
    </section>
  );
}
