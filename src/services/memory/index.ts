export interface MemoryItem {
  id: string;
  key: string;
  value: string;
  updatedAt: number;
}

// Placeholder untuk memori personal assistant (preferensi & fakta user).
export function formatMemoryContext(items: MemoryItem[]): string {
  if (items.length === 0) return "";
  return items.map((item) => `- ${item.key}: ${item.value}`).join("\n");
}
