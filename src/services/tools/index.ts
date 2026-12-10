export interface AssistantTool {
  name: string;
  description: string;
  run: (input: Record<string, unknown>) => Promise<unknown>;
}

export interface ParsedDirectives {
  cleanReply: string;
  notes: { title: string; content: string }[];
  tasks: string[];
  memories: string[];
}

export const TOOL_SYSTEM_INSTRUCTIONS = [
  "Kamu memiliki kemampuan asisten personal berikut (gunakan HANYA saat benar-benar diminta user atau sangat relevan):",
  "- Untuk menyimpan catatan baru: tulis tag [[SAVE_NOTE: Judul Singkat | Isi catatan]] di akhir jawaban.",
  "- Untuk menambahkan tugas/to-do: tulis tag [[ADD_TASK: Teks tugas]] di akhir jawaban.",
  "- Jika user menyebutkan fakta/preferensi permanen tentang dirinya yang berguna diingat di masa depan: tulis tag [[SUGGEST_MEMORY: Fakta singkat]] di akhir jawaban.",
  "Jangan pernah menjelaskan sintaks tag [[...]] kepada user.",
].join("\n");

export function extractPublicUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>)"'`]+/gi) ?? [];
  const unique = Array.from(new Set(matches.map((u) => u.replace(/[.,!?;:]+$/, ""))));
  return unique.slice(0, 2);
}

export function parseAssistantDirectives(reply: string): ParsedDirectives {
  const notes: { title: string; content: string }[] = [];
  const tasks: string[] = [];
  const memories: string[] = [];

  let clean = reply.replace(/\[\[SAVE_NOTE:\s*([^\]]+)\]\]/gi, (_m, inner: string) => {
    const [rawTitle, ...rest] = inner.split("|");
    if (rest.length > 0) {
      notes.push({
        title: rawTitle.trim(),
        content: rest.join("|").trim(),
      });
    } else {
      const content = rawTitle.trim();
      notes.push({ title: content.slice(0, 38), content });
    }
    return "";
  });

  clean = clean.replace(/\[\[ADD_TASK:\s*([^\]]+)\]\]/gi, (_m, inner: string) => {
    const task = inner.trim();
    if (task) tasks.push(task);
    return "";
  });

  clean = clean.replace(/\[\[SUGGEST_MEMORY:\s*([^\]]+)\]\]/gi, (_m, inner: string) => {
    const fact = inner.trim();
    if (fact) memories.push(fact);
    return "";
  });

  return {
    cleanReply: clean.replace(/\n{3,}/g, "\n\n").trim(),
    notes,
    tasks,
    memories,
  };
}

export const toolRegistry: AssistantTool[] = [];
