export interface AssistantTool {
  name: string;
  description: string;
  run: (input: Record<string, unknown>) => Promise<unknown>;
}

// Registry tool lokal untuk personal assistant (catatan, jadwal, kalkulator, dll.).
export const toolRegistry: AssistantTool[] = [];
