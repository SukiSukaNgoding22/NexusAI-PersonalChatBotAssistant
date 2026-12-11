export type PersonaIconId = "sparkles" | "code" | "pen" | "book" | "compass" | "terminal";

export interface AssistantPersona {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  temperature: number;
  icon: PersonaIconId;
  builtIn?: boolean;
}
