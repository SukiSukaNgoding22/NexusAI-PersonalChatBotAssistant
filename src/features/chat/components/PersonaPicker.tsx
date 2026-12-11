import { useEffect, useRef, useState } from "react";
import { PersonaIcon } from "@/components/ui/PersonaIcon";
import type { AssistantPersona } from "@/types/persona";

interface PersonaPickerProps {
  personas: AssistantPersona[];
  activePersona: AssistantPersona;
  onSelectPersona: (personaId: string) => void;
  onNewChatWithPersona: (personaId: string) => void;
}

export function PersonaPicker({
  personas,
  activePersona,
  onSelectPersona,
  onNewChatWithPersona,
}: PersonaPickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={`Persona aktif: ${activePersona.name}`}
        className="flex items-center gap-1.5 rounded-full border border-violet-300/20 bg-violet-500/10 px-2.5 py-1 text-[11px] text-violet-200 transition hover:border-violet-300/40 hover:bg-violet-500/20"
      >
        <PersonaIcon icon={activePersona.icon} className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden max-w-[115px] truncate sm:inline">{activePersona.name}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`h-3 w-3 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="nx-dropdown-in absolute left-0 z-30 mt-2 w-72 overflow-hidden rounded-2xl border border-violet-200/[0.14] bg-[#100d1a]/96 p-2 backdrop-blur-2xl shadow-[0_18px_50px_-12px_rgba(0,0,0,0.75)]">
          <div className="border-b border-white/[0.07] px-2.5 py-1.5">
            <p className="text-[11px] font-medium text-white/80">Persona &amp; Agen Khusus</p>
            <p className="text-[10px] text-white/45">Ganti karakter AI untuk thread ini atau mulai chat baru</p>
          </div>

          <div className="nx-scroll mt-1.5 max-h-64 space-y-1 overflow-y-auto">
            {personas.map((persona) => {
              const isSelected = persona.id === activePersona.id;
              return (
                <div
                  key={persona.id}
                  className={`flex items-center gap-2 rounded-xl p-2 transition ${
                    isSelected ? "bg-violet-500/25" : "hover:bg-white/[0.06]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPersona(persona.id);
                      setOpen(false);
                    }}
                    className="flex min-w-0 flex-1 items-start gap-2 text-left"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-violet-300/20 bg-violet-500/15 text-violet-200">
                      <PersonaIcon icon={persona.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-white">
                        {persona.name}
                      </span>
                      <span className="block truncate text-[10px] text-white/50">
                        {persona.description}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    title={`New Chat dengan ${persona.name}`}
                    aria-label={`New Chat dengan ${persona.name}`}
                    onClick={() => {
                      onNewChatWithPersona(persona.id);
                      setOpen(false);
                    }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white/60 transition hover:border-violet-300/35 hover:bg-violet-500/20 hover:text-white"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
