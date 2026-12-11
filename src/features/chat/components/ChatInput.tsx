import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { MessageAttachment } from "@/types/chat";
import type { ResponseLanguage } from "@/types/user";

interface ChatInputProps {
  isLoading: boolean;
  language?: ResponseLanguage;
  onSend: (
    text: string,
    attachments?: MessageAttachment[],
    opts?: { webSearch?: boolean }
  ) => Promise<void> | void;
  onStop: () => void;
}

const SLASH_COMMANDS = [
  { cmd: "/web ", desc: "Cari informasi terbaru di web sebelum menjawab" },
  { cmd: "/note ", desc: "Simpan cepat ke Notes (format: /note Judul | Isi)" },
  { cmd: "/task ", desc: "Tambah cepat ke daftar Tasks" },
  { cmd: "/ringkas ", desc: "Ringkas teks menjadi poin-poin penting" },
  { cmd: "/kode ", desc: "Review atau bantu tulis kode dengan rapi" },
  { cmd: "/translate ", desc: "Terjemahkan teks Indonesia <-> Inggris" },
];

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const MAX_ATTACHMENTS = 4;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_BYTES = 250 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function readFileAsAttachment(file: File): Promise<MessageAttachment> {
  const isImage = file.type.startsWith("image/");
  if (isImage) {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error(`Gambar "${file.name}" melebihi batas 4 MB.`);
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error(`Gagal membaca gambar "${file.name}".`));
      reader.readAsDataURL(file);
    });
    return {
      id: crypto.randomUUID(),
      name: file.name || "image.png",
      mimeType: file.type || "image/png",
      size: file.size,
      kind: "image",
      dataUrl,
    };
  }

  if (file.size > MAX_TEXT_BYTES) {
    throw new Error(`File teks "${file.name}" melebihi batas 250 KB.`);
  }
  const textContent = await file.text();
  return {
    id: crypto.randomUUID(),
    name: file.name,
    mimeType: file.type || "text/plain",
    size: file.size,
    kind: "text",
    textContent: textContent.slice(0, 60_000),
  };
}

