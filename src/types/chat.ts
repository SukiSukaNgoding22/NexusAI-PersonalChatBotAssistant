import type { ProviderId } from "@/types/settings";

export type ChatRole = "user" | "assistant" | "system";

export type ThreadCategory = "doc" | "voice" | "analytics" | "creative" | "general";

export interface MessageAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "text";
  dataUrl?: string;
  textContent?: string;
}

export interface TokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  attachments?: MessageAttachment[];
  usage?: TokenUsage;
  feedback?: "up" | "down" | null;
  bookmarked?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  category: ThreadCategory;
  personaId?: string;
  contextSummary?: string;
  pinned?: boolean;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface ChatRequestPayload {
  provider?: ProviderId;
  messages: Pick<ChatMessage, "role" | "content" | "attachments">[];
  model?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatResponsePayload {
  reply: string;
  model: string;
  provider?: ProviderId;
  usage?: TokenUsage;
}
