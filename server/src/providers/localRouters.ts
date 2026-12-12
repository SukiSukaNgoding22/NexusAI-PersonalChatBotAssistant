import { extractErrorText } from "./helpers.js";
import { sanitizeCustomHeaders } from "./store.js";
import type {
  DetectedLocalRouter,
  LocalRouterId,
  LocalRouterPreset,
  LocalRouterProbeResult,
} from "./types.js";

export const LOCAL_ROUTER_PRESETS: LocalRouterPreset[] = [
  {
    id: "9router",
    label: "9Router",
    routerKind: "9router",
    badge: "Port 20128",
    description: "Router AI lokal multi-provider dengan fallback & combo alias.",
    endpoint: "http://127.0.0.1:20128/v1",
    dashboardUrl: "http://127.0.0.1:20128/dashboard",
    defaultModel: "auto",
    guide:
      "Jalankan 9Router (`npx 9router` atau Docker port 20128). Jika API Key aktif di dashboard 9Router, salin & tempel di kolom API Key (opsional).",
  },
  {
    id: "xrouter",
    label: "xRouter",
    routerKind: "xrouter",
    badge: "Port 8800",
    description: "Local AI router OpenAI-compatible (xRouter / SGLang / proxy lokal).",
    endpoint: "http://127.0.0.1:8800/v1",
    dashboardUrl: "http://127.0.0.1:8800",
    defaultModel: "router-tool-rl",
    guide:
      "Pastikan server xRouter sudah berjalan di port 8800 (atau ubah port sesuai konfigurasi lokalmu, mis. 8080 / 30000), lalu klik Cek & Ambil Model.",
  },
  {
    id: "xrouter-8080",
    label: "xRouter (Port 8080)",
    routerKind: "xrouter",
    badge: "Port 8080",
    description: "xRouter / local AI proxy yang berjalan di port 8080.",
    endpoint: "http://127.0.0.1:8080/v1",
    dashboardUrl: "http://127.0.0.1:8080",
    defaultModel: "auto",
    guide:
      "Cocok untuk xrouter-llm (`xrouter-llm serve --port 8080`) atau local router OpenAI-compatible lain di port 8080.",
  },
  {
    id: "cliproxyapi",
    label: "CLIProxyAPI",
    routerKind: "cliproxyapi",
    badge: "Port 8317",
    description: "Proxy lokal OpenAI-compatible untuk berbagai akun CLI/AI.",
    endpoint: "http://127.0.0.1:8317/v1",
    dashboardUrl: "http://127.0.0.1:8317",
    defaultModel: "claude-sonnet-4",
    guide:
      "Jalankan CLIProxyAPI di port 8317 (default), masukkan API key jika disetel di config.yaml, lalu klik Cek & Ambil Model.",
  },
  {
    id: "localrouter",
    label: "LocalRouter",
    routerKind: "localrouter",
    badge: "Port 3625",
    description: "Local AI gateway, LLM proxy, dan router multi-model di port 3625.",
    endpoint: "http://127.0.0.1:3625/v1",
    dashboardUrl: "http://127.0.0.1:3625",
    defaultModel: "auto",
    guide:
      "Jalankan LocalRouter di port 3625, lalu klik Cek & Ambil Model untuk mengambil daftar model aktif.",
  },
  {
    id: "litellm",
    label: "LiteLLM Proxy",
    routerKind: "litellm",
    badge: "Port 4000",
    description: "Gateway LiteLLM lokal OpenAI-compatible untuk 100+ model.",
    endpoint: "http://127.0.0.1:4000/v1",
    dashboardUrl: "http://127.0.0.1:4000/ui",
    defaultModel: "gpt-4o-mini",
    guide:
      "Jalankan LiteLLM (`litellm --port 4000`). Masukkan Master/Virtual API Key jika autentikasi aktif.",
  },
  {
    id: "lmstudio",
    label: "LM Studio",
    routerKind: "lmstudio",
    badge: "Port 1234",
    description: "Local server OpenAI-compatible bawaan LM Studio.",
    endpoint: "http://127.0.0.1:1234/v1",
    defaultModel: "local-model",
    guide:
      "Aktifkan Local Server di LM Studio (port default 1234), load 1 model, lalu klik Cek & Ambil Model.",
  },
  {
    id: "vllm",
    label: "vLLM / Local OpenAI",
    routerKind: "vllm",
    badge: "Port 8000",
    description: "Server inferensi lokal vLLM, llama.cpp, atau proxy OpenAI di port 8000.",
    endpoint: "http://127.0.0.1:8000/v1",
    defaultModel: "default",
    guide:
      "Cocok untuk vLLM, llama-server, LocalAI, atau custom router lokal di port 8000.",
  },
];

