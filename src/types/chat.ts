import type { ProviderId } from "@/types/settings";

export type ChatRole = "user" | "assistant" | "system";

export type ThreadCategory = "doc" | "voice" | "analytics" | "creative" | "general";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  feedback?: "up" | "down" | null;
  bookmarked?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  category: ThreadCategory;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface ChatRequestPayload {
  provider?: ProviderId;
  messages: Pick<ChatMessage, "role" | "content">[];
  model?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatResponsePayload {
  reply: string;
  model: string;
  provider?: ProviderId;
}
