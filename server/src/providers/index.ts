import {
  getActiveProviderId,
  getProviderRuntimeConfig,
  isProviderId,
} from "./store.js";
import type {
  ChatCompletionInput,
  ChatCompletionOutput,
  MessageAttachment,
  ProviderId,
  ProviderMessage,
  ProviderRuntimeConfig,
  ProviderTestResult,
  TokenUsage,
} from "./types.js";

function normalizeBase(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function parseDataUrl(dataUrl?: string): { mimeType: string; base64: string } | null {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function formatTextAttachments(attachments?: MessageAttachment[]): string {
  if (!attachments || attachments.length === 0) return "";
  const textBlocks = attachments
    .filter((a) => a.kind === "text" && a.textContent)
    .map((a) => `[Lampiran File: ${a.name}]\n\`\`\`\n${a.textContent}\n\`\`\``);
  return textBlocks.join("\n\n");
}

function composeMessageText(m: ProviderMessage): string {
  const files = formatTextAttachments(m.attachments);
  if (!files) return m.content;
  return m.content.trim() ? `${m.content}\n\n${files}` : files;
}

async function extractErrorText(res: Response): Promise<string> {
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

/* ===== Payload Builders (Multimodal-aware) ===== */

function buildGeminiContents(messages: ProviderMessage[]) {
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

function buildOpenAIMessages(messages: ProviderMessage[], systemPrompt?: string) {
  const result: Record<string, unknown>[] = [];
  if (systemPrompt?.trim()) {
    result.push({ role: "system", content: systemPrompt.trim() });
  }
  for (const m of messages) {
    const text = composeMessageText(m);
    const images = (m.attachments ?? []).filter((a) => a.kind === "image" && a.dataUrl);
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

function buildAnthropicMessages(messages: ProviderMessage[]) {
  return messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      const text = composeMessageText(m);
      const images = (m.attachments ?? []).filter((a) => a.kind === "image" && a.dataUrl);
      if (images.length > 0 && m.role === "user") {
        const content: Record<string, unknown>[] = [];
        for (const img of images) {
          const parsed = parseDataUrl(img.dataUrl);
          if (parsed) {
            content.push({
              type: "image",
              source: { type: "base64", media_type: parsed.mimeType, data: parsed.base64 },
            });
          }
        }
        if (text) content.push({ type: "text", text });
        return { role: m.role, content };
      }
      return { role: m.role, content: text };
    });
}

function buildOllamaMessages(messages: ProviderMessage[], systemPrompt?: string) {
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

/* ===== Non-streaming Completions ===== */

async function completeGemini(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput,
  signal?: AbortSignal
): Promise<ChatCompletionOutput> {
  if (!config.apiKey) {
    throw new Error("API key Google Gemini belum disimpan. Atur di Settings -> AI Providers.");
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const body: Record<string, unknown> = {
    contents: buildGeminiContents(input.messages),
    generationConfig: {
      ...(typeof input.temperature === "number" ? { temperature: input.temperature } : {}),
      ...(typeof input.maxTokens === "number" ? { maxOutputTokens: input.maxTokens } : {}),
    },
  };
  if (input.systemPrompt?.trim()) {
    body.systemInstruction = { parts: [{ text: input.systemPrompt.trim() }] };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: signal ?? AbortSignal.timeout(45_000),
  });
  if (!res.ok) {
    throw new Error(`Gemini error (${res.status}): ${await extractErrorText(res)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    };
  };
  const reply =
    data.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!reply) throw new Error("Gemini tidak mengembalikan teks jawaban.");

  const usage: TokenUsage | undefined = data.usageMetadata
    ? {
        promptTokens: data.usageMetadata.promptTokenCount,
        completionTokens: data.usageMetadata.candidatesTokenCount,
        totalTokens: data.usageMetadata.totalTokenCount,
      }
    : undefined;

  return { reply, model, provider: "gemini", usage };
}

async function completeOpenAICompatible(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput,
  signal?: AbortSignal
): Promise<ChatCompletionOutput> {
  if (config.requiresKey && !config.apiKey) {
    throw new Error(`API key ${config.label} belum disimpan. Atur di Settings -> AI Providers.`);
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/chat/completions`;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  if (config.id === "openrouter") {
    headers["HTTP-Referer"] = "http://localhost:5173";
    headers["X-Title"] = "Nexus AI";
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: buildOpenAIMessages(input.messages, input.systemPrompt),
      ...(typeof input.temperature === "number" ? { temperature: input.temperature } : {}),
      ...(typeof input.maxTokens === "number" ? { max_tokens: input.maxTokens } : {}),
    }),
    signal: signal ?? AbortSignal.timeout(45_000),
  });
  if (!res.ok) {
    throw new Error(`${config.label} error (${res.status}): ${await extractErrorText(res)}`);
  }

  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{
      message?: { content?: string | Array<{ text?: string }> };
    }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
  };

  const rawContent = data.choices?.[0]?.message?.content;
  const reply = Array.isArray(rawContent)
    ? rawContent.map((p) => p.text ?? "").join("").trim()
    : (rawContent ?? "").trim();

  if (!reply) throw new Error(`${config.label} tidak mengembalikan teks jawaban.`);

  const usage: TokenUsage | undefined = data.usage
    ? {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      }
    : undefined;

  return { reply, model: data.model || model, provider: config.id, usage };
}

async function completeAnthropic(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput,
  signal?: AbortSignal
): Promise<ChatCompletionOutput> {
  if (!config.apiKey) {
    throw new Error("API key Anthropic belum disimpan. Atur di Settings -> AI Providers.");
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/messages`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: typeof input.maxTokens === "number" ? input.maxTokens : 2048,
      ...(typeof input.temperature === "number"
        ? { temperature: Math.min(1, Math.max(0, input.temperature)) }
        : {}),
      ...(input.systemPrompt?.trim() ? { system: input.systemPrompt.trim() } : {}),
      messages: buildAnthropicMessages(input.messages),
    }),
    signal: signal ?? AbortSignal.timeout(45_000),
  });
  if (!res.ok) {
    throw new Error(`Anthropic error (${res.status}): ${await extractErrorText(res)}`);
  }

  const data = (await res.json()) as {
    model?: string;
    content?: Array<{ type?: string; text?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };

  const reply =
    data.content
      ?.filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join("")
      .trim() ?? "";

  if (!reply) throw new Error("Anthropic tidak mengembalikan teks jawaban.");

  const usage: TokenUsage | undefined = data.usage
    ? {
        promptTokens: data.usage.input_tokens,
        completionTokens: data.usage.output_tokens,
        totalTokens: (data.usage.input_tokens ?? 0) + (data.usage.output_tokens ?? 0),
      }
    : undefined;

  return { reply, model: data.model || model, provider: "anthropic", usage };
}

async function completeOllama(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput,
  signal?: AbortSignal
): Promise<ChatCompletionOutput> {
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/api/chat`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      messages: buildOllamaMessages(input.messages, input.systemPrompt),
      options: {
        ...(typeof input.temperature === "number" ? { temperature: input.temperature } : {}),
        ...(typeof input.maxTokens === "number" ? { num_predict: input.maxTokens } : {}),
      },
    }),
    signal: signal ?? AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    throw new Error(`Ollama error (${res.status}): ${await extractErrorText(res)}`);
  }

  const data = (await res.json()) as {
    model?: string;
    message?: { content?: string };
    prompt_eval_count?: number;
    eval_count?: number;
  };
  const reply = data.message?.content?.trim() ?? "";
  if (!reply) throw new Error("Ollama tidak mengembalikan teks jawaban.");

  const usage: TokenUsage | undefined =
    typeof data.prompt_eval_count === "number" || typeof data.eval_count === "number"
      ? {
          promptTokens: data.prompt_eval_count,
          completionTokens: data.eval_count,
          totalTokens: (data.prompt_eval_count ?? 0) + (data.eval_count ?? 0),
        }
      : undefined;

  return { reply, model: data.model || model, provider: "ollama", usage };
}

export async function completeWithProvider(
  input: ChatCompletionInput,
  signal?: AbortSignal
): Promise<ChatCompletionOutput> {
  const providerId: ProviderId = isProviderId(input.provider)
    ? input.provider
    : getActiveProviderId();
  const config = getProviderRuntimeConfig(providerId);

  switch (providerId) {
    case "gemini":
      return completeGemini(config, input, signal);
    case "openai":
    case "openrouter":
    case "groq":
    case "custom":
      return completeOpenAICompatible(config, input, signal);
    case "anthropic":
      return completeAnthropic(config, input, signal);
    case "ollama":
      return completeOllama(config, input, signal);
    case "mock":
    default: {
      const lastMsg = input.messages.at(-1);
      const last = lastMsg?.content ?? "";
      const attCount = lastMsg?.attachments?.length ?? 0;
      const attNote = attCount > 0 ? ` (+ ${attCount} lampiran diterima)` : "";
      const reply = `[Nexus Proxy Mock] Pesan diterima: "${last}"${attNote}. Simpan API key provider sungguhan di **Settings -> AI Providers** untuk jawaban LLM asli.`;
      return {
        reply,
        model: input.model || "mock",
        provider: "mock",
        usage: {
          promptTokens: Math.max(1, Math.ceil(last.length / 4)),
          completionTokens: Math.max(1, Math.ceil(reply.length / 4)),
          totalTokens: Math.max(2, Math.ceil((last.length + reply.length) / 4)),
        },
      };
    }
  }
}

/* ===== Streaming SSE Helpers ===== */

async function readSSEStream(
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

export interface StreamOptions {
  onChunk: (delta: string) => void;
  signal?: AbortSignal;
}

async function streamGemini(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput,
  opts: StreamOptions
): Promise<ChatCompletionOutput> {
  if (!config.apiKey) {
    throw new Error("API key Google Gemini belum disimpan. Atur di Settings -> AI Providers.");
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(config.apiKey)}`;

  const body: Record<string, unknown> = {
    contents: buildGeminiContents(input.messages),
    generationConfig: {
      ...(typeof input.temperature === "number" ? { temperature: input.temperature } : {}),
      ...(typeof input.maxTokens === "number" ? { maxOutputTokens: input.maxTokens } : {}),
    },
  };
  if (input.systemPrompt?.trim()) {
    body.systemInstruction = { parts: [{ text: input.systemPrompt.trim() }] };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: opts.signal,
  });
  if (!res.ok) {
    throw new Error(`Gemini error (${res.status}): ${await extractErrorText(res)}`);
  }

  let reply = "";
  let usage: TokenUsage | undefined;

  await readSSEStream(res, (payload) => {
    try {
      const json = JSON.parse(payload) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      };
      const delta =
        json.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought)
          .map((p) => p.text ?? "")
          .join("") ?? "";
      if (delta) {
        reply += delta;
        opts.onChunk(delta);
      }
      if (json.usageMetadata) {
        usage = {
          promptTokens: json.usageMetadata.promptTokenCount,
          completionTokens: json.usageMetadata.candidatesTokenCount,
          totalTokens: json.usageMetadata.totalTokenCount,
        };
      }
    } catch {
      // Abaikan chunk parsial yang tidak valid
    }
  });

  return { reply, model, provider: "gemini", usage };
}

async function streamOpenAICompatible(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput,
  opts: StreamOptions
): Promise<ChatCompletionOutput> {
  if (config.requiresKey && !config.apiKey) {
    throw new Error(`API key ${config.label} belum disimpan. Atur di Settings -> AI Providers.`);
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/chat/completions`;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  if (config.id === "openrouter") {
    headers["HTTP-Referer"] = "http://localhost:5173";
    headers["X-Title"] = "Nexus AI";
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      stream: true,
      messages: buildOpenAIMessages(input.messages, input.systemPrompt),
      ...(typeof input.temperature === "number" ? { temperature: input.temperature } : {}),
      ...(typeof input.maxTokens === "number" ? { max_tokens: input.maxTokens } : {}),
    }),
    signal: opts.signal,
  });
  if (!res.ok) {
    throw new Error(`${config.label} error (${res.status}): ${await extractErrorText(res)}`);
  }

  let reply = "";
  let resolvedModel = model;
  let usage: TokenUsage | undefined;

  await readSSEStream(res, (payload) => {
    try {
      const json = JSON.parse(payload) as {
        model?: string;
        choices?: Array<{ delta?: { content?: string } }>;
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
      };
      if (json.model) resolvedModel = json.model;
      const delta = json.choices?.[0]?.delta?.content ?? "";
      if (delta) {
        reply += delta;
        opts.onChunk(delta);
      }
      if (json.usage) {
        usage = {
          promptTokens: json.usage.prompt_tokens,
          completionTokens: json.usage.completion_tokens,
          totalTokens: json.usage.total_tokens,
        };
      }
    } catch {
      // Abaikan chunk parsial
    }
  });

  return { reply, model: resolvedModel, provider: config.id, usage };
}