export function normalizeLocalRouterEndpoint(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/\/chat\/completions$/i.test(trimmed)) {
    return trimmed.replace(/\/chat\/completions$/i, "");
  }
  if (/\/models$/i.test(trimmed)) {
    return trimmed.replace(/\/models$/i, "");
  }
  return trimmed;
}

export function validateLocalRouterUrl(rawUrl: string): string {
  const normalized = normalizeLocalRouterEndpoint(rawUrl);
  if (!normalized) {
    throw new Error("URL endpoint router lokal wajib diisi.");
  }
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error("URL endpoint router lokal tidak valid. Contoh: http://127.0.0.1:20128/v1");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("URL endpoint router harus menggunakan protokol http:// atau https://.");
  }
  return normalized;
}

export function parseModelsListResponse(raw: unknown): string[] {
  if (!raw || typeof raw !== "object") return [];
  const data = raw as
    | Array<{ id?: unknown; name?: unknown }>
    | {
        data?: Array<{ id?: unknown; name?: unknown }>;
        models?: Array<{ id?: unknown; name?: unknown }>;
      };

  const items = Array.isArray(data)
    ? data
    : Array.isArray(data.data)
      ? data.data
      : Array.isArray(data.models)
        ? data.models
        : [];

  const seen = new Set<string>();
  const models: string[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rawId =
      typeof item.id === "string"
        ? item.id.trim()
        : typeof item.name === "string"
          ? item.name.trim()
          : "";
    if (rawId && !seen.has(rawId)) {
      seen.add(rawId);
      models.push(rawId);
      if (models.length >= 50) break;
    }
  }
  return models;
}

function buildModelsCandidates(endpoint: string): Array<{ resolvedEndpoint: string; modelsUrl: string }> {
  const clean = normalizeLocalRouterEndpoint(endpoint);
  const candidates: Array<{ resolvedEndpoint: string; modelsUrl: string }> = [
    { resolvedEndpoint: clean, modelsUrl: `${clean}/models` },
  ];
  try {
    const parsed = new URL(clean);
    if (parsed.pathname === "/" || parsed.pathname === "") {
      candidates.push({
        resolvedEndpoint: `${clean}/v1`,
        modelsUrl: `${clean}/v1/models`,
      });
    }
  } catch {
    // Abaikan
  }
  return candidates;
}

