import { Router } from "express";

export const toolsRouter = Router();

const MAX_RESPONSE_BYTES = 1_500_000; // 1.5 MB batas aman pembacaan body URL
const MAX_REDIRECTS = 3;

export function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    h === "localhost" ||
    h === "::1" ||
    h.startsWith("fe80:") ||
    h.startsWith("fc") ||
    h.startsWith("fd") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
    h === "0.0.0.0"
  ) {
    return true;
  }
  return false;
}

function stripHtml(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = (titleMatch?.[1] ?? "")
    .replace(/\s+/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  return { title, text };
}

async function readTextLimited(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return (await response.text()).slice(0, maxBytes);

  const decoder = new TextDecoder();
  let total = 0;
  let output = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      output += decoder.decode(value, { stream: true });
      if (total >= maxBytes) {
        await reader.cancel();
        break;
      }
    }
    output += decoder.decode();
    return output;
  } finally {
    reader.releaseLock();
  }
}

async function safePublicFetch(initialUrl: string): Promise<{ response: Response; finalUrl: URL }> {
  let currentUrl = new URL(initialUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (currentUrl.protocol !== "http:" && currentUrl.protocol !== "https:") {
      throw new Error("Hanya URL http:// atau https:// yang didukung.");
    }
    if (isBlockedHost(currentUrl.hostname)) {
      throw new Error("Akses ke alamat jaringan lokal diblokir demi keamanan.");
    }

    const response = await fetch(currentUrl.toString(), {
      redirect: "manual",
      headers: {
        "User-Agent": "NexusAI-Assistant/2.0 (+https://localhost)",
        Accept: "text/html,text/plain,application/json;q=0.9,*/*;q=0.5",
      },
      signal: AbortSignal.timeout(12_000),
    });

    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get("location");
      if (!loc) return { response, finalUrl: currentUrl };
      currentUrl = new URL(loc, currentUrl);
      continue;
    }

    return { response, finalUrl: currentUrl };
  }

  throw new Error("Terlalu banyak redirect pada URL tujuan.");
}

// Ambil dan ringkas isi halaman web publik (anti-SSRF termasuk redirect & batas ukuran body)
toolsRouter.post("/fetch-url", async (req, res) => {
  const { url } = req.body as { url?: string };
  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "Field 'url' wajib diisi." });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    res.status(400).json({ error: "Format URL tidak valid." });
    return;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    res.status(400).json({ error: "Hanya URL http:// atau https:// yang didukung." });
    return;
  }
  if (isBlockedHost(parsed.hostname)) {
    res.status(403).json({ error: "Akses ke alamat jaringan lokal diblokir demi keamanan." });
    return;
  }

  try {
    const { response, finalUrl } = await safePublicFetch(parsed.toString());

    if (!response.ok) {
      res.status(502).json({ error: `Gagal memuat halaman (${response.status}).` });
      return;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const raw = await readTextLimited(response, MAX_RESPONSE_BYTES);

    if (contentType.includes("text/html")) {
      const { title, text } = stripHtml(raw);
      res.json({
        url: finalUrl.toString(),
        title: title || finalUrl.hostname,
        excerpt: text.slice(0, 4500),
      });
      return;
    }

    res.json({
      url: finalUrl.toString(),
      title: finalUrl.hostname,
      excerpt: raw.slice(0, 4500),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal mengambil konten URL.";
    const status = msg.includes("diblokir") ? 403 : 502;
    res.status(status).json({ error: msg });
  }
});

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

// Pencarian web ringan tanpa API key tambahan
toolsRouter.post("/web-search", async (req, res) => {
  const { query } = req.body as { query?: string };
  const q = typeof query === "string" ? query.trim() : "";
  if (!q) {
    res.status(400).json({ error: "Field 'query' wajib diisi." });
    return;
  }

  const results: WebSearchResult[] = [];

  try {
    const htmlRes = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; NexusAI/2.0)",
          Accept: "text/html",
        },
        signal: AbortSignal.timeout(10_000),
      }
    );

    if (htmlRes.ok) {
      const html = await readTextLimited(htmlRes, MAX_RESPONSE_BYTES);
      const linkRegex =
        /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      const snippetRegex =
        /<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;

      const links: { url: string; title: string }[] = [];
      let m: RegExpExecArray | null;
      while ((m = linkRegex.exec(html)) !== null && links.length < 6) {
        let href = m[1];
        const uddg = href.match(/uddg=([^&]+)/);
        if (uddg) {
          try {
            href = decodeURIComponent(uddg[1]);
          } catch {
            // Biarkan href asli
          }
        }
        const title = stripHtml(m[2]).text;
        if (title && href.startsWith("http")) {
          links.push({ url: href, title });
        }
      }

      const snippets: string[] = [];
      while ((m = snippetRegex.exec(html)) !== null && snippets.length < 6) {
        snippets.push(stripHtml(m[1] || m[2] || "").text);
      }

      for (let i = 0; i < links.length; i++) {
        results.push({
          title: links[i].title,
          url: links[i].url,
          snippet: snippets[i] ?? "",
        });
      }
    }
  } catch {
    // Lanjut ke fallback Instant Answer
  }

  if (results.length === 0) {
    try {
      const ddgRes = await fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`,
        { signal: AbortSignal.timeout(8_000) }
      );
      if (ddgRes.ok) {
        const data = (await ddgRes.json()) as {
          Heading?: string;
          AbstractText?: string;
          AbstractURL?: string;
          RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
        };
        if (data.AbstractText && data.AbstractURL) {
          results.push({
            title: data.Heading || q,
            url: data.AbstractURL,
            snippet: data.AbstractText,
          });
        }
        for (const topic of data.RelatedTopics ?? []) {
          if (topic.Text && topic.FirstURL && results.length < 5) {
            results.push({
              title: topic.Text.split(" - ")[0]?.slice(0, 80) || q,
              url: topic.FirstURL,
              snippet: topic.Text,
            });
          }
        }
      }
    } catch {
      // Abaikan jika offline
    }
  }

  res.json({ query: q, results });
});
