export type ArtifactKind = "html" | "svg" | "mermaid";

export interface PreviewArtifact {
  id: string;
  kind: ArtifactKind;
  title: string;
  code: string;
  language: string;
}

export function detectArtifactKind(language: string, code: string): ArtifactKind | null {
  const lang = language.toLowerCase().trim();
  const trimmed = code.trim();
  if (!trimmed) return null;

  if (lang === "html" || lang === "htm") return "html";
  if (lang === "svg") return "svg";
  if (lang === "mermaid" || lang === "mmd") return "mermaid";

  if ((lang === "xml" || !lang) && /^<svg[\s>]/i.test(trimmed)) {
    return "svg";
  }

  return null;
}

export function getArtifactFileExt(kind: ArtifactKind): string {
  switch (kind) {
    case "html":
      return ".html";
    case "svg":
      return ".svg";
    case "mermaid":
      return ".mmd";
  }
}

export function getArtifactTitle(kind: ArtifactKind): string {
  switch (kind) {
    case "html":
      return "HTML Live Preview";
    case "svg":
      return "SVG Vector Preview";
    case "mermaid":
      return "Mermaid Diagram";
  }
}

function escapeScriptClose(text: string): string {
  return text.replace(/<\/script/gi, "<\\/script");
}

export function buildArtifactSrcDoc(
  kind: ArtifactKind,
  code: string,
  canvasBg: "dark" | "light" = "dark"
): string {
  const bg = canvasBg === "dark" ? "#0b0a14" : "#f8fafc";
  const fg = canvasBg === "dark" ? "#e2e8f0" : "#0f172a";

  if (kind === "html") {
    const trimmed = code.trim();
    if (/<!doctype\s+html/i.test(trimmed) || /<html[\s>]/i.test(trimmed)) {
      return trimmed;
    }
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 16px; min-height: 100%; font-family: system-ui, -apple-system, sans-serif; background: ${bg}; color: ${fg}; }
</style>
</head>
<body>${trimmed}</body>
</html>`;
  }

  if (kind === "svg") {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  html, body { margin: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; padding: 20px; background: ${bg}; color: ${fg}; overflow: auto; }
  svg { max-width: 100%; max-height: 100%; height: auto; }
</style>
</head>
<body>${code}</body>
</html>`;
  }

  // Mermaid diagram (render aman di dalam sandboxed iframe, dengan fallback jika offline / syntax error)
  const serializedCode = escapeScriptClose(JSON.stringify(code));
  const mermaidTheme = canvasBg === "dark" ? "dark" : "default";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  html, body { margin: 0; min-height: 100%; padding: 20px; background: ${bg}; color: ${fg}; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; }
  #root { width: 100%; display: flex; justify-content: center; overflow: auto; }
  #root svg { max-width: 100%; height: auto; }
  .err { max-width: 520px; border: 1px solid rgba(244,63,94,0.35); background: rgba(244,63,94,0.1); border-radius: 12px; padding: 14px 16px; font-size: 12px; line-height: 1.5; }
  .err pre { margin: 8px 0 0; overflow: auto; font-family: ui-monospace, monospace; font-size: 11px; opacity: 0.85; }
</style>
</head>
<body>
<div id="root"><span style="font-size:12px;opacity:.65">Merender diagram Mermaid...</span></div>
<script>
  const diagramCode = ${serializedCode};
  function showError(msg) {
    const root = document.getElementById("root");
    root.innerHTML = "";
    const box = document.createElement("div");
    box.className = "err";
    const p = document.createElement("div");
    p.textContent = msg;
    const pre = document.createElement("pre");
    pre.textContent = diagramCode;
    box.appendChild(p);
    box.appendChild(pre);
    root.appendChild(box);
  }
  async function renderDiagram() {
    if (!window.mermaid) {
      showError("Mermaid engine tidak dapat dimuat (cek koneksi internet). Kode sumber diagram:");
      return;
    }
    try {
      window.mermaid.initialize({ startOnLoad: false, theme: ${JSON.stringify(mermaidTheme)}, securityLevel: "strict" });
      const res = await window.mermaid.render("nx-mermaid-svg", diagramCode);
      document.getElementById("root").innerHTML = res.svg;
    } catch (err) {
      showError("Gagal merender diagram Mermaid: " + (err && err.message ? err.message : String(err)));
    }
  }
</script>
<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js" onload="renderDiagram()" onerror="showError('Gagal memuat Mermaid CDN (offline). Kode sumber diagram:')"></script>
</body>
</html>`;
}
