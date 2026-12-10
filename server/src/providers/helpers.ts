import type { MessageAttachment, ProviderMessage } from "./types.js";

export function normalizeBase(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export function parseDataUrl(
  dataUrl?: string
): { mimeType: string; base64: string } | null {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

export function formatTextAttachments(attachments?: MessageAttachment[]): string {
  if (!attachments || attachments.length === 0) return "";
  return attachments
    .filter((a) => a.kind === "text" && a.textContent)
    .map((a) => `[Lampiran File: ${a.name}]\n\`\`\`\n${a.textContent}\n\`\`\``)
    .join("\n\n");
}

export function composeMessageText(m: ProviderMessage): string {
  const files = formatTextAttachments(m.attachments);
  if (!files) return m.content;
  return m.content.trim() ? `${m.content}\n\n${files}` : files;
}

export async function extractErrorText(res: Response): Promise<string> {
  const raw = await res.text().catch(() => "");
  if (!raw) return `HTTP ${res.status} ${res.statusText}`;
  try {
    const json = JSON.parse(raw) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof json.error === "string") return json.error;
    if (json.error?.message) return json.error.message;
    if (json.message) return json.message;
  } catch {
    // Plain text error body
  }
  return raw.slice(0, 260);
}

export function buildGeminiContents(messages: ProviderMessage[]) {
  return messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      const parts: Record<string, unknown>[] = [];
      const text = composeMessageText(m);
      if (text) parts.push({ text });
      for (const att of m.attachments ?? []) {
        if (att.kind === "image") {
          const parsed = parseDataUrl(att.dataUrl);
          if (parsed) {
            parts.push({
              inlineData: { mimeType: parsed.mimeType, data: parsed.base64 },
            });
          }
        }
      }
      if (parts.length === 0) parts.push({ text: " " });
      return {
        role: m.role === "assistant" ? "model" : "user",
        parts,
      };
    });
}

export function buildOpenAIMessages(
  messages: ProviderMessage[],
  systemPrompt?: string
) {
  const result: Record<string, unknown>[] = [];
  if (systemPrompt?.trim()) {
    result.push({ role: "system", content: systemPrompt.trim() });
  }
  for (const m of messages) {
    const text = composeMessageText(m);
    const images = (m.attachments ?? []).filter(
      (a) => a.kind === "image" && a.dataUrl
    );
    if (images.length > 0 && m.role === "user") {
      const content: Record<string, unknown>[] = [];
      if (text) content.push({ type: "text", text });
      for (const img of images) {
        content.push({ type: "image_url", image_url: { url: img.dataUrl } });
      }
      result.push({ role: m.role, content });
    } else {
      result.push({ role: m.role, content: text });
    }
  }
  return result;
}

export function buildAnthropicMessages(messages: ProviderMessage[]) {
  return messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      const text = composeMessageText(m);
      const images = (m.attachments ?? []).filter(
        (a) => a.kind === "image" && a.dataUrl
      );
      if (images.length > 0 && m.role === "user") {
        const content: Record<string, unknown>[] = [];
        for (const img of images) {
          const parsed = parseDataUrl(img.dataUrl);
          if (parsed) {
            content.push({
              type: "image",
              source: {
                type: "base64",
                media_type: parsed.mimeType,
                data: parsed.base64,
              },
            });
          }
        }
        if (text) content.push({ type: "text", text });
        return { role: m.role, content };
      }
      return { role: m.role, content: text };
    });
}

export function buildOllamaMessages(
  messages: ProviderMessage[],
  systemPrompt?: string
) {
  const result: Record<string, unknown>[] = [];
  if (systemPrompt?.trim()) {
    result.push({ role: "system", content: systemPrompt.trim() });
  }
  for (const m of messages) {
    const text = composeMessageText(m);
    const images = (m.attachments ?? [])
      .filter((a) => a.kind === "image")
      .map((a) => parseDataUrl(a.dataUrl)?.base64)
      .filter((b): b is string => Boolean(b));
    result.push({
      role: m.role,
      content: text,
      ...(images.length > 0 ? { images } : {}),
    });
  }
  return result;
}

export async function readSSEStream(
  res: Response,
  onData: (dataStr: string) => void
): Promise<void> {
  const reader = res.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload && payload !== "[DONE]") {
          onData(payload);
        }
      }
    }
    if (buffer.trim().startsWith("data:")) {
      const payload = buffer.trim().slice(5).trim();
      if (payload && payload !== "[DONE]") onData(payload);
    }
  } finally {
    reader.releaseLock();
  }
}
