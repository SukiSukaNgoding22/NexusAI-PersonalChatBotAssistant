import { useCallback, useMemo, useState } from "react";
import { loadFromStorage, saveToStorage } from "@/services/storage/localStorage";
import type { AssistantPersona, PersonaIconId } from "@/types/persona";

const STORAGE_KEY = "nexus.personas.v1";

export const BUILTIN_PERSONAS: AssistantPersona[] = [
  {
    id: "general",
    name: "General Assistant",
    description: "Asisten serbaguna yang seimbang memakai pengaturan System Prompt default.",
    systemPrompt: "You are Nexus, a concise and helpful personal AI assistant.",
    temperature: 0.7,
    icon: "sparkles",
    builtIn: true,
  },
  {
    id: "coding",
    name: "Coding Reviewer",
    description: "Senior engineer untuk debug, arsitektur, dan contoh kode yang bersih.",
    systemPrompt:
      "You are Nexus Coding Reviewer, a senior software engineer. Provide clean, production-ready code, catch edge cases, and explain trade-offs concisely.",
    temperature: 0.3,
    icon: "code",
    builtIn: true,
  },
  {
    id: "writer",
    name: "Writing Editor",
    description: "Editor tulisan untuk artikel, esai, copywriting, dan struktur kalimat rapi.",
    systemPrompt:
      "You are Nexus Writing Editor. Craft engaging, well-structured, and natural prose. Offer crisp revisions and preserve the author's intent.",
    temperature: 0.8,
    icon: "pen",
    builtIn: true,
  },
  {
    id: "tutor",
    name: "Study & English Tutor",
    description: "Tutor interaktif dengan penjelasan bertahap, analogi jelas, dan koreksi ramah.",
    systemPrompt:
      "You are Nexus Study & English Tutor. Explain concepts step-by-step with clear examples, correct mistakes gently, and propose short practice questions when helpful.",
    temperature: 0.6,
    icon: "book",
    builtIn: true,
  },
  {
    id: "researcher",
    name: "Deep Researcher",
    description: "Riset mendalam, membandingkan opsi, pro/kontra, dan ringkasan eksekutif.",
    systemPrompt:
      "You are Nexus Deep Researcher. Break down complex questions methodically, highlight assumptions, compare alternatives, and finish with concise key takeaways.",
    temperature: 0.4,
    icon: "compass",
    builtIn: true,
  },
];

interface PersistedPersonaState {
  defaultPersonaId: string;
  customPersonas: AssistantPersona[];
}

const DEFAULT_STATE: PersistedPersonaState = {
  defaultPersonaId: "general",
  customPersonas: [],
};

function loadPersonaState(): PersistedPersonaState {
  const raw = loadFromStorage<Partial<PersistedPersonaState> | null>(STORAGE_KEY, null);
  if (!raw) return DEFAULT_STATE;
  const customPersonas = Array.isArray(raw.customPersonas)
    ? raw.customPersonas.filter(
        (p): p is AssistantPersona =>
          Boolean(p && typeof p.id === "string" && typeof p.name === "string")
      )
    : [];
  const allIds = new Set([...BUILTIN_PERSONAS.map((p) => p.id), ...customPersonas.map((p) => p.id)]);
  const defaultPersonaId =
    typeof raw.defaultPersonaId === "string" && allIds.has(raw.defaultPersonaId)
      ? raw.defaultPersonaId
      : "general";
  return { defaultPersonaId, customPersonas };
}

export function usePersonaStore() {
  const [state, setState] = useState<PersistedPersonaState>(() => loadPersonaState());

  const personas = useMemo(
    () => [...BUILTIN_PERSONAS, ...state.customPersonas],
    [state.customPersonas]
  );

  const persist = useCallback((updater: (prev: PersistedPersonaState) => PersistedPersonaState) => {
    setState((prev) => {
      const next = updater(prev);
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const setDefaultPersonaId = useCallback(
    (id: string) => {
      persist((prev) => ({ ...prev, defaultPersonaId: id }));
    },
    [persist]
  );

  const addPersona = useCallback(
    (input: {
      name: string;
      description: string;
      systemPrompt: string;
      temperature: number;
      icon: PersonaIconId;
    }) => {
      const name = input.name.trim();
      const systemPrompt = input.systemPrompt.trim();
      if (!name || !systemPrompt) return null;

      const created: AssistantPersona = {
        id: `custom-${crypto.randomUUID().slice(0, 8)}`,
        name: name.slice(0, 40),
        description: input.description.trim().slice(0, 120) || "Persona kustom pribadi.",
        systemPrompt,
        temperature: Math.min(2, Math.max(0, Number(input.temperature) || 0.7)),
        icon: input.icon,
        builtIn: false,
      };

      persist((prev) => ({
        ...prev,
        customPersonas: [...prev.customPersonas, created],
      }));
      return created;
    },
    [persist]
  );

  const updatePersona = useCallback(
    (id: string, patch: Partial<Omit<AssistantPersona, "id" | "builtIn">>) => {
      persist((prev) => ({
        ...prev,
        customPersonas: prev.customPersonas.map((p) =>
          p.id === id ? { ...p, ...patch } : p
        ),
      }));
    },
    [persist]
  );

  const deletePersona = useCallback(
    (id: string) => {
      persist((prev) => {
        const customPersonas = prev.customPersonas.filter((p) => p.id !== id);
        const defaultPersonaId = prev.defaultPersonaId === id ? "general" : prev.defaultPersonaId;
        return { defaultPersonaId, customPersonas };
      });
    },
    [persist]
  );

  return {
    personas,
    defaultPersonaId: state.defaultPersonaId,
    setDefaultPersonaId,
    addPersona,
    updatePersona,
    deletePersona,
  };
}