export function ChatInput({
  isLoading,
  language = "id",
  onSend,
  onStop,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [webSearchOn, setWebSearchOn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const slashSuggestions = value.startsWith("/") && !value.includes(" ")
    ? SLASH_COMMANDS.filter((s) => s.cmd.startsWith(value.toLowerCase()))
    : [];

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const addFiles = async (fileList: FileList | File[]) => {
    setNotice(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const slotsLeft = MAX_ATTACHMENTS - attachments.length;
    if (slotsLeft <= 0) {
      setNotice(`Maksimal ${MAX_ATTACHMENTS} lampiran per pesan.`);
      return;
    }

    const picked = files.slice(0, slotsLeft);
    const next: MessageAttachment[] = [];
    for (const file of picked) {
      try {
        next.push(await readFileAsAttachment(file));
      } catch (err) {
        setNotice(err instanceof Error ? err.message : "Gagal memproses file.");
      }
    }
    if (next.length > 0) {
      setAttachments((prev) => [...prev, ...next]);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await addFiles(e.target.files);
      e.target.value = "";
    }
  };

  const handlePaste = async (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const imageFiles: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) imageFiles.push(f);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await addFiles(imageFiles);
    }
  };

  const toggleVoice = () => {
    setNotice(null);
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const SpeechCtor = (
      window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      }
    ).SpeechRecognition ??
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).webkitSpeechRecognition;

    if (!SpeechCtor) {
      setNotice("Browser ini belum mendukung Web Speech API untuk input suara.");
      return;
    }

    const rec = new SpeechCtor();
    rec.lang = language === "en" ? "en-US" : "id-ID";
    rec.continuous = false;
    rec.interimResults = false;

    rec.onresult = (event) => {
      const chunks: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const transcript = event.results[i]?.[0]?.transcript;
        if (transcript) chunks.push(transcript);
      }
      const spoken = chunks.join(" ").trim();
      if (spoken) {
        setValue((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
      }
    };

    rec.onerror = (event) => {
      setNotice(
        event.error === "not-allowed"
          ? "Izin mikrofon ditolak oleh browser."
          : `Voice input error: ${event.error}`
      );
      setIsRecording(false);
    };

    rec.onend = () => {
      setIsRecording(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = rec;
    setIsRecording(true);
    rec.start();
  };

  const submit = async () => {
    if ((!value.trim() && attachments.length === 0) || isLoading) return;
    const text = value;
    const filesToSend = attachments.length > 0 ? attachments : undefined;
    setValue("");
    setAttachments([]);
    setNotice(null);
    await onSend(text, filesToSend, { webSearch: webSearchOn });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) {
      onStop();
      return;
    }
    await submit();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading) void submit();
    }
  };

  return (
    <div className="space-y-2">
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-2 text-white/60 hover:text-white"
          >
            ×
          </button>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-1">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="group flex items-center gap-2 rounded-2xl border border-violet-300/25 bg-[#181326]/90 p-1.5 pr-2.5 text-xs"
            >
              {att.kind === "image" && att.dataUrl ? (
                <img
                  src={att.dataUrl}
                  alt={att.name}
                  className="h-9 w-9 rounded-xl object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-[10px] font-semibold uppercase text-violet-200">
                  DOC
                </span>
              )}
              <div className="min-w-0 max-w-[140px]">
                <p className="truncate text-[11px] font-medium text-white">{att.name}</p>
                <p className="text-[10px] text-white/45">{formatBytes(att.size)}</p>
              </div>
              <button
                type="button"
                aria-label={`Hapus ${att.name}`}
                onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                className="flex h-5 w-5 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-rose-300"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {slashSuggestions.length > 0 && (
        <div className="nx-popup-up overflow-hidden rounded-2xl border border-violet-200/[0.12] bg-[#100d1a]/95 p-1.5 backdrop-blur-2xl shadow-xl">
          {slashSuggestions.map((s) => (
            <button
              key={s.cmd}
              type="button"
              onClick={() => {
                setValue(s.cmd);
                textareaRef.current?.focus();
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition hover:bg-violet-500/20"
            >
              <span className="font-mono font-semibold text-violet-300">{s.cmd.trim()}</span>
              <span className="truncate text-[11px] text-white/55">{s.desc}</span>
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-1.5 rounded-[26px] border border-violet-200/[0.1] bg-[#181326]/92 px-2.5 py-2 backdrop-blur-xl transition focus-within:border-violet-400/55 focus-within:shadow-[0_0_28px_-8px_rgba(167,139,250,0.7)] sm:gap-2 sm:px-3"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.txt,.md,.json,.csv,.js,.ts,.tsx,.jsx,.py,.html,.css,.sql,.yaml,.yml,.xml,.log"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading}
          aria-label="Lampirkan gambar atau dokumen"
          title="Lampirkan gambar atau file teks/kode (bisa juga Ctrl+V gambar)"
          className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-[18px] w-[18px]"
          >
            <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setWebSearchOn((v) => !v)}
          disabled={isLoading}
          aria-label="Toggle pencarian web"
          title={webSearchOn ? "Web Search AKTIF" : "Aktifkan Web Search untuk pesan ini"}
          className={`mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition disabled:opacity-40 ${
            webSearchOn
              ? "bg-violet-500/25 text-violet-200 ring-1 ring-violet-400/50"
              : "text-white/55 hover:bg-white/10 hover:text-white"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-[18px] w-[18px]"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M3.6 9h16.8M3.6 15h16.8" />
            <path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
          </svg>
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={(e) => void handlePaste(e)}
          placeholder={
            isRecording
              ? "Mendengarkan suara kamu..."
              : "Type your prompt here (Shift+Enter untuk baris baru)"
          }
          className="nx-scroll max-h-[150px] flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-relaxed text-white placeholder:text-white/40 focus:outline-none"
        />

        <button
          type="button"
          onClick={toggleVoice}
          disabled={isLoading}
          aria-label={isRecording ? "Hentikan rekaman suara" : "Input suara"}
          title={isRecording ? "Klik untuk berhenti merekam" : "Input suara (Speech-to-Text)"}
          className={`mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition disabled:opacity-40 ${
            isRecording
              ? "animate-pulse bg-rose-500/25 text-rose-300 ring-2 ring-rose-400/50"
              : "text-white/55 hover:bg-white/10 hover:text-white"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-[18px] w-[18px]"
          >
            <path d="M12 4v16" />
            <path d="M8 8v8" />
            <path d="M16 7v10" />
            <path d="M4 11v2" />
            <path d="M20 10v4" />
          </svg>
        </button>

        {isLoading ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Hentikan generasi"
            title="Hentikan respons AI"
            className="nx-keep-white mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500/85 text-white shadow-[0_0_20px_-4px_rgba(244,63,94,0.85)] transition hover:bg-rose-500 active:scale-95"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!value.trim() && attachments.length === 0}
            aria-label="Kirim pesan"
            className="nx-keep-white nx-btn-primary mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition hover:brightness-110 active:scale-95 disabled:opacity-40"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 -translate-x-[1px] translate-y-[1px]"
            >
              <path d="m22 2-7 20-4-9-9-4Z" />
              <path d="M22 2 11 13" />
            </svg>
          </button>
        )}
      </form>
    </div>
  );
}
