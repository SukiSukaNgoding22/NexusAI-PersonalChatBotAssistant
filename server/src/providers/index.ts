import {
  buildAnthropicMessages,
  buildGeminiContents,
  buildOllamaMessages,
  buildOpenAIMessages,
  extractErrorText,
  normalizeBase,
  readSSEStream,
} from "./helpers.js";
import { probeLocalRouterEndpoint } from "./localRouters.js";
import {
  getActiveProviderId,
  getProviderRuntimeConfig,
  isLocalRouterIdFormat,
  isProviderId,
  sanitizeCustomHeaders,
} from "./store.js";
import {
  generateConversationTitleWith,
  type ConversationTitleResult,
  type ThreadCategory,
} from "./title.js";
import type {
  ChatCompletionInput,
  ChatCompletionOutput,
  ProviderId,
  ProviderRuntimeConfig,
  ProviderTestResult,
  TokenUsage,
} from "./types.js";

export type { ConversationTitleResult, ThreadCategory };
export { buildHeuristicTitle, detectCategory } from "./title.js";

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

function buildOpenAIAuthHeaders(
  config: ProviderRuntimeConfig,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    ...(config.customHeaders ?? {}),
    ...(extra ?? {}),
  };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }
  if (config.id === "openrouter") {
    headers["HTTP-Referer"] = "http://localhost:5173";
    headers["X-Title"] = "Nexus AI";
  }
  return headers;
}

function resolveChatCompletionsUrl(endpoint: string): string {
  const base = normalizeBase(endpoint);
  if (/\/chat\/completions$/i.test(base)) return base;
  return `${base}/chat/completions`;
}

function resolveModelsUrl(endpoint: string): string {
  const base = normalizeBase(endpoint);
  if (/\/chat\/completions$/i.test(base)) {
    return base.replace(/\/chat\/completions$/i, "/models");
  }
  return `${base}/models`;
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
  const url = resolveChatCompletionsUrl(config.endpoint);
  const headers = buildOpenAIAuthHeaders(config, { "Content-Type": "application/json" });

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

  if (isLocalRouterIdFormat(providerId)) {
    return completeOpenAICompatible(config, input, signal);
  }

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
      const reply = `[Nexus Proxy Mock] Pesan diterima: "${last}"${attNote}. Sambungkan Router Lokal (9Router / xRouter) atau API key di **Settings -> AI Providers** untuk jawaban LLM asli.`;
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

/* ===== Streaming SSE Completions ===== */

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
      // Abaikan chunk parsial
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
  const url = resolveChatCompletionsUrl(config.endpoint);
  const headers = buildOpenAIAuthHeaders(config, { "Content-Type": "application/json" });

  const supportsStreamUsage = config.id === "openai" || config.id === "groq";

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      stream: true,
      ...(supportsStreamUsage ? { stream_options: { include_usage: true } } : {}),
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

  if (isLocalRouterIdFormat(providerId)) {
    return streamOpenAICompatible(config, input, opts);
  }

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
      const fullText = `[Nexus Proxy Mock] Pesan diterima: "${last}"${attNote}.\n\nStreaming SSE aktif! Sambungkan Router Lokal (9Router / xRouter) atau API key di **Settings -> AI Providers** untuk jawaban LLM asli.`;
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
  override?: {
    apiKey?: string;
    endpoint?: string;
    customHeaders?: Record<string, string>;
  }
): Promise<ProviderTestResult> {
  const started = Date.now();
  const baseConfig = getProviderRuntimeConfig(providerId);
  const mergedHeaders = {
    ...(baseConfig.customHeaders ?? {}),
    ...(override?.customHeaders ? sanitizeCustomHeaders(override.customHeaders) : {}),
  };
  const config: ProviderRuntimeConfig = {
    ...baseConfig,
    apiKey: override?.apiKey?.trim() || baseConfig.apiKey,
    endpoint: override?.endpoint?.trim() || baseConfig.endpoint,
    customHeaders: mergedHeaders,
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

  // Router lokal menggunakan probe khusus agar pesan error jelas & auto-deteksi /v1/models
  if (isLocalRouterIdFormat(providerId)) {
    const probe = await probeLocalRouterEndpoint(config.endpoint, {
      apiKey: config.apiKey || undefined,
      customHeaders: config.customHeaders,
      timeoutMs: 8_000,
    });
    return {
      ok: probe.ok,
      provider: providerId,
      latencyMs: probe.latencyMs,
      message: probe.message,
      models: probe.models,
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

    const headers = buildOpenAIAuthHeaders(config);
    const modelsUrl = resolveModelsUrl(config.endpoint);

    const res = await fetch(modelsUrl, {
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

export async function generateConversationTitle(
  input: Pick<ChatCompletionInput, "provider" | "model" | "messages">
): Promise<ConversationTitleResult> {
  return generateConversationTitleWith(input, (req) => completeWithProvider(req));
}