export async function probeLocalRouterEndpoint(
  rawEndpoint: string,
  options?: {
    apiKey?: string;
    customHeaders?: Record<string, string>;
    timeoutMs?: number;
  }
): Promise<LocalRouterProbeResult> {
  const started = Date.now();
  const normalized = validateLocalRouterUrl(rawEndpoint);
  const timeoutMs = options?.timeoutMs ?? 4_000;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options?.customHeaders ? sanitizeCustomHeaders(options.customHeaders) : {}),
  };
  if (options?.apiKey?.trim()) {
    headers.Authorization = `Bearer ${options.apiKey.trim()}`;
  }

  const candidates = buildModelsCandidates(normalized);
  let lastStatus = 0;
  let lastErrMsg = "";

  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate.modelsUrl, {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      lastStatus = res.status;

      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        const models = parseModelsListResponse(json);
        return {
          ok: true,
          reachable: true,
          requiresAuth: false,
          latencyMs: Date.now() - started,
          resolvedEndpoint: candidate.resolvedEndpoint,
          models,
          message:
            models.length > 0
              ? `Router lokal aktif di ${candidate.resolvedEndpoint} (${models.length} model terdeteksi).`
              : `Router lokal aktif di ${candidate.resolvedEndpoint} (daftar model kosong — isi Model Default secara manual).`,
        };
      }

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          reachable: true,
          requiresAuth: true,
          latencyMs: Date.now() - started,
          resolvedEndpoint: candidate.resolvedEndpoint,
          models: [],
          message: `Router lokal terdeteksi di ${candidate.resolvedEndpoint}, tetapi membutuhkan API Key / Bearer token (HTTP ${res.status}).`,
        };
      }

      lastErrMsg = await extractErrorText(res);
      // Jika 404 pada root, coba kandidat berikutnya (/v1/models)
      if (res.status === 404 && candidates.length > 1) {
        continue;
      }

      return {
        ok: false,
        reachable: true,
        requiresAuth: false,
        latencyMs: Date.now() - started,
        resolvedEndpoint: candidate.resolvedEndpoint,
        models: [],
        message: `Router merespons HTTP ${res.status}: ${lastErrMsg}`,
      };
    } catch (err) {
      lastErrMsg = err instanceof Error ? err.message : "Gagal menghubungi router lokal.";
      break;
    }
  }

  const isNotFound = lastStatus === 404;
  return {
    ok: false,
    reachable: isNotFound,
    requiresAuth: false,
    latencyMs: Date.now() - started,
    resolvedEndpoint: normalized,
    models: [],
    message: isNotFound
      ? `Server merespons di ${normalized}, tetapi endpoint /models tidak ditemukan (HTTP 404). Pastikan path base URL sudah benar (mis. akhiran /v1).`
      : `Router lokal tidak merespons di ${normalized}. Pastikan service router (mis. 9Router / xRouter) sedang berjalan. (${lastErrMsg})`,
  };
}

function normalizeHostKey(rawEndpoint: string): string {
  try {
    const u = new URL(normalizeLocalRouterEndpoint(rawEndpoint));
    const host = u.hostname === "localhost" ? "127.0.0.1" : u.hostname.toLowerCase();
    const port = u.port || (u.protocol === "https:" ? "443" : "80");
    return `${u.protocol}//${host}:${port}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return rawEndpoint.trim().toLowerCase();
  }
}

export async function scanLocalRouters(
  existingRouters: Array<{ id: LocalRouterId; endpoint: string }>
): Promise<DetectedLocalRouter[]> {
  const existingMap = new Map<string, LocalRouterId>();
  for (const r of existingRouters) {
    existingMap.set(normalizeHostKey(r.endpoint), r.id);
  }

  const results = await Promise.all(
    LOCAL_ROUTER_PRESETS.map(async (preset): Promise<DetectedLocalRouter> => {
      const probe = await probeLocalRouterEndpoint(preset.endpoint, { timeoutMs: 1_400 });
      const alreadyAddedId = existingMap.get(normalizeHostKey(probe.resolvedEndpoint));
      return {
        presetId: preset.id,
        label: preset.label,
        routerKind: preset.routerKind,
        badge: preset.badge,
        description: preset.description,
        endpoint: probe.resolvedEndpoint,
        dashboardUrl: preset.dashboardUrl,
        reachable: probe.reachable,
        requiresAuth: probe.requiresAuth,
        latencyMs: probe.latencyMs,
        models: probe.models,
        suggestedModel: probe.models[0] || preset.defaultModel,
        alreadyAddedId,
      };
    })
  );

  // Urutkan yang aktif (reachable) paling atas
  return results.sort((a, b) => Number(b.reachable) - Number(a.reachable));
}
