import type { ChatMessage } from "@/types/chat";

export interface ThreadContextStats {
  estimatedTokens: number;
  systemTokens: number;
  summaryTokens: number;
  messageTokens: number;
  limitTokens: number;
  ratio: number;
  percent: number;
  level: "safe" | "warn" | "high";
  formattedTokens: string;
  formattedLimit: string;
  canSummarize: boolean;
}

export function getModelContextLimit(model: string): number {
  const m = model.toLowerCase().trim();
  if (!m || m === "mock") return 32_000;
  if (m.includes("gemini-2.5") || m.includes("gemini-2.0") || m.includes("gemini-1.5")) {
    return 1_000_000;
  }
  if (m.includes("claude")) return 200_000;
  if (
    m.includes("gpt-4o") ||
    m.includes("gpt-4-turbo") ||
    m.includes("gpt-4.1") ||
    m.includes("o1") ||
    m.includes("o3") ||
    m.includes("o4") ||
    m.includes("llama-3.3") ||
    m.includes("llama-3.1") ||
    m.includes("deepseek")
  ) {
    return 128_000;
  }
  if (m.includes("gpt-3.5")) return 16_000;
  return 32_000;
}

export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 3.8));
}

export function formatTokenCount(tokens: number): string {
  if (tokens >= 1_000_000) {
    const val = tokens / 1_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1)}M`;
  }
  if (tokens >= 1_000) {
    const val = tokens / 1_000;
    return `${val >= 100 || Number.isInteger(val) ? Math.round(val) : val.toFixed(1)}k`;
  }
  return String(tokens);
}

export function calculateThreadContextStats(input: {
  messages: ChatMessage[];
  systemPrompt: string;
  contextSummary?: string;
  model: string;
}): ThreadContextStats {
  const limitTokens = getModelContextLimit(input.model);
  const systemTokens = estimateTokens(input.systemPrompt);
  const summaryTokens = estimateTokens(input.contextSummary ?? "");

  let messageTokens = 0;
  for (const msg of input.messages) {
    messageTokens += 6 + estimateTokens(msg.content);
    if (msg.attachments?.length) {
      for (const att of msg.attachments) {
        if (att.kind === "image") {
          messageTokens += 280;
        } else if (att.textContent) {
          messageTokens += estimateTokens(att.textContent);
        }
      }
    }
  }

  // Jika pesan asisten terakhir punya promptTokens+completionTokens aktual yang lebih akurat, gunakan sebagai batas bawah
  const lastWithUsage = [...input.messages]
    .reverse()
    .find((m) => m.role === "assistant" && m.usage?.totalTokens);
  const heuristicTotal = systemTokens + summaryTokens + messageTokens;
  const estimatedTokens =
    lastWithUsage?.usage?.totalTokens && lastWithUsage.usage.totalTokens > heuristicTotal
      ? lastWithUsage.usage.totalTokens
      : heuristicTotal;

  const ratio = limitTokens > 0 ? Math.min(1, estimatedTokens / limitTokens) : 0;
  const percent = Math.round(ratio * 100);
  const level: ThreadContextStats["level"] =
    ratio >= 0.8 ? "high" : ratio >= 0.5 ? "warn" : "safe";

  return {
    estimatedTokens,
    systemTokens,
    summaryTokens,
    messageTokens,
    limitTokens,
    ratio,
    percent,
    level,
    formattedTokens: formatTokenCount(estimatedTokens),
    formattedLimit: formatTokenCount(limitTokens),
    canSummarize: input.messages.length >= 6 || ratio >= 0.45,
  };
}

export function buildFallbackSummary(
  olderMessages: ChatMessage[],
  priorSummary?: string
): string {
  const lines: string[] = [];
  if (priorSummary?.trim()) {
    lines.push(priorSummary.trim());
  }
  for (const msg of olderMessages) {
    const label = msg.role === "user" ? "User" : "Nexus";
    const snippet = msg.content.replace(/\s+/g, " ").trim().slice(0, 140);
    if (snippet) {
      lines.push(`- ${label}: ${snippet}${msg.content.length > 140 ? "..." : ""}`);
    }
  }
  return lines.slice(-10).join("\n");
}
