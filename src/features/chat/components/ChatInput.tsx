import { useState, type FormEvent } from "react";

interface ChatInputProps {
  isLoading: boolean;
  onSend: (text: string) => Promise<void> | void;
}

export function ChatInput({ isLoading, onSend }: ChatInputProps) {
  const [value, setValue] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim() || isLoading) return;
    const text = value;
    setValue("");
    await onSend(text);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 rounded-full border border-violet-200/[0.1] bg-[#181326]/92 px-3 py-2 backdrop-blur-xl transition focus-within:border-violet-400/55 focus-within:shadow-[0_0_28px_-8px_rgba(167,139,250,0.7)]"
    >
      <button
        type="button"
        aria-label="Lampirkan file"
        title="Lampirkan file (segera hadir)"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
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

      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Type your prompt here"
        className="flex-1 bg-transparent px-2 py-1.5 text-sm text-white placeholder:text-white/40 focus:outline-none"
      />

      <button
        type="button"
        aria-label="Voice input"
        title="Voice input (segera hadir)"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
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

      <button
        type="submit"
        disabled={isLoading || !value.trim()}
        aria-label="Kirim pesan"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-500 text-white shadow-[0_0_22px_-4px_rgba(167,139,250,0.85)] transition hover:brightness-110 active:scale-95 disabled:opacity-40"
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
    </form>
  );
}