async function streamAnthropic(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput,
  opts: StreamOptions
): Promise<ChatCompletionOutput> {
  if (!config.apiKey) {
    throw new Error("API key Anthropic belum disimpan. Atur di Settings -> AI Providers.");
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/messages`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      stream: true,
      max_tokens: typeof input.maxTokens === "number" ? input.maxTokens : 2048,
      ...(typeof input.temperature === "number"
        ? { temperature: Math.min(1, Math.max(0, input.temperature)) }
        : {}),
      ...(input.systemPrompt?.trim() ? { system: input.systemPrompt.trim() } : {}),
      messages: buildAnthropicMessages(input.messages),
    }),
    signal: opts.signal,
  });
  if (!res.ok) {
    throw new Error(`Anthropic error (${res.status}): ${await extractErrorText(res)}`);
  }

  let reply = "";
  let resolvedModel = model;
  let promptTokens = 0;
  let completionTokens = 0;

  await readSSEStream(res, (payload) => {
    try {
      const json = JSON.parse(payload) as {
        type?: string;
        message?: { model?: string; usage?: { input_tokens?: number } };
        delta?: { type?: string; text?: string };
        usage?: { output_tokens?: number };
      };
      if (json.type === "message_start" && json.message) {
        if (json.message.model) resolvedModel = json.message.model;
        if (json.message.usage?.input_tokens) promptTokens = json.message.usage.input_tokens;
      }
      if (json.type === "content_block_delta" && json.delta?.text) {
        reply += json.delta.text;
        opts.onChunk(json.delta.text);
      }
      if (json.type === "message_delta" && json.usage?.output_tokens) {
        completionTokens = json.usage.output_tokens;
      }
    } catch {
      // Abaikan chunk parsial
    }
  });

  const usage: TokenUsage | undefined =
    promptTokens || completionTokens
      ? {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
        }
      : undefined;

  return { reply, model: resolvedModel, provider: "anthropic", usage };
}

async function streamOllama(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput,
  opts: StreamOptions
): Promise<ChatCompletionOutput> {
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/api/chat`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: true,
      messages: buildOllamaMessages(input.messages, input.systemPrompt),
      options: {
        ...(typeof input.temperature === "number" ? { temperature: input.temperature } : {}),
        ...(typeof input.maxTokens === "number" ? { num_predict: input.maxTokens } : {}),
      },
    }),
    signal: opts.signal,
  });
  if (!res.ok) {
    throw new Error(`Ollama error (${res.status}): ${await extractErrorText(res)}`);
  }

  const reader = res.body?.getReader();
  if (!reader) return { reply: "", model, provider: "ollama" };

  const decoder = new TextDecoder();
  let buffer = "";
  let reply = "";
  let resolvedModel = model;
  let usage: TokenUsage | undefined;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const json = JSON.parse(line) as {
            model?: string;
            message?: { content?: string };
            prompt_eval_count?: number;
            eval_count?: number;
          };
          if (json.model) resolvedModel = json.model;
          const delta = json.message?.content ?? "";
          if (delta) {
            reply += delta;
            opts.onChunk(delta);
          }
          if (typeof json.prompt_eval_count === "number" || typeof json.eval_count === "number") {
            usage = {
              promptTokens: json.prompt_eval_count,
              completionTokens: json.eval_count,
              totalTokens: (json.prompt_eval_count ?? 0) + (json.eval_count ?? 0),
            };
          }
        } catch {
          // Abaikan baris NDJSON parsial
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return { reply, model: resolvedModel, provider: "ollama", usage };
}

