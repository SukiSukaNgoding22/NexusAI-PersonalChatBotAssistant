import { useState, type FormEvent } from "react";
import type { PersonalNote, PersonalTask } from "@/store/notesStore";

interface NotesDrawerProps {
  open: boolean;
  notes: PersonalNote[];
  tasks: PersonalTask[];
  onClose: () => void;
  onAddNote: (title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onAddTask: (text: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

export function NotesDrawer({
  open,
  notes,
  tasks,
  onClose,
  onAddNote,
  onDeleteNote,
  onAddTask,
  onToggleTask,
  onDeleteTask,
}: NotesDrawerProps) {
  const [tab, setTab] = useState<"tasks" | "notes">("tasks");
  const [taskInput, setTaskInput] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim()) return;
    onAddTask(taskInput);
    setTaskInput("");
  };

  const handleAddNote = (e: FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    onAddNote(noteTitle, noteContent);
    setNoteTitle("");
    setNoteContent("");
  };

  return (
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-40 flex justify-end ${
        open ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-label="Tutup panel Notes & Tasks"
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />

      <aside
        className={`relative z-10 flex h-full w-full max-w-sm flex-col border-l border-violet-200/[0.1] bg-[#100d1a]/95 p-5 backdrop-blur-2xl shadow-2xl transition-all duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open
            ? "translate-x-0 scale-100 opacity-100"
            : "translate-x-full scale-[0.98] opacity-0"
        }`}
      >
        <div className="flex items-center justify-between pb-4">
          <div>
            <h2 className="text-base font-semibold text-white">Notes & Tasks</h2>
            <p className="text-[11px] text-white/45">
              Tersimpan di IndexedDB · bisa ditambah lewat chat (<code className="text-violet-300">/note</code>, <code className="text-violet-300">/task</code>)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        </div>

        <div className="mb-4 flex gap-2 rounded-2xl border border-white/[0.07] bg-[#181326]/80 p-1">
          <button
            type="button"
            onClick={() => setTab("tasks")}
            className={`flex-1 rounded-xl py-1.5 text-xs font-medium transition ${
              tab === "tasks"
                ? "bg-violet-500/25 text-white"
                : "text-white/55 hover:text-white"
            }`}
          >
            Tasks ({tasks.filter((t) => !t.done).length})
          </button>
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`flex-1 rounded-xl py-1.5 text-xs font-medium transition ${
              tab === "notes"
                ? "bg-violet-500/25 text-white"
                : "text-white/55 hover:text-white"
            }`}
          >
            Notes ({notes.length})
          </button>
        </div>

        {tab === "tasks" ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <form onSubmit={handleAddTask} className="flex gap-2">
              <input
                type="text"
                value={taskInput}
                onChange={(e) => setTaskInput(e.target.value)}
                placeholder="Tambah tugas baru..."
                className="flex-1 rounded-xl border border-violet-200/[0.1] bg-[#181326]/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!taskInput.trim()}
                className="nx-keep-white nx-btn-primary rounded-xl px-3.5 py-2 text-xs font-medium text-white disabled:opacity-40"
              >
                Tambah
              </button>
            </form>

            <div className="nx-scroll flex-1 space-y-2 overflow-y-auto pr-1">
              {tasks.length === 0 && (
                <p className="py-10 text-center text-xs text-white/45">
                  Belum ada tugas. Ketik di atas atau minta Nexus lewat chat!
                </p>
              )}
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-2.5 rounded-2xl border border-white/[0.06] bg-[#181326]/75 p-3"
                >
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => onToggleTask(task.id)}
                    className="mt-0.5 h-4 w-4 accent-violet-500"
                  />
                  <span
                    className={`flex-1 text-xs leading-relaxed ${
                      task.done ? "text-white/40 line-through" : "text-white/90"
                    }`}
                  >
                    {task.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label="Hapus tugas"
                    className="rounded-lg px-1.5 text-xs text-white/40 hover:text-rose-300"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <form onSubmit={handleAddNote} className="space-y-2">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Judul catatan (opsional)..."
                className="w-full rounded-xl border border-violet-200/[0.1] bg-[#181326]/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
              />
              <textarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Tulis catatan..."
                className="w-full resize-none rounded-xl border border-violet-200/[0.1] bg-[#181326]/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-violet-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!noteContent.trim()}
                className="nx-keep-white nx-btn-primary w-full rounded-xl py-2 text-xs font-medium text-white disabled:opacity-40"
              >
                Simpan Catatan
              </button>
            </form>

            <div className="nx-scroll flex-1 space-y-2.5 overflow-y-auto pr-1">
              {notes.length === 0 && (
                <p className="py-8 text-center text-xs text-white/45">
                  Belum ada catatan tersimpan.
                </p>
              )}
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-2xl border border-white/[0.06] bg-[#181326]/75 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-violet-200">{note.title}</p>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      aria-label="Hapus catatan"
                      className="text-xs text-white/40 hover:text-rose-300"
                    >
                      ×
                    </button>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-white/80">
                    {note.content}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
