import { useMemo, useState, type ReactNode } from "react";
import {
  detectArtifactKind,
  getArtifactTitle,
  type PreviewArtifact,
} from "@/services/artifacts";

interface MarkdownRendererProps {
  content: string;
  textSizeClass?: string;
  onPreviewArtifact?: (artifact: PreviewArtifact) => void;
}

const CODE_KEYWORDS = new Set([
  "const",
  "let",
  "var",
  "function",
  "return",
  "if",
  "else",
  "for",
  "while",
  "do",
  "switch",
  "case",
  "break",
  "continue",
  "default",
  "try",
  "catch",
  "finally",
  "throw",
  "new",
  "class",
  "extends",
  "implements",
  "interface",
  "type",
  "enum",
  "import",
  "export",
  "from",
  "as",
  "async",
  "await",
  "void",
  "typeof",
  "instanceof",
  "in",
  "of",
  "public",
  "private",
  "protected",
  "readonly",
  "static",
  "def",
  "lambda",
  "pass",
  "elif",
  "with",
  "yield",
  "raise",
  "and",
  "or",
  "not",
  "is",
  "fn",
  "pub",
  "mut",
  "struct",
  "impl",
  "match",
  "func",
  "package",
  "defer",
  "go",
  "select",
  "SELECT",
  "FROM",
  "WHERE",
  "INSERT",
  "INTO",
  "UPDATE",
  "DELETE",
  "CREATE",
  "TABLE",
  "JOIN",
  "ORDER",
  "BY",
  "GROUP",
  "LIMIT",
]);

const CODE_CONSTANTS = new Set([
  "true",
  "false",
  "null",
  "undefined",
  "NaN",
  "Infinity",
  "True",
  "False",
  "None",
  "this",
  "super",
  "self",
]);

const HASH_COMMENT_LANGS = new Set([
  "py",
  "python",
  "sh",
  "bash",
  "zsh",
  "shell",
  "yaml",
  "yml",
  "toml",
  "rb",
  "ruby",
  "r",
  "dockerfile",
  "env",
]);

function highlightCode(code: string, language: string): ReactNode[] {
  const lang = language.toLowerCase().trim();
  if (lang === "txt" || lang === "text" || lang === "plaintext") {
    return [code];
  }

  const useHashComment = HASH_COMMENT_LANGS.has(lang);
  const regex = useHashComment
    ? /(#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b)/g
    : /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b)/g;

  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(code)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(code.slice(lastIndex, match.index));
    }

    const token = match[0];
    let cls: string | null = null;

    if (
      token.startsWith("//") ||
      token.startsWith("/*") ||
      (useHashComment && token.startsWith("#"))
    ) {
      cls = "italic text-slate-500";
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith("`")) {
      cls = "text-emerald-300";
    } else if (/^(?:0x[0-9a-fA-F]+|\d)/.test(token)) {
      cls = "text-amber-300";
    } else if (CODE_KEYWORDS.has(token)) {
      cls = "text-violet-300";
    } else if (CODE_CONSTANTS.has(token)) {
      cls = "text-fuchsia-300";
    } else if (/^[A-Z][A-Za-z0-9_]*$/.test(token) && token.length > 1) {
      cls = "text-sky-300";
    }

    if (cls) {
      nodes.push(
        <span key={key++} className={cls}>
          {token}
        </span>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < code.length) {
    nodes.push(code.slice(lastIndex));
  }

  return nodes;
}

