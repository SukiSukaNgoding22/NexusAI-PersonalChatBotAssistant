import type { PersonalFact } from "@/types/user";

export interface MemoryItem {
  id: string;
  key: string;
  value: string;
  updatedAt: number;
}

export function formatMemoryContext(items: MemoryItem[]): string {
  if (items.length === 0) return "";
  return items.map((item) => `- ${item.key}: ${item.value}`).join("\n");
}

// Deteksi otomatis fakta/preferensi personal dari kalimat user (tanpa menyimpan diam-diam — selalu ditawarkan ke user)
const MEMORY_PATTERNS: RegExp[] = [
  /\b(?:aku|saya|gue)\s+(?:seorang|bekerja sebagai|kerja sebagai|kuliah di|sedang mengerjakan|sedang belajar|lebih suka|suka banget|pakai|menggunakan)\s+([^.!?\n]{6,90})/i,
  /\b(?:namaku|nama saya|panggil aku)\s+([^.!?\n]{2,40})/i,
  /\b(?:i am a|i work as|i prefer|i usually use|i'm building|my main stack is)\s+([^.!?\n]{5,90})/i,
];

export function detectMemoryCandidate(
  userText: string,
  existingFacts: PersonalFact[]
): string | null {
  const clean = userText.trim();
  if (clean.length < 12 || clean.length > 400) return null;

  for (const pattern of MEMORY_PATTERNS) {
    const match = clean.match(pattern);
    if (!match) continue;
    const candidate = match[0]
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[.!?]+$/, "");

    if (candidate.length < 10 || candidate.length > 110) continue;

    const lower = candidate.toLowerCase();
    const alreadyExists = existingFacts.some(
      (f) => f.text.toLowerCase().includes(lower) || lower.includes(f.text.toLowerCase())
    );
    if (!alreadyExists) {
      return candidate.charAt(0).toUpperCase() + candidate.slice(1);
    }
  }

  return null;
}
