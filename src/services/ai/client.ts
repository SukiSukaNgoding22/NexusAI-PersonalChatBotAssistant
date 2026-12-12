import type {
  ChatRequestPayload,
  ChatResponsePayload,
  ThreadCategory,
} from "@/types/chat";
import type {
  CreateLocalRouterPayload,
  DetectedLocalRouter,
  LocalRouterProbeResult,
  ProviderConfig,
  ProviderId,
  ProviderTestResult,
} from "@/types/settings";

const DEFAULT_API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api";

function resolveBase(baseUrl?: string): string {
  return (baseUrl?.trim() || DEFAULT_API_BASE).replace(/\/+$/, "");
}

async function parseError(res: Response): Promise<string> {
  const raw = await res.text().catch(() => "");
  if (!raw) return `Proxy error (${res.status})`;
  try {
    const parsed = JSON.parse(raw) as { error?: string; message?: string };
    return parsed.error || parsed.message || raw;
  } catch {
    return raw;
  }
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  try {
    const raw = window.localStorage.getItem("nexus.user.v1");
    if (raw) {
      const parsed = JSON.parse(raw) as {
        proxyAuthEnabled?: boolean;
        proxyAuthToken?: string;
      };
      if (parsed.proxyAuthEnabled && parsed.proxyAuthToken?.trim()) {
        headers["X-Nexus-Token"] = parsed.proxyAuthToken.trim();
      }
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
  return headers;
}

export async function sendChatMessage(
  payload: ChatRequestPayload,
  baseUrl?: string,
  signal?: AbortSignal
): Promise<ChatResponsePayload> {
  const response = await fetch(`${resolveBase(baseUrl)}/chat`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as ChatResponsePayload;
}

export interface StreamCallbacks {
  onChunk: (delta: string) => void;
  onDone?: (meta: { model?: string; provider?: ProviderId; usage?: ChatResponsePayload["usage"] }) => void;
}

export async function streamChatMessage(
  payload: ChatRequestPayload,
  callbacks: StreamCallbacks,
  baseUrl?: string,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch(`${resolveBase(baseUrl)}/chat/stream`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Browser tidak mendukung streaming response.");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let currentEvent = "message";

  const processLine = (line: string) => {
    if (line.trim() === "") {
      currentEvent = "message";
      return;
    }
    if (line.startsWith("event:")) {
      currentEvent = line.slice(6).trim();
      return;
    }
    if (!line.startsWith("data:")) return;
    const dataStr = line.slice(5).trim();
    if (!dataStr) return;

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(dataStr) as Record<string, unknown>;
    } catch {
      return;
    }

    if (currentEvent === "chunk" && typeof parsed.delta === "string") {
      callbacks.onChunk(parsed.delta);
    } else if (currentEvent === "done") {
      callbacks.onDone?.({
        model: typeof parsed.model === "string" ? parsed.model : undefined,
        provider: parsed.provider as ProviderId | undefined,
        usage: parsed.usage as ChatResponsePayload["usage"],
      });
    } else if (currentEvent === "error") {
      throw new Error(
        typeof parsed.error === "string" ? parsed.error : "Streaming gagal."
      );
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        processLine(line);
      }
    }
    if (buffer.trim()) {
      for (const line of buffer.split(/\r?\n/)) {
        processLine(line);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export interface ChatTitleResponse {
  title: string;
  category: ThreadCategory;
}

export async function generateChatTitle(
  payload: Pick<ChatRequestPayload, "provider" | "model" | "messages">,
  baseUrl?: string
): Promise<ChatTitleResponse> {
  const response = await fetch(`${resolveBase(baseUrl)}/chat/title`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as ChatTitleResponse;
}

export interface ProvidersListResponse {
  activeProvider: ProviderId;
  providers: ProviderConfig[];
}

export async function fetchProvidersFromServer(
  baseUrl?: string
): Promise<ProvidersListResponse> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers`, {
    headers: buildHeaders(),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse;
}

export async function saveProviderOnServer(
  id: ProviderId,
  patch: {
    label?: string;
    routerKind?: string;
    description?: string;
    dashboardUrl?: string;
    endpoint?: string;
    apiKey?: string;
    customHeaders?: Record<string, string>;
    clearCustomHeaders?: boolean;
    enabled?: boolean;
    defaultModel?: string;
    setActive?: boolean;
  },
  baseUrl?: string
): Promise<ProvidersListResponse & { provider: ProviderConfig }> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse & { provider: ProviderConfig };
}

export async function scanLocalRoutersOnServer(
  baseUrl?: string
): Promise<{ routers: DetectedLocalRouter[] }> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/local-routers/scan`, {
    headers: buildHeaders(),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as { routers: DetectedLocalRouter[] };
}

export async function probeLocalRouterOnServer(
  payload: {
    endpoint: string;
    apiKey?: string;
    customHeaders?: Record<string, string>;
  },
  baseUrl?: string
): Promise<LocalRouterProbeResult> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/local-routers/probe`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as LocalRouterProbeResult;
}

export async function createLocalRouterOnServer(
  payload: CreateLocalRouterPayload,
  baseUrl?: string
): Promise<ProvidersListResponse & { provider: ProviderConfig }> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/local-routers`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse & { provider: ProviderConfig };
}

export async function deleteLocalRouterOnServer(
  id: ProviderId,
  baseUrl?: string
): Promise<ProvidersListResponse & { deleted: string }> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: buildHeaders(),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse & { deleted: string };
}

export async function setActiveProviderOnServer(
  provider: ProviderId,
  baseUrl?: string
): Promise<ProvidersListResponse> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/active`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ provider }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse;
}

export async function deleteProviderKeyOnServer(
  id: ProviderId,
  baseUrl?: string
): Promise<ProvidersListResponse & { provider: ProviderConfig }> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/${encodeURIComponent(id)}/key`, {
    method: "DELETE",
    headers: buildHeaders(),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse & { provider: ProviderConfig };
}

export async function testProviderOnServer(
  id: ProviderId,
  override?: {
    apiKey?: string;
    endpoint?: string;
    customHeaders?: Record<string, string>;
  },
  baseUrl?: string
): Promise<ProviderTestResult> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/${encodeURIComponent(id)}/test`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(override ?? {}),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProviderTestResult;
}

export interface UrlFetchResult {
  url: string;
  title: string;
  excerpt: string;
}

export async function fetchUrlTool(
  url: string,
  baseUrl?: string
): Promise<UrlFetchResult> {
  const res = await fetch(`${resolveBase(baseUrl)}/tools/fetch-url`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ url }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as UrlFetchResult;
}

export interface WebSearchResultItem {
  title: string;
  url: string;
  snippet: string;
}

export async function webSearchTool(
  query: string,
  baseUrl?: string
): Promise<{ query: string; results: WebSearchResultItem[] }> {
  const res = await fetch(`${resolveBase(baseUrl)}/tools/web-search`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as { query: string; results: WebSearchResultItem[] };
}