export async function streamWithProvider(
  input: ChatCompletionInput,
  opts: StreamOptions
): Promise<ChatCompletionOutput> {
  const providerId: ProviderId = isProviderId(input.provider)
    ? input.provider
    : getActiveProviderId();
  const config = getProviderRuntimeConfig(providerId);

  switch (providerId) {
    case "gemini":
      return streamGemini(config, input, opts);
    case "openai":
    case "openrouter":
    case "groq":
    case "custom":
      return streamOpenAICompatible(config, input, opts);
    case "anthropic":
      return streamAnthropic(config, input, opts);
    case "ollama":
      return streamOllama(config, input, opts);
    case "mock":
    default: {
      const lastMsg = input.messages.at(-1);
      const last = lastMsg?.content ?? "";
      const attCount = lastMsg?.attachments?.length ?? 0;
      const attNote = attCount > 0 ? ` (+ ${attCount} lampiran diterima)` : "";
      const fullText = `[Nexus Proxy Mock] Pesan diterima: "${last}"${attNote}.\n\nStreaming SSE aktif! Sambungkan API key sungguhan di **Settings -> AI Providers** untuk jawaban LLM asli.`;
      const tokens = fullText.split(/(\s+)/);
      let reply = "";
      for (const tok of tokens) {
        if (opts.signal?.aborted) break;
        reply += tok;
        opts.onChunk(tok);
        await new Promise((r) => setTimeout(r, 22));
      }
      return {
        reply,
        model: input.model || "mock",
        provider: "mock",
        usage: {
          promptTokens: Math.max(1, Math.ceil(last.length / 4)),
          completionTokens: Math.max(1, Math.ceil(reply.length / 4)),
          totalTokens: Math.max(2, Math.ceil((last.length + reply.length) / 4)),
        },
      };
    }
  }
}