function CodeBlock({
  language,
  code,
  onPreviewArtifact,
}: {
  language: string;
  code: string;
  onPreviewArtifact?: (artifact: PreviewArtifact) => void;
}) {
  const [copied, setCopied] = useState(false);
  const highlighted = useMemo(() => highlightCode(code, language), [code, language]);
  const artifactKind = useMemo(() => detectArtifactKind(language, code), [language, code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Abaikan jika clipboard diblokir
    }
  };

  const handlePreview = () => {
    if (!artifactKind || !onPreviewArtifact) return;
    onPreviewArtifact({
      id: `${artifactKind}-${code.length}-${code.slice(0, 24)}`,
      kind: artifactKind,
      title: getArtifactTitle(artifactKind),
      code,
      language: language || artifactKind,
    });
  };

  return (
    <div className="nx-keep-white my-3 overflow-hidden rounded-xl border border-white/10 bg-[#0b0a14] text-slate-100 shadow-sm">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3.5 py-2 text-[11px] text-slate-300">
        <span className="font-mono uppercase tracking-wider text-violet-300">
          {language || "code"}
        </span>
        <div className="flex items-center gap-1.5">
          {artifactKind && onPreviewArtifact && (
            <button
              type="button"
              onClick={handlePreview}
              className="inline-flex items-center gap-1 rounded-md border border-violet-300/30 bg-violet-500/20 px-2 py-0.5 text-[11px] font-medium text-violet-200 transition hover:bg-violet-500/35 hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3 w-3"
              >
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <span>Preview</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-md px-2 py-0.5 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>
      </div>
      <pre className="nx-scroll overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-slate-100">
        <code>{highlighted}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Token inline: inline code, bold-italic, bold, italic, strikethrough, link
  const tokenRegex =
    /(`[^`]+`|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*\n]+\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key++}
          style={{ backgroundColor: "var(--nx-inline-code-bg)" }}
          className="rounded-md px-1.5 py-0.5 font-mono text-[0.88em] text-violet-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("***") && token.endsWith("***")) {
      nodes.push(
        <strong key={key++} className="font-semibold italic text-white">
          {token.slice(3, -3)}
        </strong>
      );
    } else if (
      (token.startsWith("**") && token.endsWith("**")) ||
      (token.startsWith("__") && token.endsWith("__"))
    ) {
      nodes.push(
        <strong key={key++} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      nodes.push(
        <del key={key++} className="opacity-65">
          {token.slice(2, -2)}
        </del>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (match[2] && match[3]) {
      nodes.push(
        <a
          key={key++}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-violet-300 underline decoration-violet-400/50 underline-offset-2 hover:text-violet-200"
        >
          {match[2]}
        </a>
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(line.trim());
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());
}

function renderMarkdownBlocks(
  markdown: string,
  textSizeClass: string,
  onPreviewArtifact?: (artifact: PreviewArtifact) => void
): ReactNode[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```lang
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing ```
      blocks.push(
        <CodeBlock
          key={key++}
          language={lang}
          code={codeLines.join("\n")}
          onPreviewArtifact={onPreviewArtifact}
        />
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={key++} className="my-3 border-white/10" />);
      i++;
      continue;
    }

    // Heading (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = renderInline(headingMatch[2]);
      const cls =
        level === 1
          ? "mt-3 mb-1.5 text-lg font-semibold text-white"
          : level === 2
            ? "mt-3 mb-1.5 text-base font-semibold text-white"
            : "mt-2.5 mb-1 text-sm font-semibold text-white";
      blocks.push(
        <p key={key++} className={cls}>
          {headingText}
        </p>
      );
      i++;
      continue;
    }

    // Table (header + separator + rows)
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(lines[i]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={key++} className="nx-scroll my-3 overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-white/[0.05]">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="border-b border-white/10 px-3 py-2 font-semibold text-white">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-b border-white/[0.06] last:border-0">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-slate-200/85">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={key++}
          className={`my-2 border-l-2 border-violet-400/60 pl-3.5 italic text-white/75 ${textSizeClass}`}
        >
          {renderInline(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    // Unordered list (- / * / •)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={key++} className={`my-2 list-disc space-y-1 pl-5 ${textSizeClass}`}>
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={key++} className={`my-2 list-decimal space-y-1 pl-5 ${textSizeClass}`}>
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (gabung baris berurutan yang bukan blok khusus)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    blocks.push(
      <p key={key++} className={`my-1.5 whitespace-pre-wrap leading-relaxed ${textSizeClass}`}>
        {renderInline(paraLines.join("\n"))}
      </p>
    );
  }

  return blocks;
}

export function MarkdownRenderer({
  content,
  textSizeClass = "text-sm",
  onPreviewArtifact,
}: MarkdownRendererProps) {
  return (
    <div className="space-y-1 text-slate-200/85">
      {renderMarkdownBlocks(content, textSizeClass, onPreviewArtifact)}
    </div>
  );
}
