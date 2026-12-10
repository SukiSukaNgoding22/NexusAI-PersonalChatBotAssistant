import type {
  ChatRequestPayload,
  ChatResponsePayload,
  ThreadCategory,
} from "@/types/chat";
import type {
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

export async function sendChatMessage(
  payload: ChatRequestPayload,
  baseUrl?: string,
  signal?: AbortSignal
): Promise<ChatResponsePayload> {
  const response = await fetch(`${resolveBase(baseUrl)}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as ChatResponsePayload;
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
    headers: { "Content-Type": "application/json" },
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
  const res = await fetch(`${resolveBase(baseUrl)}/providers`);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse;
}

export async function saveProviderOnServer(
  id: ProviderId,
  patch: {
    endpoint?: string;
    apiKey?: string;
    enabled?: boolean;
    defaultModel?: string;
    setActive?: boolean;
  },
  baseUrl?: string
): Promise<ProvidersListResponse & { provider: ProviderConfig }> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse & { provider: ProviderConfig };
}

export async function setActiveProviderOnServer(
  provider: ProviderId,
  baseUrl?: string
): Promise<ProvidersListResponse> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/active`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse;
}

export async function deleteProviderKeyOnServer(
  id: ProviderId,
  baseUrl?: string
): Promise<ProvidersListResponse & { provider: ProviderConfig }> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/${id}/key`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProvidersListResponse & { provider: ProviderConfig };
}

export async function testProviderOnServer(
  id: ProviderId,
  override?: { apiKey?: string; endpoint?: string },
  baseUrl?: string
): Promise<ProviderTestResult> {
  const res = await fetch(`${resolveBase(baseUrl)}/providers/${id}/test`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(override ?? {}),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ProviderTestResult;
}