/* ===== Connection Test ===== */

export async function testProviderConnection(
  providerId: ProviderId,
  override?: { apiKey?: string; endpoint?: string }
): Promise<ProviderTestResult> {
  const started = Date.now();
  const baseConfig = getProviderRuntimeConfig(providerId);
  const config: ProviderRuntimeConfig = {
    ...baseConfig,
    apiKey: override?.apiKey?.trim() || baseConfig.apiKey,
    endpoint: override?.endpoint?.trim() || baseConfig.endpoint,
  };

  if (providerId === "mock") {
    return {
      ok: true,
      provider: "mock",
      latencyMs: Date.now() - started,
      message: "Proxy Mock aktif dan siap menerima pesan simulasi.",
      models: ["mock"],
    };
  }

  if (config.requiresKey && !config.apiKey) {
    return {
      ok: false,
      provider: providerId,
      latencyMs: Date.now() - started,
      message: `API key ${config.label} belum diisi.`,
    };
  }

  try {
    const base = normalizeBase(config.endpoint);

    if (providerId === "gemini") {
      const res = await fetch(
        `${base}/models?key=${encodeURIComponent(config.apiKey)}`,
        { signal: AbortSignal.timeout(12_000) }
      );
      if (!res.ok) {
        return {
          ok: false,
          provider: providerId,
          latencyMs: Date.now() - started,
          message: await extractErrorText(res),
        };
      }
      const data = (await res.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };
      const models = (data.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
        .map((m) => (m.name ?? "").replace(/^models\//, ""))
        .filter(Boolean)
        .slice(0, 20);
      return {
        ok: true,
        provider: providerId,
        latencyMs: Date.now() - started,
        message: `Terhubung ke ${config.label} (${models.length} model siap dipakai).`,
        models,
      };
    }

    if (providerId === "anthropic") {
      const res = await fetch(`${base}/models`, {
        headers: {
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) {
        return {
          ok: false,
          provider: providerId,
          latencyMs: Date.now() - started,
          message: await extractErrorText(res),
        };
      }
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const models = (data.data ?? [])
        .map((m) => m.id ?? "")
        .filter(Boolean)
        .slice(0, 20);
      return {
        ok: true,
        provider: providerId,
        latencyMs: Date.now() - started,
        message: `Terhubung ke ${config.label} (${models.length} model terdeteksi).`,
        models,
      };
    }

    if (providerId === "ollama") {
      const res = await fetch(`${base}/api/tags`, {
        signal: AbortSignal.timeout(8_000),
      });
      if (!res.ok) {
        return {
          ok: false,
          provider: providerId,
          latencyMs: Date.now() - started,
          message: await extractErrorText(res),
        };
      }
      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      const models = (data.models ?? []).map((m) => m.name ?? "").filter(Boolean);
      return {
        ok: true,
        provider: providerId,
        latencyMs: Date.now() - started,
        message: `Terhubung ke Ollama lokal (${models.length} model terpasang).`,
        models,
      };
    }

    const headers: Record<string, string> = {};
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
    if (providerId === "openrouter") {
      headers["HTTP-Referer"] = "http://localhost:5173";
      headers["X-Title"] = "Nexus AI";
    }

    const res = await fetch(`${base}/models`, {
      headers,
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      return {
        ok: false,
        provider: providerId,
        latencyMs: Date.now() - started,
        message: await extractErrorText(res),
      };
    }
    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    const models = (data.data ?? [])
      .map((m) => m.id ?? "")
      .filter(Boolean)
      .slice(0, 25);

    return {
      ok: true,
      provider: providerId,
      latencyMs: Date.now() - started,
      message: `Terhubung ke ${config.label} (${models.length} model terdeteksi).`,
      models,
    };
  } catch (err) {
    return {
      ok: false,
      provider: providerId,
      latencyMs: Date.now() - started,
      message: err instanceof Error ? err.message : "Gagal menghubungi endpoint provider.",
    };
  }
}

/* ===== Conversation Title Summarizer ===== */

export type ThreadCategory = "doc" | "voice" | "analytics" | "creative" | "general";

export interface ConversationTitleResult {
  title: string;
  category: ThreadCategory;
}

const VALID_CATEGORIES = new Set<ThreadCategory>([
  "doc",
  "voice",
  "analytics",
  "creative",
  "general",
]);

function detectCategory(text: string): ThreadCategory {
  const lower = text.toLowerCase();
  if (/(analisis|analisa|data|chart|grafik|sql|database|perbandingan|vs|bandingkan|metrik|arsitektur|bug|error|code|kode|api|debug)/.test(lower)) {
    return "analytics";
  }
  if (/(ringkas|rangkum|dokumen|artikel|laporan|report|surat|email|catatan|notes|summary|tulis)/.test(lower)) {
    return "doc";
  }
  if (/(ide|brainstorm|desain|design|cerita|kreatif|gambar|logo|tema|konsep|warna|ui|ux)/.test(lower)) {
    return "creative";
  }
  if (/(jadwal|rencana|plan|meeting|podcast|suara|voice|prioritas|agenda|harian|minggu)/.test(lower)) {
    return "voice";
  }
  return "general";
}

function cleanTitleText(raw: string): string {
  let cleaned = raw
    .replace(/^["'`«»\s\-–—:]+|["'`«»\s.!?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const trailingStopword =
    /\s+(dengan|untuk|yang|di|ke|dari|dan|atau|pada|tentang|sebagai|dalam|adalah|length|panjang|jumlah|with|for|of|in|to|on|at|and|or|the|a|an)$/i;
  while (trailingStopword.test(cleaned)) {
    cleaned = cleaned.replace(trailingStopword, "").trim();
  }

  return cleaned.slice(0, 56).trim();
}

function toTitleCase(text: string): string {
  const lowercaseWords = new Set([
    "dan",
    "atau",
    "di",
    "ke",
    "dari",
    "untuk",
    "yang",
    "pada",
    "dengan",
    "tentang",
    "dalam",
    "with",
    "and",
    "or",
    "of",
    "to",
    "in",
    "for",
    "the",
    "a",
    "an",
  ]);

  return text
    .split(" ")
    .filter(Boolean)
    .map((word, idx) => {
      if (/^[A-Z0-9]{2,}$/.test(word)) return word;
      if (idx > 0 && lowercaseWords.has(word.toLowerCase())) {
        return word.toLowerCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function normalizePromptToTopic(raw: string): string {
  let text = raw
    .replace(/\[Nexus Proxy Mock\]\s*Pesan diterima:\s*"([^"]*)".*/i, "$1")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[`*_#>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const greetingPrefix =
    /^(halo|hai|hey|hello|hi|pagi|siang|sore|malam|permisi|tes|test|bro|min|nexus|baik|tentu|siap|oke|ok|sure|certainly)\b[\s,!.?-]*/gi;
  text = text.replace(greetingPrefix, "").trim();

  if (/^(ada yang bisa|ini hasilnya|berikut adalah|how can i help|here is)/i.test(text)) {
    return "";
  }

  text = text
    .replace(
      /^(tolong\s+|please\s+|coba\s+|bisa\s+tolong\s+|bisa\s+bantu\s+|bantu\s+(aku|saya|gue|gw)?\s*|aku\s+mau\s+|saya\s+mau\s+|mau\s+tanya\s+|can\s+you\s+|could\s+you\s+|help\s+me\s+)+/gi,
      ""
    )
    .trim();

  const commandRewrites: [RegExp, string][] = [
    [/^(buatkan|bikinkan|buatin|buat|bikin)\s+(?:untuk\s+)?(?:aku|saya|gue|gw|kami|kita)?\s*/i, "Membuat "],
    [/^(tuliskan|tulisin|tulis)\s+(?:untuk\s+)?(?:aku|saya|gue|gw)?\s*/i, "Menulis "],
    [/^(jelaskan|terangkan|ceritakan)\s+(?:ke\s+|pada\s+)?(?:aku|saya|gue|gw)?\s*/i, "Penjelasan "],
    [/^(ringkaskan|ringkas|rangkumkan|rangkum)\s+(?:untuk\s+)?(?:aku|saya)?\s*/i, "Ringkasan "],
    [/^(bandingkan|komparasi)\s+/i, "Perbandingan "],
    [/^(analisis|analisa|analisiskan)\s+/i, "Analisis "],
    [/^(perbaiki|benerin|betulkan|fix|debug)\s+/i, "Perbaikan "],
    [/^(carikan|cari|rekomendasikan|kasih\s+rekomendasi)\s+(?:untuk\s+)?(?:aku|saya)?\s*/i, "Rekomendasi "],
    [/^(terjemahkan|translate)\s+/i, "Terjemahan "],
    [/^(susunkan|susun|rencanakan)\s+(?:untuk\s+)?(?:aku|saya)?\s*/i, "Menyusun "],
    [/^(write|create|make|generate)\s+(?:me\s+)?(?:a\s+|an\s+)?/i, "Creating "],
    [/^(explain|describe)\s+(?:to\s+me\s+)?/i, "Explaining "],
    [/^(summarize|summarise)\s+/i, "Summary of "],
    [/^(compare)\s+/i, "Comparing "],
  ];

  for (const [pattern, replacement] of commandRewrites) {
    if (pattern.test(text)) {
      text = text.replace(pattern, replacement);
      break;
    }
  }

  text = text.split(/[.\n!?;]/)[0]?.trim() || text;

  const withoutConstraint = text
    .replace(
      /\s+(?:dengan\s+(?:length|panjang|jumlah|batas|maksimal|minimal|format|gaya)|sebanyak|sekitar|minimal|maksimal|panjangnya)\b.*$/i,
      ""
    )
    .trim();

  if (withoutConstraint.split(" ").filter(Boolean).length >= 2) {
    text = withoutConstraint;
  }

  return text;
}

function buildHeuristicTitle(messages: ChatCompletionInput["messages"]): ConversationTitleResult {
  const combined = messages
    .map((m) => m.content)
    .join(" ")
    .replace(/\[Nexus Proxy Mock\][^\n]*/gi, "");
  const category = detectCategory(combined);

  const candidates = [...messages]
    .reverse()
    .map((m) => ({
      role: m.role,
      text: normalizePromptToTopic(m.content),
    }))
    .filter((c) => c.text.length >= 4);

  const meaningful =
    candidates.find((c) => c.role === "user" && c.text.split(" ").filter(Boolean).length >= 2) ??
    candidates.find((c) => c.role === "assistant" && c.text.split(" ").filter(Boolean).length >= 3) ??
    candidates[0];

  if (!meaningful) {
    return { title: "Diskusi Baru", category };
  }

  const words = meaningful.text.split(" ").filter(Boolean);
  const clipped = words.length <= 7 ? words : words.slice(0, 6);
  const title = cleanTitleText(toTitleCase(clipped.join(" ")));

  return {
    title: title.length >= 3 ? title : "Diskusi Baru",
    category,
  };
}

export async function generateConversationTitle(
  input: Pick<ChatCompletionInput, "provider" | "model" | "messages">
): Promise<ConversationTitleResult> {
  const recent = input.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .slice(-6)
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, 600),
    }));

  const fallback = buildHeuristicTitle(recent);
  const providerId: ProviderId = isProviderId(input.provider)
    ? input.provider
    : getActiveProviderId();
  const config = getProviderRuntimeConfig(providerId);

  if (providerId === "mock" || (config.requiresKey && !config.apiKey)) {
    return fallback;
  }

  const transcript = recent
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");

  const systemPrompt = [
    "Buat judul konteks obrolan yang merangkum inti topik yang sedang dibahas oleh User dan Assistant (seperti judul sidebar ChatGPT/Claude).",
    "Aturan wajib:",
    '1. Ubah kalimat perintah/pertanyaan menjadi frasa topik yang utuh dan natural. Contoh: "buatkan aku cerita fiksi dengan length kata 300" -> "Membuat Cerita Fiksi 300 Kata" atau "Membuat Cerita Fiksi"; "bandingkan postgresql dan mongodb" -> "Perbandingan PostgreSQL dan MongoDB".',
    '2. DILARANG menyalin mentah kata perintah/sapaan seperti "buatkan aku", "tolong", "bisa bantu", "halo", atau memotong frasa di tengah kalimat.',
    "3. Panjang 2 sampai 6 kata yang utuh, gunakan bahasa yang sama dengan percakapan, tanpa tanda kutip dan tanpa titik akhir.",
    '4. Pilih satu kategori paling sesuai: "doc", "voice", "analytics", "creative", atau "general".',
    '5. Balas HANYA JSON valid tanpa markdown: {"title":"...","category":"..."}',
  ].join("\n");

  try {
    const res = await completeWithProvider({
      provider: providerId,
      model: input.model,
      systemPrompt,
      temperature: 0.2,
      maxTokens: 512,
      messages: [{ role: "user", content: `Percakapan:\n${transcript}` }],
    });

    const raw = res.reply.replace(/```json|```/gi, "").trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { title?: string; category?: string };
      const title = cleanTitleText(parsed.title ?? "");
      const category = VALID_CATEGORIES.has(parsed.category as ThreadCategory)
        ? (parsed.category as ThreadCategory)
        : fallback.category;
      if (title.length >= 2) {
        return { title, category };
      }
    }

    const plain = cleanTitleText(raw.split("\n")[0] ?? "");
    if (plain.length >= 2 && plain.length <= 56 && !plain.startsWith("{")) {
      return { title: plain, category: fallback.category };
    }
  } catch (err) {
    console.warn("[title-summarizer] fallback ke heuristic:", err instanceof Error ? err.message : err);
  }

  return fallback;
}
