export interface KnowledgeDoc {
  id: string;
  title: string;
  content: string;
  tags: string[];
  mimeType: string;
  size: number;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}
