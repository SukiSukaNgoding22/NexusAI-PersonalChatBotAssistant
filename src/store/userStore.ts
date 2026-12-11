import { useCallback, useState } from "react";
import { loadFromStorage, saveToStorage } from "@/services/storage/localStorage";
import type { PersonalFact, UserProfileData } from "@/types/user";

const STORAGE_KEY = "nexus.user.v1";

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta";
  } catch {
    return "Asia/Jakarta";
  }
}

export const DEFAULT_USER_PROFILE: UserProfileData = {
  displayName: "user",
  handle: "nexus_user",
  email: "",
  role: "Personal Workspace",
  bio: "Menggunakan Nexus AI sebagai asisten personal untuk riset, produktivitas, dan coding.",
  avatarStyle: "violet",
  joinedAt: new Date().toISOString().slice(0, 10),

  language: "id",
  timezone: detectTimezone(),
  tone: "concise",
  answerFormat: "auto",
  personalFacts: [
    {
      id: "fact-1",
      text: "Utamakan jawaban ringkas, jelas, dan langsung ke inti.",
      createdAt: Date.now(),
    },
  ],

  idleLock: "off",
  confirmBeforeDelete: true,
  maskHistoryPreview: false,
  proxyAuthEnabled: false,
  proxyAuthToken: "",
};

function mergeProfile(raw: Partial<UserProfileData> | null): UserProfileData {
  if (!raw) return DEFAULT_USER_PROFILE;
  return {
    ...DEFAULT_USER_PROFILE,
    ...raw,
    personalFacts: Array.isArray(raw.personalFacts)
      ? raw.personalFacts
      : DEFAULT_USER_PROFILE.personalFacts,
  };
}

export function useUserStore() {
  const [profile, setProfile] = useState<UserProfileData>(() =>
    mergeProfile(loadFromStorage<Partial<UserProfileData> | null>(STORAGE_KEY, null))
  );

  const updateProfile = useCallback((patch: Partial<UserProfileData>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const addPersonalFact = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const item: PersonalFact = {
      id: crypto.randomUUID(),
      text: trimmed,
      createdAt: Date.now(),
    };
    setProfile((prev) => {
      const next = { ...prev, personalFacts: [item, ...prev.personalFacts] };
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const updatePersonalFact = useCallback((id: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setProfile((prev) => {
      const next = {
        ...prev,
        personalFacts: prev.personalFacts.map((f) =>
          f.id === id ? { ...f, text: trimmed } : f
        ),
      };
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const removePersonalFact = useCallback((id: string) => {
    setProfile((prev) => {
      const next = {
        ...prev,
        personalFacts: prev.personalFacts.filter((f) => f.id !== id),
      };
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const resetProfile = useCallback(() => {
    saveToStorage(STORAGE_KEY, DEFAULT_USER_PROFILE);
    setProfile(DEFAULT_USER_PROFILE);
  }, []);

  return {
    profile,
    updateProfile,
    addPersonalFact,
    updatePersonalFact,
    removePersonalFact,
    resetProfile,
  };
}
