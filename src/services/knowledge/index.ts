import type { KnowledgeDoc } from "@/types/knowledge";

export interface KnowledgeMatch {
  doc: KnowledgeDoc;
  excerpt: string;
  score: number;
}

const STOPWORDS = new Set([
  "yang",
  "dan",
  "di",
  "ke",
  "dari",
  "untuk",
  "dengan",
  "pada",
  "atau",
  "ini",
  "itu",
  "aku",
  "saya",
  "kamu",
  "anda",
  "bisa",
  "tolong",
  "buat",
  "apa",
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "about",
  "what",
  "how",
]);

function extractTerms(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f\s-]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return Array.from(new Set(words));
}

function buildBestExcerpt(content: string, terms: string[], maxLen: number): string {
  const clean = content.trim();
  if (clean.length <= maxLen) return clean;

  const lower = clean.toLowerCase();
  let bestIdx = 0;
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx >= 0) {
      bestIdx = Math.max(0, idx - 120);
      break;
    }
  }
  const slice = clean.slice(bestIdx, bestIdx + maxLen).trim();
  return `${bestIdx > 0 ? "..." : ""}${slice}${bestIdx + maxLen < clean.length ? "..." : ""}`;
}

export function retrieveRelevantKnowledge(
  query: string,
  docs: KnowledgeDoc[],
  maxTotalChars = 3200
): KnowledgeMatch[] {
  const enabledDocs = docs.filter((d) => d.enabled && d.content.trim().length > 0);
  if (enabledDocs.length === 0) return [];

  const terms = extractTerms(query);
  if (terms.length === 0) return [];

  const scored: KnowledgeMatch[] = [];
  for (const doc of enabledDocs) {
    const titleLower = doc.title.toLowerCase();
    const tagsLower = doc.tags.join(" ").toLowerCase();
    const contentLower = doc.content.toLowerCase();

    let score = 0;
    for (const term of terms) {
      if (titleLower.includes(term)) score += 4;
      if (tagsLower.includes(term)) score += 3;
      if (contentLower.includes(term)) score += 1.5;
    }

    if (score > 0) {
      scored.push({
        doc,
        score,
        excerpt: buildBestExcerpt(doc.content, terms, Math.floor(maxTotalChars / 2)),
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 2);
}

export function formatKnowledgeContext(matches: KnowledgeMatch[]): string {
  if (matches.length === 0) return "";
  const blocks = matches.map(
    (m, i) => `[Dokumen ${i + 1}: ${m.doc.title}]\n${m.excerpt}`
  );
  return `Referensi dari Knowledge Base lokal user (gunakan jika relevan dengan pertanyaan):\n\n${blocks.join("\n\n")}`;
}
