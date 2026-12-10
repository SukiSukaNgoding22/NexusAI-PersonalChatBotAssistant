import {
  getActiveProviderId,
  getProviderRuntimeConfig,
  isProviderId,
} from "./store.js";
import type {
  ChatCompletionInput,
  ChatCompletionOutput,
  ProviderId,
  ProviderRuntimeConfig,
  ProviderTestResult,
} from "./types.js";

function normalizeBase(url: string): string {
  return url.trim().replace(/\/+$/, "");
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

async function completeGemini(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput
): Promise<ChatCompletionOutput> {
  if (!config.apiKey) {
    throw new Error("API key Google Gemini belum disimpan. Atur di Settings -> AI Providers.");
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const contents = input.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const body: Record<string, unknown> = {
    contents,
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
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    throw new Error(`Gemini error (${res.status}): ${await extractErrorText(res)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const reply =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!reply) {
    throw new Error("Gemini tidak mengembalikan teks jawaban.");
  }

  return { reply, model, provider: "gemini" };
}

async function completeOpenAICompatible(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput
): Promise<ChatCompletionOutput> {
  if (config.requiresKey && !config.apiKey) {
    throw new Error(`API key ${config.label} belum disimpan. Atur di Settings -> AI Providers.`);
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/chat/completions`;

  const messages = [
    ...(input.systemPrompt?.trim()
      ? [{ role: "system" as const, content: input.systemPrompt.trim() }]
      : []),
    ...input.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }
  if (config.id === "openrouter") {
    headers["HTTP-Referer"] = "http://localhost:5173";
    headers["X-Title"] = "Nexus AI";
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages,
      ...(typeof input.temperature === "number" ? { temperature: input.temperature } : {}),
      ...(typeof input.maxTokens === "number" ? { max_tokens: input.maxTokens } : {}),
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    throw new Error(`${config.label} error (${res.status}): ${await extractErrorText(res)}`);
  }

  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{
      message?: { content?: string | Array<{ text?: string }> };
    }>;
  };

  const rawContent = data.choices?.[0]?.message?.content;
  const reply = Array.isArray(rawContent)
    ? rawContent.map((p) => p.text ?? "").join("").trim()
    : (rawContent ?? "").trim();

  if (!reply) {
    throw new Error(`${config.label} tidak mengembalikan teks jawaban.`);
  }

  return { reply, model: data.model || model, provider: config.id };
}

async function completeAnthropic(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput
): Promise<ChatCompletionOutput> {
  if (!config.apiKey) {
    throw new Error("API key Anthropic belum disimpan. Atur di Settings -> AI Providers.");
  }
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/messages`;

  const messages = input.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role, content: m.content }));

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
      messages,
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    throw new Error(`Anthropic error (${res.status}): ${await extractErrorText(res)}`);
  }

  const data = (await res.json()) as {
    model?: string;
    content?: Array<{ type?: string; text?: string }>;
  };

  const reply =
    data.content
      ?.filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join("")
      .trim() ?? "";

  if (!reply) {
    throw new Error("Anthropic tidak mengembalikan teks jawaban.");
  }

  return { reply, model: data.model || model, provider: "anthropic" };
}

async function completeOllama(
  config: ProviderRuntimeConfig,
  input: ChatCompletionInput
): Promise<ChatCompletionOutput> {
  const model = input.model?.trim() || config.defaultModel;
  const base = normalizeBase(config.endpoint);
  const url = `${base}/api/chat`;

  const messages = [
    ...(input.systemPrompt?.trim()
      ? [{ role: "system", content: input.systemPrompt.trim() }]
      : []),
    ...input.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      messages,
      options: {
        ...(typeof input.temperature === "number" ? { temperature: input.temperature } : {}),
        ...(typeof input.maxTokens === "number" ? { num_predict: input.maxTokens } : {}),
      },
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!res.ok) {
    throw new Error(`Ollama error (${res.status}): ${await extractErrorText(res)}`);
  }

  const data = (await res.json()) as {
    model?: string;
    message?: { content?: string };
  };
  const reply = data.message?.content?.trim() ?? "";

  if (!reply) {
    throw new Error("Ollama tidak mengembalikan teks jawaban.");
  }

  return { reply, model: data.model || model, provider: "ollama" };
}

export async function completeWithProvider(
  input: ChatCompletionInput
): Promise<ChatCompletionOutput> {
  const providerId: ProviderId = isProviderId(input.provider)
    ? input.provider
    : getActiveProviderId();
  const config = getProviderRuntimeConfig(providerId);

  switch (providerId) {
    case "gemini":
      return completeGemini(config, input);
    case "openai":
    case "openrouter":
    case "groq":
    case "custom":
      return completeOpenAICompatible(config, input);
    case "anthropic":
      return completeAnthropic(config, input);
    case "ollama":
      return completeOllama(config, input);
    case "mock":
    default: {
      const last = input.messages.at(-1)?.content ?? "";
      return {
        reply: `[Nexus Proxy Mock] Pesan diterima: "${last}". Simpan API key provider sungguhan di Settings -> AI Providers untuk jawaban LLM asli.`,
        model: input.model || "mock",
        provider: "mock",
      };
    }
  }
}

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

    // OpenAI-compatible (openai, openrouter, groq, custom)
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

  // Hapus kata gantung (preposisi/konjungsi) di akhir judul agar tidak terpotong aneh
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

  // Hapus sapaan/pengantar/acknowledgement singkat di awal
  const greetingPrefix =
    /^(halo|hai|hey|hello|hi|pagi|siang|sore|malam|permisi|tes|test|bro|min|nexus|baik|tentu|siap|oke|ok|sure|certainly)\b[\s,!.?-]*/gi;
  text = text.replace(greetingPrefix, "").trim();

  // Abaikan frasa balasan generik AI
  if (/^(ada yang bisa|ini hasilnya|berikut adalah|how can i help|here is)/i.test(text)) {
    return "";
  }

  // Hapus frasa sopan santun pembuka
  text = text
    .replace(
      /^(tolong\s+|please\s+|coba\s+|bisa\s+tolong\s+|bisa\s+bantu\s+|bantu\s+(aku|saya|gue|gw)?\s*|aku\s+mau\s+|saya\s+mau\s+|mau\s+tanya\s+|can\s+you\s+|could\s+you\s+|help\s+me\s+)+/gi,
      ""
    )
    .trim();

  // Ubah kalimat perintah menjadi frasa topik yang natural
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

  // Ambil klausa pertama yang utuh
  text = text.split(/[.\n!?;]/)[0]?.trim() || text;

  // Pangkas modifier detail panjang/format di belakang jika kalimat cukup panjang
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
