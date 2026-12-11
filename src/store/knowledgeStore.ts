import { useCallback, useEffect, useState } from "react";
import { idbGet, idbSet } from "@/services/storage/indexedDb";
import type { KnowledgeDoc } from "@/types/knowledge";

const IDB_KEY = "nexus.knowledge.v1";

export function useKnowledgeStore() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const saved = await idbGet<KnowledgeDoc[]>(IDB_KEY);
      if (!active) return;
      if (Array.isArray(saved)) {
        setDocs(saved);
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void idbSet(IDB_KEY, docs);
  }, [docs, hydrated]);

  const addDoc = useCallback(
    (input: { title: string; content: string; tags?: string[]; mimeType?: string }) => {
      const title = input.title.trim();
      const content = input.content.trim();
      if (!title || !content) return null;

      const now = Date.now();
      const created: KnowledgeDoc = {
        id: crypto.randomUUID(),
        title: title.slice(0, 100),
        content: content.slice(0, 120_000),
        tags: (input.tags ?? [])
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 8),
        mimeType: input.mimeType || "text/plain",
        size: new Blob([content]).size,
        enabled: true,
        createdAt: now,
        updatedAt: now,
      };
      setDocs((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const toggleDocEnabled = useCallback((id: string) => {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, enabled: !d.enabled, updatedAt: Date.now() } : d))
    );
  }, []);

  const deleteDoc = useCallback((id: string) => {
    setDocs((prev) => prev.filter((d) => d.id !== id));
  }, []);

  return {
    docs,
    addDoc,
    toggleDocEnabled,
    deleteDoc,
  };
}
