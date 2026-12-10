import { useState } from "react";
import type { ChatMessage } from "@/types/chat";

interface MessageBubbleProps {
  message: ChatMessage;
  userName: string;
  onFeedback: (id: string, value: "up" | "down") => void;
  onBookmark: (id: string) => void;
}

export function MessageBubble({
  message,
  userName,
  onFeedback,
  onBookmark,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const initials = (userName.trim().slice(0, 2) || "YU").toUpperCase();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard tidak tersedia
    }
  };

  if (isUser) {
    return (
      <div className="flex items-start justify-end gap-3">
        <div className="max-w-[78%] rounded-2xl rounded-tr-sm border border-violet-300/20 bg-gradient-to-br from-violet-500/20 to-fuchsia-500/10 px-4 py-3 text-right shadow-sm">
          <p className="mb-1 text-xs font-semibold text-violet-200">You</p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/90">
            {message.content}
          </p>
        </div>

        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-300 via-fuchsia-300 to-purple-500 text-xs font-semibold text-slate-950 ring-2 ring-violet-300/25">
          {initials}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      {/* Avatar Nexus Bot */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-violet-300/35 bg-gradient-to-br from-violet-500/35 via-purple-600/35 to-fuchsia-500/30 text-violet-200 shadow-[0_0_20px_-4px_rgba(167,139,250,0.75)]">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5">
          <rect x="4" y="7" width="16" height="12" rx="4" />
          <path d="M12 3v4" />
          <circle cx="9.5" cy="13" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="13" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      </div>

      <div className="max-w-[80%] space-y-2">
        <div className="rounded-2xl rounded-tl-sm border border-violet-200/[0.08] bg-[#181326]/90 px-5 py-4 shadow-[0_10px_30px_-15px_rgba(0,0,0,0.75)]">
          <p className="mb-1.5 text-sm font-semibold tracking-tight text-violet-200">Nexus</p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200/85">
            {message.content}
          </p>
        </div>

        {/* Baris aksi: like, dislike, bookmark, copy */}
        <div className="flex items-center justify-between px-1 text-white/45">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Suka"
              onClick={() => onFeedback(message.id, "up")}
              className={`rounded-lg p-1.5 transition hover:bg-white/10 hover:text-white ${
                message.feedback === "up" ? "text-violet-300" : ""
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
              >
                <path d="M7 10v12" />
                <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Tidak suka"
              onClick={() => onFeedback(message.id, "down")}
              className={`rounded-lg p-1.5 transition hover:bg-white/10 hover:text-white ${
                message.feedback === "down" ? "text-rose-300" : ""
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
              >
                <path d="M17 14V2" />
                <path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" />
              </svg>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Simpan pesan"
              onClick={() => onBookmark(message.id)}
              className={`rounded-lg p-1.5 transition hover:bg-white/10 hover:text-white ${
                message.bookmarked ? "text-violet-300" : ""
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill={message.bookmarked ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
              >
                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Salin jawaban"
              onClick={handleCopy}
              className="flex items-center gap-1 rounded-lg p-1.5 text-[11px] transition hover:bg-white/10 hover:text-white"
            >
              {copied ? (
                <span className="text-violet-300">Copied</span>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                >
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
