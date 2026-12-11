import { useEffect, useState } from "react";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { AVATAR_GRADIENTS } from "@/features/user/components/UserSidebar";
import type { PreviewArtifact } from "@/services/artifacts";
import type { ChatMessage } from "@/types/chat";
import type { ChatDensity, FontSizeOption } from "@/types/settings";
import type { AvatarStyleId, ResponseLanguage } from "@/types/user";

interface MessageBubbleProps {
  message: ChatMessage;
  userName: string;
  avatarStyle?: AvatarStyleId;
  density?: ChatDensity;
  fontSize?: FontSizeOption;
  showTimestamps?: boolean;
  language?: ResponseLanguage;
  isBusy?: boolean;
  isStreaming?: boolean;
  onFeedback: (id: string, value: "up" | "down") => void;
  onBookmark: (id: string) => void;
  onRegenerate?: (id: string) => void;
  onEditResend?: (id: string, newContent: string) => void;
  onPreviewArtifact?: (artifact: PreviewArtifact) => void;
}

const FONT_SIZE_CLASS: Record<FontSizeOption, string> = {
  sm: "text-xs",
  base: "text-sm",
  lg: "text-base",
};

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function MessageBubble({
  message,
  userName,
  avatarStyle = "violet",
  density = "comfortable",
  fontSize = "base",
  showTimestamps = false,
  language = "id",
  isBusy = false,
  isStreaming = false,
  onFeedback,
  onBookmark,
  onRegenerate,
  onEditResend,
  onPreviewArtifact,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const isUser = message.role === "user";
  const initials = (userName.trim().slice(0, 2) || "YU").toUpperCase();
  const textSizeClass = FONT_SIZE_CLASS[fontSize];
  const userPadding = density === "compact" ? "px-3.5 py-2" : "px-4 py-3";
  const aiPadding = density === "compact" ? "px-4 py-2.5" : "px-5 py-4";

  useEffect(() => {
    return () => {
      if (isSpeaking && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSpeaking]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard tidak tersedia
    }
  };

  const handleSpeak = () => {
    if (!("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const plainText = message.content
      .replace(/```[\s\S]*?```/g, " blok kode ")
      .replace(/[*_`#>-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!plainText) return;

    const utter = new SpeechSynthesisUtterance(plainText);
    utter.lang = language === "en" ? "en-US" : "id-ID";
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleSaveEdit = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setIsEditing(false);
    onEditResend?.(message.id, trimmed);
  };

  if (isUser) {
    const attachments = message.attachments ?? [];
    return (
      <div className="group flex items-start justify-end gap-3">
        <div className="flex max-w-[78%] flex-col items-end gap-1.5">
          <div
            style={{
              background: "var(--nx-user-bubble)",
              borderColor: "var(--nx-user-bubble-border)",
            }}
            className={`w-full rounded-2xl rounded-tr-sm border text-right shadow-sm ${userPadding}`}
          >
            <div className="mb-1 flex items-center justify-end gap-2">
              {showTimestamps && (
                <span className="text-[10px] text-white/40">{formatTime(message.createdAt)}</span>
              )}
              <p className="text-xs font-semibold text-violet-200">You</p>
            </div>

            {attachments.length > 0 && (
              <div className="mb-2.5 flex flex-wrap justify-end gap-2">
                {attachments.map((att) =>
                  att.kind === "image" && att.dataUrl ? (
                    <img
                      key={att.id}
                      src={att.dataUrl}
                      alt={att.name}
                      className="max-h-44 max-w-[220px] rounded-xl border border-white/15 object-cover"
                    />
                  ) : (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300/25 bg-black/25 px-2.5 py-1 text-[11px] text-violet-200"
                    >
                      <span>DOC</span>
                      <span className="max-w-[140px] truncate">{att.name}</span>
                    </span>
                  )
                )}
              </div>
            )}

            {isEditing ? (
              <div className="space-y-2 text-left">
                <textarea
                  rows={3}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  autoFocus
                  className="w-full min-w-[240px] rounded-xl border border-violet-300/35 bg-[#100d1a]/90 p-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(message.content);
                      setIsEditing(false);
                    }}
                    className="rounded-full border border-white/15 px-3 py-1 text-[11px] text-white/70 hover:text-white"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={!draft.trim() || isBusy}
                    onClick={handleSaveEdit}
                    className="nx-keep-white nx-btn-primary rounded-full px-3.5 py-1 text-[11px] font-medium text-white disabled:opacity-40"
                  >
                    Kirim Ulang
                  </button>
                </div>
              </div>
            ) : (
              message.content && (
                <p className={`whitespace-pre-wrap leading-relaxed text-white/90 ${textSizeClass}`}>
                  {message.content}
                </p>
              )
            )}
          </div>

          {!isEditing && onEditResend && !isBusy && (
            <button
              type="button"
              onClick={() => {
                setDraft(message.content);
                setIsEditing(true);
              }}
              className="flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] text-white/45 opacity-0 transition hover:bg-white/10 hover:text-white group-hover:opacity-100"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-3 w-3">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              <span>Edit</span>
            </button>
          )}
        </div>

        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[avatarStyle]} text-xs font-semibold text-slate-950 ring-2 ring-violet-300/25`}
        >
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

      <div className="min-w-0 max-w-[82%] space-y-2">
        <div
          style={{ backgroundColor: "var(--nx-ai-bubble)" }}
          className={`rounded-2xl rounded-tl-sm border border-violet-200/[0.08] shadow-[0_10px_30px_-15px_rgba(0,0,0,0.35)] ${aiPadding}`}
        >
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold tracking-tight text-violet-200">Nexus</p>
            {showTimestamps && (
              <span className="text-[10px] text-white/40">{formatTime(message.createdAt)}</span>
            )}
          </div>

          {message.content ? (
            <MarkdownRenderer
              content={message.content}
              textSizeClass={textSizeClass}
              onPreviewArtifact={onPreviewArtifact}
            />
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-violet-200/70">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-violet-400" />
              Menulis jawaban...
            </span>
          )}

          {isStreaming && message.content && (
            <span className="mt-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-violet-400 align-middle" />
          )}
        </div>

        {/* Baris aksi: like, dislike, regenerate, read aloud, bookmark, copy */}
        {!isStreaming && message.content && (
          <div className="flex items-center justify-between gap-2 px-1 text-white/45">
            <div className="flex items-center gap-1">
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

              {onRegenerate && !isBusy && (
                <button
                  type="button"
                  aria-label="Regenerate jawaban"
                  title="Buat ulang jawaban"
                  onClick={() => onRegenerate(message.id)}
                  className="rounded-lg p-1.5 transition hover:bg-white/10 hover:text-white"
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
                    <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
                    <path d="M21 3v5h-5" />
                    <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
                    <path d="M8 16H3v5" />
                  </svg>
                </button>
              )}

              <button
                type="button"
                aria-label={isSpeaking ? "Hentikan suara" : "Bacakan jawaban"}
                title={isSpeaking ? "Hentikan suara" : "Bacakan jawaban (Read Aloud)"}
                onClick={handleSpeak}
                className={`rounded-lg p-1.5 transition hover:bg-white/10 hover:text-white ${
                  isSpeaking ? "text-violet-300" : ""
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
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  {isSpeaking && <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />}
                </svg>
              </button>
            </div>

            <div className="flex items-center gap-1">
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
        )}
      </div>
    </div>
  );
}
