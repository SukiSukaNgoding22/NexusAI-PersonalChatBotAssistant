import { useCallback, useEffect, useState } from "react";
import { idbGet, idbSet } from "@/services/storage/indexedDb";

export interface PersonalNote {
  id: string;
  title: string;
  content: string;
  createdAt: number;
}

export interface PersonalTask {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
}

const NOTES_KEY = "nexus.notes.v2";
const TASKS_KEY = "nexus.tasks.v2";

export function useNotesStore() {
  const [notes, setNotes] = useState<PersonalNote[]>([]);
  const [tasks, setTasks] = useState<PersonalTask[]>([]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      idbGet<PersonalNote[]>(NOTES_KEY),
      idbGet<PersonalTask[]>(TASKS_KEY),
    ]).then(([savedNotes, savedTasks]) => {
      if (!active) return;
      if (Array.isArray(savedNotes)) setNotes(savedNotes);
      if (Array.isArray(savedTasks)) setTasks(savedTasks);
    });
    return () => {
      active = false;
    };
  }, []);

  const addNote = useCallback((title: string, content: string) => {
    const cleanContent = content.trim();
    const cleanTitle = title.trim() || cleanContent.slice(0, 40) || "Catatan Baru";
    if (!cleanContent) return;

    const item: PersonalNote = {
      id: crypto.randomUUID(),
      title: cleanTitle,
      content: cleanContent,
      createdAt: Date.now(),
    };
    setNotes((prev) => {
      const next = [item, ...prev];
      void idbSet(NOTES_KEY, next);
      return next;
    });
  }, []);

  const deleteNote = useCallback((id: string) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      void idbSet(NOTES_KEY, next);
      return next;
    });
  }, []);

  const addTask = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const item: PersonalTask = {
      id: crypto.randomUUID(),
      text: clean,
      done: false,
      createdAt: Date.now(),
    };
    setTasks((prev) => {
      const next = [item, ...prev];
      void idbSet(TASKS_KEY, next);
      return next;
    });
  }, []);

  const toggleTask = useCallback((id: string) => {
    setTasks((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
      void idbSet(TASKS_KEY, next);
      return next;
    });
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      void idbSet(TASKS_KEY, next);
      return next;
    });
  }, []);

  return {
    notes,
    tasks,
    addNote,
    deleteNote,
    addTask,
    toggleTask,
    deleteTask,
  };
}
