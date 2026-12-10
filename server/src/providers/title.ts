import {
  getActiveProviderId,
  getProviderRuntimeConfig,
  isProviderId,
} from "./store.js";
import type { ChatCompletionInput, ChatCompletionOutput, ProviderId } from "./types.js";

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

export function detectCategory(text: string): ThreadCategory {
  const lower = text.toLowerCase();
  if (
    /(analisis|analisa|data|chart|grafik|sql|database|perbandingan|vs|bandingkan|metrik|arsitektur|bug|error|code|kode|api|debug)/.test(
      lower
    )
  ) {
    return "analytics";
  }
  if (
    /(ringkas|rangkum|dokumen|artikel|laporan|report|surat|email|catatan|notes|summary|tulis)/.test(
      lower
    )
  ) {
    return "doc";
  }
  if (
    /(ide|brainstorm|desain|design|cerita|kreatif|gambar|logo|tema|konsep|warna|ui|ux)/.test(
      lower
    )
  ) {
    return "creative";
  }
  if (
    /(jadwal|rencana|plan|meeting|podcast|suara|voice|prioritas|agenda|harian|minggu)/.test(
      lower
    )
  ) {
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

export function buildHeuristicTitle(
  messages: ChatCompletionInput["messages"]
): ConversationTitleResult {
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

export async function generateConversationTitleWith(
  input: Pick<ChatCompletionInput, "provider" | "model" | "messages">,
  completeFn: (input: ChatCompletionInput) => Promise<ChatCompletionOutput>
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
    const res = await completeFn({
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
